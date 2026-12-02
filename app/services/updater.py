"""OS-agnostic self-update checker and applier for Uptime Aurora.

Works across Windows, Linux, and macOS:
- Uses `git` directly via `asyncio.create_subprocess_exec` (no shell).
- Falls back to GitHub API when running outside a Git clone (e.g. Docker) so
  administrators are still notified of newer releases.
- Applies updates safely with `git pull --ff-only`, installs updated Python
  dependencies using `sys.executable -m pip` when `requirements.txt` changes,
  and triggers a detached cross-platform restart (or clean SIGTERM under systemd).
"""

import asyncio
import base64
import logging
import os
import platform
import re
import shutil
import signal
import subprocess
import sys
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple

import aiohttp

from app.config import BASE_DIR, settings

logger = logging.getLogger("uptime_aurora.updater")

REPO_OWNER = "gmolina75"
REPO_NAME = "uptime-aurora"
DEFAULT_BRANCH = "main"
_VERSION_RE = re.compile(r'app_version\s*:\s*str\s*=\s*"([^"]+)"')
_update_lock = asyncio.Lock()


class UpdateError(Exception):
    """Raised when an update check or apply operation fails safely."""


def is_docker() -> bool:
    """Return True if the application appears to be running inside a container."""
    if os.getenv("DOCKER_CONTAINER", "").lower() in ("1", "true", "yes"):
        return True
    if Path("/.dockerenv").exists():
        return True
    try:
        cgroup = Path("/proc/1/cgroup")
        if cgroup.exists():
            text = cgroup.read_text(encoding="utf-8", errors="ignore").lower()
            if "docker" in text or "containerd" in text or "kubepods" in text:
                return True
    except OSError:
        pass
    return False


def is_systemd() -> bool:
    """Return True when managed by systemd (Linux service with Restart=always)."""
    return bool(os.getenv("INVOCATION_ID")) and platform.system().lower() == "linux"


def is_git_repo(repo_dir: Path = BASE_DIR) -> bool:
    """Return True if git is installed and repo_dir is a Git working tree."""
    return (repo_dir / ".git").exists() and shutil.which("git") is not None


async def _run_cmd(
    *args: str,
    cwd: Path = BASE_DIR,
    timeout: float = 30.0,
) -> Tuple[int, str, str]:
    """Execute a subprocess without a shell and return (returncode, stdout, stderr)."""
    proc = await asyncio.create_subprocess_exec(
        *args,
        cwd=str(cwd),
        stdout=asyncio.subprocess.PIPE,
        stderr=asyncio.subprocess.PIPE,
    )
    try:
        stdout_b, stderr_b = await asyncio.wait_for(proc.communicate(), timeout=timeout)
    except asyncio.TimeoutError:
        proc.kill()
        await proc.communicate()
        raise UpdateError(f"Command timed out after {int(timeout)}s: {args[0]}")
    return (
        proc.returncode or 0,
        stdout_b.decode("utf-8", errors="replace").strip(),
        stderr_b.decode("utf-8", errors="replace").strip(),
    )


def _extract_version(config_source: str) -> Optional[str]:
    match = _VERSION_RE.search(config_source)
    return match.group(1) if match else None


async def _check_via_github_api(branch: str = DEFAULT_BRANCH) -> Tuple[Optional[str], Optional[str], List[Dict[str, str]]]:
    """Fallback read-only check against GitHub public API (used in Docker / non-Git installs)."""
    headers = {
        "Accept": "application/vnd.github+json",
        "User-Agent": f"UptimeAurora/{settings.app_version}",
    }
    timeout = aiohttp.ClientTimeout(total=10.0)
    latest_version: Optional[str] = None
    latest_commit: Optional[str] = None
    pending_commits: List[Dict[str, str]] = []

    async with aiohttp.ClientSession(timeout=timeout, headers=headers) as session:
        cfg_url = f"https://api.github.com/repos/{REPO_OWNER}/{REPO_NAME}/contents/app/config.py?ref={branch}"
        async with session.get(cfg_url) as resp:
            if resp.status == 200:
                payload = await resp.json()
                raw_b64 = payload.get("content", "")
                if raw_b64:
                    decoded = base64.b64decode(raw_b64).decode("utf-8", errors="replace")
                    latest_version = _extract_version(decoded)

        commits_url = f"https://api.github.com/repos/{REPO_OWNER}/{REPO_NAME}/commits?sha={branch}&per_page=5"
        async with session.get(commits_url) as resp:
            if resp.status == 200:
                items = await resp.json()
                if isinstance(items, list) and items:
                    latest_commit = (items[0].get("sha") or "")[:7]
                    for item in items:
                        commit_obj = item.get("commit", {})
                        msg = (commit_obj.get("message") or "").splitlines()[0]
                        date = ((commit_obj.get("author") or {}).get("date") or "")[:10]
                        pending_commits.append({
                            "hash": (item.get("sha") or "")[:7],
                            "subject": msg,
                            "date": date,
                        })

    return latest_version, latest_commit, pending_commits


