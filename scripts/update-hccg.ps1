$ErrorActionPreference = 'Stop'
[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12

$root = (Resolve-Path (Join-Path $PSScriptRoot '..')).Path
$url = 'https://github.com/hhjht11005-ZJ/tw-school-gongwen-autofill/archive/refs/heads/feat/hsinchu-city.zip'
$stamp = [DateTime]::Now.ToString('yyyyMMddHHmmss')
$zip = Join-Path $env:TEMP "hccg-gongwen-$stamp.zip"
$tmp = Join-Path $env:TEMP "hccg-gongwen-$stamp"

try {
    Write-Host '正在更新新竹市公文小幫手（feat/hsinchu-city）...'
    Write-Host "目標資料夾：$root"

    $updatedByGit = $false
    if ((Test-Path (Join-Path $root '.git')) -and (Get-Command git -ErrorAction SilentlyContinue)) {
        git -C $root pull --ff-only origin feat/hsinchu-city
        if ($LASTEXITCODE -eq 0) {
            $updatedByGit = $true
        } else {
            Write-Host '[提醒] git pull 失敗，改用免 Git 方式下載更新...' -ForegroundColor Yellow
        }
    }

    $copied = $null
    if (-not $updatedByGit) {
        Write-Host '正在從 GitHub 下載最新版本...'
        Invoke-WebRequest -Uri $url -OutFile $zip -UseBasicParsing
        Expand-Archive -Path $zip -DestinationPath $tmp -Force
        $src = (Get-ChildItem -Path $tmp -Directory | Select-Object -First 1).FullName
        if (-not $src) {
            throw '解壓縮後找不到專案資料夾。'
        }
        # 清除舊版 PowerShell 5.1 Copy-Item -Recurse 可能誤嵌的子資料夾
        foreach ($sub in @('extension', 'scripts', 'docs', 'test', 'tools')) {
            $nest = Join-Path (Join-Path $root $sub) $sub
            if (Test-Path $nest) { Remove-Item $nest -Recurse -Force -ErrorAction SilentlyContinue }
        }
        $copied = 0
        Get-ChildItem -Path $src -Recurse -File | ForEach-Object {
            $rel = $_.FullName.Substring($src.Length).TrimStart('\', '/')
            $dst = Join-Path $root $rel
            $dir = Split-Path -Parent $dst
            if (-not (Test-Path $dir)) { New-Item -ItemType Directory -Path $dir -Force | Out-Null }
            Copy-Item -LiteralPath $_.FullName -Destination $dst -Force
            $copied++
        }
    }

    $m = Get-Content -LiteralPath (Join-Path $root 'extension\manifest.json') -Raw -Encoding UTF8 | ConvertFrom-Json
    Write-Host ''
    if ($null -ne $copied) {
        Write-Host "[完成] 已更新 $copied 個檔案：$($m.name) v$($m.version)" -ForegroundColor Green
    } else {
        Write-Host "[完成] 已透過 Git 更新至最新：$($m.name) v$($m.version)" -ForegroundColor Green
    }
    Write-Host '請開啟 chrome://extensions 點一下「重新載入」，並將已開啟的「我的設定」分頁按 F5 重新整理即可生效！'
} catch {
    Write-Host ''
    Write-Host "[錯誤] 更新失敗：$($_.Exception.Message)" -ForegroundColor Red
    Write-Host '請確認網路連線是否正常，或將本視窗錯誤訊息回報給資訊組長。' -ForegroundColor Yellow
    exit 1
} finally {
    if (Test-Path -LiteralPath $zip) { Remove-Item -LiteralPath $zip -Force -ErrorAction SilentlyContinue }
    if (Test-Path -LiteralPath $tmp) { Remove-Item -LiteralPath $tmp -Recurse -Force -ErrorAction SilentlyContinue }
}
