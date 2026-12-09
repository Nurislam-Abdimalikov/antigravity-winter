# Запуск Antigravity с зимним слоем (Windows).
#   launch.ps1 status    -> running-winter | running-plain | stopped
#   launch.ps1 start     -> запускает (если Antigravity уже открыт без зимы — спрашивает и перезапускает)
#   launch.ps1 restart   -> перезапускает в любом случае
param([ValidateSet('status', 'start', 'restart')][string]$Command = 'start')
$ErrorActionPreference = 'Stop'

$Dir = Join-Path $HOME '.antigravity-winter'
$Log = Join-Path $Dir 'winter.log'
function Write-Log([string]$m) {
  $line = '{0} [launch] {1}' -f (Get-Date).ToUniversalTime().ToString('yyyy-MM-ddTHH:mm:ssZ'), $m
  [IO.File]::AppendAllText($Log, $line + [Environment]::NewLine, [Text.Encoding]::UTF8)
}

function Test-Agent([string]$exe) {
  if (-not $exe -or -not (Test-Path -LiteralPath $exe)) { return $false }
  $res = Join-Path (Split-Path -Parent $exe) 'resources'
  return (Test-Path -LiteralPath (Join-Path $res 'app.asar')) -and (Test-Path -LiteralPath (Join-Path $res 'bin'))
}
function Find-Antigravity {
  $c = @()
  $saved = Join-Path $Dir '.bin'
  if (Test-Path -LiteralPath $saved) { $c += (Get-Content -LiteralPath $saved -Raw).Trim() }
  if ($env:ANTIGRAVITY_EXE) { $c += $env:ANTIGRAVITY_EXE }
  $c += Join-Path $env:LOCALAPPDATA 'Programs\Antigravity\Antigravity.exe'
  if ($env:ProgramFiles) { $c += Join-Path $env:ProgramFiles 'Antigravity\Antigravity.exe' }
  foreach ($x in $c) { if (Test-Agent $x) { return (Resolve-Path -LiteralPath $x).Path } }
  return $null
}

$Exe = Find-Antigravity
if (-not $Exe) { Write-Log 'Antigravity не найден'; throw 'Antigravity не найден. Укажи путь в переменной ANTIGRAVITY_EXE.' }

function Get-MainPid {
  $p = Get-CimInstance Win32_Process -Filter "Name='Antigravity.exe'" |
    Where-Object { $_.ExecutablePath -eq $Exe -and $_.CommandLine -notmatch '--type=' -and $_.CommandLine -notmatch 'attach\.js' } |
    Select-Object -First 1
  if ($p) { return [int]$p.ProcessId } else { return $null }
}
function Get-State {
  $m = Get-MainPid
  if (-not $m) { return 'stopped' }
  $f = Join-Path $Dir '.injected-pid'
  if ((Test-Path -LiteralPath $f) -and ((Get-Content -LiteralPath $f -Raw).Trim() -eq "$m")) { return 'running-winter' }
  return 'running-plain'
}
function Confirm-Restart {
  Add-Type -AssemblyName PresentationFramework
  $r = [System.Windows.MessageBox]::Show('Antigravity уже открыт без зимней темы. Перезапустить его со снегом?', 'Antigravity Winter', 'YesNo', 'Question')
  return $r -eq 'Yes'
}
function Stop-Antigravity {
  Write-Log 'закрываю Antigravity для перезапуска'
  $m = Get-MainPid
  if ($m) { try { (Get-Process -Id $m).CloseMainWindow() | Out-Null } catch {} }
  for ($i = 0; $i -lt 40; $i++) { if (-not (Get-MainPid)) { return } ; Start-Sleep -Milliseconds 500 }
  $m = Get-MainPid
  if ($m) { Stop-Process -Id $m -Force; Start-Sleep -Seconds 2 }
}

if ($Command -eq 'status') { Get-State; exit 0 }

$state = Get-State
if ($Command -eq 'restart' -and $state -eq 'running-winter') { $state = 'running-plain' }
if ($state -eq 'running-winter') { Start-Process -FilePath $Exe; exit 0 }
if ($state -eq 'running-plain') {
  if ($Command -ne 'restart' -and -not (Confirm-Restart)) { exit 0 }
  Stop-Antigravity
}

$port = Get-Random -Minimum 30000 -Maximum 50000
Write-Log "запуск, порт $port"
Start-Process -FilePath $Exe -ArgumentList "--inspect=127.0.0.1:$port"
# Тот же exe в режиме Node подключает зимний слой и закрывает отладочный порт.
$env:ELECTRON_RUN_AS_NODE = '1'
$attach = Join-Path $Dir 'attach.js'
$main = Join-Path $Dir 'winter-main.js'
Start-Process -FilePath $Exe -ArgumentList @("`"$attach`"", "$port", "`"$main`"") -WindowStyle Hidden -Wait
Remove-Item Env:\ELECTRON_RUN_AS_NODE -ErrorAction SilentlyContinue
