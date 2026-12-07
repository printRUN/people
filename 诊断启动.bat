@echo off
setlocal EnableExtensions
cd /d "%~dp0"
title Anian diagnostics
set "ELECTRON_RUN_AS_NODE="
set "LOG=%~dp0startup-debug.log"

if not exist "node_modules\electron\dist\electron.exe" (
  echo Electron runtime is missing.
  echo First double-click start-anian.bat and choose Y to install dependencies.
  pause
  exit /b 1
)

echo Starting Electron with console output...
echo Log file: %LOG%
echo.
echo Keep this window open until the app exits.
echo.
"node_modules\electron\dist\electron.exe" . --enable-logging > "%LOG%" 2>&1
set "CODE=%ERRORLEVEL%"
echo.
echo Electron exited with code %CODE%.
echo If the window did not appear, send startup-debug.log for diagnosis.
pause
exit /b %CODE%
