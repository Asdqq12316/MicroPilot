@echo off
setlocal
chcp 65001 >nul
set "TARGET=%LOCALAPPDATA%\MicroPilotPortable"
echo ============================================
echo  MicroPilot 便携版缓存清理工具
echo ============================================
echo 缓存目录: %TARGET%
if not exist "%TARGET%" (
  echo.
  echo 未找到便携版缓存，无需清理。
  if /i not "%~1"=="/S" pause
  exit /b 0
)
echo.
echo 正在删除缓存...
rmdir /s /q "%TARGET%" 2>nul
if exist "%TARGET%" (
  echo.
  echo 删除失败：可能有 MicroPilot 便携版正在运行，请先关闭后重试。
  if /i not "%~1"=="/S" pause
  exit /b 1
)
echo.
echo 已清理便携版缓存。下次启动便携版时会重新解压运行文件（首次约 20~25 秒）。
if /i not "%~1"=="/S" pause
exit /b 0
