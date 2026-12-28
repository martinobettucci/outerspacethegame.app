#!/usr/bin/env bash
# @spec docs/BACKLOG.md#O6-87 | docs/DAT.md §14.137 | README.md §Play on the local network
# @spec docs/BACKLOG.md#O6-92 | docs/DAT.md §14.178
# @spec docs/BACKLOG.md#O6-91 | docs/DAT.md §14.174 | docs/BACKLOG.md#O6-87 | docs/DAT.md §14.137 | README.md §Play on the local network
# The version that the owner plays: a copy of the published branch, its own
# database, and a follower that takes each publication. Development only.
#   live.sh up      prepares what is missing, then plays and follows (foreground)
#   live.sh start   the same, detached from the terminal (systemd --user)
#   live.sh stop    stops the game, keeps the database and the copies
#   live.sh status  says the version that is played and the last events
set -euo pipefail

here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
SOURCE="${ATG_LIVE_SOURCE:-$(git -C "$here" rev-parse --show-toplevel)}"
REF="${ATG_LIVE_REF:-refs/remotes/origin/claude/game-build-progress-i77mxo}"
HOME_DIR="${ATG_LIVE_DIR:-$SOURCE/.tmp/live}"
NAME="${ATG_LIVE_NAME:-atg-live}"
PORT="${ATG_LIVE_PORT:-5180}"
API_PORT="${ATG_LIVE_API_PORT:-8180}"
DB_PORT="${ATG_LIVE_DB_PORT:-55480}"
SPEED="${ATG_LIVE_SPEED:-60}"
PAUSE="${ATG_LIVE_PAUSE:-20}"
REPO="$HOME_DIR/repo"
SAVES="$HOME_DIR/saves"
LOG="$HOME_DIR/live.log"
export COREPACK_ENABLE_DOWNLOAD_PROMPT=0

say() { printf '%s %s\n' "$(date '+%F %T')" "$*" | tee -a "$LOG"; }
pnpm() { if command -v pnpm >/dev/null; then command pnpm "$@"; else corepack pnpm "$@"; fi; }
address() { ip -4 route get 1.1.1.1 2>/dev/null | sed -n 's/.* src \([0-9.]*\).*/\1/p' | head -1; }
published() { git -C "$SOURCE" rev-parse --verify -q "$REF"; }
played() { git -C "$REPO" rev-parse HEAD; }
migrations() { git -C "$REPO" ls-tree -r --name-only "$1" -- game/packages/server/migrations; }

database() {
  if ! docker inspect "$NAME-db" >/dev/null 2>&1; then
    docker run -d --name "$NAME-db" --restart unless-stopped \
      -e POSTGRES_USER=atg -e POSTGRES_PASSWORD=atg -e POSTGRES_DB=atg \
      -p "127.0.0.1:$DB_PORT:5432" -v "$NAME-db-data:/var/lib/postgresql/data" \
      postgres:16-alpine >/dev/null
  fi
  docker start "$NAME-db" >/dev/null
  # Over TCP: the first start of the image also answers on its socket, then stops.
  local try
  for try in $(seq 120); do
    docker exec "$NAME-db" pg_isready -q -h 127.0.0.1 -U atg -d atg && return 0
    sleep 1
  done
  say "La base ne répond pas."
  return 1
}

checkout() {
  git -C "$REPO" fetch -q "$SOURCE" "$1" && git -C "$REPO" checkout -q --detach "$1"
}

build() {
  (cd "$REPO/game" && pnpm install --offline --frozen-lockfile || pnpm install --frozen-lockfile) >>"$LOG" 2>&1 &&
    (cd "$REPO/game" && pnpm --filter @atg/shared build) >>"$LOG" 2>&1
}

server() { (cd "$REPO/game/packages/server" && exec node_modules/.bin/tsx "$@"); }

save() {
  local file="$SAVES/$(date +%Y%m%d-%H%M%S)-${1:0:8}.dump"
  docker exec "$NAME-db" pg_dump -U atg -Fc atg >"$file.part" && mv "$file.part" "$file" || return 1
  find "$SAVES" -name '*.dump' | sort -r | tail -n +11 | xargs -r rm --
  echo "$file"
}

restore() {
  # Load beside the current database, which goes only once the save is back.
  # A save older than migration 159 needs the path that pg_dump empties.
  local sql="docker exec -i $NAME-db psql -q -v ON_ERROR_STOP=1 -U atg"
  $sql -d postgres -c 'DROP DATABASE IF EXISTS atg_return WITH (FORCE)' -c 'CREATE DATABASE atg_return' >>"$LOG" 2>&1 &&
    (set -o pipefail
     docker exec -i "$NAME-db" pg_restore -f - <"$1" |
       sed "s/^SELECT pg_catalog.set_config('search_path', '', false);$/SET search_path = public;/" |
       $sql -1 -d atg_return) >>"$LOG" 2>&1 &&
    $sql -d postgres -c 'DROP DATABASE atg WITH (FORCE)' -c 'ALTER DATABASE atg_return RENAME TO atg' >>"$LOG" 2>&1
}

