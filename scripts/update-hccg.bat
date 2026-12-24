@echo off
chcp 65001 >nul
cd /d "%~dp0.."
echo 正在更新新竹市公文小幫手（feat/hsinchu-city）...
git pull --ff-only origin feat/hsinchu-city
echo.
if %errorlevel%==0 (
  echo [完成] 請開啟 chrome://extensions 點一下「公文自動填入」的「重新載入」按鈕即可生效！
) else (
  echo [提醒] 更新失敗，請確認本機是否有未提交的修改，或網路連線是否正常。
)
echo.
pause
