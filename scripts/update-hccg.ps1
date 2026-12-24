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
    Copy-Item -Path (Join-Path $src '*') -Destination $root -Recurse -Force
    Write-Host ''
    Write-Host '[完成] 已更新至最新版！請開啟 chrome://extensions 點一下「公文自動填入」的「重新載入」按鈕即可生效。'
} finally {
    if (Test-Path $zip) { Remove-Item $zip -Force -ErrorAction SilentlyContinue }
    if (Test-Path $tmp) { Remove-Item $tmp -Recurse -Force -ErrorAction SilentlyContinue }
}
