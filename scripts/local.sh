#!/usr/bin/env bash
# Jedna komanda diže lokalni LineUp, druga ga gasi.
# start: Docker (ako ne radi), Supabase ovog projekta, pa dev server u pozadini.
# stop: dev server, Supabase ovog projekta, i Docker Desktop ako nema drugih kontejnera.
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"

STATE="$ROOT/.lineup"
PIDFILE="$STATE/dev.pid"
LOG="$STATE/dev.log"
PORT=3000
URL="http://127.0.0.1:${PORT}/ulaz"

die() {
  printf '%s\n' "$1" >&2
  exit 1
}

# `docker info` visi dok se Docker Desktop diže, umesto da odmah javi da ne radi.
docker_up() {
  docker info >/dev/null 2>&1 &
  local pid=$!
  local i
  for i in 1 2 3; do
    if ! kill -0 "$pid" 2>/dev/null; then
      wait "$pid" && return 0
      return 1
    fi
    sleep 1
  done
  kill "$pid" 2>/dev/null || true
  wait "$pid" 2>/dev/null || true
  return 1
}

listener_pids() {
  lsof -nP -iTCP:"$PORT" -sTCP:LISTEN -t 2>/dev/null || true
}

process_cwd() {
  lsof -a -p "$1" -d cwd -Fn 2>/dev/null | awk '/^n/ { sub(/^n/, ""); print; exit }'
}

