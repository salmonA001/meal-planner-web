; Dotfield-Setup: installs a private portable Rainmeter plus the Dotfield skins
; into %LOCALAPPDATA%\Dotfield. No admin rights. Build: makensis installer/Dotfield.nsi

Unicode true
Target amd64-unicode
ManifestDPIAware true
RequestExecutionLevel user
SetCompressor /SOLID lzma

!define VERSION "1.0"
!define UNINSTALL_KEY "Software\Microsoft\Windows\CurrentVersion\Uninstall\Dotfield"

Name "Dotfield"
OutFile "../release/Dotfield-Setup-${VERSION}.exe"
InstallDir "$LOCALAPPDATA\Dotfield"
BrandingText "Dotfield ${VERSION}"

!include "MUI2.nsh"
!include "LogicLib.nsh"
!include "WinMessages.nsh"

!define MUI_ICON "dotfield.ico"
!define MUI_UNICON "dotfield.ico"
!define MUI_WELCOMEFINISHPAGE_BITMAP "side.bmp"
!define MUI_UNWELCOMEFINISHPAGE_BITMAP "side.bmp"
!define MUI_WELCOMEPAGE_TEXT "Dotfield puts a dot-matrix clock, weather, system stats and a dock on your desktop.$\r$\n$\r$\nSetup downloads Rainmeter (free, open source) from GitHub and installs everything into your user folder. No admin rights are needed, but an internet connection is."
!insertmacro MUI_PAGE_WELCOME
!insertmacro MUI_PAGE_INSTFILES
!define MUI_FINISHPAGE_TEXT "Dotfield is running and will start when you sign in.$\r$\n$\r$\nTo set your name, weather location and clock format, open Start > Dotfield settings, save, then click the red dot at the top of the dock."
!insertmacro MUI_PAGE_FINISH
!insertmacro MUI_UNPAGE_CONFIRM
!insertmacro MUI_UNPAGE_INSTFILES
!insertmacro MUI_LANGUAGE "English"

!macro Fail message
	DetailPrint "${message}"
	MessageBox MB_OK|MB_ICONSTOP "${message}" /SD IDOK
	SetErrorLevel 2
	Abort
!macroend

; Close a running Rainmeter the way Rainmeter's own installer does; $R1 = 0 when closed.
!macro CloseRainmeter
	${ForEach} $R0 10 0 - 1
		FindWindow $R1 "DummyRainWClass" "Rainmeter control window"
		${If} $R1 = 0
			${Break}
		${EndIf}
		SendMessage $R1 ${WM_CLOSE} 0 0
		Sleep 500
	${Next}
!macroend