def _compute_block_reason(
    *,
    self_update_enabled: bool,
    docker: bool,
    git_repo: bool,
    clean: bool,
) -> Optional[str]:
    if docker:
        return "docker"
    if not self_update_enabled:
        return "disabled"
    if not git_repo:
        return "not_git_repo"
    if not clean:
        return "dirty_worktree"
    return None


async def check_for_updates(self_update_enabled: bool) -> Dict[str, Any]:
    """Inspect local vs. remote repository state without modifying files."""
    docker = is_docker()
    git_repo = is_git_repo()
    current_version = settings.app_version
    current_commit: Optional[str] = None
    latest_commit: Optional[str] = None
    latest_version: Optional[str] = None
    branch = DEFAULT_BRANCH
    commits_behind = 0
    pending_commits: List[Dict[str, str]] = []
    working_tree_clean = True
    error_detail: Optional[str] = None

    if git_repo:
        rc, out, _ = await _run_cmd("git", "rev-parse", "--abbrev-ref", "HEAD")
        if rc == 0 and out and out != "HEAD":
            branch = out

        rc, out, _ = await _run_cmd("git", "rev-parse", "--short", "HEAD")
        if rc == 0 and out:
            current_commit = out

        rc, status_out, _ = await _run_cmd("git", "status", "--porcelain")
        working_tree_clean = (rc == 0 and status_out == "")

        rc, _, fetch_err = await _run_cmd("git", "fetch", "--quiet", "origin", branch, timeout=20.0)
        if rc != 0:
            raise UpdateError(f"Could not contact remote repository: {fetch_err or 'git fetch failed'}")

        remote_ref = f"origin/{branch}"
        rc, out, _ = await _run_cmd("git", "rev-parse", "--short", remote_ref)
        if rc == 0 and out:
            latest_commit = out

        rc, count_out, _ = await _run_cmd("git", "rev-list", "--count", f"HEAD..{remote_ref}")
        if rc == 0 and count_out.isdigit():
            commits_behind = int(count_out)

        if commits_behind > 0:
            rc, log_out, _ = await _run_cmd(
                "git", "log", "-n", "10", "--pretty=format:%h|%s|%cs", f"HEAD..{remote_ref}"
            )
            if rc == 0 and log_out:
                for line in log_out.splitlines():
                    parts = line.split("|", 2)
                    if len(parts) == 3:
                        pending_commits.append({"hash": parts[0], "subject": parts[1], "date": parts[2]})

        rc, cfg_out, _ = await _run_cmd("git", "show", f"{remote_ref}:app/config.py")
        if rc == 0 and cfg_out:
            latest_version = _extract_version(cfg_out) or current_version
        else:
            latest_version = current_version
    else:
        try:
            api_ver, api_commit, api_commits = await _check_via_github_api(branch)
            latest_version = api_ver or current_version
            latest_commit = api_commit
            if latest_version != current_version:
                pending_commits = api_commits
        except Exception as exc:
            error_detail = str(exc)
            latest_version = current_version

    update_available = commits_behind > 0 or (
        latest_version is not None and latest_version != current_version
    )
    block_reason = _compute_block_reason(
        self_update_enabled=self_update_enabled,
        docker=docker,
        git_repo=git_repo,
        clean=working_tree_clean,
    )
    can_apply = bool(block_reason is None and commits_behind > 0)

    return {
        "current_version": current_version,
        "latest_version": latest_version or current_version,
        "current_commit": current_commit,
        "latest_commit": latest_commit,
        "branch": branch,
        "commits_behind": commits_behind,
        "update_available": update_available,
        "pending_commits": pending_commits,
        "is_docker": docker,
        "is_git_repo": git_repo,
        "working_tree_clean": working_tree_clean,
        "self_update_enabled": self_update_enabled,
        "can_apply": can_apply,
        "block_reason": block_reason,
        "platform": platform.system(),
        "error": error_detail,
    }


