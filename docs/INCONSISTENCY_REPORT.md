# INCONSISTENCY REPORT

Audit date: 2026-07-21  
Audit started from commit `62e9c61`. The branch advanced concurrently through
W8a (`e594787`) and W8b (`f38b188`); the final traceability sweep includes every
code file present in the W8b worktree.

This report records inconsistencies found while retrospectively linking code to
specifications. In accordance with the owner's instruction, none of the
underlying behavior or documents listed below has been corrected as part of
this audit.

## IR-013 — Surface pointer hides a live incident

- **Measurement:** in both development raids damage_8-1 and damage_9-1
  the Fire alert and 2,250/3,000 integrity are visible while the surface
  caption for site 01 identifies the level-two telescope only as Active.
  See frame 05-flames in each keyboard and mouse run.
- **Cause:** ColonyBoard.tsx prints tip.status alone in surface-plot.
  Operation and physical condition are separate attributes.
- **Expected:** identify fire, cold damage, abandonment and paid work
  when applicable without concealing operational state or exposing
  another player's data.
- **Status:** unresolved.
