# MISSIONS — registre des travaux en arrière-plan

> @spec docs/BACKLOG.md#O6-48 | CLAUDE_PROJECT.md « Deux agents, deux forfaits »

Ce registre permet de reprendre après un plantage. Il est écrit, committé et
poussé **avant** chaque lancement ou reprise. Une mission terminée et intégrée
est retirée du fichier ; son résultat vit dans le backlog et le journal.

Après un redémarrage : lire ce fichier, comparer avec les processus vivants,
puis reprendre chaque ligne par son script et son identifiant. Une mission
reprise repart des fichiers de son dossier (`STATUS.md`, `PATCH.diff`).

Scripts : `~/.claude/projects/<projet>/<session>/workflows/scripts/<nom>-<run>.js`,
session `d6a714f1`. Dossiers : `.tmp/claude/<mission>-u/`.

| Run | Script | Missions et unités | État |
|---|---|---|---|
| `wf_6045d0f6-ba5` | audit-gaps-p4-p7 | relectures `vaults-founding` (O2.37, O3.5), `codex-backfill` (O1.53), `trade-proofs` (O3.6) | relectures coupées 25/12 vers 12:20 par la limite de cinq heures, reprises 25/12 13:55 |
| `wf_80a44e2f-b4a` | owner-feedback-units | `unlock-look` (O1.60, O1.61), `french-names` (O1.52, O1.62), `refusals` (O1.51), `where-units` (O1.57) | arrêté 11:13, repris 25/12 13:55, après les deux autres |
| `wf_15ffe2d5-c37` | ship-panel-sight-conquest | `ship-tabs` (O1.63), `trip-sight` (O1.64, O1.65), `conquest-proofs` (O4.20) | arrêté 11:13, repris 25/12 13:55 |
| Agent Claude | `.tmp/claude/docs-rules-u/MISSION.md` | `docs-rules` : O6.50, règles, bible, guide et contrats par domaine | lancé 25/12 15:40 |
| Agent Claude | `.tmp/claude/docs-tech-u/MISSION.md` | `docs-tech` : O6.50, interface, architecture, schéma, plans, backlog | lancé 25/12 15:40 |
| OpenCode, DeepSeek | `.tmp/claude/oc-stops-u/MISSION.md` | mesure de la fréquence des mondes croisés, avant O2.47 | lancé 25/12 15:40 |
| OpenCode, Sonnet | `.tmp/claude/oc-fuel-map-u/MISSION.md` | relevé des paiements à couvrir par O3.8 | lancé 25/12 15:40 |

## Preuves du coordinateur

| Preuve | Pour | État |
|---|---|---|
| Jeu ouvert au téléphone sur le réseau local | O6.46 | arrêté 25/12 13:51 par la durée maximale d’une tâche de fond ; à rouvrir par le responsable |
