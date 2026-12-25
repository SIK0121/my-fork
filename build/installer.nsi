Unicode true
!include MUI2.nsh
!include FileFunc.nsh
!include x64.nsh
!define NAME "My Fork"
!define UN "Software\Microsoft\Windows\CurrentVersion\Uninstall\MyFork"
Name "${NAME}"
OutFile "../dist/MyFork-Setup.exe"
RequestExecutionLevel user
SetCompressor /SOLID lzma
InstallDir "$LOCALAPPDATA\Programs\MyFork"
VIProductVersion 2.5.0.0
VIAddVersionKey /LANG=1042 ProductName "${NAME}"
VIAddVersionKey /LANG=1042 FileDescription "${NAME} 설치"
VIAddVersionKey /LANG=1042 CompanyName "ssc9827"
VIAddVersionKey /LANG=1042 LegalCopyright "Copyright (c) 2026 ssc9827"
VIAddVersionKey /LANG=1042 FileVersion "2.5.0"
!define MUI_ICON icon.ico
!define MUI_UNICON icon.ico
!define MUI_FINISHPAGE_RUN "$INSTDIR\MyFork.exe"
!define MUI_FINISHPAGE_RUN_TEXT "${NAME} 열기"
!insertmacro MUI_PAGE_INSTFILES
!insertmacro MUI_PAGE_FINISH
!insertmacro MUI_UNPAGE_CONFIRM
!insertmacro MUI_UNPAGE_INSTFILES
!insertmacro MUI_LANGUAGE Korean
Function .onInit
  ${IfNot} ${RunningX64}
    MessageBox MB_ICONSTOP "64비트 Windows 10 이상이 필요합니다." /SD IDOK
    Abort
  ${EndIf}
FunctionEnd
Section
  nsExec::Exec 'taskkill /F /IM MyFork.exe'
  Sleep 500
  RMDir /r "$LOCALAPPDATA\Programs\MyFork"
  ; 예전 이름(포크 미리보기)으로 설치된 앱 정리. 메모 등 데이터는 남겨 두고 새 앱이 처음 열릴 때 옮겨 갑니다.
  nsExec::Exec 'taskkill /F /IM ForkPreview.exe'
  Sleep 300
  RMDir /r "$LOCALAPPDATA\Programs\ForkPreview"
  Delete "$SMPROGRAMS\포크 미리보기.lnk"
  Delete "$DESKTOP\포크 미리보기.lnk"
  DeleteRegKey HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\ForkPreview"
  RMDir /r "$APPDATA\포크 미리보기\data\cache"
  SetOutPath "$INSTDIR"
  File /r "../dist/My Fork-win32-x64/*"
  WriteUninstaller "$INSTDIR\Uninstall.exe"
  CreateShortcut "$SMPROGRAMS\${NAME}.lnk" "$INSTDIR\MyFork.exe"
  CreateShortcut "$DESKTOP\${NAME}.lnk" "$INSTDIR\MyFork.exe"
  WriteRegStr HKCU "${UN}" DisplayName "${NAME}"
  WriteRegStr HKCU "${UN}" DisplayVersion "2.5.0"
  WriteRegStr HKCU "${UN}" Publisher "ssc9827"
  WriteRegStr HKCU "${UN}" DisplayIcon "$INSTDIR\MyFork.exe"
  WriteRegStr HKCU "${UN}" UninstallString '"$INSTDIR\Uninstall.exe"'
  WriteRegDWORD HKCU "${UN}" NoModify 1
  WriteRegDWORD HKCU "${UN}" NoRepair 1
SectionEnd
Section Uninstall
  nsExec::Exec 'taskkill /F /IM MyFork.exe'
  Sleep 500
  Delete "$SMPROGRAMS\${NAME}.lnk"
  Delete "$DESKTOP\${NAME}.lnk"
  RMDir /r "$LOCALAPPDATA\Programs\MyFork"
  MessageBox MB_YESNO|MB_ICONQUESTION|MB_DEFBUTTON2 "메모와 즐겨찾기도 함께 지울까요?$\r$\n다시 설치해서 계속 쓰시려면 '아니요'를 누르세요." /SD IDNO IDYES wipe
    Delete "$APPDATA\${NAME}\data\session.json"
    RMDir /r "$APPDATA\${NAME}\data\cache"
    Goto done
  wipe:
    RMDir /r "$APPDATA\${NAME}"
    RMDir /r "$APPDATA\포크 미리보기"
  done:
  DeleteRegKey HKCU "${UN}"
SectionEnd
