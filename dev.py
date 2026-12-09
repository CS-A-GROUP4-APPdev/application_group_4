"""Run the whole Gabay app with one command: database, backend, frontend, and phone access.

Usage (from the repo root):
    python dev.py            # everything, reachable from your phone on the same Wi-Fi
    python dev.py --local    # this PC only (use this on public or school Wi-Fi)

What it does for you:
  1. Checks Django is installed, and runs `npm install` on the first run.
  2. Uses PostgreSQL if it is running; otherwise falls back to SQLite automatically.
     (Set DB_ENGINE yourself to force one, e.g. DB_ENGINE=sqlite or DB_ENGINE=postgres.)
  3. Applies migrations and loads the demo accounts (password gabay123).
  4. Finds this PC's Wi-Fi address and allows it in Django, so no manual setup is needed.
  5. Starts the backend and the frontend and prints the links to open.
Press Ctrl+C once to stop both.
"""
import os
import signal
import socket
import subprocess
import sys
import time
from pathlib import Path

ROOT = Path(__file__).resolve().parent
FRONTEND = ROOT / "gabay" / "views" / "frontend"
IS_WINDOWS = sys.platform.startswith("win")
LOCAL_ONLY = "--local" in sys.argv[1:]
FRONTEND_PORT = 5173


def project_python():
    """Use the project's own venv if it exists, otherwise the Python running this script."""
    for name in ("venv", ".venv"):
        exe = ROOT / name / ("Scripts/python.exe" if IS_WINDOWS else "bin/python")
        if exe.exists():
            return str(exe)
    return sys.executable


def has_django(python):
    return subprocess.call([python, "-c", "import django, rest_framework"],
                           stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL) == 0


def lan_addresses():
    """This PC's private network addresses (what a phone on the same Wi-Fi would use)."""
    found = []
    try:
        # Connecting a UDP socket sends nothing; it only makes the OS pick the outgoing interface.
        with socket.socket(socket.AF_INET, socket.SOCK_DGRAM) as s:
            s.connect(("10.255.255.255", 1))
            found.append(s.getsockname()[0])
    except OSError:
        pass
    try:
        found += socket.gethostbyname_ex(socket.gethostname())[2]
    except OSError:
        pass
    seen = []
    for ip in found:
        if ip and not ip.startswith(("127.", "169.254.")) and ip not in seen:
            seen.append(ip)
    return seen


def postgres_is_up():
    host = os.environ.get("DB_HOST", "127.0.0.1")
    port = int(os.environ.get("DB_PORT", "5432"))
    try:
        with socket.create_connection((host, port), timeout=1):
            return True
    except OSError:
        return False


def run_manage(python, env, *args):
    return subprocess.call([python, "manage.py", *args], cwd=ROOT, env=env) == 0


def main():
    python = project_python()
    if not has_django(python):
        sys.exit(
            "Django is not installed for this Python:\n  " + python + "\n\n"
            "Set it up once from the repo root:\n"
            "  python -m venv venv\n"
            "  venv\\Scripts\\activate        (macOS/Linux: source venv/bin/activate)\n"
            "  pip install -r requirements.txt\n"
            "Then run:  python dev.py"
        )
    print("Using Python:", python)

    if not (FRONTEND / "node_modules").exists():
        print("First run: installing frontend packages (npm install)...")
        if subprocess.call("npm install", cwd=FRONTEND, shell=True) != 0:
            sys.exit("npm install failed. Is Node.js installed?")

    env = os.environ.copy()

    # Database: honour an explicit choice, otherwise PostgreSQL if it is up, else SQLite.
    if "DB_ENGINE" not in env:
        if postgres_is_up():
            env["DB_ENGINE"] = "postgres"
        else:
            env["DB_ENGINE"] = "sqlite"
            print("PostgreSQL is not running, so using SQLite for development.")
    print("Database:", env["DB_ENGINE"])

    # Network: let Django accept requests addressed to this PC's Wi-Fi address.
    ips = [] if LOCAL_ONLY else lan_addresses()
    if "DJANGO_ALLOWED_HOSTS" not in env:
        hosts = ["localhost", "127.0.0.1"] + ips
        env["DJANGO_ALLOWED_HOSTS"] = ",".join(hosts)

    print("Preparing the database...")
    if not run_manage(python, env, "migrate", "--noinput"):
        sys.exit("Migration failed. If you wanted PostgreSQL, check it is running and the DB_* settings.")
    run_manage(python, env, "seed_demo")  # safe to run repeatedly

    print("\nGabay is starting. Open one of these:")
    print(f"  This PC : http://localhost:{FRONTEND_PORT}")
    for ip in ips:
        print(f"  Phone   : http://{ip}:{FRONTEND_PORT}   (same Wi-Fi as this PC)")
    if LOCAL_ONLY:
        print("  (--local: this PC only, phone access is off)")
    elif not ips:
        print("  (No Wi-Fi/network address found, so phone access is not available.)")
    print("Login: nanay / gabay123 (parent).  Press Ctrl+C to stop both.\n")

    # On macOS/Linux each server gets its own process group so Ctrl+C can stop npm's child too.
    group = {} if IS_WINDOWS else {"start_new_session": True}
    # The backend only listens on this PC: the frontend forwards /api to it, so the phone needs port 5173 only.
    backend = subprocess.Popen([python, "manage.py", "runserver", "127.0.0.1:8000"], cwd=ROOT, env=env, **group)
    frontend_cmd = "npm run dev" if LOCAL_ONLY else "npm run dev -- --host"
    frontend = subprocess.Popen(frontend_cmd, cwd=FRONTEND, shell=True, env=env, **group)
    procs = [backend, frontend]

    def stop_now(*_):
        raise KeyboardInterrupt

    # Treat a normal "terminate" signal like Ctrl+C so both servers always get stopped.
    signal.signal(signal.SIGTERM, stop_now)

    try:
        while all(p.poll() is None for p in procs):
            time.sleep(0.5)
        print("\nOne of the servers stopped. Shutting down the other.")
    except KeyboardInterrupt:
        print("\nStopping...")
    finally:
        for p in procs:
            if p.poll() is None:
                if IS_WINDOWS:
                    # npm runs through a shell on Windows, so end the whole process tree.
                    subprocess.call(["taskkill", "/F", "/T", "/PID", str(p.pid)],
                                    stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
                else:
                    os.killpg(os.getpgid(p.pid), signal.SIGTERM)


if __name__ == "__main__":
    main()
