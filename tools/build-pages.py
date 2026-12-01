"""Package only the public landing and sharing image for GitHub Pages."""
import argparse
from pathlib import Path
import shutil
from urllib.parse import urlsplit

ROOT = Path(__file__).resolve().parent.parent


def build(base_url: str, output: Path) -> None:
    base_url = base_url.rstrip("/")
    parsed = urlsplit(base_url)
    if parsed.scheme != "https" or not parsed.netloc or parsed.query or parsed.fragment:
        raise ValueError("Expected an absolute HTTPS base URL without query or fragment")
    page = (ROOT / "landingpage/uptimeaurora.html").read_text(encoding="utf-8")
    replacements = {
        "https://aurorasi.com/uptimeaurora.html": base_url + "/",
        "https://aurorasi.com/uptimeaurora-social.png": base_url + "/uptimeaurora-social.png",
    }
    for original, replacement in replacements.items():
        if original not in page:
            raise ValueError(f"Missing expected public URL: {original}")
        page = page.replace(original, replacement)
    output.mkdir(parents=True, exist_ok=True)
    for filename in ("index.html", "uptimeaurora.html"):
        (output / filename).write_text(page, encoding="utf-8")
    shutil.copyfile(ROOT / "docs/assets/uptimeaurora-social.png", output / "uptimeaurora-social.png")
    (output / ".nojekyll").touch()
    print(f"Landing prepared for {base_url}/")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--base-url", required=True)
    parser.add_argument("--output", type=Path, default=ROOT / "_site")
    args = parser.parse_args()
    build(args.base_url, args.output)
