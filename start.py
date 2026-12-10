"""One-command launcher for Windows, macOS and Linux.

    Windows:  double-click start.bat   (or: py start.py)
    macOS:    double-click start.command (or: python3 start.py)

First run: creates .venv, installs requirements, asks for the OpenRouter key, then opens the app.
Later runs skip straight to the app (and reinstall only if requirements.txt changed).
Uses only the standard library so it runs before anything is installed.
"""
import hashlib
import os
import socket
import subprocess
import sys
import threading
import time
import webbrowser
from pathlib import Path

ROOT = Path(__file__).resolve().parent
VENV = ROOT / ".venv"
WINDOWS = os.name == "nt"
VENV_PY = VENV / ("Scripts/python.exe" if WINDOWS else "bin/python")
REQS = ROOT / "requirements.txt"
STAMP = VENV / ".requirements.sha256"
ENV_FILE = ROOT / ".env"
ENV_EXAMPLE = ROOT / ".env.example"
KEY_NAME = "OPENROUTER_API_KEY"
KEY_PLACEHOLDER = "YOUR_OPENROUTER_API_KEY_HERE"


def say(msg: str) -> None:
    print(f"\n==> {msg}", flush=True)


def fail(msg: str) -> None:
    print(f"\nERROR: {msg}", file=sys.stderr, flush=True)
    if WINDOWS or not sys.stdin.isatty():
        input("\nPress Enter to close this window...")
    sys.exit(1)


def run(cmd: list) -> None:
    if subprocess.call(cmd, cwd=ROOT) != 0:
        fail("This command failed: " + " ".join(str(c) for c in cmd))


def check_python() -> None:
    if sys.version_info < (3, 9):  # noqa: UP036 - the launcher must explain an old Python, not crash
        fail(f"Python 3.9 or newer is needed; this is {sys.version.split()[0]}.\n"
             "Install the latest Python from https://www.python.org/downloads/ "
             "(on Windows, tick 'Add python.exe to PATH' in the installer) and try again.")


def ensure_venv() -> None:
    if VENV_PY.exists():
        return
    say("Creating a private Python environment in .venv (first run only)")
    run([sys.executable, "-m", "venv", str(VENV)])


def ensure_requirements() -> None:
    digest = hashlib.sha256(REQS.read_bytes()).hexdigest()
    if STAMP.exists() and STAMP.read_text(encoding="utf-8").strip() == digest:
        return
    say("Installing packages (first run takes a few minutes)")
    run([str(VENV_PY), "-m", "pip", "install", "--disable-pip-version-check", "--upgrade", "pip"])
    run([str(VENV_PY), "-m", "pip", "install", "--disable-pip-version-check", "-r", str(REQS)])
    STAMP.write_text(digest, encoding="utf-8")


def current_key() -> str:
    if not ENV_FILE.exists():
        return ""
    for line in ENV_FILE.read_text(encoding="utf-8").splitlines():
        if line.strip().startswith(KEY_NAME + "="):
            value = line.split("=", 1)[1].strip().strip('"').strip("'")
            return "" if value == KEY_PLACEHOLDER else value
    return ""


def ensure_env() -> None:
    if current_key():
        return
    if not ENV_FILE.exists():
        template = ENV_EXAMPLE.read_text(encoding="utf-8") if ENV_EXAMPLE.exists() else f"{KEY_NAME}=\n"
        ENV_FILE.write_text(template, encoding="utf-8")
    if not sys.stdin.isatty():
        return
    say("OpenRouter API key")
    print("Paste your key and press Enter (get one at https://openrouter.ai/keys).\n"
          "Or just press Enter to skip: the app still opens, but can't read documents until a key is set.")
    key = input("Key: ").strip()
    if not key:
        return
    lines = ENV_FILE.read_text(encoding="utf-8").splitlines()
    replaced = False
    for i, line in enumerate(lines):
        if line.strip().startswith(KEY_NAME + "="):
            lines[i], replaced = f"{KEY_NAME}={key}", True
    if not replaced:
        lines.insert(0, f"{KEY_NAME}={key}")
    ENV_FILE.write_text("\n".join(lines) + "\n", encoding="utf-8")
    print("Saved to .env (this file stays on your computer and is not shared).")


def free_port(start: int = 8501) -> int:
    for port in range(start, start + 50):
        with socket.socket() as s:
            if s.connect_ex(("127.0.0.1", port)) != 0:
                return port
    return start


def open_browser_when_ready(url: str, port: int) -> None:
    for _ in range(240):
        with socket.socket() as s:
            if s.connect_ex(("127.0.0.1", port)) == 0:
                webbrowser.open(url)
                return
        time.sleep(0.5)


def launch() -> None:
    port = free_port()
    url = f"http://localhost:{port}"
    say(f"Starting the app at {url} (your browser opens by itself). Close this window to stop it.")
    # headless skips Streamlit's first-run email prompt; the browser is opened here instead.
    threading.Thread(target=open_browser_when_ready, args=(url, port), daemon=True).start()
    try:
        subprocess.call([str(VENV_PY), "-m", "streamlit", "run", str(ROOT / "esg_agent.py"),
                         "--server.headless", "true", "--server.port", str(port),
                         "--browser.gatherUsageStats", "false"], cwd=ROOT)
    except KeyboardInterrupt:
        pass


if __name__ == "__main__":
    check_python()
    ensure_venv()
    ensure_requirements()
    ensure_env()
    launch()
