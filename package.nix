# SPDX-License-Identifier: AGPL-3.0-or-later
# Fun Words. Copyright (C) 2026 Carol and Josh (jhdrummer3).
{ lib, stdenv, gjs, gtk3, gobject-introspection, wrapGAppsHook3, at-spi2-core
, gsettings-desktop-schemas, python3, espeak-ng, procps }:

stdenv.mkDerivation {
  pname = "fun-words";
  version = "1.4.0";
  src = lib.cleanSource ./.;
  nativeBuildInputs = [ wrapGAppsHook3 gobject-introspection ];
  buildInputs = [ gjs gtk3 at-spi2-core gsettings-desktop-schemas ];
  dontBuild = true;
  installPhase = ''
    runHook preInstall
    d=$out/share/fun-words
    mkdir -p $d/www $d/linux $out/bin
    cp www/lines.js www/more.js www/grin.js $d/www/
    cp linux/main.js linux/speak_helper.py linux/app_voices.py $d/linux/
    cat > $out/bin/fun-words <<SH
    #!${stdenv.shell}
    exec ${gjs}/bin/gjs $d/linux/main.js "\$@"
    SH
    chmod +x $out/bin/fun-words
    install -Dm644 data/org.sona.FunWords.desktop $out/share/applications/org.sona.FunWords.desktop
    install -Dm644 data/org.sona.FunWords.svg $out/share/icons/hicolor/scalable/apps/org.sona.FunWords.svg
    runHook postInstall
  '';
  preFixup = ''
    gappsWrapperArgs+=(--prefix PATH : ${lib.makeBinPath [ python3 espeak-ng procps gjs ]})
  '';
  meta = {
    description = "Fun Words: says hello when you log in, with a joke, a funny saying, a quote and a Bible verse";
    license = lib.licenses.agpl3Plus;
    mainProgram = "fun-words";
    platforms = lib.platforms.linux;
  };
}
