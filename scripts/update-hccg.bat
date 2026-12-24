@echo off
set "HCCG_UPD_DIR=%~dp0"
cd /d "%TEMP%"
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%HCCG_UPD_DIR%update-hccg.ps1"
echo.
pause
