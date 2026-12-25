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

### Emplacements libres de l’entrepôt en anglais

- Status: open
- Constat : en français, l’entrepôt affiche encore « FREE S BERTH », « FREE ITEM CELL » et « BAY 1 ». Libellés écrits en dur dans `WarehouseModal.tsx`, antérieurs au fret de véhicules.
- Mesure : capture 1280 × 800 du 2026-12-25, passerelle en français.

### Emplacements de la coque en anglais

- Status: open
- Constat : en français, la fiche de coque affiche encore « ENGINE », « EMPTY ENGINE SLOT », « EMPTY CONTAINER 1 » et « SUPPLIES ASHORE ». Libellés antérieurs au fret de véhicules.
- Mesure : capture 1440 × 900 du 2026-12-25, passerelle en français.

### Volées de combat à ×3600

- Status: open
- Constat : `fleetTactics.test.ts` et `expeditions.test.ts` échouent par moments à ×3600 avec « That firing window has closed ». La fenêtre de tir s’écoule en temps réel.
- Mesure : sur e36e8ea sans modification, deux passages sur trois avec un échec. Verts à ×1.
