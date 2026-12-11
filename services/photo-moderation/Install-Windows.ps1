param([string]$Python = 'python')
$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'
$root = $PSScriptRoot
$taskName = 'OnlyFachos-PhotoModeration'
$account = [Security.Principal.WindowsIdentity]::GetCurrent().Name
$existing = Get-ScheduledTask -TaskName $taskName -ErrorAction SilentlyContinue
if ($existing) { throw 'Service task already exists; review it before updating this installation.' }

# All dependencies and model files stay in this service's virtual environment.
& $Python -m venv (Join-Path $root '.venv')
if ($LASTEXITCODE -ne 0) { throw 'Virtual environment creation failed' }
$runtime = Join-Path $root '.venv\Scripts\python.exe'
& $runtime -m pip install --disable-pip-version-check -r (Join-Path $root 'requirements.txt')
if ($LASTEXITCODE -ne 0) { throw 'Private detector dependency installation failed' }
& $runtime -c 'import onnxruntime'
if ($LASTEXITCODE -ne 0) {
    throw 'ONNX cannot load. Check the Microsoft Visual C++ 2015-2022 x64 runtime: https://aka.ms/vs/17/release/vc_redist.x64.exe'
}

# Generate on the mini PC, never in a command argument or deployment log.
$configFile = Join-Path $root 'private-config.json'
if (-not (Test-Path -LiteralPath $configFile)) {
    $bytes = New-Object byte[] 32
    $random = [Security.Cryptography.RandomNumberGenerator]::Create()
    try { $random.GetBytes($bytes) } finally { $random.Dispose() }
    $token = ([BitConverter]::ToString($bytes)).Replace('-', '').ToLowerInvariant()
    [IO.File]::WriteAllText($configFile, (@{ token = $token } | ConvertTo-Json), (New-Object Text.UTF8Encoding($false)))
}
$acl = New-Object Security.AccessControl.FileSecurity
$acl.SetAccessRuleProtection($true, $false)
foreach ($identity in @($account, 'NT AUTHORITY\SYSTEM')) {
    $acl.AddAccessRule((New-Object Security.AccessControl.FileSystemAccessRule($identity, 'FullControl', 'Allow')))
}
Set-Acl -LiteralPath $configFile -AclObject $acl

$action = New-ScheduledTaskAction -Execute 'powershell.exe' `
    -Argument ('-NoProfile -NonInteractive -ExecutionPolicy RemoteSigned -File "' + (Join-Path $root 'windows-run.ps1') + '"') `
    -WorkingDirectory $root
# S4U: no stored Windows password and no interactive session required.
$principal = New-ScheduledTaskPrincipal -UserId $account -LogonType S4U -RunLevel Limited
$settings = New-ScheduledTaskSettingsSet -StartWhenAvailable -RestartCount 3 `
    -RestartInterval (New-TimeSpan -Minutes 1) -ExecutionTimeLimit ([TimeSpan]::Zero) `
    -MultipleInstances IgnoreNew -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries
Register-ScheduledTask -TaskName $taskName -Action $action -Trigger (New-ScheduledTaskTrigger -AtStartup) `
    -Principal $principal -Settings $settings -Description 'OnlyFachos private CPU photo detector, loopback only' | Out-Null
Start-ScheduledTask -TaskName $taskName
Write-Output 'Private detector installed; verify authenticated loopback health before configuring the backend.'
