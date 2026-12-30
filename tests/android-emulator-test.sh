#!/usr/bin/env bash
# SPDX-License-Identifier: AGPL-3.0-or-later
# Fun Words. Copyright (C) 2026 Carol and Josh (jhdrummer3).
# Tries mobile/android/build/FunWords.apk on a hidden Android emulator: no window, no sound, its own home and adb port.
# It counts what the phone's voice is asked to say: with the first settings, only the hello and one more; and the
# settings page has its boxes and lists. Needs the emulator, an Android 34 image and adb in /nix/store.
set -uo pipefail
echo 900 > /proc/self/oom_score_adj 2>/dev/null
cd "$(dirname "$0")/.."; unset DISPLAY WAYLAND_DISPLAY PULSE_SERVER DBUS_SESSION_BUS_ADDRESS
find1() { for d in $1; do [ -d "$d" ] && { echo "$d"; return; }; done; }
EMU=$(find1 '/nix/store/*-android-sdk-emulator-*[0-9]'); IMG=$(find1 '/nix/store/*system-image-34-google_apis-x86_64*/libexec/android-sdk/system-images/android-34'); PT=$(find1 '/nix/store/*-android-sdk-platform-tools-*[0-9]')
[ -n "$EMU" ] && [ -n "$IMG" ] && [ -n "$PT" ] || { echo "The emulator is not on this computer."; exit 1; }
ADB=$(find "$PT/" -name adb \( -type f -o -type l \) | head -1)
T=$(mktemp -d /tmp/fw-emu.XXXXXX); export HOME=$T XDG_RUNTIME_DIR=$T/run ANDROID_USER_HOME=$T/.android ANDROID_AVD_HOME=$T/avd ANDROID_ADB_SERVER_PORT=5099 ANDROID_SDK_ROOT=$T/sdk ANDROID_HOME=$T/sdk
mkdir -p "$T/run" "$T/.android" "$T/avd/t.avd" "$T/sdk/system-images" "$T/sdk/platforms"; chmod 700 "$T/run"
ln -s "$IMG" "$T/sdk/system-images/android-34"; ln -s "$EMU/libexec/android-sdk/emulator" "$T/sdk/emulator"; ln -s "$(dirname "$(readlink -f "$ADB")")" "$T/sdk/platform-tools"
printf 'avd.ini.encoding=UTF-8\npath=%s/avd/t.avd\ntarget=android-34\n' "$T" > "$T/avd/t.ini"
printf 'AvdId=t\nabi.type=x86_64\nhw.cpu.arch=x86_64\nhw.cpu.ncore=2\nhw.lcd.width=720\nhw.lcd.height=1280\nhw.lcd.density=280\nhw.ramSize=2048\ndisk.dataPartition.size=2G\nimage.sysdir.1=system-images/android-34/google_apis/x86_64/\ntag.id=google_apis\nhw.audioInput=no\nhw.audioOutput=no\n' > "$T/avd/t.avd/config.ini"
"$EMU/bin/emulator" -avd t -no-window -no-audio -no-boot-anim -no-snapshot -no-metrics -gpu swiftshader_indirect -port 5580 > "$T/emu.log" 2>&1 & EPID=$!
a() { timeout 40 "$ADB" -s emulator-5580 "$@"; }
trap 'a emu kill >/dev/null 2>&1; sleep 2; kill $EPID 2>/dev/null; "$ADB" kill-server 2>/dev/null; rm -rf "$T"' EXIT
for _ in $(seq 60); do [ "$(a shell getprop sys.boot_completed 2>/dev/null | tr -d '\r')" = 1 ] && break; sleep 2; done
P=com.carolweeks.funwords; a install -r mobile/android/build/FunWords.apk | tail -1
dump() { a shell uiautomator dump /sdcard/u.xml >/dev/null 2>&1; a shell cat /sdcard/u.xml | tr '>' '\n'; }
# The first time it asks for a name. This one goes on without.
a shell am start -W -n $P/.MainActivity >/dev/null; sleep 9; S=$(dump); ASKED=$(grep -c 'class="android.widget.EditText"' <<< "$S")
read -r x y x2 y2 <<< "$(grep -F 'text="Go on without a name"' <<< "$S" | grep -o 'bounds="[^"]*"' | head -1 | tr -c '0-9\n' ' ')"; [ -n "${y2:-}" ] && a shell input tap $(((x + x2) / 2)) $(((y + y2) / 2)); echo "asked for a name: $ASKED"; sleep 6; a shell am force-stop $P; a logcat -c   # the voice is loaded now
a shell am start -W -n $P/.MainActivity | grep Status; sleep 16; N=$(a logcat -d | grep -c 'GoogleTTSServiceImpl: Synthesis request'); echo "pieces spoken at the start: $N"
for _ in 1 2; do a shell input swipe 360 1000 360 300; sleep 1; done
# Taps Settings until its page is really there: the page may still be moving when its place is read.
for _ in 1 2 3 4 5 6; do
  S=$(dump); grep -q 'text="Hear the joke' <<< "$S" && break
  B=$(grep -F 'text="Settings"' <<< "$S" | grep Button | grep -o 'bounds="[^"]*"' | head -1 | tr -c '0-9\n' ' '); read -r x y x2 y2 <<< "$B"
  if [ -n "${y2:-}" ] && [ "$y2" -gt "$y" ] && [ "$y" -lt 1180 ]; then a shell input tap $(((x + x2) / 2)) $(((y + (y2 < 1190 ? y2 : 1190)) / 2)); else a shell input swipe 360 1000 360 300; fi; sleep 2
done
BOXES=$(grep -c 'text="Hear' <<< "$S"); LIST=$(grep 'clickable="true"' <<< "$S" | grep -o 'How many to hear each day' | head -1); echo "boxes: $BOXES, list: $LIST"
[ -n "$LIST" ] || grep -i -E "spinner|how many|tomorrow|each day|speed of|your name" <<< "$S" | cut -c1-420
C=$(a logcat -d | grep -c 'FATAL EXCEPTION')
[ "$ASKED" = 1 ] && [ "$N" -ge 2 ] && [ "$N" -le 5 ] && [ "$BOXES" -ge 6 ] && [ -n "$LIST" ] && [ "$C" = 0 ] && echo "ANDROID OK after $SECONDS s" || { echo "ANDROID NOT OK, crashes: $C"; exit 1; }
