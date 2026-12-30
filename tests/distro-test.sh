#!/usr/bin/env bash
# SPDX-License-Identifier: AGPL-3.0-or-later
# Rise and Grin. Copyright (C) 2026 Carol and Josh (jhdrummer3).
# Tests the Linux download in a private container (rootless Podman): unpack RiseAndGrin-Linux.tar.gz as a
# normal user and start it. The starter installs what is missing with the system's package manager (sudo),
# then the app runs its self-test on a hidden screen inside the container, without speech.
#   nix-shell -p podman --run 'bash tests/distro-test.sh debian:stable'
set -euo pipefail
cd "$(dirname "$0")/.."
IMG=$1
case $IMG in
  debian*|ubuntu*) PREP="export DEBIAN_FRONTEND=noninteractive; apt-get update -qq && apt-get install -y -qq sudo curl ca-certificates xvfb dbus procps >/dev/null" ;;
  fedora*) PREP="dnf install -y -q sudo curl xorg-x11-server-Xvfb dbus-daemon procps-ng findutils >/dev/null" ;;
  archlinux*) PREP="pacman -Syu --noconfirm --needed sudo curl xorg-server-xvfb dbus procps-ng >/dev/null" ;;
  *) echo "unknown image"; exit 1 ;;
esac
podman run --rm --memory 1500m -v "$PWD/dist:/dist:ro" "docker.io/library/$IMG" bash -c "
set -e
$PREP
useradd -m t; echo 't ALL=(ALL) NOPASSWD: ALL' > /etc/sudoers.d/t
su - t -c '
  cd /tmp && tar xzf /dist/RiseAndGrin-Linux.tar.gz
  Xvfb :5 -screen 0 1024x768x24 -nolisten tcp >/dev/null 2>&1 & sleep 2
  export DISPLAY=:5 NO_AT_BRIDGE=1 BP_SILENT=1 BP_SELFTEST=1
  dbus-run-session -- ./RiseAndGrin/rise-and-grin 2>&1 | grep -E \"SELFTEST|Error|error:|Installing|Installed|missing\" | grep -v Gtk-WARNING | tee /tmp/said
  echo \"menu entry: \$(ls ~/.local/share/applications)\"
  grep -q \"SELFTEST OK\" /tmp/said || { echo \"NOT OK: the app did not pass its self-test\"; exit 1; }
'
"
