@echo off
setlocal EnableDelayedExpansion

echo ===================================
echo   Building Skirk Macro App (Cryss)
echo   (Backend Disabled Mode)
echo ===================================

echo.
echo [1/1] Building Electron UI...

cd src\UI

REM Remove previous Electron output
if exist "..\..\build\app" rmdir /s /q "..\..\build\app"

call pnpm package:win

if %errorlevel% neq 0 (
    echo.
    echo [ERROR] Failed to build Electron UI!
    pause
    exit /b %errorlevel%
)

cd ..\..

echo.
echo ===================================
echo   BUILD SUCCESSFUL!
echo ===================================
echo.
echo Electron app:
echo   build\app\win-unpacked\Cryss.exe
echo.
pause