Section "Install"
	; One Rainmeter per PC: refuse next to a system-wide or foreign running copy.
	SetRegView 32
	ReadRegStr $0 HKLM "SOFTWARE\Rainmeter" ""
	SetRegView 64
	ReadRegStr $1 HKLM "SOFTWARE\Rainmeter" ""
	${If} $0 != ""
	${OrIf} $1 != ""
		!insertmacro Fail "Rainmeter is already installed on this PC. Install Dotfield_1.0.rmskin with it instead (double-click the file)."
	${EndIf}
	FindWindow $0 "DummyRainWClass" "Rainmeter control window"
	${If} $0 <> 0
	${AndIfNot} ${FileExists} "$INSTDIR\Rainmeter\Rainmeter.exe"
		!insertmacro Fail "Rainmeter is running. Close it (right-click its tray icon > Exit) and run Setup again."
	${EndIf}

	; Download first, so a failed download leaves nothing behind.
	InitPluginsDir
	SetOutPath "$PLUGINSDIR"
	File "get-rainmeter.ps1"
	DetailPrint "Downloading Rainmeter..."
	nsExec::ExecToLog '"$SYSDIR\WindowsPowerShell\v1.0\powershell.exe" -NoProfile -NonInteractive -ExecutionPolicy Bypass -File "$PLUGINSDIR\get-rainmeter.ps1" -Out "$PLUGINSDIR\rainmeter-setup.exe"'
	Pop $0
	${If} $0 != 0
		!insertmacro Fail "Couldn't download Rainmeter. Check your internet connection and run Setup again."
	${EndIf}

	; Reinstall: close Dotfield so its files (fonts) can be replaced.
	!insertmacro CloseRainmeter
	${If} $R1 <> 0
		!insertmacro Fail "Couldn't close the running Dotfield. Exit it from its tray icon and run Setup again."
	${EndIf}

	; Dotfield files. Settings.inc and Rainmeter.ini (positions) are kept on reinstall.
	; Rainmeter.ini goes in before Rainmeter: its portable installer only writes a default one when missing.
	SetOverwrite on
	SetOutPath "$INSTDIR\Rainmeter\Skins"
	File /r /x "Settings.inc" "../package/Skins/*.*"
	SetOutPath "$INSTDIR\Rainmeter\Layouts\Dotfield"
	File "../package/Layouts/Dotfield/Rainmeter.ini"
	SetOverwrite off
	SetOutPath "$INSTDIR\Rainmeter\Skins\Dotfield\@Resources"
	File "../package/Skins/Dotfield/@Resources/Settings.inc"
	SetOutPath "$INSTDIR\Rainmeter"
	File "/oname=Rainmeter.ini" "../package/Layouts/Dotfield/Rainmeter.ini"
	SetOverwrite on

	DetailPrint "Installing Rainmeter..."
	ExecWait '"$PLUGINSDIR\rainmeter-setup.exe" /S /PORTABLE=1 /RESTART=0 /D=$INSTDIR\Rainmeter' $0
	${If} $0 != 0
	${OrIfNot} ${FileExists} "$INSTDIR\Rainmeter\Rainmeter.exe"
		!insertmacro Fail "Rainmeter's installer failed (code $0). Run Setup again."
	${EndIf}

	SetOutPath "$INSTDIR"
	WriteUninstaller "$INSTDIR\Uninstall.exe"
	CreateShortCut "$SMSTARTUP\Dotfield.lnk" "$INSTDIR\Rainmeter\Rainmeter.exe"
	CreateShortCut "$SMPROGRAMS\Dotfield.lnk" "$INSTDIR\Rainmeter\Rainmeter.exe"
	CreateShortCut "$SMPROGRAMS\Dotfield settings.lnk" "$WINDIR\notepad.exe" '"$INSTDIR\Rainmeter\Skins\Dotfield\@Resources\Settings.inc"'

	WriteRegStr HKCU "${UNINSTALL_KEY}" "DisplayName" "Dotfield"
	WriteRegStr HKCU "${UNINSTALL_KEY}" "DisplayVersion" "${VERSION}"
	WriteRegStr HKCU "${UNINSTALL_KEY}" "Publisher" "Dotfield"
	WriteRegStr HKCU "${UNINSTALL_KEY}" "InstallLocation" "$INSTDIR"
	WriteRegStr HKCU "${UNINSTALL_KEY}" "DisplayIcon" "$INSTDIR\Rainmeter\Rainmeter.exe"
	WriteRegStr HKCU "${UNINSTALL_KEY}" "UninstallString" '"$INSTDIR\Uninstall.exe"'
	WriteRegStr HKCU "${UNINSTALL_KEY}" "QuietUninstallString" '"$INSTDIR\Uninstall.exe" /S'
	WriteRegDWORD HKCU "${UNINSTALL_KEY}" "NoModify" 1
	WriteRegDWORD HKCU "${UNINSTALL_KEY}" "NoRepair" 1

	Exec '"$INSTDIR\Rainmeter\Rainmeter.exe"'
SectionEnd

Section "Uninstall"
	!insertmacro CloseRainmeter
	Delete "$SMSTARTUP\Dotfield.lnk"
	Delete "$SMPROGRAMS\Dotfield.lnk"
	Delete "$SMPROGRAMS\Dotfield settings.lnk"
	DeleteRegKey HKCU "${UNINSTALL_KEY}"
	; Only what Setup created, never the whole folder the uninstaller happens to sit in.
	RMDir /r "$INSTDIR\Rainmeter"
	Delete "$INSTDIR\Uninstall.exe"
	RMDir "$INSTDIR"
SectionEnd
