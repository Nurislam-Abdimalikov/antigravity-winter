#!/bin/bash
# Запуск Antigravity с зимним слоем (macOS и Linux). На Windows — launch.ps1.
#   launch.sh status    -> running-winter | running-plain | stopped
#   launch.sh start     -> запускает (если Antigravity уже открыт без зимы — спрашивает и перезапускает)
#   launch.sh restart   -> перезапускает в любом случае
DIR="$HOME/.antigravity-winter"
LOG="$DIR/winter.log"
OS="$(uname)"
log() { echo "$(date -u +%FT%TZ) [launch] $*" >> "$LOG"; }

# --- где Antigravity ---
if [ "$OS" = "Darwin" ]; then
  APP="/Applications/Antigravity.app"
  BIN="$APP/Contents/MacOS/Antigravity"
else
  is_agent() { local d; d="$(dirname "$(readlink -f "$1" 2>/dev/null || echo "$1")")"; [ -x "$1" ] && [ -f "$d/resources/app.asar" ] && [ -d "$d/resources/bin" ]; }
  BIN=""
  for c in "${ANTIGRAVITY_BIN:-}" "$(cat "$DIR/.bin" 2>/dev/null)" \
           "$HOME/.local/share/antigravity/antigravity" "$HOME/.local/share/antigravity/Antigravity" \
           /opt/Antigravity/antigravity /opt/antigravity/antigravity /usr/share/antigravity/antigravity /usr/lib/antigravity/antigravity \
           "$(command -v antigravity 2>/dev/null)"; do
    [ -n "$c" ] && is_agent "$c" && { BIN="$(readlink -f "$c")"; break; }
  done
  if [ -z "$BIN" ]; then log "Antigravity не найден"; echo "Antigravity не найден. Укажи путь: ANTIGRAVITY_BIN=/путь/к/antigravity" >&2; exit 1; fi
fi

main_pid() {
  if [ "$OS" = "Darwin" ]; then
    ps -axo pid=,command= | awk -v bin="$BIN" '{p=$1; $1=""; sub(/^ /,"")} index($0, bin)==1 && $0 !~ /attach\.js/ && (length($0)==length(bin) || substr($0, length(bin)+1, 1)==" ") {print p; exit}'
  else
    ps -eo pid=,args= | awk -v bin="$BIN" '{p=$1; $1=""; sub(/^ /,"")} index($0, bin)==1 && $0 !~ /--type=/ && $0 !~ /attach\.js/ {print p; exit}'
  fi
}

status() {
  local pid; pid="$(main_pid)"
  if [ -z "$pid" ]; then echo stopped
  elif [ -f "$DIR/.injected-pid" ] && [ "$(cat "$DIR/.injected-pid")" = "$pid" ]; then echo running-winter
  else echo running-plain; fi
}

ask_restart() {
  [ "$OS" = "Darwin" ] && return 0   # на Mac спрашивает сам ярлык
  if command -v zenity >/dev/null; then zenity --question --title="Antigravity Winter" --text="Antigravity уже открыт без зимней темы. Перезапустить его со снегом?" 2>/dev/null; return $?; fi
  if command -v kdialog >/dev/null; then kdialog --title "Antigravity Winter" --yesno "Antigravity уже открыт без зимней темы. Перезапустить его со снегом?"; return $?; fi
  return 0
}

quit_app() {
  log "закрываю Antigravity для перезапуска"
  if [ "$OS" = "Darwin" ]; then osascript -e 'tell application id "com.google.antigravity" to quit' >/dev/null 2>&1
  else kill -TERM "$(main_pid)" 2>/dev/null; fi
  for _ in $(seq 1 60); do [ -z "$(main_pid)" ] && return 0; sleep 0.5; done
  log "Antigravity не закрылся"; return 1
}

start() {
  local st; st="$(status)"
  [ "$1" = "force" ] && [ "$st" = "running-winter" ] && st="running-plain"
  case "$st" in
    running-winter)
      if [ "$OS" = "Darwin" ]; then open -a "$APP"; else nohup "$BIN" >/dev/null 2>&1 & fi
      exit 0 ;;
    running-plain)
      [ "$1" = "force" ] || ask_restart || exit 0
      quit_app || exit 1 ;;
  esac
  PORT=$(( 30000 + RANDOM % 20000 ))
  log "запуск, порт $PORT"
  if [ "$OS" = "Darwin" ]; then open -a "$APP" --args "--inspect=127.0.0.1:$PORT"
  else nohup "$BIN" "--inspect=127.0.0.1:$PORT" >/dev/null 2>&1 & fi
  ELECTRON_RUN_AS_NODE=1 "$BIN" "$DIR/attach.js" "$PORT" "$DIR/winter-main.js" >> "$LOG" 2>&1
}

case "$1" in
  status) status ;;
  start|"") start ;;
  restart) start force ;;
  *) echo "usage: $0 [status|start|restart]"; exit 2 ;;
esac
