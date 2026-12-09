# ❄  Antigravity Winter — установка для Windows
#    $f="$env:TEMP\aw-install.ps1"; irm https://raw.githubusercontent.com/Nurislam-Abdimalikov/antigravity-winter/main/install.ps1 -OutFile $f; powershell -ExecutionPolicy Bypass -File $f
#    или из папки репозитория:  powershell -ExecutionPolicy Bypass -File install.ps1 [-Open]
param([switch]$Open)
$ErrorActionPreference = 'Stop'
try { [Console]::OutputEncoding = [Text.Encoding]::UTF8 } catch {}

$RepoZip = 'https://github.com/Nurislam-Abdimalikov/antigravity-winter/archive/refs/heads/main.zip'
$Dir = Join-Path $HOME '.antigravity-winter'

function Say([string]$t) { Write-Host '❄  ' -ForegroundColor Cyan -NoNewline; Write-Host $t }
function Ok([string]$t) { Write-Host '✓  ' -ForegroundColor Yellow -NoNewline; Write-Host $t }
function Fail([string]$t) { Write-Host "✗  $t" -ForegroundColor Red; throw $t }

Write-Host ''
Write-Host '   *  .  ❄   .   *   ❄  .   *' -ForegroundColor Cyan
Write-Host '   Antigravity Winter' -ForegroundColor Yellow -NoNewline; Write-Host ' — зимний режим для Antigravity' -ForegroundColor DarkGray
Write-Host ''

# --- где Antigravity ---
function Test-Agent([string]$exe) {
  if (-not $exe -or -not (Test-Path -LiteralPath $exe)) { return $false }
  $res = Join-Path (Split-Path -Parent $exe) 'resources'
  return (Test-Path -LiteralPath (Join-Path $res 'app.asar')) -and (Test-Path -LiteralPath (Join-Path $res 'bin'))
}
$cands = @()
if ($env:ANTIGRAVITY_EXE) { $cands += $env:ANTIGRAVITY_EXE }
$cands += Join-Path $env:LOCALAPPDATA 'Programs\Antigravity\Antigravity.exe'
if ($env:ProgramFiles) { $cands += Join-Path $env:ProgramFiles 'Antigravity\Antigravity.exe' }
$Exe = $null
foreach ($c in $cands) { if (Test-Agent $c) { $Exe = (Resolve-Path -LiteralPath $c).Path; break } }
if (-not $Exe) { Fail 'Не нашёл Antigravity (агент, не IDE). Установи его с https://antigravity.google или укажи путь: $env:ANTIGRAVITY_EXE="C:\...\Antigravity.exe"' }
Ok "Antigravity найден: $Exe"

# --- откуда брать файлы: из этой папки или скачать ---
$Src = $null
if ($PSScriptRoot -and (Test-Path -LiteralPath (Join-Path $PSScriptRoot 'src\winter-main.js'))) { $Src = $PSScriptRoot }
if (-not $Src) {
  Say 'Скачиваю последнюю версию…'
  $tmp = Join-Path ([IO.Path]::GetTempPath()) ('aw-' + [Guid]::NewGuid().ToString('N'))
  New-Item -ItemType Directory -Path $tmp | Out-Null
  $zip = Join-Path $tmp 'aw.zip'
  [Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
  Invoke-WebRequest -Uri $RepoZip -OutFile $zip -UseBasicParsing
  Expand-Archive -LiteralPath $zip -DestinationPath $tmp -Force
  $Src = (Get-ChildItem -LiteralPath $tmp -Directory | Select-Object -First 1).FullName
}

# --- файлы зимнего слоя ---
New-Item -ItemType Directory -Force -Path (Join-Path $Dir 'background') | Out-Null
foreach ($f in 'winter-main.js', 'winter-renderer.js', 'winter.css', 'attach.js', 'launch.ps1') {
  Copy-Item -LiteralPath (Join-Path $Src "src\$f") -Destination (Join-Path $Dir $f) -Force
}
Copy-Item -LiteralPath (Join-Path $Src 'README.md') -Destination (Join-Path $Dir 'README.md') -Force -ErrorAction SilentlyContinue
[IO.File]::WriteAllText((Join-Path $Dir '.bin'), $Exe, (New-Object Text.UTF8Encoding $false))
if (-not (Test-Path -LiteralPath (Join-Path $Dir 'config.json'))) {
  Copy-Item -LiteralPath (Join-Path $Src 'config.default.json') -Destination (Join-Path $Dir 'config.json'); Ok 'Настройки по умолчанию'
} else { Ok 'Твои настройки сохранены' }
if (-not (Get-ChildItem -LiteralPath (Join-Path $Dir 'background') -File -ErrorAction SilentlyContinue)) {
  Copy-Item -Path (Join-Path $Src 'assets\backgrounds\*') -Destination (Join-Path $Dir 'background'); Ok 'Фон «Зимняя ночь» добавлен'
}
Ok "Зимний слой → $Dir"

# --- скрытый запуск без окна консоли ---
$ps = Join-Path $env:SystemRoot 'System32\WindowsPowerShell\v1.0\powershell.exe'
$launch = Join-Path $Dir 'launch.ps1'
$vbs = Join-Path $Dir 'launcher.vbs'
$vbsText = 'CreateObject("WScript.Shell").Run """' + $ps + '"" -NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File ""' + $launch + '"" start", 0, False'
[IO.File]::WriteAllText($vbs, $vbsText, [Text.Encoding]::Unicode)

# --- ярлыки в меню «Пуск» и на рабочем столе ---
$shell = New-Object -ComObject WScript.Shell
$targets = @(
  (Join-Path ([Environment]::GetFolderPath('Programs')) 'Antigravity Winter.lnk'),
  (Join-Path ([Environment]::GetFolderPath('Desktop')) 'Antigravity Winter.lnk')
)
foreach ($lnk in $targets) {
  $s = $shell.CreateShortcut($lnk)
  $s.TargetPath = Join-Path $env:SystemRoot 'System32\wscript.exe'
  $s.Arguments = '"' + $vbs + '"'
  $s.WorkingDirectory = $Dir
  $s.IconLocation = "$Exe,0"
  $s.Description = 'Antigravity с зимним режимом'
  $s.Save()
}
Ok 'Ярлыки «Antigravity Winter» → меню «Пуск» и рабочий стол'

Write-Host ''
Write-Host 'Готово! ' -ForegroundColor Yellow -NoNewline
Write-Host 'Открывай Antigravity через ярлык ' -NoNewline; Write-Host 'Antigravity Winter' -ForegroundColor Cyan -NoNewline; Write-Host ' (можно закрепить на панели задач).'
Write-Host 'Настройки — снежинка ❄ в верхней панели Antigravity. Вкл/выкл — Alt+Shift+W.' -ForegroundColor DarkGray
Write-Host ''
if ($Open) { Start-Process -FilePath (Join-Path $env:SystemRoot 'System32\wscript.exe') -ArgumentList ('"' + $vbs + '"') }
