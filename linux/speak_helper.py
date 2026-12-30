#!/usr/bin/env python3
# SPDX-License-Identifier: AGPL-3.0-or-later
# Copyright (C) 2026 Carol and Josh (jhdrummer3).
# Rise and Grin: speaks for the Linux app with the voice chosen for all your apps
# (app_voices.py: Speech Dispatcher, or eSpeak NG). Used when no screen reader
# is running, or when the person chooses it.
# It reads lines on standard input:
#   SAY <rate> <0 or 1 for urgent> <text>   speak a message (urgent stops what is said)
#   READ <id> <rate> <text>                  read a line; prints "DONE <id>" when finished
#   READP <id> <rate> <pitch> <text>         the same, with another pitch (-100 to 100)
#   READER <id> <rate> <text>                your screen reader says the line (on Sona, Linda takes it
#                                            from the agent speech socket); "DONE <id>" about when it is
#                                            said. When no screen reader answers, the computer voice reads it.
#   WAIT                                     just after log-in: waits until the screen reader is up and has said its
#                                            own hello. Prints "READY reader", or "READY voice" if there is none.
#   STOP                                     be quiet
import json
import os
import select
import socket
import subprocess
import sys
import time

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import app_voices  # noqa: E402


def done(ident):
    if ident:
        try:
            sys.stdout.write("DONE " + ident + "\n")
            sys.stdout.flush()
        except OSError:
            pass


def tell_reader(text):
    """Hands TEXT to the running screen reader, as Sona's own programs do. True if it took it."""
    path = os.path.join(os.environ.get("XDG_RUNTIME_DIR", ""), "sona-agent-speech.sock")
    request = json.dumps({"kind": "alert", "text": text, "source": "Rise and Grin", "pids": []})
    try:
        with socket.socket(socket.AF_UNIX, socket.SOCK_STREAM) as reader:
            reader.settimeout(1.5)
            reader.connect(path)
            reader.sendall(request.encode() + b"\n")
            return reader.recv(16) == b"ok\n"
    except OSError:
        return False


def reader_answers():
    """True when the screen reader listens at the agent speech socket. Nothing is said."""
    path = os.path.join(os.environ.get("XDG_RUNTIME_DIR", ""), "sona-agent-speech.sock")
    try:
        with socket.socket(socket.AF_UNIX, socket.SOCK_STREAM) as reader:
            reader.settimeout(1)
            reader.connect(path)
            return True
    except OSError:
        return False


def reader_runs():
    try:
        return subprocess.run(["pgrep", "-f", "-i", "/linda-|orca"], stdout=subprocess.DEVNULL, timeout=3).returncode == 0
    except (OSError, subprocess.SubprocessError):
        return False


class LoginWait:
    """At log-in this app and the screen reader start together. Two voices at once help nobody, so this waits."""
    SETTLE = float(os.environ.get("BP_SETTLE", "4"))  # after the reader is up, so it can say its own first words
    NO_READER = float(os.environ.get("BP_NO_READER", "10"))  # no screen reader is starting by then: the app reads
    LATEST = float(os.environ.get("BP_LATEST", "30"))  # one is running, but takes no messages: the app reads

    def __init__(self):
        self.start = self.next = time.monotonic()
        self.up = None

    def check(self):
        now = time.monotonic()
        if self.up is not None:
            return "reader" if now - self.up >= self.SETTLE else None
        if now < self.next:
            return None
        self.next = now + 1
        if reader_answers():
            self.up = now
        elif now - self.start >= self.LATEST or (now - self.start >= self.NO_READER and not reader_runs()):
            return "voice"
        return None


def main():
    queue, current, current_id = [], None, None
    login = None
    at_reader = []  # (when it should be said by now, id) for lines the screen reader took
    buf = b""
    while True:
        ready, _, _ = select.select([sys.stdin.buffer], [], [], 0.08)
        if ready:
            data = os.read(sys.stdin.fileno(), 65536)
            if not data:
                app_voices.stop_all()
                return
            buf += data
            while b"\n" in buf:
                line, buf = buf.split(b"\n", 1)
                line = line.decode("utf-8", "replace")
                if line == "WAIT":
                    login = LoginWait()
                elif line == "STOP":
                    for _, _, ident, _ in queue:
                        done(ident)
                    for _, ident in at_reader:
                        done(ident)
                    at_reader.clear()
                    queue.clear()
                    app_voices.stop_all()
                    done(current_id)
                    current, current_id = None, None
                elif line.startswith("READER "):
                    parts = line.split(" ", 3)
                    if len(parts) < 4:
                        continue
                    ident, rate, text = parts[1], parts[2], parts[3]
                    rate = int(rate) if rate.isdigit() else 175
                    if tell_reader(text):
                        at_reader.append((time.monotonic() + 0.6 + max(1, len(text.split())) * 60.0 / max(120, rate * 1.3), ident))
                    else:
                        queue.append((text, rate, ident, 0))
                elif line.startswith("SAY ") or line.startswith("READ ") or line.startswith("READP "):
                    pitch = 0
                    if line.startswith("READP "):
                        parts = line.split(" ", 4)
                        if len(parts) < 5:
                            continue
                        ident, rate, urgent, text = parts[1], parts[2], True, parts[4]
                        try:
                            pitch = max(-100, min(100, int(parts[3])))
                        except ValueError:
                            pitch = 0
                    else:
                        parts = line.split(" ", 3)
                        if len(parts) < 4:
                            continue
                        if parts[0] == "SAY":
                            rate, urgent, text, ident = parts[1], parts[2] == "1", parts[3], None
                        else:
                            ident, rate, urgent, text = parts[1], parts[2], True, parts[3]
                    rate = int(rate) if rate.isdigit() else 175
                    if urgent:
                        for _, _, old, _ in queue:
                            done(old)
                        queue.clear()
                        app_voices.stop_all()
                        done(current_id)
                        current, current_id = None, None
                    queue.append((text, rate, ident, pitch))
        answer = login.check() if login else None
        if answer:
            login = None
            sys.stdout.write("READY " + answer + "\n")
            sys.stdout.flush()
        now = time.monotonic()
        for item in [x for x in at_reader if x[0] <= now]:
            at_reader.remove(item)
            done(item[1])
        if current is not None and current.poll() is not None:
            done(current_id)
            current, current_id = None, None
        if queue and current is None:
            text, rate, ident, pitch = queue.pop(0)
            try:
                current, current_id = app_voices.start(text, rate, pitch=pitch), ident
            except OSError:
                done(ident)
                current, current_id = None, None


if __name__ == "__main__":
    main()
