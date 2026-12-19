Unicode true
!include "MUI2.nsh"
!define APP "Play Now"
!define VER "1.0.0"
Name "${APP}"
OutFile "${OUTFILE}"
InstallDir "$LOCALAPPDATA\Programs\Play Now"
RequestExecutionLevel user
SetCompressor /SOLID lzma
!define MUI_ICON "${ICON}"
!define MUI_UNICON "${ICON}"
VIProductVersion "1.0.0.0"
VIAddVersionKey "ProductName" "Play Now"
VIAddVersionKey "FileVersion" "${VER}"
VIAddVersionKey "FileDescription" "Instalador do Play Now"
!insertmacro MUI_PAGE_DIRECTORY
!insertmacro MUI_PAGE_COMPONENTS
!insertmacro MUI_PAGE_INSTFILES
!define MUI_FINISHPAGE_RUN "$INSTDIR\Play Now.exe"
!insertmacro MUI_PAGE_FINISH
!insertmacro MUI_UNPAGE_CONFIRM
!insertmacro MUI_UNPAGE_INSTFILES
!insertmacro MUI_LANGUAGE "PortugueseBR"
Section "Play Now (obrigatório)" S1
  SectionIn RO
  SetOutPath "$INSTDIR"
  File /r "${SRC}\*.*"
  WriteUninstaller "$INSTDIR\Desinstalar.exe"
  CreateShortCut "$SMPROGRAMS\Play Now.lnk" "$INSTDIR\Play Now.exe"
  !define UK "Software\Microsoft\Windows\CurrentVersion\Uninstall\PlayNow"
  WriteRegStr HKCU "${UK}" "DisplayName" "Play Now"
  WriteRegStr HKCU "${UK}" "DisplayVersion" "${VER}"
  WriteRegStr HKCU "${UK}" "Publisher" "Play Now"
  WriteRegStr HKCU "${UK}" "DisplayIcon" "$INSTDIR\Play Now.exe"
  WriteRegStr HKCU "${UK}" "UninstallString" '"$INSTDIR\Desinstalar.exe"'
SectionEnd
Section "Atalho na área de trabalho" S2
  CreateShortCut "$DESKTOP\Play Now.lnk" "$INSTDIR\Play Now.exe"
SectionEnd
Section "Uninstall"
  Delete "$SMPROGRAMS\Play Now.lnk"
  Delete "$DESKTOP\Play Now.lnk"
  RMDir /r "$INSTDIR"
  DeleteRegKey HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\PlayNow"
SectionEnd
