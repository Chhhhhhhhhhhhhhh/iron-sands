Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'
Set-Location -LiteralPath $PSScriptRoot
$port = 4178
Write-Host "Iron Sands: http://127.0.0.1:$port"
Write-Host 'Press Ctrl+C to stop. You can also open index.html directly.'
python -m http.server $port --bind 127.0.0.1 --directory $PSScriptRoot
