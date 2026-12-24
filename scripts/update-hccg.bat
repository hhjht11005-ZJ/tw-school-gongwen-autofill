@echo off
chcp 65001 >nul
cd /d "%~dp0.."
echo 正在更新新竹市公文小幫手（feat/hsinchu-city）...
if exist ".git" (
  where git >nul 2>&1
  if %errorlevel%==0 (
    git pull --ff-only origin feat/hsinchu-city
    if %errorlevel%==0 (
      echo.
      echo [完成] 請開啟 chrome://extensions 點一下「公文自動填入」的「重新載入」按鈕即可生效！
      echo.
      pause
      exit /b 0
    )
    echo [提醒] git pull 失敗，改用免 Git 方式下載更新...
  )
)
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0update-hccg.ps1"
if %errorlevel% neq 0 (
  echo.
  echo [提醒] 更新失敗，請確認網路連線是否正常。
)
echo.
pause
