@echo off
chcp 65001 >nul
setlocal
echo 正在下載並安裝「公文自動填入小幫手（新竹市公文系統）」...
echo （免安裝 Git，自動安裝至 %%LOCALAPPDATA%%\hccg-gongwen-autofill）
echo.

powershell -NoProfile -ExecutionPolicy Bypass -Command "$ErrorActionPreference='Stop'; [Net.ServicePointManager]::SecurityProtocol=[Net.SecurityProtocolType]::Tls12; $dest=Join-Path $env:LOCALAPPDATA 'hccg-gongwen-autofill'; $stamp=[DateTime]::Now.ToString('yyyyMMddHHmmss'); $zip=Join-Path $env:TEMP ('hccg-install-'+$stamp+'.zip'); $tmp=Join-Path $env:TEMP ('hccg-install-'+$stamp); try { Invoke-WebRequest -Uri 'https://github.com/hhjht11005-ZJ/tw-school-gongwen-autofill/archive/refs/heads/feat/hsinchu-city.zip' -OutFile $zip -UseBasicParsing; Expand-Archive -Path $zip -DestinationPath $tmp -Force; $src=(Get-ChildItem -Path $tmp -Directory | Select-Object -First 1).FullName; if (-not $src) { throw 'Extract failed' }; New-Item -ItemType Directory -Path $dest -Force | Out-Null; foreach($sub in @('extension','scripts','docs','test','tools')){ $nest=Join-Path (Join-Path $dest $sub) $sub; if(Test-Path $nest){ Remove-Item $nest -Recurse -Force -ErrorAction SilentlyContinue } }; Get-ChildItem -Path $src -Recurse -File | ForEach-Object { $rel=$_.FullName.Substring($src.Length).TrimStart('\','/'); $dst=Join-Path $dest $rel; $dir=Split-Path -Parent $dst; if(-not (Test-Path $dir)){ New-Item -ItemType Directory -Path $dir -Force | Out-Null }; Copy-Item -LiteralPath $_.FullName -Destination $dst -Force }; $extDir=Join-Path $dest 'extension'; try { Set-Clipboard -Value $extDir } catch {}; try { $ws=New-Object -ComObject WScript.Shell; $lnk=$ws.CreateShortcut((Join-Path ([Environment]::GetFolderPath('Desktop')) 'Update-HCCG-Gongwen.lnk')); $lnk.TargetPath=(Join-Path $dest 'scripts\update-hccg.bat'); $lnk.WorkingDirectory=$dest; $lnk.Save() } catch {} } finally { if (Test-Path $zip) { Remove-Item $zip -Force -ErrorAction SilentlyContinue }; if (Test-Path $tmp) { Remove-Item $tmp -Recurse -Force -ErrorAction SilentlyContinue } }"

if %errorlevel% neq 0 (
  echo.
  echo [錯誤] 下載或安裝失敗！
  echo 請確認網路是否可連上 GitHub，或改用瀏覽器下載 ZIP 手動解壓縮：
  echo https://github.com/hhjht11005-ZJ/tw-school-gongwen-autofill/archive/refs/heads/feat/hsinchu-city.zip
  echo.
  pause
  exit /b 1
)

start "" explorer.exe "%LOCALAPPDATA%\hccg-gongwen-autofill"
echo.
echo ================================================================
echo [完成] 安裝成功！接下來只要照這 3 步完成 Chrome 設定：
echo.
echo 1. 擴充功能路徑已自動複製到剪貼簿：
echo    %LOCALAPPDATA%\hccg-gongwen-autofill\extension
echo.
echo 2. 打開 Chrome 網址列輸入：chrome://extensions
echo    → 開啟右上角「開發人員模式」
echo    → 點左上角「載入未封裝項目」
echo    → 在資料夾路徑列直接按 Ctrl+V 貼上，選取 extension 資料夾
echo.
echo 3. 設定頁自動開啟後：
echo    → 按「匯入設定檔」選資訊組長提供的 .json 檔
echo    → 點選自己職稱的一鍵範例並填入自己的檔號
echo    → 按「儲存並套用」即可開工！
echo.
echo （桌面已建立 Update-HCCG-Gongwen 捷徑，日後雙擊即可一鍵更新）
echo ================================================================
echo.
pause
