; MicroPilot 便携版缓存清理工具（NSIS 编译为单文件 exe，约 70 KB）
; 用法：双击运行，清理 %LOCALAPPDATA%\MicroPilotPortable 缓存目录；支持 /S 静默模式（不弹窗）。
Unicode true
!include "LogicLib.nsh"

!ifndef OUTFILE
  !define OUTFILE "tools\MicroPilot-CacheCleaner.exe"
!endif
!ifndef ICON
  !define ICON "build\icon.ico"
!endif

Name "MicroPilot 便携版缓存清理工具"
OutFile "${OUTFILE}"
RequestExecutionLevel user
Icon "${ICON}"
ShowInstDetails nevershow

VIProductVersion "2.1.0.0"
VIAddVersionKey "ProductName" "MicroPilot 便携版缓存清理工具"
VIAddVersionKey "CompanyName" "MicroPilot"
VIAddVersionKey "FileDescription" "清除 MicroPilot 便携版缓存目录"
VIAddVersionKey "FileVersion" "2.1.0"
VIAddVersionKey "ProductVersion" "2.1.0-beta"
VIAddVersionKey "LegalCopyright" "Copyright (C) 2026 MicroPilot"

Section "Clean"
  StrCpy $0 "$LOCALAPPDATA\MicroPilotPortable"
  StrCpy $1 "notfound"
  ${If} ${FileExists} "$0\*.*"
  ${OrIf} ${FileExists} "$0\*"
    RMDir /r "$0"
    StrCpy $1 "done"
    ${If} ${FileExists} "$0\*.*"
    ${OrIf} ${FileExists} "$0\*"
      StrCpy $1 "fail"
    ${EndIf}
  ${EndIf}

  IfSilent done
  ${If} $1 == "notfound"
    MessageBox MB_OK|MB_ICONINFORMATION "未找到便携版缓存，无需清理。$\r$\n$\r$\n$0"
  ${ElseIf} $1 == "fail"
    MessageBox MB_OK|MB_ICONSTOP "删除失败：可能有 MicroPilot 便携版正在运行，请先关闭后重试。$\r$\n$\r$\n$0"
  ${Else}
    MessageBox MB_OK|MB_ICONINFORMATION "已清理便携版缓存：$\r$\n$0$\r$\n$\r$\n下次启动便携版时会重新解压运行文件（首次约 20~25 秒）。"
  ${EndIf}
done:
SectionEnd