is_our_server() {
  local cwd
  cwd="$(process_cwd "$1")"
  [[ "$cwd" == "$ROOT" || "$cwd" == "$ROOT"/* ]]
}

kill_tree() {
  local pid="$1"
  local child
  while IFS= read -r child; do
    if [[ -n "$child" ]]; then
      kill_tree "$child"
    fi
  done < <(pgrep -P "$pid" 2>/dev/null || true)
  kill "$pid" 2>/dev/null || true
}

stop_dev() {
  local pid listener ours tries
  if [[ -f "$PIDFILE" ]]; then
    pid="$(tr -d '[:space:]' <"$PIDFILE" || true)"
    if [[ -n "$pid" ]] && kill -0 "$pid" 2>/dev/null; then
      kill_tree "$pid"
    fi
    rm -f "$PIDFILE"
  fi

  tries=0
  while true; do
    ours=0
    for listener in $(listener_pids); do
      if is_our_server "$listener"; then
        kill_tree "$listener"
        ours=1
      fi
    done
    if [[ "$ours" -eq 0 ]]; then
      return 0
    fi
    tries=$((tries + 1))
    if [[ "$tries" -ge 20 ]]; then
      die "Dev server se nije ugasio. Port ${PORT} i dalje drži proces ovog projekta."
    fi
    sleep 0.5
  done
}

docker_app_running() {
  local pid comm
  for pid in $(pgrep -f '/Applications/Docker.app/Contents/MacOS/com.docker.backend$' || true); do
    comm="$(ps -p "$pid" -o comm= 2>/dev/null || true)"
    if [[ "$comm" == *com.docker.backend* ]]; then
      return 0
    fi
  done
  return 1
}

quit_docker_app() {
  osascript -e 'quit app "Docker"' >/dev/null 2>&1 || true
  local i
  for i in $(seq 1 30); do
    if ! docker_app_running; then
      return 0
    fi
    sleep 1
  done
}

open_docker_and_wait() {
  if ! open -a Docker >/dev/null 2>&1; then
    die "Docker Desktop nije instaliran. Instalirajte ga, pa ponovite pnpm local:start."
  fi
  printf '%s\n' "Pokrećem Docker Desktop. Ovo ume da potraje…"
  local i
  for i in $(seq 1 40); do
    if docker_up; then
      printf '%s\n' "Docker je spreman."
      return 0
    fi
  done
  return 1
}

ensure_docker() {
  if docker_up; then
    return 0
  fi
  if [[ "$(uname -s)" != "Darwin" ]]; then
    die "Docker nije pokrenut. Pokrenite ga, pa ponovite pnpm local:start."
  fi
  # Već otvoren Desktop čiji engine ne odgovara neće se sam popraviti novim `open`.
  if docker_app_running; then
    printf '%s\n' "Docker Desktop je otvoren, ali engine ne odgovara. Pokrećem ga ponovo…"
    quit_docker_app
  fi
  if open_docker_and_wait; then
    return 0
  fi
  printf '%s\n' "Docker se nije javio. Gasim ga i pokrećem još jednom…"
  quit_docker_app
  if open_docker_and_wait; then
    return 0
  fi
  die "Docker se nije pokrenuo. Zatvorite Docker Desktop iz menija i ponovite pnpm local:start."
}

start_db() {
  local attempt
  for attempt in 1 2 3; do
    if pnpm db:start; then
      return 0
    fi
    sleep 3
  done
  die "Lokalni Supabase se nije pokrenuo."
}

wait_for_app() {
  local pid="$1"
  local i
  for i in $(seq 1 60); do
    if curl -sf -o /dev/null --max-time 2 "$URL"; then
      return 0
    fi
    if ! kill -0 "$pid" 2>/dev/null; then
      printf '%s\n' "Dev server je stao. Poslednje iz .lineup/dev.log:" >&2
      tail -n 40 "$LOG" >&2 || true
      exit 1
    fi
    sleep 1
  done
  die "Aplikacija se nije podigla za 60 sekundi. Pogledajte .lineup/dev.log."
}

cmd_start() {
  local listener ours
  if [[ ! -f "$ROOT/.env.local" ]]; then
    die "Nema .env.local. Kopirajte .env.example u .env.local i upišite ključeve koje ispiše pnpm exec supabase status. Prvi put uradite i pnpm db:reset i pnpm db:seed (vidi README)."
  fi

  ours=0
  for listener in $(listener_pids); do
    if is_our_server "$listener"; then
      ours=1
    else
      die "Port ${PORT} već koristi drugi program (pid ${listener}). Zaustavite ga, pa ponovite pnpm local:start."
    fi
  done
  if [[ "$ours" -eq 1 ]] && curl -sf -o /dev/null --max-time 3 "$URL"; then
    printf '%s\n' "LineUp već radi na http://localhost:${PORT}"
    printf '%s\n' "Zaustavljanje: pnpm local:stop"
    return 0
  fi
  if [[ "$ours" -eq 1 ]]; then
    stop_dev
  fi

  ensure_docker
  printf '%s\n' "Pokrećem lokalni Supabase…"
  start_db

  mkdir -p "$STATE"
  : >"$LOG"
  # nohup: server ostaje da radi i kad se ova komanda završi.
  nohup pnpm dev >>"$LOG" 2>&1 &
  echo $! >"$PIDFILE"
  wait_for_app "$(cat "$PIDFILE")"

  cat <<EOF
LineUp radi.
Aplikacija:    http://localhost:${PORT}
Prijava:       http://localhost:${PORT}/ulaz
Demo:          menadzer@lineup.test / lineup-demo-2026
Pošta (Mailpit): http://127.0.0.1:55324
Log:           .lineup/dev.log
Zaustavljanje: pnpm local:stop
EOF
}

cmd_stop() {
  local others i
  stop_dev
  printf '%s\n' "Dev server je zaustavljen."

  if ! docker_up; then
    printf '%s\n' "Docker nije bio pokrenut, pa Supabase ovog projekta već ne radi."
    return 0
  fi

  printf '%s\n' "Zaustavljam lokalni Supabase ovog projekta…"
  pnpm db:stop

  others="$(docker ps --format '{{.Names}}' 2>/dev/null || true)"
  if [[ -n "$others" ]]; then
    printf '%s\n' "Docker ostaje uključen jer rade i drugi kontejneri:"
    printf '%s\n' "$others"
    return 0
  fi

  if [[ "$(uname -s)" != "Darwin" ]]; then
    printf '%s\n' "Supabase je zaustavljen. Docker nema drugih kontejnera; ugasite ga ručno ako želite."
    return 0
  fi

  osascript -e 'quit app "Docker"' >/dev/null 2>&1 || true
  printf '%s\n' "Docker Desktop se gasi…"
  for i in $(seq 1 30); do
    if ! docker_up; then
      printf '%s\n' "Docker je ugašen."
      return 0
    fi
    sleep 2
  done
  printf '%s\n' "Docker Desktop je dobio nalog da se ugasi."
}

case "${1:-}" in
  start) cmd_start ;;
  stop) cmd_stop ;;
  *) die "Upotreba: pnpm local:start ili pnpm local:stop" ;;
esac
