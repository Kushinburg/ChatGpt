@echo off
setlocal

set "SCRIPT_DIR=%~dp0"
set "BOOTSTRAP_PS1=%SCRIPT_DIR%windows-bootstrap.ps1"

where powershell >nul 2>nul
if errorlevel 1 (
  echo [Independent Store Finder] PowerShell is required but was not found.
  echo Please install Windows PowerShell 5.1+ or PowerShell 7, then run this launcher again.
  pause
  exit /b 1
)

if not exist "%BOOTSTRAP_PS1%" (
  echo [Independent Store Finder] Missing bootstrap script:
  echo %BOOTSTRAP_PS1%
  pause
  exit /b 1
)

echo [Independent Store Finder] Starting bootstrap...
powershell -NoProfile -ExecutionPolicy Bypass -File "%BOOTSTRAP_PS1%"
set "EXIT_CODE=%ERRORLEVEL%"

if not "%EXIT_CODE%"=="0" (
  echo.
  echo [Independent Store Finder] Bootstrap ended with code %EXIT_CODE%.
  echo Review the messages above for next steps.
  pause
)

exit /b %EXIT_CODE%
