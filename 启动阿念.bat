@echo off
setlocal EnableExtensions
cd /d "%~dp0"
title Anian
set "ELECTRON_RUN_AS_NODE="
rem Keep this version in sync with package.json devDependencies electron.
set "ELECTRON_VERSION=45.6.1"
set "RUNTIME_ARCH=x64"
if /I "%PROCESSOR_ARCHITECTURE%"=="ARM64" set "RUNTIME_ARCH=arm64"
if /I "%PROCESSOR_ARCHITECTURE%"=="x86" if not defined PROCESSOR_ARCHITEW6432 set "RUNTIME_ARCH=ia32"
set "RUNTIME_DIR=%~dp0.runtime\electron-v%ELECTRON_VERSION%-win32-%RUNTIME_ARCH%"
set "RUNTIME_EXE=%RUNTIME_DIR%\electron.exe"
set "RUNTIME_ZIP=%TEMP%\anian-electron-%RANDOM%.zip"
set "LAUNCHER_LOG=%~dp0launcher.log"
set "CHROMIUM_LOG=%~dp0launcher-chromium.log"
set "APP_LOG=%APPDATA%\Anian\startup.log"

if not exist "package.json" (
  echo Cannot find package.json next to this launcher.
  echo Please keep the launcher in the project folder.
  pause
  exit /b 1
)

echo [%DATE% %TIME%] launcher start>> "%LAUNCHER_LOG%" 2>nul
echo cwd=%CD%>> "%LAUNCHER_LOG%" 2>nul

if exist "node_modules\electron\dist\electron.exe" (
  if exist "node_modules\electron\dist\resources.pak" (
    if exist "node_modules\electron\dist\icudtl.dat" (
      if exist "node_modules\electron\dist\resources\default_app.asar" goto :launch_dev_runtime
    )
  )
)
goto :check_portable

:check_portable
set "RUNTIME_OK=1"
if not exist "%RUNTIME_EXE%" set "RUNTIME_OK="
if not exist "%RUNTIME_DIR%\resources.pak" set "RUNTIME_OK="
if not exist "%RUNTIME_DIR%\icudtl.dat" set "RUNTIME_OK="
if not exist "%RUNTIME_DIR%\resources\default_app.asar" set "RUNTIME_OK="
if defined RUNTIME_OK goto :launch_portable
if exist "%RUNTIME_DIR%" (
  echo Existing portable runtime is incomplete. Removing it...
  rd /s /q "%RUNTIME_DIR%"
)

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
echo [%DATE% %TIME%] downloading runtime>> "%LAUNCHER_LOG%" 2>nul
powershell.exe -NoProfile -ExecutionPolicy Bypass -Command "$ErrorActionPreference='Stop'; $ProgressPreference='Continue'; [Net.ServicePointManager]::SecurityProtocol=[Net.SecurityProtocolType]::Tls12; Invoke-WebRequest -UseBasicParsing -Uri 'https://npmmirror.com/mirrors/electron/%ELECTRON_VERSION%/electron-v%ELECTRON_VERSION%-win32-%RUNTIME_ARCH%.zip' -OutFile '%RUNTIME_ZIP%'"
if errorlevel 1 goto :download_failed
echo.
echo Extracting...
echo [%DATE% %TIME%] extracting runtime>> "%LAUNCHER_LOG%" 2>nul
powershell.exe -NoProfile -ExecutionPolicy Bypass -Command "$ErrorActionPreference='Stop'; Expand-Archive -LiteralPath '%RUNTIME_ZIP%' -DestinationPath '%RUNTIME_DIR%' -Force"
if errorlevel 1 goto :download_failed
del "%RUNTIME_ZIP%" >nul 2>nul
if not exist "%RUNTIME_EXE%" goto :download_failed
if not exist "%RUNTIME_DIR%\resources.pak" goto :download_failed
if not exist "%RUNTIME_DIR%\icudtl.dat" goto :download_failed
if not exist "%RUNTIME_DIR%\resources\default_app.asar" goto :download_failed
goto :launch_portable

:launch_dev_runtime
set "CHOSEN_RUNTIME=%CD%\node_modules\electron\dist\electron.exe"
set "CHOSEN_DIST=%CD%\node_modules\electron\dist"
echo [%DATE% %TIME%] using dev runtime>> "%LAUNCHER_LOG%" 2>nul
rem Some archive tools extract Electron as Low integrity, which prevents
rem Chromium from writing its profile and makes the renderer crash.
icacls "%CHOSEN_DIST%" /setintegritylevel "(OI)(CI)Medium" /T /C >nul 2>&1
goto :start_app

:launch_portable
set "CHOSEN_RUNTIME=%RUNTIME_EXE%"
set "CHOSEN_DIST=%RUNTIME_DIR%"
echo [%DATE% %TIME%] using portable runtime>> "%LAUNCHER_LOG%" 2>nul
icacls "%CHOSEN_DIST%" /setintegritylevel "(OI)(CI)Medium" /T /C >nul 2>&1
goto :start_app

:start_app
echo [%DATE% %TIME%] starting %CHOSEN_RUNTIME%>> "%LAUNCHER_LOG%" 2>nul
start "" "%CHOSEN_RUNTIME%" . --enable-logging --log-file="%CHROMIUM_LOG%"
timeout /t 3 /nobreak >nul
tasklist /FI "IMAGENAME eq electron.exe" /NH 2>nul | find /I "electron.exe" >nul
if errorlevel 1 goto :launch_failed
exit /b 0

:launch_failed
echo.
echo The app did not stay running.
echo Startup log: %APP_LOG%
echo Launcher log: %LAUNCHER_LOG%
echo Electron log: %CHROMIUM_LOG%
echo.
echo If Anian is already in the system tray, right-click it and choose Quit,
echo then run this launcher again.
echo Send the startup.log file for diagnosis.
pause
exit /b 1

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
