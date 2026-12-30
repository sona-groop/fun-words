#!/usr/bin/env bash
# SPDX-License-Identifier: AGPL-3.0-or-later
# Fun Words for Linux: build and install it for your user, with a menu entry.
# Copyright (C) 2026 Carol and Josh (jhdrummer3).
#
# From a copy of the source:   bash scripts/build-linux.sh
# Or download and install the newest version in one step:
#   curl -fsSL https://raw.githubusercontent.com/sona-groop/fun-words/main/scripts/build-linux.sh | bash
#
# With Nix (Sona, NixOS) it builds with Nix and adds it to your Nix profile.
# Elsewhere (Arch, Debian, Ubuntu, Fedora) it installs what the app needs with the
# system's own package manager, asking for your password with sudo only when something
# is missing. Then it copies the app into ~/.local/share/fun-words-program.
# It also makes Fun Words start when you log in, unless you switched that off in its settings.
# Your settings are not touched.
set -euo pipefail

REPO=sona-groop/fun-words
APP=fun-words
DATA=${XDG_DATA_HOME:-$HOME/.local/share}
BIN=$HOME/.local/bin
say() { printf '%s\n' "$*"; }
die() { say "Error: $*" >&2; exit 1; }

case "$(uname -s)" in
  Linux) ;;
  *) die "this script is for Linux. Windows has FunWords-Setup.exe on the GitHub release page." ;;
esac

# Run from a copy of the source? Then install that copy; else download it.
HERE=$(dirname "${BASH_SOURCE[0]:-/nonexistent/x}")
WORK=""
if [ -f "$HERE/../www/grin.js" ]; then
  SRC=$(cd "$HERE/.." && pwd)
