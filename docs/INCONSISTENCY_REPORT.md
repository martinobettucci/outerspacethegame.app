# INCONSISTENCY REPORT

Audit date: 2026-07-21  
Audit started from commit `62e9c61`. The branch advanced concurrently through
W8a (`e594787`) and W8b (`f38b188`); the final traceability sweep includes every
code file present in the W8b worktree.

This report records inconsistencies found while retrospectively linking code to
specifications. In accordance with the owner's instruction, none of the
underlying behavior or documents listed below has been corrected as part of
this audit.

Outcomes and targeted checks of closed findings are recorded in JOURNAL.md.

## IR-014 · The database image can change under an existing volume

- Status: open
- Finding: `game/docker-compose.dev.yml` defaults to `postgres:16-alpine`
  while an existing development volume may have been created by
  `postgres:16`. Any launch without `ATG_DB_IMAGE` recreates the container on
  the same volume with another C library, whose text collation differs.
- Measure: on 24 December the container went from `postgres:16` to
  `16-alpine` on `game_atg-dev-db-data`. PostgreSQL warned "database has no
  actual collation version, but a version was recorded". No game process ran
  meanwhile. The original image was restored.
- Concerned: `game/docker-compose.dev.yml`, `game/scripts/runDev.sh`,
  `game/scripts/resetDb.sh`, DAT §6.
