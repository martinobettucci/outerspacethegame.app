#!/usr/bin/env bash
# @spec docs/BACKLOG.md#O6-25 | docs/DAT.md §6 | README.md §Install & run — game.
# Starts the development database with the image that created its container.
# Another image on the same volume can change the C library, hence the order of
# text indexes. ATG_DB_IMAGE stays an explicit choice for a new volume.
set -euo pipefail
cd "$(dirname "$0")/.."

used="$(docker inspect --format '{{.Config.Image}}' atg-dev-db 2>/dev/null || true)"
if [[ -n "$used" && -n "${ATG_DB_IMAGE:-}" && "$used" != "$ATG_DB_IMAGE" ]]; then
  echo "[startDb] La base existante utilise $used, pas $ATG_DB_IMAGE. Retire ATG_DB_IMAGE, ou recrée la base avec pnpm resetDb." >&2
  exit 1
fi
if [[ -n "$used" ]]; then export ATG_DB_IMAGE="$used"; fi
# Recovery after a power cut can outlast the health check of a large volume.
docker compose -f docker-compose.dev.yml up -d db --wait --wait-timeout 300
