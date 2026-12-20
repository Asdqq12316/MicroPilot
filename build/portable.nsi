; MicroPilot 便携版启动器（自定义 NSIS 脚本）
; 与 electron-builder 默认的 portable 目标不同：默认目标每次启动都会把整个应用重新解压到临时目录，
; 在这类机器上需要 40~60 秒才会出现窗口。本脚本首次启动时把应用解压到 %LOCALAPPDATA%\MicroPilotPortable\app
; 并写入版本标记，之后启动只做一次版本比对后直接启动 MicroPilot.exe（约 1~3 秒出现启动窗口）。
; 首次启动时安装器窗口会立即出现并显示解压进度，解压完成后自动启动应用并关闭窗口。

Unicode true
!include "FileFunc.nsh"
!include "LogicLib.nsh"

!ifndef VERSION
  !define VERSION "1.1.0"
!endif
; VIProductVersion 只接受 X.X.X.X 四段纯数字；预发布版本号（如 2.1.0-beta）由构建脚本换算后传入
!ifndef VERSION4
  !define VERSION4 "1.1.0.0"
!endif
!ifndef APPDIR
  !define APPDIR "release\win-unpacked"
!endif
!ifndef OUTFILE
  !define OUTFILE "release\MicroPilot-Portable-${VERSION}.exe"
!endif
!ifndef ICON
  !define ICON "build\icon.ico"
!endif

!define CACHE_ROOT "$LOCALAPPDATA\MicroPilotPortable"
!define CACHE_APP "$LOCALAPPDATA\MicroPilotPortable\app"

Name "MicroPilot ${VERSION}"
Caption "MicroPilot 便携版 ${VERSION} — 首次启动正在解压运行文件，请稍候…"
BrandingText "MicroPilot Portable ${VERSION}"
OutFile "${OUTFILE}"
Icon "${ICON}"
RequestExecutionLevel user
CRCCheck off
XPStyle on
AutoCloseWindow true
ShowInstDetails nevershow
; 使用 zlib：压缩率略低于 LZMA（便携包约 171 MB），但首次解压时间从约 60~80 秒降到约 20~25 秒，
; 启动器窗口在双击后 <1 秒内出现，后续启动直接复用缓存。
SetCompressor zlib

VIProductVersion "${VERSION4}"
VIAddVersionKey "ProductName" "MicroPilot"
VIAddVersionKey "FileDescription" "MicroPilot 便携版（首次启动解压到本地缓存，之后秒开）"
VIAddVersionKey "FileVersion" "${VERSION}"
VIAddVersionKey "ProductVersion" "${VERSION}"
VIAddVersionKey "LegalCopyright" "Copyright (C) 2026 MicroPilot"

Var LaunchArgs

Function .onInit
  ${GetParameters} $LaunchArgs
  ClearErrors
  FileOpen $0 "${CACHE_APP}\version.txt" r
  IfErrors notCached
  FileRead $0 $1
  FileClose $0
  StrCmp $1 "${VERSION}" 0 notCached
  ; 已缓存当前版本：静默直接启动应用
  SetSilent silent
  System::Call 'Kernel32::SetEnvironmentVariable(t, t)i ("PORTABLE_EXECUTABLE_DIR", "$EXEDIR").r0'
  System::Call 'Kernel32::SetEnvironmentVariable(t, t)i ("PORTABLE_EXECUTABLE_FILE", "$EXEPATH").r0'
  System::Call 'Kernel32::SetEnvironmentVariable(t, t)i ("PORTABLE_EXECUTABLE_APP_FILENAME", "MicroPilot.exe").r0'
  Exec '"${CACHE_APP}\MicroPilot.exe" $LaunchArgs'
  Quit
notCached:
FunctionEnd

Section "Extract"
  ; 首次启动或版本变化：清理旧缓存后完整解压
  RMDir /r "${CACHE_APP}"
  CreateDirectory "${CACHE_ROOT}"
  SetOutPath "${CACHE_APP}"
  File /r "${APPDIR}\*.*"
  ; 版本标记最后写入，作为“缓存完整”的依据
  FileOpen $0 "${CACHE_APP}\version.txt" w
  FileWrite $0 "${VERSION}"
  FileClose $0
  System::Call 'Kernel32::SetEnvironmentVariable(t, t)i ("PORTABLE_EXECUTABLE_DIR", "$EXEDIR").r0'
  System::Call 'Kernel32::SetEnvironmentVariable(t, t)i ("PORTABLE_EXECUTABLE_FILE", "$EXEPATH").r0'
  System::Call 'Kernel32::SetEnvironmentVariable(t, t)i ("PORTABLE_EXECUTABLE_APP_FILENAME", "MicroPilot.exe").r0'
  Exec '"${CACHE_APP}\MicroPilot.exe" $LaunchArgs'
SectionEnd
