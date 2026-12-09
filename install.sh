#!/bin/bash
# ❄  Antigravity Winter — установка
#    bash install.sh            установить или обновить
#    bash install.sh --open     установить и сразу запустить
set -euo pipefail

REPO_URL="https://github.com/Nurislam-Abdimalikov/antigravity-winter"
DIR="$HOME/.antigravity-winter"
APPS="$HOME/Applications"
LAUNCHER="$APPS/Antigravity Winter.app"
AG="/Applications/Antigravity.app"

c_ice=$'\033[38;5;117m'; c_gold=$'\033[38;5;221m'; c_dim=$'\033[2m'; c_red=$'\033[38;5;203m'; c_off=$'\033[0m'
say()  { printf "%s❄%s  %s\n" "$c_ice" "$c_off" "$1"; }
ok()   { printf "%s✓%s  %s\n" "$c_gold" "$c_off" "$1"; }
fail() { printf "%s✗  %s%s\n" "$c_red" "$1" "$c_off" >&2; exit 1; }

printf "\n%s   *  .  ❄   .   *   ❄  .   *%s\n" "$c_ice" "$c_off"
printf "%s   Antigravity Winter%s %s— зимний режим для Antigravity%s\n\n" "$c_gold" "$c_off" "$c_dim" "$c_off"

# --- проверки ---
[ "$(uname)" = "Darwin" ] || fail "Нужен macOS."
[ -d "$AG" ] || fail "Не найден $AG. Установи Antigravity с https://antigravity.google"
bundle=$(/usr/libexec/PlistBuddy -c "Print :CFBundleIdentifier" "$AG/Contents/Info.plist" 2>/dev/null || true)
[ "$bundle" = "com.google.antigravity" ] || fail "В /Applications/Antigravity.app не то приложение (найден: ${bundle:-?})."

# --- откуда брать файлы: из этой папки или скачать репозиторий ---
SRC="$(cd "$(dirname "${BASH_SOURCE[0]:-$0}")" 2>/dev/null && pwd || echo "")"
if [ -z "$SRC" ] || [ ! -f "$SRC/src/winter-main.js" ]; then
  command -v git >/dev/null || fail "Нужен git (xcode-select --install)."
  TMP="$(mktemp -d)"
  say "Скачиваю последнюю версию…"
  git clone --quiet --depth 1 "$REPO_URL" "$TMP/aw" || fail "Не удалось скачать $REPO_URL"
  SRC="$TMP/aw"
fi

# --- файлы зимнего слоя ---
mkdir -p "$DIR/background"
for f in winter-main.js winter-renderer.js winter.css attach.js launch.sh; do cp "$SRC/src/$f" "$DIR/$f"; done
chmod +x "$DIR/launch.sh"
cp "$SRC/README.md" "$DIR/README.md" 2>/dev/null || true
if [ ! -f "$DIR/config.json" ]; then cp "$SRC/config.default.json" "$DIR/config.json"; ok "Настройки по умолчанию"; else ok "Твои настройки сохранены"; fi
if [ -z "$(ls -A "$DIR/background" 2>/dev/null)" ]; then cp "$SRC/assets/backgrounds/"* "$DIR/background/"; ok "Фон «Зимняя ночь» добавлен"; fi
ok "Зимний слой → ${c_dim}$DIR${c_off}"

# --- ярлык «Antigravity Winter» ---
mkdir -p "$APPS"
rm -rf "$LAUNCHER"
osacompile -o "$LAUNCHER" "$SRC/src/launcher.applescript" >/dev/null 2>&1 || fail "Не удалось собрать ярлык (osacompile)."
cp "$AG/Contents/Resources/icon.icns" "$LAUNCHER/Contents/Resources/applet.icns" 2>/dev/null || true
/usr/libexec/PlistBuddy -c "Set :CFBundleName Antigravity Winter" "$LAUNCHER/Contents/Info.plist" 2>/dev/null || true
touch "$LAUNCHER"
ok "Ярлык → ${c_dim}$LAUNCHER${c_off}"

printf "\n%sГотово!%s Открывай Antigravity через %sAntigravity Winter%s (можно перетащить в Dock).\n" "$c_gold" "$c_off" "$c_ice" "$c_off"
printf "%sНастройки — снежинка ❄ в верхней панели Antigravity. Вкл/выкл — ⌥⇧W.%s\n\n" "$c_dim" "$c_off"

if [ "${1:-}" = "--open" ]; then open "$LAUNCHER"; fi
