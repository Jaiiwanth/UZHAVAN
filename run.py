#!/usr/bin/env python3
"""Launcher for the UZHAVAR OS Next.js web application."""

import argparse
import os
import secrets
import shutil
import signal
import subprocess
import sys
import threading
import time
import urllib.request
import webbrowser
from pathlib import Path

ROOT_DIR = Path(__file__).resolve().parent


def ensure_prerequisites() -> None:
    for tool in ("node", "npm"):
        if shutil.which(tool) is None:
            print(f"Error: '{tool}' is not installed or not in PATH.", file=sys.stderr)
            sys.exit(1)

    if not (ROOT_DIR / "node_modules").exists():
        print("Installing npm dependencies...")
        subprocess.run(["npm", "install"], cwd=ROOT_DIR, check=True)

    env_local = ROOT_DIR / ".env.local"
    if not env_local.exists():
        session_secret = secrets.token_hex(32)
        env_local.write_text(
            f"SESSION_SECRET={session_secret}\n"
            f"NEXT_PUBLIC_SITE_URL=http://localhost:3000\n",
            encoding="utf-8",
        )
        print("Created .env.local with a generated SESSION_SECRET.")


def open_browser_when_ready(url: str, stop_event: threading.Event) -> None:
    deadline = time.time() + 45
    while time.time() < deadline and not stop_event.is_set():
        try:
            with urllib.request.urlopen(url, timeout=1.5) as resp:
                if resp.status < 500:
                    print(f"\nUZHAVAR OS is live at {url}")
                    webbrowser.open(url)
                    return
        except Exception:
            time.sleep(0.5)


def main() -> int:
    parser = argparse.ArgumentParser(description="Run the UZHAVAR OS web app.")
    parser.add_argument("--port", type=int, default=3000, help="Port to serve on (default: 3000)")
    parser.add_argument("--prod", action="store_true", help="Run production build via next start")
    parser.add_argument("--no-open", action="store_true", help="Do not open browser automatically")
    args = parser.parse_args()

    ensure_prerequisites()

    if args.prod and not (ROOT_DIR / ".next").exists():
        print("Building production bundle...")
        subprocess.run(["npm", "run", "build"], cwd=ROOT_DIR, check=True)

    npm_cmd = ["npm", "run", "start" if args.prod else "dev", "--", "--port", str(args.port)]
    url = f"http://localhost:{args.port}"
    print(f"Starting UZHAVAR OS ({'production' if args.prod else 'development'}) on {url}...")

    stop_event = threading.Event()
    proc = subprocess.Popen(npm_cmd, cwd=ROOT_DIR)

    if not args.no_open:
        threading.Thread(
            target=open_browser_when_ready,
            args=(url, stop_event),
            daemon=True,
        ).start()

    def handle_signal(_signum: int, _frame: object) -> None:
        stop_event.set()
        if proc.poll() is None:
            proc.terminate()

    signal.signal(signal.SIGINT, handle_signal)
    signal.signal(signal.SIGTERM, handle_signal)

    try:
        return proc.wait()
    finally:
        stop_event.set()
        if proc.poll() is None:
            proc.terminate()
            try:
                proc.wait(timeout=5)
            except subprocess.TimeoutExpired:
                proc.kill()


if __name__ == "__main__":
    sys.exit(main())