def _spawn_detached_restart_helper(delay_seconds: float = 1.5) -> None:
    """Spawn a detached OS-agnostic Python helper that restarts `run.py` after this process exits."""
    log_path = settings.data_dir / "server.log"
    log_path.parent.mkdir(parents=True, exist_ok=True)
    run_py = BASE_DIR / "run.py"

    helper_code = (
        "import os, subprocess, sys, time; "
        f"time.sleep({float(delay_seconds) + 1.0}); "
        f"log = open({str(log_path)!r}, 'a', encoding='utf-8'); "
        f"subprocess.Popen([sys.executable, {str(run_py)!r}], cwd={str(BASE_DIR)!r}, stdout=log, stderr=log)"
    )

    popen_kwargs: Dict[str, Any] = {
        "cwd": str(BASE_DIR),
        "stdin": subprocess.DEVNULL,
        "stdout": subprocess.DEVNULL,
        "stderr": subprocess.DEVNULL,
    }
    if platform.system().lower() == "windows":
        popen_kwargs["creationflags"] = (
            getattr(subprocess, "DETACHED_PROCESS", 0x00000008)
            | getattr(subprocess, "CREATE_NEW_PROCESS_GROUP", 0x00000200)
        )
    else:
        popen_kwargs["start_new_session"] = True

    subprocess.Popen([sys.executable, "-c", helper_code], **popen_kwargs)


def schedule_restart(delay_seconds: float = 1.5) -> None:
    """Schedule a graceful server restart across Windows, Linux, and macOS."""
    async def _do_restart():
        await asyncio.sleep(delay_seconds)
        logger.info("Restarting Uptime Aurora after self-update...")
        if is_systemd():
            os.kill(os.getpid(), signal.SIGTERM)
            return
        try:
            _spawn_detached_restart_helper(delay_seconds=delay_seconds)
        except Exception as exc:
            logger.error("Failed to spawn detached restart helper: %s", exc, exc_info=True)
        os.kill(os.getpid(), signal.SIGTERM)

    asyncio.create_task(_do_restart())


async def apply_update(self_update_enabled: bool) -> Dict[str, Any]:
    """Pull fast-forward updates, refresh dependencies if needed, and schedule restart."""
    if _update_lock.locked():
        raise UpdateError("An update is already in progress.")

    async with _update_lock:
        docker = is_docker()
        git_repo = is_git_repo()
        if docker:
            raise UpdateError("Self-update is disabled inside Docker. Run: docker compose pull && docker compose up -d")
        if not self_update_enabled:
            raise UpdateError("Self-update is disabled in Settings.")
        if not git_repo:
            raise UpdateError("This installation is not a Git repository.")

        rc, status_out, _ = await _run_cmd("git", "status", "--porcelain")
        if rc != 0 or status_out != "":
            raise UpdateError("Local uncommitted changes detected. Commit or stash them before updating.")

        rc, branch, _ = await _run_cmd("git", "rev-parse", "--abbrev-ref", "HEAD")
        if rc != 0 or not branch or branch == "HEAD":
            branch = DEFAULT_BRANCH

        rc, before_full, _ = await _run_cmd("git", "rev-parse", "HEAD")
        before_short = before_full[:7]

        rc, _, fetch_err = await _run_cmd("git", "fetch", "--quiet", "origin", branch, timeout=20.0)
        if rc != 0:
            raise UpdateError(f"git fetch failed: {fetch_err}")

        rc, pull_out, pull_err = await _run_cmd("git", "pull", "--ff-only", "origin", branch, timeout=60.0)
        if rc != 0:
            raise UpdateError(f"git pull --ff-only failed: {pull_err or pull_out}")

        rc, after_full, _ = await _run_cmd("git", "rev-parse", "HEAD")
        after_short = after_full[:7]

        if before_full == after_full:
            return {
                "success": True,
                "updated": False,
                "previous_commit": before_short,
                "new_commit": after_short,
                "new_version": settings.app_version,
                "requirements_installed": False,
                "restarting": False,
                "message": "Already up to date",
            }

        # Reinstall dependencies only if requirements.txt changed between commits
        requirements_installed = False
        rc, diff_files, _ = await _run_cmd("git", "diff", "--name-only", f"{before_full}..{after_full}")
        changed = set(diff_files.splitlines()) if rc == 0 else set()
        if "requirements.txt" in changed:
            rc, pip_out, pip_err = await _run_cmd(
                sys.executable, "-m", "pip", "install", "-r", "requirements.txt", timeout=180.0
            )
            if rc != 0:
                raise UpdateError(f"Dependency installation failed: {pip_err or pip_out}")
            requirements_installed = True

        new_version = settings.app_version
        try:
            cfg_text = (BASE_DIR / "app" / "config.py").read_text(encoding="utf-8")
            new_version = _extract_version(cfg_text) or new_version
        except OSError:
            pass

        schedule_restart(delay_seconds=1.5)

        return {
            "success": True,
            "updated": True,
            "previous_commit": before_short,
            "new_commit": after_short,
            "new_version": new_version,
            "requirements_installed": requirements_installed,
            "restarting": True,
            "message": f"Updated to v{new_version} ({after_short}). Restarting server...",
        }
