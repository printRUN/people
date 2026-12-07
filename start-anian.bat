@echo off
setlocal EnableExtensions
cd /d "%~dp0"
title Anian
set "ELECTRON_RUN_AS_NODE="

if not exist "package.json" (
  echo Cannot find package.json next to this launcher.
  echo Please keep the launcher in the project folder.
  pause
  exit /b 1
)

if exist "node_modules\electron\dist\electron.exe" goto :launch

:check_deps
echo.
echo Electron runtime is missing.
echo The GitHub source does not include node_modules; it must be installed once.
echo.
where npm >nul 2>nul
if errorlevel 1 goto :no_npm
set "DO_INSTALL="
set /p "DO_INSTALL=Install dependencies now? [Y/N] "
if /I "%DO_INSTALL%"=="Y" goto :install
goto :cancelled

:install
echo.
echo Running npm install...
call npm install --no-audit --no-fund
if exist "node_modules\electron\dist\electron.exe" goto :launch
echo.
echo npm finished, but the Electron binary was not downloaded.
echo Trying the Electron install script through the npmmirror CDN...
if exist "node_modules\electron\install.js" (
  set "ELECTRON_MIRROR=https://npmmirror.com/mirrors/electron/"
  node "node_modules\electron\install.js"
)
if exist "node_modules\electron\dist\electron.exe" goto :launch
echo.
echo The Electron runtime is still missing.
echo Retrying npm install once with the mirror...
set "ELECTRON_MIRROR=https://npmmirror.com/mirrors/electron/"
call npm install --no-audit --no-fund
if exist "node_modules\electron\dist\electron.exe" goto :launch
goto :install_failed

:launch
start "" "node_modules\electron\dist\electron.exe" .
exit /b 0

:no_npm
echo Node.js and npm were not found.
echo Install Node.js 20 or newer from https://nodejs.org/
echo Then double-click this launcher again.
pause
exit /b 1

:cancelled
echo Cancelled.
echo Run "npm install" in this folder, then launch again.
pause
exit /b 1

:install_failed
echo.
echo npm finished, but the Electron runtime is still missing.
echo Open a terminal in this folder and run:
echo   npm install
echo If the Electron download is slow or blocked, run:
echo   set ELECTRON_MIRROR=https://npmmirror.com/mirrors/electron/
echo   npm install
pause
exit /b 1
