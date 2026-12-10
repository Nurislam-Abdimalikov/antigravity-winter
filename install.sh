#!/bin/bash
# ❄  Antigravity Winter — установка для macOS и Linux (для Windows — install.ps1)
#    bash install.sh            установить или обновить
#    bash install.sh --open     установить и сразу запустить
#    ANTIGRAVITY_BIN=/путь/к/antigravity bash install.sh   (Linux, если Antigravity стоит в необычном месте)
set -euo pipefail

REPO_URL="https://github.com/Nurislam-Abdimalikov/antigravity-winter"
DIR="$HOME/.antigravity-winter"
OS="$(uname)"

c_ice=$'\033[38;5;117m'; c_gold=$'\033[38;5;221m'; c_dim=$'\033[2m'; c_red=$'\033[38;5;203m'; c_off=$'\033[0m'
say()  { printf "%s❄%s  %s\n" "$c_ice" "$c_off" "$1"; }
ok()   { printf "%s✓%s  %s\n" "$c_gold" "$c_off" "$1"; }
fail() { printf "%s✗  %s%s\n" "$c_red" "$1" "$c_off" >&2; exit 1; }

printf "\n%s   *  .  ❄   .   *   ❄  .   *%s\n" "$c_ice" "$c_off"
printf "%s   Antigravity Winter%s %s— зимний режим для Antigravity%s\n\n" "$c_gold" "$c_off" "$c_dim" "$c_off"

# --- где Antigravity ---
if [ "$OS" = "Darwin" ]; then
  AG="/Applications/Antigravity.app"
  [ -d "$AG" ] || fail "Не найден $AG. Установи Antigravity с https://antigravity.google"
  bundle=$(/usr/libexec/PlistBuddy -c "Print :CFBundleIdentifier" "$AG/Contents/Info.plist" 2>/dev/null || true)
  [ "$bundle" = "com.google.antigravity" ] || fail "В /Applications/Antigravity.app не то приложение (найден: ${bundle:-?})."
  ok "Antigravity найден"
elif [ "$OS" = "Linux" ]; then
  is_agent() { local d; d="$(dirname "$(readlink -f "$1" 2>/dev/null || echo "$1")")"; [ -x "$1" ] && [ -f "$d/resources/app.asar" ] && [ -d "$d/resources/bin" ]; }
  BIN=""
  for c in "${ANTIGRAVITY_BIN:-}" "$HOME/.local/share/antigravity/antigravity" "$HOME/.local/share/antigravity/Antigravity" \
           /opt/Antigravity/antigravity /opt/antigravity/antigravity /usr/share/antigravity/antigravity /usr/lib/antigravity/antigravity \
           "$(command -v antigravity 2>/dev/null || true)"; do
    if [ -n "$c" ] && is_agent "$c"; then BIN="$(readlink -f "$c")"; break; fi
  done
  [ -n "$BIN" ] || fail "Не нашёл Antigravity (агент, не IDE). Укажи путь: ANTIGRAVITY_BIN=/путь/к/antigravity bash install.sh"
  ok "Antigravity найден: ${c_dim}$BIN${c_off}"
else
  fail "Этот установщик для macOS и Linux. На Windows запусти install.ps1 (см. README)."
fi

# --- откуда брать файлы: из этой папки или скачать репозиторий ---
SRC="$(cd "$(dirname "${BASH_SOURCE[0]:-$0}")" 2>/dev/null && pwd || echo "")"
if [ -z "$SRC" ] || [ ! -f "$SRC/src/winter-main.js" ]; then
  command -v git >/dev/null || fail "Нужен git."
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
[ "$OS" = "Linux" ] && echo "$BIN" > "$DIR/.bin"
if [ ! -f "$DIR/config.json" ]; then cp "$SRC/config.default.json" "$DIR/config.json"; ok "Настройки по умолчанию"; else ok "Твои настройки сохранены"; fi
if [ -z "$(ls -A "$DIR/background" 2>/dev/null)" ]; then cp "$SRC/assets/backgrounds/"* "$DIR/background/"; ok "Фон «Зимняя ночь» добавлен"; fi
ok "Зимний слой → ${c_dim}$DIR${c_off}"

