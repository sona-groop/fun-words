; SPDX-License-Identifier: AGPL-3.0-or-later
; Copyright (C) 2026 Carol and Josh (jhdrummer3).
Unicode true
!include "MUI2.nsh"
Name "Rise and Grin"
OutFile "${OUT}"
InstallDir "$LOCALAPPDATA\Programs\Rise and Grin"
RequestExecutionLevel user
SetCompressor /SOLID lzma
!define UKEY "Software\Microsoft\Windows\CurrentVersion\Uninstall\RiseAndGrin"
!define MUI_ICON "${SRC}/resources/app/icon.ico"
!insertmacro MUI_PAGE_LICENSE "${SRC}/LICENSE-RISE-AND-GRIN.txt"
!insertmacro MUI_PAGE_INSTFILES
!define MUI_FINISHPAGE_RUN "$INSTDIR\RiseAndGrin.exe"
!insertmacro MUI_PAGE_FINISH
!insertmacro MUI_UNPAGE_CONFIRM
!insertmacro MUI_UNPAGE_INSTFILES
!insertmacro MUI_LANGUAGE "English"
Section
  SetOutPath "$INSTDIR"
  File /r "${SRC}/*"
  WriteUninstaller "$INSTDIR\Uninstall.exe"
  CreateShortcut "$SMPROGRAMS\Rise and Grin.lnk" "$INSTDIR\RiseAndGrin.exe" "" "$INSTDIR\resources\app\icon.ico"
  CreateShortcut "$DESKTOP\Rise and Grin.lnk" "$INSTDIR\RiseAndGrin.exe" "" "$INSTDIR\resources\app\icon.ico"
  ; Start when you log in: switched on by the first installation only. After that, your choice in the settings stays.
  ReadRegStr $0 HKCU "Software\Rise and Grin" "StartWasSet"
  StrCmp $0 "yes" started
  WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Run" "RiseAndGrin" '"$INSTDIR\RiseAndGrin.exe" --login'
  WriteRegStr HKCU "Software\Rise and Grin" "StartWasSet" "yes"
  started:
  WriteRegStr HKCU "${UKEY}" "DisplayName" "Rise and Grin"
  WriteRegStr HKCU "${UKEY}" "DisplayVersion" "${VERSION}"
  WriteRegStr HKCU "${UKEY}" "UninstallString" '"$INSTDIR\Uninstall.exe"'
SectionEnd
Section "Uninstall"
  Delete "$SMPROGRAMS\Rise and Grin.lnk"
  Delete "$DESKTOP\Rise and Grin.lnk"
  RMDir /r "$LOCALAPPDATA\Programs\Rise and Grin"
  DeleteRegKey HKCU "${UKEY}"
  DeleteRegValue HKCU "Software\Microsoft\Windows\CurrentVersion\Run" "RiseAndGrin"
  DeleteRegKey HKCU "Software\Rise and Grin"
SectionEnd
