"""Launch the optional visual terminal client; the Aurora server must already be running."""

import argparse
import asyncio
import os
import sys


def main():
    parser = argparse.ArgumentParser(
        description="Uptime Aurora: consola visual de solo lectura."
    )
    parser.add_argument(
        "--url",
        default=os.getenv("AURORA_URL", "http://127.0.0.1:3001"),
        help="URL del servidor Aurora (predeterminada: http://127.0.0.1:3001)",
    )
    parser.add_argument(
        "--refresh",
        type=int,
        default=10,
        metavar="SEGUNDOS",
        help="Intervalo de lectura de 3 a 300 segundos (predeterminado: 10)",
    )
    args = parser.parse_args()
    if not 3 <= args.refresh <= 300:
        parser.error("--refresh debe estar entre 3 y 300 segundos")
    try:
        from aurora_console.ui import AuroraConsole
    except ModuleNotFoundError as error:
        if error.name and error.name.split(".")[0] in {"textual", "httpx", "rich"}:
            parser.exit(
                1,
                "Instala la consola con: python -m pip install -r requirements-console.txt\n",
            )
        raise
    try:
        app = AuroraConsole(args.url, args.refresh)
    except ValueError as error:
        parser.error(str(error))
    if not sys.stdin.isatty() or not sys.stdout.isatty():
        parser.exit(
            1,
            "Abre esta consola en una terminal interactiva (PowerShell, Windows Terminal o Bash).\n",
        )

    async def run():
        try:
            await app.run_async()
        finally:
            await app.api.close()

    try:
        asyncio.run(run())
    except KeyboardInterrupt:
        pass


if __name__ == "__main__":
    main()
