; SPDX-License-Identifier: AGPL-3.0-or-later
; Copyright (C) 2026 Carol and Josh (jhdrummer3).
Unicode true
!include "MUI2.nsh"
Name "Fun Words"
OutFile "${OUT}"
InstallDir "$LOCALAPPDATA\Programs\Fun Words"
RequestExecutionLevel user
SetCompressor /SOLID lzma
!define UKEY "Software\Microsoft\Windows\CurrentVersion\Uninstall\FunWords"
!define MUI_ICON "${SRC}/resources/app/icon.ico"
!insertmacro MUI_PAGE_LICENSE "${SRC}/LICENSE-FUN-WORDS.txt"
!insertmacro MUI_PAGE_INSTFILES
!define MUI_FINISHPAGE_RUN "$INSTDIR\FunWords.exe"
!insertmacro MUI_PAGE_FINISH
!insertmacro MUI_UNPAGE_CONFIRM
!insertmacro MUI_UNPAGE_INSTFILES
!insertmacro MUI_LANGUAGE "English"
Section
  SetOutPath "$INSTDIR"
  File /r "${SRC}/*"
  WriteUninstaller "$INSTDIR\Uninstall.exe"
  CreateShortcut "$SMPROGRAMS\Fun Words.lnk" "$INSTDIR\FunWords.exe" "" "$INSTDIR\resources\app\icon.ico"
  CreateShortcut "$DESKTOP\Fun Words.lnk" "$INSTDIR\FunWords.exe" "" "$INSTDIR\resources\app\icon.ico"
  ; Start when you log in: switched on by the first installation only. After that, your choice in the settings stays.
  ReadRegStr $0 HKCU "Software\Fun Words" "StartWasSet"
  StrCmp $0 "yes" started
  WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Run" "FunWords" '"$INSTDIR\FunWords.exe" --login'
  WriteRegStr HKCU "Software\Fun Words" "StartWasSet" "yes"
  started:
  WriteRegStr HKCU "${UKEY}" "DisplayName" "Fun Words"
  WriteRegStr HKCU "${UKEY}" "DisplayVersion" "${VERSION}"
  WriteRegStr HKCU "${UKEY}" "UninstallString" '"$INSTDIR\Uninstall.exe"'
SectionEnd
Section "Uninstall"
  Delete "$SMPROGRAMS\Fun Words.lnk"
  Delete "$DESKTOP\Fun Words.lnk"
  RMDir /r "$LOCALAPPDATA\Programs\Fun Words"
  DeleteRegKey HKCU "${UKEY}"
  DeleteRegValue HKCU "Software\Microsoft\Windows\CurrentVersion\Run" "FunWords"
  DeleteRegKey HKCU "Software\Fun Words"
SectionEnd
