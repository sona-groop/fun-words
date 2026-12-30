#!/usr/bin/env bash
# SPDX-License-Identifier: AGPL-3.0-or-later
# Rise and Grin. Copyright (C) 2026 Carol and Josh (jhdrummer3).
# Runs the real RiseAndGrin-Setup.exe under Wine, in a private Wine folder on a hidden screen without sound, and
# checks the list of programs that Windows starts at log-in: after installing, after switching it off and updating,
# and after removing the app.
#   nix-shell -p xvfb --run 'bash tests/windows-installer-test.sh [SETUP.EXE]'      (needs wine)
set -euo pipefail
echo 900 > /proc/self/oom_score_adj 2>/dev/null || true
cd "$(dirname "$0")/.."; SETUP=$(realpath "${1:-windows/build/RiseAndGrin-Setup.exe}")
T=$(mktemp -d /tmp/rg-wi.XXXXXX)
export HOME="$T/home" XDG_RUNTIME_DIR="$T/run" WINEPREFIX="$T/home/wine" WINEDEBUG=-all WINEDLLOVERRIDES="winepulse.drv=d;winealsa.drv=d;wineoss.drv=d;mscoree=;mshtml=;winemenubuilder.exe=d"
unset WAYLAND_DISPLAY DBUS_SESSION_BUS_ADDRESS PULSE_SERVER PIPEWIRE_REMOTE XDG_CONFIG_HOME XDG_DATA_HOME
mkdir -p "$HOME" "$T/run"; chmod 700 "$T/run"
trap 'wineserver -k 2>/dev/null || true; kill ${XPID:-} 2>/dev/null || true; rm -rf "$T"' EXIT   # wineserver -k: only this private Wine folder
exec 3>"$T/displayno"; Xvfb -displayfd 3 -screen 0 1280x1024x24 -nolisten tcp >/dev/null 2>&1 & XPID=$!
for _ in $(seq 50); do [ -s "$T/displayno" ] && break; sleep 0.1; done
export DISPLAY=":$(cat "$T/displayno")"; { [ "$DISPLAY" != ":" ] && [ "$DISPLAY" != ":0" ]; } || { echo "Refusing to use the real display"; exit 1; }
RUN='HKCU\Software\Microsoft\Windows\CurrentVersion\Run'
now() { wine reg query "$RUN" /v RiseAndGrin 2>/dev/null | tr -d '\r' | grep RiseAndGrin || true; }
fail() { echo "NOT OK: $*"; exit 1; }
wineboot -i >/dev/null 2>&1
wine "$SETUP" /S >/dev/null 2>&1; EXE=$(find "$WINEPREFIX/drive_c" -name RiseAndGrin.exe | head -1); [ -n "$EXE" ] || fail "not installed"
now | grep -q 'RiseAndGrin.exe" --login' || fail "it does not start at log-in: $(now)"; echo "installed, starts at log-in: $(now)"
wine reg delete "$RUN" /v RiseAndGrin /f >/dev/null 2>&1; wine "$SETUP" /S >/dev/null 2>&1; [ -z "$(now)" ] || fail "an update switched it on again"; echo "switched off, then updated: stays off"
if [ -n "${RUN_APP:-}" ]; then BP_TEST=1 BP_SELFTEST=1 BP_RESULT="Z:$T/result" timeout 60 wine "$EXE" --no-sandbox --disable-gpu --login >"$T/out" 2>&1 || true; cat "$T/result" 2>/dev/null || { echo "The program itself gave no result under Wine:"; tail -3 "$T/out"; }; fi
U=$(find "$WINEPREFIX/drive_c" -name Uninstall.exe | head -1); wine "$U" /S >/dev/null 2>&1; for _ in $(seq 20); do [ -e "$EXE" ] || break; sleep 0.5; done
[ ! -e "$EXE" ] && [ -z "$(now)" ] || fail "something is left after removing it"; echo "removed, and nothing starts any more"
echo "WINDOWS INSTALLER OK"
