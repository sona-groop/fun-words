#!/usr/bin/env bash
# SPDX-License-Identifier: AGPL-3.0-or-later
# Copyright (C) 2026 Carol and Josh (jhdrummer3).
# Builds the Linux download for a release: dist/RiseAndGrin-Linux.tar.gz
# dist/RiseAndGrin-Linux-Installer.sh, and the web version, dist/RiseAndGrin-Web.zip.
#   bash scripts/make-linux-download.sh [TAG]     (default: the newest tag)
# The download holds the app's code from TAG. The starter "rise-and-grin" at the top runs it.
set -euo pipefail
cd "$(dirname "$0")/.."
TAG=${1:-$(git describe --tags --abbrev=0)}
OUT=dist; mkdir -p "$OUT"
W=$(mktemp -d); trap 'rm -rf "$W"' EXIT
git archive --prefix=RiseAndGrin/ "$TAG" | tar x -C "$W"
# Only the starter and the .sh scripts may be marked as programs.
find "$W/RiseAndGrin" -type f -exec chmod a-x {} +
chmod +x "$W/RiseAndGrin/rise-and-grin" "$W/RiseAndGrin"/scripts/*.sh
tar czf "$OUT/RiseAndGrin-Linux.tar.gz" --owner=0 --group=0 --sort=name -C "$W" RiseAndGrin
cp scripts/linux-installer.sh "$OUT/RiseAndGrin-Linux-Installer.sh"
(cd "$W/RiseAndGrin/www" && zip -qr - .) > "$OUT/RiseAndGrin-Web.zip"
echo "Made $OUT/RiseAndGrin-Web.zip, $OUT/RiseAndGrin-Linux.tar.gz and $OUT/RiseAndGrin-Linux-Installer.sh from $TAG."
