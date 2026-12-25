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
| `wf_36fb9710-2c3` | design-coherence | `coherence` : O6.47 | lancé 25/12 11:24 |
| `wf_6045d0f6-ba5` | audit-gaps-p4-p7 | relectures `vaults-founding` (O2.37, O3.5), `codex-backfill` (O1.53), `trade-proofs` (O3.6) | repris 25/12 11:25, après l’arrêt de 11:13 |
| `wf_80a44e2f-b4a` | owner-feedback-units | `unlock-look` (O1.60, O1.61), `french-names` (O1.52, O1.62), `refusals` (O1.51), `where-units` (O1.57) | arrêté 11:13, à reprendre après le renouvellement de la fenêtre Claude, à 13:30 |
| `wf_15ffe2d5-c37` | ship-panel-sight-conquest | `ship-tabs` (O1.63), `trip-sight` (O1.64, O1.65), `conquest-proofs` (O4.20) | arrêté 11:13, à reprendre après le renouvellement de la fenêtre Claude, à 13:30 |
| `wf_2b8bdc6d-6c1` | old-look-inventory | `old-look` : inventaire de O1.66 | repris 25/12 11:25, après l’arrêt de 11:13 |

## Preuves du coordinateur

Arbre : tag `shipnext` du clone `.tmp/claude/solo-main/repo2`, quatre commits à livrer.

| Preuve | Pour | État |
|---|---|---|
| Parcours recovery (salvage, scrap), unitPrice, burn, language | gestes des parcours, mot moteur, O4.18 | en cours, `q5.sh` |
| Intégration ×3600, specs ground-view, combat-rules, crusader, codex, onboarding, spawn-visual, manual, governance, parcours combat | O4.18, O4.19 | à rejouer |
| Jeu ouvert au téléphone sur le réseau local | O6.46 | ouvert, `phone.sh` |
