#!/bin/bash
# Запуск Antigravity с зимним слоем.
#   launch.sh status   -> running-winter | running-plain | stopped
#   launch.sh start    -> запускает (если Antigravity уже открыт без зимы — перезапускает)
DIR="$HOME/.antigravity-winter"
APP="/Applications/Antigravity.app"
BIN="$APP/Contents/MacOS/Antigravity"
LOG="$DIR/winter.log"

main_pid() {
  ps -axo pid=,command= | awk -v bin="$BIN" '{p=$1; $1=""; sub(/^ /,"")} index($0, bin)==1 && $0 !~ /attach\.js/ && (length($0)==length(bin) || substr($0, length(bin)+1, 1)==" ") {print p; exit}'
}

status() {
  local pid; pid="$(main_pid)"
  if [ -z "$pid" ]; then echo stopped
  elif [ -f "$DIR/.injected-pid" ] && [ "$(cat "$DIR/.injected-pid")" = "$pid" ]; then echo running-winter
  else echo running-plain; fi
}

start() {
  local st; st="$(status)"
  [ "$1" = "force" ] && [ "$st" = "running-winter" ] && st="running-plain"
  case "$st" in
    running-winter) open -a "$APP"; exit 0 ;;
    running-plain)
      echo "$(date -u +%FT%TZ) [launch] закрываю Antigravity для перезапуска" >> "$LOG"
      osascript -e 'tell application id "com.google.antigravity" to quit' >/dev/null 2>&1
      for _ in $(seq 1 60); do [ -z "$(main_pid)" ] && break; sleep 0.5; done
      if [ -n "$(main_pid)" ]; then echo "$(date -u +%FT%TZ) [launch] Antigravity не закрылся" >> "$LOG"; exit 1; fi
      ;;
  esac
  PORT=$(( 30000 + RANDOM % 20000 ))
  echo "$(date -u +%FT%TZ) [launch] запуск, порт $PORT" >> "$LOG"
  open -a "$APP" --args "--inspect=127.0.0.1:$PORT"
  ELECTRON_RUN_AS_NODE=1 "$BIN" "$DIR/attach.js" "$PORT" "$DIR/winter-main.js" >> "$LOG" 2>&1
}

case "$1" in
  status) status ;;
  start|"") start ;;
  restart) start force ;;
  *) echo "usage: $0 [status|start|restart]"; exit 2 ;;
esac
