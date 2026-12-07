@echo off
setlocal EnableExtensions
cd /d "%~dp0"
title Anian
set "ELECTRON_RUN_AS_NODE="
rem Keep this version in sync with package.json -> devDependencies.electron.
set "ELECTRON_VERSION=45.6.1"
set "RUNTIME_ARCH=x64"
if /I "%PROCESSOR_ARCHITECTURE%"=="ARM64" set "RUNTIME_ARCH=arm64"
if /I "%PROCESSOR_ARCHITECTURE%"=="x86" if not defined PROCESSOR_ARCHITEW6432 set "RUNTIME_ARCH=ia32"
set "RUNTIME_DIR=%~dp0.runtime\electron-v%ELECTRON_VERSION%-win32-%RUNTIME_ARCH%"
set "RUNTIME_EXE=%RUNTIME_DIR%\electron.exe"
set "RUNTIME_ZIP=%TEMP%\anian-electron-%RANDOM%.zip"

if not exist "package.json" (
  echo Cannot find package.json next to this launcher.
  echo Please keep the launcher in the project folder.
  pause
  exit /b 1
)

if exist "node_modules\electron\dist\electron.exe" goto :launch_dev_runtime
if exist "%RUNTIME_EXE%" goto :launch_portable

:download
echo.
echo ============================================================
echo  Anian - first launch
echo ============================================================
echo  The Electron runtime is not installed yet.
echo  Downloading the portable runtime once, about 160 MB.
echo  This can take a few minutes depending on network.
echo  This needs an internet connection; Node.js is not required.
echo.
where powershell.exe >nul 2>nul
if errorlevel 1 goto :no_powershell
if not exist ".runtime" mkdir ".runtime"
powershell.exe -NoProfile -ExecutionPolicy Bypass -Command "$ErrorActionPreference='Stop'; $ProgressPreference='Continue'; [Net.ServicePointManager]::SecurityProtocol=[Net.SecurityProtocolType]::Tls12; Invoke-WebRequest -UseBasicParsing -Uri 'https://npmmirror.com/mirrors/electron/%ELECTRON_VERSION%/electron-v%ELECTRON_VERSION%-win32-%RUNTIME_ARCH%.zip' -OutFile '%RUNTIME_ZIP%'"
if errorlevel 1 goto :download_failed
echo.
echo Extracting...
powershell.exe -NoProfile -ExecutionPolicy Bypass -Command "$ErrorActionPreference='Stop'; Expand-Archive -LiteralPath '%RUNTIME_ZIP%' -DestinationPath '%RUNTIME_DIR%' -Force"
if errorlevel 1 goto :download_failed
del "%RUNTIME_ZIP%" >nul 2>nul
if not exist "%RUNTIME_EXE%" goto :download_failed
goto :launch_portable

:launch_dev_runtime
start "" "node_modules\electron\dist\electron.exe" .
exit /b 0

:launch_portable
start "" "%RUNTIME_EXE%" .
exit /b 0

:no_powershell
echo Windows PowerShell was not found.
echo Please use Windows 10 or 11, or install PowerShell.
pause
exit /b 1

:download_failed
echo.
echo Could not download or unpack the Electron runtime.
echo.
echo Check your network or proxy, then run this launcher again.
echo Manual download:
echo   https://npmmirror.com/mirrors/electron/%ELECTRON_VERSION%/electron-v%ELECTRON_VERSION%-win32-%RUNTIME_ARCH%.zip
echo Unpack it into:
echo   %RUNTIME_DIR%
echo.
pause
exit /b 1
