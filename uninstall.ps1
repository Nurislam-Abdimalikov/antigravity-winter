# ❄  Antigravity Winter — удаление (Windows)
#    powershell -ExecutionPolicy Bypass -File uninstall.ps1          убрать ярлыки, автозапуск и код (фоны и настройки остаются)
#    powershell -ExecutionPolicy Bypass -File uninstall.ps1 -Purge   убрать всё, включая фоны и настройки
param([switch]$Purge)
$ErrorActionPreference = 'Stop'
try { [Console]::OutputEncoding = [Text.Encoding]::UTF8 } catch {}
function Ok([string]$t) { Write-Host '✓  ' -ForegroundColor Yellow -NoNewline; Write-Host $t }

$Dir = Join-Path $HOME '.antigravity-winter'
$links = @(
  (Join-Path ([Environment]::GetFolderPath('Programs')) 'Antigravity Winter.lnk'),
  (Join-Path ([Environment]::GetFolderPath('Desktop')) 'Antigravity Winter.lnk')
)
foreach ($l in $links) { if (Test-Path -LiteralPath $l) { Remove-Item -LiteralPath $l -Force; Ok "Ярлык удалён: $l" } }
$startup = Join-Path ([Environment]::GetFolderPath('Startup')) 'Antigravity Winter.vbs'
if (Test-Path -LiteralPath $startup) { Remove-Item -LiteralPath $startup -Force; Ok 'Автозапуск выключен' }

if ($Purge) {
  if (Test-Path -LiteralPath $Dir) { Remove-Item -LiteralPath $Dir -Recurse -Force; Ok "Папка $Dir удалена" }
} elseif (Test-Path -LiteralPath $Dir) {
  foreach ($f in 'winter-main.js', 'winter-renderer.js', 'winter.css', 'attach.js', 'launch.ps1', 'launcher.vbs', '.injected-pid', '.bin') {
    Remove-Item -LiteralPath (Join-Path $Dir $f) -Force -ErrorAction SilentlyContinue
  }
  Ok "Код удалён (фоны и config.json остались в $Dir)"
}
Write-Host ''
Write-Host 'Если Antigravity сейчас открыт со снегом — просто перезапусти его.' -ForegroundColor DarkGray
Write-Host 'Файлы самого Antigravity не менялись, восстанавливать ничего не нужно.'
Write-Host ''
