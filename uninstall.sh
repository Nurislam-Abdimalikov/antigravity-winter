#!/bin/bash
# ❄  Antigravity Winter — удаление (macOS и Linux; на Windows — uninstall.ps1)
#    bash uninstall.sh          убрать ярлык, автозапуск и код (фоны и настройки остаются)
#    bash uninstall.sh --purge  убрать всё, включая твои фоны и настройки
set -euo pipefail

DIR="$HOME/.antigravity-winter"
c_gold=$'\033[38;5;221m'; c_dim=$'\033[2m'; c_off=$'\033[0m'
ok() { printf "%s✓%s  %s\n" "$c_gold" "$c_off" "$1"; }

for f in "$HOME/Applications/Antigravity Winter.app" "${XDG_DATA_HOME:-$HOME/.local/share}/applications/antigravity-winter.desktop"; do
  [ -e "$f" ] && rm -rf "$f" && ok "Ярлык удалён"
done
for f in "$HOME/Library/LaunchAgents/local.antigravity-winter.plist" "${XDG_CONFIG_HOME:-$HOME/.config}/autostart/antigravity-winter.desktop"; do
  [ -e "$f" ] && rm -f "$f" && ok "Автозапуск выключен"
done
WATCH="$HOME/Library/LaunchAgents/local.antigravity-winter.watch.plist"
if [ -e "$WATCH" ]; then launchctl bootout "gui/$(id -u)" "$WATCH" >/dev/null 2>&1 || true; rm -f "$WATCH"; ok "Сторож остановлен"; fi
WATCH="${XDG_CONFIG_HOME:-$HOME/.config}/autostart/antigravity-winter-watch.desktop"
if [ -e "$WATCH" ]; then rm -f "$WATCH"; pkill -f "launch.sh watch" 2>/dev/null || true; ok "Сторож остановлен"; fi

if [ "${1:-}" = "--purge" ]; then
  rm -rf "$DIR" && ok "Папка $DIR удалена"
elif [ -d "$DIR" ]; then
  rm -f "$DIR"/winter-main.js "$DIR"/winter-renderer.js "$DIR"/winter.css "$DIR"/attach.js "$DIR"/launch.sh "$DIR"/.injected-pid "$DIR"/.bin
  ok "Код удалён ${c_dim}(фоны и config.json остались в $DIR)${c_off}"
fi

printf "\n%sЕсли Antigravity сейчас открыт со снегом — просто перезапусти его.%s\n" "$c_dim" "$c_off"
printf "Файлы самого Antigravity не менялись, восстанавливать ничего не нужно.\n\n"
