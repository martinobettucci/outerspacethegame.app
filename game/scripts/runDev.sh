#!/usr/bin/env bash
# @spec docs/BACKLOG.md#O6-91 | docs/DAT.md §14.174
# @spec docs/BACKLOG.md#O6 | docs/OVERHAUL.md §O6.2–3 | docs/DAT.md §6/14 | README.md §Install & run — game.
# Local development only. No database or container is removed at shutdown.
# @spec docs/BACKLOG.md#O5-5 | docs/OPTIONAL_SERVICES.md §1–2/4–5 | docs/GAME_BOOK.md §3/10/19 | docs/DESIGN_GUIDE.md §2/16/19 | docs/DAT.md §14.13/14.19 | docs/SCHEMA.md §081 | docs/OBSERVATORY.md §2 | docs/DESIGN_SYSTEM_APP.md §14.32/14.38 | docs/MANUAL_PLAN.md §10.17
set -euo pipefail
export NODE_ENV="${NODE_ENV:-development}"
export ATG_LOCAL_REGISTRY="${ATG_LOCAL_REGISTRY:-1}"
cd "$(dirname "$0")/.."

export TIME_SCALE="${TIME_SCALE:-3600}"
export TICK_MS="${TICK_MS:-1000}"

# Canonicalize equivalent scales (3600, 3600.0, 3.6e3). The name returned
# by Node never contains shell metacharacters, a password or an SQL quote.
clock_db="$(node --input-type=module <<'JS'
const { TIME_SCALE, TICK_MS, DATABASE_URL } = process.env;
const s = Number(TIME_SCALE), tick = Number(TICK_MS);
if (!Number.isFinite(s) || s <= 0 || !Number.isSafeInteger(tick) || tick <= 0) {
  console.error('[runDev] TIME_SCALE doit être positif et fini, TICK_MS entier positif.');
  process.exit(1);
}
if (DATABASE_URL) {
  const url = new URL(DATABASE_URL);
  if (!['postgres:', 'postgresql:'].includes(url.protocol) ||
      !['localhost', '127.0.0.1', '[::1]'].includes(url.hostname) ||
      !/^\/atg(?:_dev_[a-z0-9_]+)?$/.test(url.pathname) || url.search || url.hash) {
    console.error('[runDev] Une base locale atg ou atg_dev_ est nécessaire.');
    process.exit(1);
  }
  console.log(url.pathname.slice(1));
} else {
  console.log('atg_dev_clock_' + String(s).replace('.', '_').replace('-', 'm').replace('+', 'p'));
}
JS
)"
if [[ "$NODE_ENV" == development && "${ATG_DEV_CLOCK:-}" == 1 ]]; then
  printf '[runDev] Base du calendrier ×%s, rythme conservé dans %s, réveil toutes les %s ms.\n' \
    "$TIME_SCALE" "$clock_db" "$TICK_MS"
else
  printf '[runDev] Horloge ×%s, un jour de jeu en %s s, réveil toutes les %s ms, base %s.\n' \
    "$TIME_SCALE" "$(node -p '86400 / Number(process.env.TIME_SCALE)')" "$TICK_MS" "$clock_db"
fi

echo "[runDev] Construction des règles partagées…"
pnpm --filter @atg/shared build
echo "[runDev] Démarrage de PostgreSQL local…"
bash scripts/startDb.sh

if [[ -z "${DATABASE_URL:-}" ]]; then
  db=(docker compose -f docker-compose.dev.yml exec -T db)
  found="$("${db[@]}" psql -U atg -d atg -Atq -c "SELECT 1 FROM pg_database WHERE datname='$clock_db'")"
  if [[ "$found" != 1 ]]; then
    "${db[@]}" createdb -U atg "$clock_db"
  fi
  export DATABASE_URL="postgres://atg:atg@localhost:55432/$clock_db"
fi

echo "[runDev] Migrations et comptes de démonstration…"
pnpm --filter @atg/server migrate
pnpm --filter @atg/server seed

# One process group for each dev service, never signal the caller's group.
set -m
children=()
stop_dev_services() {
  trap - EXIT INT TERM
  local pid
  for pid in "${children[@]}"; do
    kill -TERM -- "-$pid" 2>/dev/null || true
  done
  wait || true
}
trap stop_dev_services EXIT
trap 'exit 130' INT
trap 'exit 143' TERM
# @spec docs/BACKLOG.md#O6-46 | docs/DAT.md §14.69
if [[ "${ATG_LAN:-}" == 1 ]]; then
  address="$(ip -4 route get 1.1.1.1 2>/dev/null | sed -n 's/.* src \([0-9.]*\).*/\1/p' | head -1 || true)"
  echo "[runDev] Ouvert au réseau local : http://${address:-<adresse IP de cette machine>}:5173"
fi
echo "[runDev] API + worker + client (Ctrl-C pour arrêter les trois)…"
pnpm --filter @atg/server dev:api &
children+=("$!")
pnpm --filter @atg/server dev:worker &
children+=("$!")
pnpm --filter @atg/client dev &
children+=("$!")
wait -n
