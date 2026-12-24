$ErrorActionPreference = 'Stop'
[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12

$root = (Resolve-Path (Join-Path $PSScriptRoot '..')).Path
$url = 'https://github.com/hhjht11005-ZJ/tw-school-gongwen-autofill/archive/refs/heads/feat/hsinchu-city.zip'
$stamp = [DateTime]::Now.ToString('yyyyMMddHHmmss')
$zip = Join-Path $env:TEMP "hccg-gongwen-$stamp.zip"
$tmp = Join-Path $env:TEMP "hccg-gongwen-$stamp"

try {
    Write-Host '正在從 GitHub 下載最新版本（feat/hsinchu-city）...'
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
    $m = Get-Content (Join-Path $root 'extension\manifest.json') -Raw -Encoding UTF8 | ConvertFrom-Json
    Write-Host ''
    Write-Host "[完成] 已更新 $copied 個檔案：$($m.name) v$($m.version)"
    Write-Host '請開啟 chrome://extensions 點一下「重新載入」，並將已開啟的「我的設定」分頁按 F5 重新整理即可生效！'
} finally {
    if (Test-Path $zip) { Remove-Item $zip -Force -ErrorAction SilentlyContinue }
    if (Test-Path $tmp) { Remove-Item $tmp -Recurse -Force -ErrorAction SilentlyContinue }
}
