@echo off
cd /d "%TEMP%"
set "HCCG_BAT=%~f0"
set "HCCG_PS1=%TEMP%\hccg-install-%RANDOM%-%RANDOM%.ps1"
powershell.exe -NoProfile -ExecutionPolicy Bypass -Command "$l=[IO.File]::ReadAllLines($env:HCCG_BAT,[Text.Encoding]::UTF8); $i=[Array]::IndexOf($l,'###POWERSHELL###'); if($i -lt 0){throw 'Marker not found'}; [IO.File]::WriteAllText($env:HCCG_PS1,($l[($i+1)..($l.Length-1)] -join [Environment]::NewLine),(New-Object Text.UTF8Encoding $true))"
if not exist "%HCCG_PS1%" (
  echo [ERROR] Failed to prepare installer script.
  pause
  exit /b 1
)
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%HCCG_PS1%"
set "RC=%errorlevel%"
del /f /q "%HCCG_PS1%" >nul 2>&1
echo.
pause
exit /b %RC%
###POWERSHELL###
$ErrorActionPreference = 'Stop'
[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12

$dest = Join-Path $env:LOCALAPPDATA 'hccg-gongwen-autofill'
$extDir = Join-Path $dest 'extension'
$stamp = [DateTime]::Now.ToString('yyyyMMddHHmmss')
$zip = Join-Path $env:TEMP "hccg-install-$stamp.zip"
$tmp = Join-Path $env:TEMP "hccg-install-$stamp"
$url = 'https://github.com/hhjht11005-ZJ/tw-school-gongwen-autofill/archive/refs/heads/feat/hsinchu-city.zip'

try {
    Write-Host '正在安裝「公文自動填入小幫手（新竹市公文系統）」...'
    Write-Host "目標資料夾：$dest"
    Write-Host ''

    $src = $null
    $batDir = Split-Path -Parent $env:HCCG_BAT
    $localRootCandidate = $null
    if (Test-Path (Join-Path $batDir 'extension\manifest.json')) {
        $localRootCandidate = $batDir
    } else {
        $parentDir = Split-Path -Parent $batDir
        if ($parentDir -and (Test-Path (Join-Path $parentDir 'extension\manifest.json'))) {
            $localRootCandidate = $parentDir
        }
    }

    if ($localRootCandidate) {
        $src = $localRootCandidate
        Write-Host "偵測到本機／NAS 完整套件，直接從這裡複製：$src"
    } else {
        Write-Host '正在從 GitHub 下載最新版本（免安裝 Git）...'
        Invoke-WebRequest -Uri $url -OutFile $zip -UseBasicParsing
        Expand-Archive -Path $zip -DestinationPath $tmp -Force
        $src = (Get-ChildItem -Path $tmp -Directory | Select-Object -First 1).FullName
        if (-not $src) {
            throw '解壓縮後找不到專案資料夾。'
        }
    }

    New-Item -ItemType Directory -Path $dest -Force | Out-Null
    foreach ($sub in @('extension', 'scripts', 'docs', 'test', 'tools')) {
        $nest = Join-Path (Join-Path $dest $sub) $sub
        if (Test-Path $nest) { Remove-Item $nest -Recurse -Force -ErrorAction SilentlyContinue }
    }

    $copied = 0
    Get-ChildItem -Path $src -Recurse -File | ForEach-Object {
        $rel = $_.FullName.Substring($src.Length).TrimStart('\', '/')
        $dst = Join-Path $dest $rel
        $dir = Split-Path -Parent $dst
        if (-not (Test-Path $dir)) { New-Item -ItemType Directory -Path $dir -Force | Out-Null }
        Copy-Item -LiteralPath $_.FullName -Destination $dst -Force
        $copied++
    }

    $manifestPath = Join-Path $extDir 'manifest.json'
    if (-not (Test-Path $manifestPath)) {
        throw "複製完成後找不到 $manifestPath"
    }
    $m = Get-Content -LiteralPath $manifestPath -Raw -Encoding UTF8 | ConvertFrom-Json
    Write-Host "[完成] 已安裝 $copied 個檔案：$($m.name) v$($m.version)" -ForegroundColor Green

    $clipOk = $false
    try {
        Set-Clipboard -Value $extDir
        $clipOk = $true
    } catch {
        try {
            $extDir | clip.exe
            $clipOk = $true
        } catch {
            Write-Host "[提醒] 無法自動複製剪貼簿：$($_.Exception.Message)" -ForegroundColor Yellow
        }
    }
    if ($clipOk) {
        Write-Host "[完成] 已自動複製擴充功能路徑至剪貼簿：$extDir" -ForegroundColor Green
    }

    try {
        $desktop = [Environment]::GetFolderPath('Desktop')
        $lnkPath = Join-Path $desktop 'Update-HCCG-Gongwen.lnk'
        $ws = New-Object -ComObject WScript.Shell
        $lnk = $ws.CreateShortcut($lnkPath)
        $lnk.TargetPath = Join-Path $dest 'scripts\update-hccg.bat'
        $lnk.WorkingDirectory = $dest
        $lnk.Description = 'Update Hsinchu City Gongwen Autofill'
        $lnk.Save()
        if (Test-Path -LiteralPath $lnkPath) {
            Write-Host "[完成] 已建立桌面更新捷徑：$lnkPath" -ForegroundColor Green
        } else {
            Write-Host "[提醒] 無法確認桌面捷徑是否建立成功：$lnkPath" -ForegroundColor Yellow
        }
    } catch {
        Write-Host "[提醒] 無法建立桌面捷徑：$($_.Exception.Message)" -ForegroundColor Yellow
    }

    try {
        Start-Process explorer.exe -ArgumentList $dest
    } catch {
        Write-Host "[提醒] 無法自動開啟資料夾：$($_.Exception.Message)" -ForegroundColor Yellow
    }

    Write-Host ''
    Write-Host '================================================================'
    Write-Host '接下來只要照這 3 步完成 Chrome 設定：'
    Write-Host ''
    Write-Host '1. 擴充功能路徑：'
    Write-Host "   $extDir"
    Write-Host ''
    Write-Host '2. 打開 Chrome 網址列輸入：chrome://extensions'
    Write-Host '   → 開啟右上角「開發人員模式」'
    Write-Host '   → 點左上角「載入未封裝項目」'
    Write-Host '   → 在資料夾路徑列按 Ctrl+V 貼上（或直接貼上方路徑），選取 extension 資料夾'
    Write-Host ''
    Write-Host '3. 設定頁自動開啟後：'
    Write-Host '   → 按「匯入設定檔」選資訊組長提供的 .json 檔'
    Write-Host '   → 點選自己職稱的一鍵範例並填入自己的檔號'
    Write-Host '   → 按「儲存並套用」即可開工！'
    Write-Host ''
    Write-Host '（日後更新只要雙擊桌面 Update-HCCG-Gongwen 捷徑，再到 chrome://extensions 按重新載入）'
    Write-Host '================================================================'
} catch {
    Write-Host ''
    Write-Host "[錯誤] 安裝失敗：$($_.Exception.Message)" -ForegroundColor Red
    Write-Host '請確認網路是否可連上 GitHub，或將本視窗錯誤訊息回報給資訊組長。' -ForegroundColor Yellow
    Write-Host "手動下載網址：$url"
    exit 1
} finally {
    if (Test-Path -LiteralPath $zip) { Remove-Item -LiteralPath $zip -Force -ErrorAction SilentlyContinue }
    if (Test-Path -LiteralPath $tmp) { Remove-Item -LiteralPath $tmp -Recurse -Force -ErrorAction SilentlyContinue }
}
