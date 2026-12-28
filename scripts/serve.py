"""Run the private agent and the public web server in one container."""
import signal
import subprocess
import sys
import time


def shutdown(*_):
    raise SystemExit(0)


signal.signal(signal.SIGTERM, shutdown)
children = []
try:
    children.append(subprocess.Popen([sys.executable, 'agent-service/api.py']))
    children.append(subprocess.Popen(['node', 'server/server.js']))
    while all(child.poll() is None for child in children):
        time.sleep(1)
    raise SystemExit(1)
finally:
    for child in children:
        child.terminate()
    for child in children:
        try:
            child.wait(timeout=5)
        except subprocess.TimeoutExpired:
            child.kill()
            child.wait()