# --- ярлык «Antigravity Winter» ---
if [ "$OS" = "Darwin" ]; then
  LAUNCHER="$HOME/Applications/Antigravity Winter.app"
  mkdir -p "$HOME/Applications"
  rm -rf "$LAUNCHER"
  osacompile -o "$LAUNCHER" "$SRC/src/launcher.applescript" >/dev/null 2>&1 || fail "Не удалось собрать ярлык (osacompile)."
  cp "$AG/Contents/Resources/icon.icns" "$LAUNCHER/Contents/Resources/applet.icns" 2>/dev/null || true
  touch "$LAUNCHER"
else
  APPS="${XDG_DATA_HOME:-$HOME/.local/share}/applications"
  LAUNCHER="$APPS/antigravity-winter.desktop"
  ICON="antigravity"
  for i in "$(dirname "$BIN")/resources/app.asar.unpacked/icon.png" "$(dirname "$BIN")/icon.png" /usr/share/pixmaps/antigravity.png; do [ -f "$i" ] && { ICON="$i"; break; }; done
  mkdir -p "$APPS"
  cat > "$LAUNCHER" <<EOF
[Desktop Entry]
Type=Application
Name=Antigravity Winter
Comment=Antigravity с зимним режимом: снег, гирлянда, салют
Exec=bash "$DIR/launch.sh" start
Icon=$ICON
Terminal=false
Categories=Development;
EOF
  command -v update-desktop-database >/dev/null && update-desktop-database "$APPS" >/dev/null 2>&1 || true
fi
ok "Ярлык → ${c_dim}$LAUNCHER${c_off}"

# --- сторож: зима появляется, как бы ни открыли Antigravity (Dock, Launchpad, Spotlight) ---
if [ "$OS" = "Darwin" ]; then
  WATCH="$HOME/Library/LaunchAgents/local.antigravity-winter.watch.plist"
  mkdir -p "$HOME/Library/LaunchAgents"
  launchctl bootout "gui/$(id -u)" "$WATCH" >/dev/null 2>&1 || true
  cat > "$WATCH" <<EOF
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>Label</key><string>local.antigravity-winter.watch</string>
  <key>ProgramArguments</key>
  <array><string>/bin/bash</string><string>$DIR/launch.sh</string><string>watch</string></array>
  <key>RunAtLoad</key><true/>
  <key>KeepAlive</key><true/>
  <key>ProcessType</key><string>Background</string>
  <key>LowPriorityIO</key><true/>
</dict>
</plist>
EOF
  launchctl bootstrap "gui/$(id -u)" "$WATCH" 2>/dev/null || launchctl load "$WATCH" 2>/dev/null || true
else
  WATCH="${XDG_CONFIG_HOME:-$HOME/.config}/autostart/antigravity-winter-watch.desktop"
  mkdir -p "$(dirname "$WATCH")"
  cat > "$WATCH" <<EOF
[Desktop Entry]
Type=Application
Name=Antigravity Winter (сторож)
Exec=bash "$DIR/launch.sh" watch
NoDisplay=true
X-GNOME-Autostart-enabled=true
EOF
  pgrep -f "launch.sh watch" >/dev/null || (nohup bash "$DIR/launch.sh" watch >/dev/null 2>&1 &)
fi
ok "Зима подключается к обычному Antigravity сама"

if [ "$OS" = "Darwin" ]; then KEYS="⌥⇧W"; WHERE="или через ярлык Antigravity Winter"; else KEYS="Alt+Shift+W"; WHERE="или через ярлык Antigravity Winter"; fi
printf "\n%sГотово!%s Открывай Antigravity как обычно — снег появится сам (%s).\n" "$c_gold" "$c_off" "$WHERE"
printf "%sНастройки — снежинка ❄ в верхней панели Antigravity. Вкл/выкл — %s.%s\n\n" "$c_dim" "$KEYS" "$c_off"

if [ "${1:-}" = "--open" ]; then
  if [ "$OS" = "Darwin" ]; then open "$LAUNCHER"; else nohup bash "$DIR/launch.sh" start >/dev/null 2>&1 & fi
fi