else
  WORK=$(mktemp -d "${TMPDIR:-/tmp}/fun-words-build.XXXXXX")
  trap 'rm -rf "$WORK"' EXIT
  say "Downloading Fun Words from GitHub (less than 1 MB)."
  curl -fsSL --retry 3 "https://github.com/$REPO/archive/refs/heads/main.tar.gz" | tar xz -C "$WORK"
  SRC=$(echo "$WORK"/*/); SRC=${SRC%/}
fi

# Version 1.0.0 was called Rise and Grin. It goes away, so that there are never two hellos at log-in.
# Your settings move along, and so does your choice about starting at log-in.
leave_old_name() {
  local old=rise-and-grin conf=${XDG_CONFIG_HOME:-$HOME/.config}
  local start=$conf/autostart/org.sona.RiseAndGrin.desktop
  if [ -f "$conf/$old/start-was-set" ] && [ ! -e "$conf/$APP" ]; then
    mkdir -p "$conf/$APP"
    [ ! -f "$conf/$old/save.json" ] || cp "$conf/$old/save.json" "$conf/$APP/"
    [ -f "$start" ] || cp "$conf/$old/start-was-set" "$conf/$APP/"
  fi
  if [ -f "$HOME/.nix-profile/manifest.json" ] && command -v nix >/dev/null; then
    nix --extra-experimental-features nix-command profile remove "$old" >/dev/null 2>&1 || true
  fi
  rm -f "$start" "$BIN/$old" "$DATA/applications/org.sona.RiseAndGrin.desktop" "$DATA/icons/hicolor/scalable/apps/org.sona.RiseAndGrin.svg"
  rm -rf "$DATA/$old-program" "${conf:?}/$old"
}

if command -v nix-build >/dev/null && [ -z "${BP_NO_NIX:-}" ]; then
  say "Nix found. Building with Nix."
  OUT=$(nix-build -Q "$SRC" --no-out-link)
  NIX="nix --extra-experimental-features nix-command"
  if [ -f "$HOME/.nix-profile/manifest.json" ] && command -v nix >/dev/null; then
    $NIX profile remove "$APP" >/dev/null 2>&1 || true
    $NIX profile add "$OUT" 2>/dev/null || $NIX profile install "$OUT"
  else
    nix-env -i "$OUT" >/dev/null
  fi
  leave_old_name
  "$OUT/bin/$APP" --set-start first || say "It could not be set to start when you log in. You can switch that on in its settings."
  say "Installed. Open Fun Words from the menu, or run: $APP"
  exit 0
fi

gi_ok() {
  gjs -c 'imports.gi.versions.Gtk = "3.0"; imports.gi.Gtk;' >/dev/null 2>&1
}
needs_packages() {
  command -v gjs >/dev/null 2>&1 && gi_ok && command -v python3 >/dev/null 2>&1 && return 1
  return 0
}
# Install what it needs from the system's own packages, only when something is missing.
# It asks for your password only when there is a terminal to type it in, so Daily Updater never waits.
if needs_packages; then
  family=$( [ -r /etc/os-release ] && . /etc/os-release; echo " ${ID:-} ${ID_LIKE:-} " )
  case $family in
    *" arch "*) pm="pacman -Sy --needed --noconfirm"; pkgs="gjs gtk3 python espeak-ng speech-dispatcher" ;;
    *" debian "*|*" ubuntu "*) pm="apt-get install -y"; pkgs="gjs gir1.2-gtk-3.0 python3 espeak-ng speech-dispatcher" ;;
    *" fedora "*|*" rhel "*) pm="dnf install -y"; pkgs="gjs gtk3 python3 espeak-ng speech-dispatcher" ;;
    *) pm="" ;;
  esac
  if [ -n "$pm" ]; then
    say "Installing what Fun Words needs from your system's packages: $pkgs"
    su=""
    if [ "$(id -u)" != 0 ]; then
      if { true </dev/tty; } 2>/dev/null; then say "This needs your password."; su=sudo; else su="sudo -n"; fi
    fi
    case $pm in apt-get*) $su apt-get update -qq || true ;; esac
    # shellcheck disable=SC2086
    $su $pm $pkgs || say "Could not install them by itself; the list below says what to install."
  fi
fi
say "Checking what the app needs."
command -v gjs >/dev/null || die "GJS is missing. On Debian or Ubuntu: sudo apt install gjs. On Fedora: sudo dnf install gjs. On Arch: sudo pacman -S gjs."
missing=()
gjs -c 'imports.gi.versions.Gtk = "3.0"; imports.gi.Gtk;' 2>/dev/null || missing+=("GTK 3")
command -v python3 >/dev/null || missing+=("python3 (for the app voice)")
if [ ${#missing[@]} -gt 0 ]; then
  say "These are missing: ${missing[*]}"
  say "On Debian or Ubuntu: sudo apt install gjs gir1.2-gtk-3.0 python3 espeak-ng speech-dispatcher"
  say "On Fedora: sudo dnf install gjs gtk3 python3 espeak-ng speech-dispatcher"
  say "On Arch: sudo pacman -S gjs gtk3 python espeak-ng speech-dispatcher"
  die "install them, then run this script again."
fi
command -v espeak-ng >/dev/null || command -v spd-say >/dev/null || say "Note: no computer voice found. Install espeak-ng or speech-dispatcher to hear the app without a screen reader."

D=$DATA/fun-words-program
say "Installing into $D."
rm -rf "$D.new"
mkdir -p "$D.new/www" "$D.new/linux" "$BIN" "$DATA/applications" "$DATA/icons/hicolor/scalable/apps"
cp "$SRC"/www/lines.js "$SRC"/www/more.js "$SRC"/www/grin.js "$D.new/www/"
cp "$SRC"/linux/main.js "$SRC"/linux/speak_helper.py "$SRC"/linux/app_voices.py "$D.new/linux/"
cp "$SRC/LICENSE" "$D.new/"
rm -rf "$D"; mv "$D.new" "$D"
cat > "$BIN/$APP" <<SH
#!/bin/sh
exec gjs "$D/linux/main.js" "\$@"
SH
chmod +x "$BIN/$APP"
cp "$SRC/data/org.sona.FunWords.svg" "$DATA/icons/hicolor/scalable/apps/"
sed "s|^Exec=.*|Exec=$BIN/$APP|" "$SRC/data/org.sona.FunWords.desktop" > "$DATA/applications/org.sona.FunWords.desktop"
command -v update-desktop-database >/dev/null && update-desktop-database "$DATA/applications" 2>/dev/null || true
leave_old_name
"$BIN/$APP" --set-start first || say "It could not be set to start when you log in. You can switch that on in its settings."
say "Installed. Open Fun Words from the menu, or run: $BIN/$APP"
case ":$PATH:" in *":$BIN:"*) ;; *) say "Note: $BIN is not on your PATH, so use the full path above or the menu." ;; esac
