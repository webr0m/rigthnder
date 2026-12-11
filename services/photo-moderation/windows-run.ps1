$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'
$root = $PSScriptRoot
$config = Get-Content -LiteralPath (Join-Path $root 'private-config.json') -Raw | ConvertFrom-Json
if (-not $config.token -or $config.token.Length -lt 32) { throw 'Invalid private service configuration' }
$env:PHOTO_MODERATION_TOKEN = $config.token
$env:PHOTO_MODERATION_BIND = '127.0.0.1'
$env:PORT = '8181'
$env:PYTHONDONTWRITEBYTECODE = '1'
$env:PYTHONUNBUFFERED = '1'
([Diagnostics.Process]::GetCurrentProcess()).PriorityClass = 'BelowNormal'
Set-Location -LiteralPath $root
& (Join-Path $root '.venv\Scripts\python.exe') (Join-Path $root 'server.py') `
    1>> (Join-Path $root 'service.log') 2>> (Join-Path $root 'service-error.log')
exit $LASTEXITCODE
