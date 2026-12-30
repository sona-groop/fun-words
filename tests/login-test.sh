#!/usr/bin/env bash
# SPDX-License-Identifier: AGPL-3.0-or-later
# Fun Words. Copyright (C) 2026 Carol and Josh (jhdrummer3).
# What happens at log-in on Linux: installs the app into private homes, and lets a real autostart program (dex)
# start what is set to start, on a hidden screen. The screen reader and every voice are stand-ins that only write
# down what they are told, so nothing is heard, and the real desktop is not touched. XDG_CONFIG_DIRS is empty, or
# the computer's own startup programs would be started here too, and stay.
#   nix-shell -p gjs gtk3 xvfb dbus gobject-introspection python3 dex procps --run 'bash tests/login-test.sh'
set -euo pipefail
echo 900 > /proc/self/oom_score_adj 2>/dev/null || true
cd "$(dirname "$0")/.."; SRC=$PWD
T=$(mktemp -d /tmp/rg-in.XXXXXX); trap 'kill ${XPID:-} 2>/dev/null || true; rm -rf "$T"' EXIT
exec 3>"$T/displayno"; Xvfb -displayfd 3 -screen 0 1280x1024x24 -nolisten tcp >/dev/null 2>&1 & XPID=$!
for _ in $(seq 50); do [ -s "$T/displayno" ] && break; sleep 0.1; done
D=":$(cat "$T/displayno")"; { [ "$D" != ":" ] && [ "$D" != ":0" ]; } || { echo "Refusing to use the real display"; exit 1; }
mkdir "$T/bin"
for v in espeak-ng espeak; do printf '#!/bin/sh\ncat >> "$HOME/voice"; echo >> "$HOME/voice"\n' > "$T/bin/$v"; done
printf '#!/bin/sh\necho "spd-say $*" >> "$HOME/voice"\n' > "$T/bin/spd-say"
printf '#!/bin/sh\n[ -e "$HOME/reader-runs" ] && { echo 1; exit 0; }; echo 0; exit 1\n' > "$T/bin/pgrep"   # never looks at the real programs
chmod +x "$T/bin"/*
cat > "$T/reader.py" <<'PY'
import os, socket, sys, time
time.sleep(float(sys.argv[1])); s = socket.socket(socket.AF_UNIX); s.bind(os.environ["XDG_RUNTIME_DIR"] + "/sona-agent-speech.sock"); s.listen(8)
while True:
    c, _ = s.accept(); d = c.makefile("rb").readline()
    if d: open(os.environ["HOME"] + "/reader", "ab").write(d); c.sendall(b"ok\n")
    c.close()
PY
cat > "$T/one.sh" <<'ONE'
#!/bin/sh
# In its own D-Bus session: installs, logs in, waits, closes what it started.
[ "$(command -v espeak-ng)" = "$STANDINS/espeak-ng" ] || { echo "the stand-in voice is not used"; exit 1; }
# Two of them had version 1.0.0, which was called Rise and Grin: one with the start at log-in on, one with it off.
O=$HOME/.config/rise-and-grin
case $CASE in voice|oldoff) mkdir -p "$O" "$HOME/.config/autostart"; echo yes > "$O/start-was-set"; echo '{"S":{"name":"Josh","count":"all"}}' > "$O/save.json" ;; esac
[ "$CASE" != voice ] || printf '[Desktop Entry]\nType=Application\nName=old\nExec=touch %s/old-started\n' "$HOME" > "$HOME/.config/autostart/org.sona.RiseAndGrin.desktop"
BP_NO_NIX=1 bash "$SRC/scripts/build-linux.sh" > "$HOME/install" 2>&1 || { cat "$HOME/install"; exit 1; }
case $CASE in
  some) touch "$HOME/reader-runs"; python3 "$STANDINS/../reader.py" 1 & READER=$!; mkdir -p "$HOME/.config/fun-words"; echo '{"skipped":true,"S":{"count":"all","hear_hello":false,"hear_greeting":false,"hear_saying":false,"hear_quote":false}}' > "$HOME/.config/fun-words/save.json" ;;
  one|new|two) mkdir -p "$HOME/.config/fun-words"; touch "$HOME/reader-runs"; python3 "$STANDINS/../reader.py" 1 & READER=$!
    [ "$CASE" != one ] || echo '{"S":{"name":"Ann"}}' > "$HOME/.config/fun-words/save.json"
    [ "$CASE" != two ] || echo '{"S":{"name":"Josh"},"others":[{"S":{"name":"Carol"}}]}' > "$HOME/.config/fun-words/save.json" ;;
  reader) mkdir -p "$HOME/.config/fun-words"; echo '{"skipped":true,"S":{"count":"all"}}' > "$HOME/.config/fun-words/save.json"; touch "$HOME/reader-runs"; python3 "$STANDINS/../reader.py" 3 & READER=$! ;;
  quiet) mkdir -p "$HOME/.config/fun-words"; echo '{"S":{"login":"off"}}' > "$HOME/.config/fun-words/save.json" ;;
  off) "$HOME/.local/bin/fun-words" --set-start off; BP_NO_NIX=1 bash "$SRC/scripts/build-linux.sh" > "$HOME/install" 2>&1 ;;   # an update after that
esac
dex -a -e MATE > "$HOME/log" 2>&1 &
for i in $(seq 40); do sleep 0.5; [ "$CASE" = voice ] && [ "$(wc -l < "$HOME/voice" 2>/dev/null || echo 0)" -ge 7 ] && break; [ -s "$HOME/reader" ] && { sleep 2; break; }; { [ "$CASE" = off ] || [ "$CASE" = oldoff ] || [ "$CASE" = quiet ]; } && [ "$i" -ge 14 ] && break; done
gdbus call --session --dest org.freedesktop.DBus --object-path /org/freedesktop/DBus --method org.freedesktop.DBus.NameHasOwner org.sona.FunWords > "$HOME/runs"
P=$(gdbus call --session --dest org.freedesktop.DBus --object-path /org/freedesktop/DBus --method org.freedesktop.DBus.GetConnectionUnixProcessID org.sona.FunWords 2>/dev/null | tr -dc '0-9 ' | awk '{print $NF}')
[ -n "$P" ] && kill "$P"; [ -n "${READER:-}" ] && kill "$READER"; true
ONE
chmod +x "$T/one.sh"
PIDS=()
for c in reader voice quiet off oldoff some one new two; do
  H="$T/$c"; mkdir -p "$H/home" "$H/run"; chmod 700 "$H/run"
  env -i PATH="$T/bin:$PATH" GI_TYPELIB_PATH="${GI_TYPELIB_PATH:-}" XDG_DATA_DIRS="${XDG_DATA_DIRS:-}" LANG=C.UTF-8 HOME="$H/home" XDG_RUNTIME_DIR="$H/run" XDG_CONFIG_HOME="$H/home/.config" XDG_CONFIG_DIRS="$T/none" \
    DISPLAY="$D" NO_AT_BRIDGE=1 SRC="$SRC" STANDINS="$T/bin" CASE=$c BP_SETTLE=2 BP_NO_READER=2 timeout 60 dbus-run-session -- "$T/one.sh" & PIDS+=($!)
done
for p in "${PIDS[@]}"; do wait "$p" || { echo "NOT OK: a log-in did not finish"; exit 1; }; done
sleep 1; LEFT=0; for d in /proc/[0-9]*; do [ -O "$d" ] && tr '\0' '\n' 2>/dev/null < "$d/environ" | grep -q "^HOME=$T/" && LEFT=$((LEFT + 1)); done 2>/dev/null
[ "$LEFT" = 0 ] || { echo "NOT OK: $LEFT programs of this test are still running"; exit 1; }
python3 - "$T" <<'PY'
import json, os, re, sys
T = sys.argv[1]; bad = []
def text(c, f):
    try: return open(f"{T}/{c}/home/{f}", encoding="utf-8").read()
    except OSError: return ""
def must(ok, what):
    print(("ok      " if ok else "NOT OK  ") + what); ok or bad.append(what)
ORDER = r"Good (morning|afternoon|evening)(, Josh)?\. It's .+Funny saying: .+Quote: .+ That's from .+Bible verse of the day: .+ verses? \d.+Joke: .+"
r = [json.loads(l) for l in text("reader", "reader").splitlines()]
must(len(r) == 1 and re.fullmatch(ORDER, r[0]["text"], re.S), "with a screen reader that starts late: it gets everything, once, in one piece"); must(text("reader", "voice") == "", "and the app's own voice stays silent")
if r: print("        " + r[0]["text"])
v = [l for l in text("voice", "voice").splitlines() if l.strip()]
must(len(v) >= 7 and re.fullmatch(ORDER, " ".join(v), re.S), f"without a screen reader: the computer's voice reads all of it ({len(v)} lines)")
must("true" in text("quiet", "runs") and text("quiet", "voice") == "", "with reading at log-in switched off: the window opens and nothing is said")
must("false" in text("off", "runs") and not os.path.exists(f"{T}/off/home/.config/autostart/org.sona.FunWords.desktop"), "switched off in the settings: it does not start, not even after an update")
must(", Josh." in text("voice", "voice") and not os.path.exists(f"{T}/voice/home/old-started") and not os.path.exists(f"{T}/voice/home/.config/rise-and-grin"), "coming from Rise and Grin: the old one is gone, and the name moved along")
must("false" in text("oldoff", "runs"), "coming from Rise and Grin with the start switched off: it stays off")
some = [json.loads(l)["text"] for l in text("some", "reader").splitlines()]
must(len(some) == 1 and re.fullmatch(r"Bible verse of the day: .+ Joke: .+", some[0], re.S) and "Quote:" not in some[0], "with only the verse and the joke checked: only those two are read")
one = [json.loads(l)["text"] for l in text("one", "reader").splitlines()]
must(len(one) == 1 and re.match(r"Good \w+, Ann\. ", one[0]) and not re.search("Funny saying:|Quote:|Bible verse|Joke:", one[0]) and json.loads(text("one", ".config/fun-words/save.json"))["turn"]["last"] == "greeting", "all checked, one a day: the hello and one of them, and whose turn it was is kept")
first = [json.loads(l)["text"] for l in text("new", "reader").splitlines()]
must(len(first) == 1 and re.fullmatch(r"Good \w+\. It's .+ What is your name\? .+", first[0]), "the very first time: it says hello and asks for the name")
two = [json.loads(l)["text"] for l in text("two", "reader").splitlines()]
must(len(two) == 1 and re.fullmatch(r"Good \w+\. It's .+ Who is here\? Press a number\. 1, Carol\. 2, Josh\. N, somebody new\.", two[0]), "two people: it says hello and asks who is here")
for c in ("reader", "voice", "quiet", "some", "one", "new", "two"): must("true" in text(c, "runs") and "JS ERROR" not in text(c, "log"), c + ": the log-in started it, without errors")
print("LOGIN " + ("OK" if not bad else "NOT OK")); sys.exit(1 if bad else 0)
PY
