#!/bin/bash
# ❄  Antigravity Winter — удаление
#    bash uninstall.sh          убрать ярлык, автозапуск и код (фоны и настройки остаются)
#    bash uninstall.sh --purge  убрать всё, включая твои фоны и настройки
set -euo pipefail

DIR="$HOME/.antigravity-winter"
LAUNCHER="$HOME/Applications/Antigravity Winter.app"
AGENT="$HOME/Library/LaunchAgents/local.antigravity-winter.plist"

c_gold=$'\033[38;5;221m'; c_dim=$'\033[2m'; c_off=$'\033[0m'
ok() { printf "%s✓%s  %s\n" "$c_gold" "$c_off" "$1"; }

[ -d "$LAUNCHER" ] && rm -rf "$LAUNCHER" && ok "Ярлык удалён"
[ -f "$AGENT" ] && rm -f "$AGENT" && ok "Автозапуск выключен"

if [ "${1:-}" = "--purge" ]; then
  rm -rf "$DIR" && ok "Папка $DIR удалена"
elif [ -d "$DIR" ]; then
  rm -f "$DIR"/winter-main.js "$DIR"/winter-renderer.js "$DIR"/winter.css "$DIR"/attach.js "$DIR"/launch.sh "$DIR"/.injected-pid
  ok "Код удалён ${c_dim}(фоны и config.json остались в $DIR)${c_off}"
fi

printf "\n%sЕсли Antigravity сейчас открыт со снегом — просто перезапусти его.%s\n" "$c_dim" "$c_off"
printf "Файлы самого Antigravity не менялись, восстанавливать ничего не нужно.\n\n"
