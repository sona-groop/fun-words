#!/usr/bin/env bash
# SPDX-License-Identifier: AGPL-3.0-or-later
# Copyright (C) 2026 Carol and Josh (jhdrummer3).
# Builds the Linux download for a release: dist/FunWords-Linux.tar.gz
# dist/FunWords-Linux-Installer.sh, and the web version, dist/FunWords-Web.zip.
#   bash scripts/make-linux-download.sh [TAG]     (default: the newest tag)
# The download holds the app's code from TAG. The starter "fun-words" at the top runs it.
set -euo pipefail
cd "$(dirname "$0")/.."
TAG=${1:-$(git describe --tags --abbrev=0)}
OUT=dist; mkdir -p "$OUT"
W=$(mktemp -d); trap 'rm -rf "$W"' EXIT
git archive --prefix=FunWords/ "$TAG" | tar x -C "$W"
# Only the starter and the .sh scripts may be marked as programs.
find "$W/FunWords" -type f -exec chmod a-x {} +
chmod +x "$W/FunWords/fun-words" "$W/FunWords"/scripts/*.sh
tar czf "$OUT/FunWords-Linux.tar.gz" --owner=0 --group=0 --sort=name -C "$W" FunWords
cp scripts/linux-installer.sh "$OUT/FunWords-Linux-Installer.sh"
(cd "$W/FunWords/www" && zip -qr - .) > "$OUT/FunWords-Web.zip"
echo "Made $OUT/FunWords-Web.zip, $OUT/FunWords-Linux.tar.gz and $OUT/FunWords-Linux-Installer.sh from $TAG."
