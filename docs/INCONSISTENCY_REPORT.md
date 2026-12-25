# INCONSISTENCY REPORT

Audit date: 2026-07-21  
Audit started from commit `62e9c61`. The branch advanced concurrently through
W8a (`e594787`) and W8b (`f38b188`); the final traceability sweep includes every
code file present in the W8b worktree.

This report records inconsistencies found while retrospectively linking code to
specifications. In accordance with the owner's instruction, none of the
underlying behavior or documents listed below has been corrected as part of
this audit.

Outcomes and targeted checks are recorded in JOURNAL.md.

### Volées de combat à ×3600

- Status: open
- Constat : `fleetTactics.test.ts` et `expeditions.test.ts` échouent par moments à ×3600 avec « That firing window has closed ». La fenêtre de tir s’écoule en temps réel.
- Mesure : sur e36e8ea sans modification, deux passages sur trois avec un échec. Verts à ×1.