declare -A child=()
launch() {
  set -m
  # ATG_PROOF=1 keeps the API on this machine. The client alone is on the network.
  ATG_PROOF=1 server src/api/index.ts >>"$LOG" 2>&1 & child[api]=$!
  server src/worker/index.ts >>"$LOG" 2>&1 & child[worker]=$!
  (cd "$REPO/game/packages/client" &&
    exec env -u ATG_PROOF ATG_LAN=1 ATG_API_PORT="$API_PORT" node_modules/.bin/vite --port "$PORT" --strictPort) \
    >>"$LOG" 2>&1 & child[client]=$!
  set +m
}
halt() {
  local pid
  for pid in "${child[@]}"; do kill -TERM -- "-$pid" 2>/dev/null || true; done
  for pid in "${child[@]}"; do wait "$pid" 2>/dev/null || true; done
  child=()
}
alive() {
  local pid
  [[ ${#child[@]} == 3 ]] || return 1
  for pid in "${child[@]}"; do kill -0 "$pid" 2>/dev/null || return 1; done
}
ready() {
  local try
  for try in $(seq 90); do
    alive || return 1
    curl -fsS -m 3 "http://localhost:$PORT/api/ready" >/dev/null 2>&1 &&
      curl -fsS -m 3 "http://localhost:$PORT/" >/dev/null 2>&1 && return 0
    sleep 1
  done
  return 1
}

# Takes one publication. On failure, the previous code and database come back.
take() {
  local next="$1" previous file=''
  previous="$(played)"
  git -C "$REPO" fetch -q "$SOURCE" "$next" || return 1
  if git -C "$REPO" diff --quiet "$previous" "$next" -- game; then
    git -C "$REPO" checkout -q --detach "$next"
    say "Version ${next:0:8} : documents seulement, le jeu continue."
    return 0
  fi
  halt
  if [[ "$(migrations "$previous")" != "$(migrations "$next")" ]]; then
    if ! file="$(save "$previous")"; then
      say "Copie de la base impossible. Version ${next:0:8} refusée."
      launch
      return 1
    fi
  fi
  if git -C "$REPO" checkout -q --detach "$next" && build && server src/db/migrate.ts >>"$LOG" 2>&1 && launch && ready; then
    say "Version ${next:0:8} jouable."
    return 0
  fi
  halt
  say "ÉCHEC de la version ${next:0:8}. Retour à ${previous:0:8}."
  git -C "$REPO" checkout -q --detach "$previous"
  if [[ -n "$file" ]]; then restore "$file" || { say "Base non rétablie. Copie gardée : $file"; return 2; }; fi
  build && launch && ready && say "Version ${previous:0:8} de nouveau jouable." || say "Version ${previous:0:8} : redémarrage en échec."
  return 1
}

up() {
  mkdir -p "$SAVES"
  exec 9>"$HOME_DIR/lock"
  flock -n 9 || { echo "Une version jouable tourne déjà."; exit 1; }
  if [[ ! -s "$HOME_DIR/session.key" ]]; then
    (umask 077; head -c 32 /dev/urandom | base64 -w0 >"$HOME_DIR/session.key")
  fi
  export NODE_ENV=development ATG_DEV_CLOCK=1 TIME_SCALE="$SPEED" TICK_MS=1000 API_PORT DATABASE_URL SESSION_SECRET CLIENT_ORIGIN
  API_PORT="$API_PORT"
  DATABASE_URL="postgres://atg:atg@127.0.0.1:$DB_PORT/atg"
  SESSION_SECRET="$(<"$HOME_DIR/session.key")"
  CLIENT_ORIGIN="http://$(address || true):$PORT"
  [[ "$CLIENT_ORIGIN" != "http://:$PORT" ]] || CLIENT_ORIGIN="http://localhost:$PORT"
  local first
  first="$(published)" || { say "Branche publiée introuvable."; exit 1; }
  [[ -d "$REPO" ]] || { git clone -q --no-checkout "$SOURCE" "$REPO" && checkout "$first"; }
  database
  trap 'halt' EXIT
  trap 'exit 0' INT TERM
  build || { say "Construction impossible."; exit 1; }
  server src/db/migrate.ts >>"$LOG" 2>&1 || { say "Migrations impossibles."; exit 1; }
  server src/db/seed.ts >>"$LOG" 2>&1 || say "Comptes de démonstration incomplets."
  launch
  ready || { say "Le jeu ne démarre pas."; exit 1; }
  say "Jeu ouvert : $CLIENT_ORIGIN, version $(played | cut -c1-8), base ×$SPEED."

  local refused='' next
  while sleep "$PAUSE"; do
    [[ "$(stat -c %s "$LOG")" -lt 50000000 ]] || : >"$LOG"
    next="$(published || true)"
    if [[ -n "$next" && "$next" != "$(played)" && "$next" != "$refused" ]]; then
      take "$next" || { [[ $? != 2 ]] || exit 1; refused="$next"; }
    fi
    if ! alive; then
      say "Un service s'est arrêté, redémarrage."
      halt; launch
      ready || say "Redémarrage en échec, nouvel essai."
    fi
  done
}

case "${1:-}" in
  up) up ;;
  start)
    vars=()
    for v in "${!ATG_LIVE_@}"; do vars+=(--setenv="$v=${!v}"); done
    mkdir -p "$HOME_DIR"
    # A copy: bash reads its script while it runs, and the source tree moves.
    cp "$here/live.sh" "$HOME_DIR/live.sh"
    systemctl --user reset-failed "$NAME" 2>/dev/null || true
    systemd-run --user --unit "$NAME" --property=Restart=on-failure --property=RestartSec=30 \
      --setenv=PATH="$PATH" "${vars[@]}" --setenv=ATG_LIVE_SOURCE="$SOURCE" bash "$HOME_DIR/live.sh" up
    ;;
  stop) systemctl --user stop "$NAME" ;;
  status)
    systemctl --user is-active "$NAME" || true
    [[ ! -d "$REPO" ]] || git -C "$REPO" log -1 --format='%h %s'
    grep -E '^[0-9-]{10} [0-9:]{8} ' "$LOG" 2>/dev/null | tail -8 || true
    ;;
  *) sed -n '5,8s/^# *//p' "${BASH_SOURCE[0]}"; exit 2 ;;
esac
