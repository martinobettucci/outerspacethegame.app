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
| `wf_6045d0f6-ba5` | audit-gaps-p4-p7 | relecture `vaults-founding` (O2.37, O3.5) | en cours, reprise 25/12 13:55 |
| `claude -p`, Opus | `.tmp/claude/french-names-u/RESUME.md` | `french-names` (O1.52, O1.62) | en cours, repris 25/12 18:58 après la limite de la fenêtre |
| `claude -p`, Opus | `.tmp/claude/ship-tabs-u/RESUME.md` | `ship-tabs` (O1.63) | en cours, repris 25/12 18:58 après la limite de la fenêtre |
| `wf_15ffe2d5-c37` | ship-panel-sight-conquest | `conquest-proofs` (O4.20) | livré, relu 18:11 |
| `claude -p`, Opus | `.tmp/claude/settlement-dome-u/MISSION.md` | `settlement-dome` (O1.72) | en cours, lancée 25/12 18:58, deux heures au plus |
| `claude -p`, Opus | `.tmp/claude/space-debris-u/MISSION.md` | `space-debris` (O1.67) | en cours, lancée 25/12 18:58, deux heures au plus |
| `claude -p`, Sonnet | `.tmp/claude/owner-rules-u/MISSION.md` | `owner-rules` (O2.42, O2.43, O3.7) | en cours, lancée 25/12 18:58, deux heures au plus |
| `claude -p`, Sonnet | `.tmp/claude/kilo-population-u/MISSION.md` | `kilo-population` (O1.71) | livré 18:05, à relire et à jouer |

Une mission livrée et pas encore intégrée porte un état qui commence par « livré ».

## Bilan

Une ligne par mission intégrée (CLAUDE_PROJECT.md). Issue : acceptée, retouchée ou refaite.

| Date | Mission | Modèle | Voie | Durée | Coût | Issue |
|---|---|---|---|---|---|---|
| 25/12 | `docs-rules`, `docs-tech` (O6.50) | Opus | forfait | 11 et 18 min | forfait | acceptées, quelques pertes restaurées |
| 25/12 | seconde lecture `oc-docs` | Sonnet | OpenCode | 3 min | non relevé | acceptée |
| 25/12 | seconde lecture `oc-docs2` | DeepSeek | OpenCode | 19 min | gratuit | acceptée |
| 25/12 | étude `oc-stops` (O2.47) | DeepSeek | OpenCode | 7 min | gratuit | acceptée après contrôle géométrique séparé |
| 25/12 | `trade-proofs` (O3.6) | Opus | forfait | non relevée | forfait | acceptée |
| 25/12 | `refusals` (O1.51) | Opus | forfait | non relevée | forfait | acceptée |
| 25/12 | `where-units` (O1.57) | Opus | forfait | non relevée | forfait | acceptée, conflits résolus à l’intégration |
| 25/12 | `codex-backfill` (O1.53) | Opus | forfait | non relevée | forfait | acceptée |
| 25/12 | `unlock-look` (O1.60, O1.61) | Opus | forfait | non relevée | forfait | retouchée, un prix calculé deux fois |
| 25/12 | `trip-sight` (O1.64, O1.65) | Opus | forfait | non relevée | forfait | retouchée, cadrage adapté à l’orbite |

## Preuves du coordinateur

| Preuve | Pour | État |
|---|---|---|
| Jeu ouvert au téléphone sur le réseau local | O6.46 | arrêté 25/12 13:51 par la durée maximale d’une tâche de fond ; à rouvrir par le responsable |
