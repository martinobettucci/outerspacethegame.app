# MISSIONS — registre des travaux en arrière-plan

> @spec docs/BACKLOG.md#O6-48 | CLAUDE_PROJECT.md « Deux agents, deux forfaits »

Ce registre permet de reprendre après un plantage. Il est écrit, committé et
poussé **avant** chaque lancement ou reprise. Une mission terminée et intégrée
est retirée du fichier ; son résultat vit dans le backlog et le journal.

Une livraison finie est relue, essayée et publiée avant que sa place serve à une
nouvelle mission (demande du responsable, 26 décembre 2026).

Après un plantage ou un arrêt de la machine : relire d'abord toute la
conversation du coordinateur (`CLAUDE_PROJECT.md`). Ensuite lire ce fichier, comparer avec les processus vivants,
puis reprendre chaque ligne par son script et son identifiant. Une mission
reprise repart des fichiers de son dossier (`STATUS.md`, `PATCH.diff`).

Scripts : `~/.claude/projects/<projet>/<session>/workflows/scripts/<nom>-<run>.js`,
session `d6a714f1`. Dossiers : `.tmp/claude/<mission>-u/`.

Sessions principales : `outerspacethegame-app-1b` (ex `atg coordinateur`, session `e55f4bc6`) mène le jeu,
`atg tooling` (session `d6a714f1`) l'outillage. Les missions du jeu ci-dessous sont suivies et
intégrées par la session du jeu. Travail inachevé remis avec elles :
`.tmp/claude/relais-jeu/RELAIS.md`.

Pause du 30/12 levée par le responsable le 31/12 à 11 h 05. O3.18 attend son accord.

| Run | Script | Missions et unités | État |
|---|---|---|---|
| `launch.sh`, Opus 5.6 élevé, forfait Claude | `.tmp/claude/intro-ship-u/MISSION.md` | `intro-ship` (O1.129, plans 1, 2, 3, 12 bis, 17, 18, 19) | en pause le 2/1 à 8 h 48, forfait Claude à 97 % ; plans 1, 2, 3, 12 bis, 17, 18 et 19 acceptés ; finitions à reprendre après le 4 janvier 16 h (`REPRISE.md`) ; leurs six films sont dessinés d’avance par le studio local, sans coût : 03 v5, 02 v5, 19 v3, 18 v3, 12 bis v4 et 17 v8 dessinés le 2/1, à regarder image par image puis à juger |
| `launchcx.sh`, Astra 6.3 persistant, forfait Codex | `.tmp/claude/intro-space-u/MISSION.md` | `intro-space` (O1.129, plans 8, 11, 12, 15, 16) | arrêtée le 2/1 à 0 h 28, forfait Codex épuisé jusqu’au 8 janvier ; suite reprise par `intro-relay` |
| `launchcx.sh`, Astra 6.3 persistant, forfait Codex | `.tmp/claude/intro-peoples-u/MISSION.md` | `intro-peoples` (O1.129, plans 4, 5, 6, 7) | arrêtée le 2/1 à 0 h 28, forfait Codex épuisé jusqu’au 8 janvier ; suite reprise par `intro-relay` |
| `launchcx.sh`, Astra 6.3 persistant, forfait Codex | `.tmp/claude/intro-halls-u/MISSION.md` | `intro-halls` (O1.129, plans 9, 10, 13, 14) | arrêtée le 2/1 à 0 h 28, forfait Codex épuisé jusqu’au 8 janvier ; suite reprise par `intro-relay` |
| `launch.sh`, Opus 5.6 élevé, forfait Claude | `.tmp/claude/intro-nova-u/MISSION.md` | `intro-nova` (O1.129, plan 13 refait : la ville, la planète brisée, la galaxie, les morts) ; plusieurs heures, 0 $, 3 Go | plan 13 accepté à la v4 le 2/1 ; en pause, finitions à reprendre après le 4 janvier 16 h (`NOTE-13-v5.md`) |
| `opencode-sandbox`, Sonnet 5.6 moyen, API Claude | `.tmp/claude/intro-halls-u/MISSION-14.md` | `intro-council` (O1.129, plan 14) ; quelques heures, 5 à 15 $ (film : sans limite), 2 Go | deuxième version refusée le 2/1 à 10 h 23 : les six gestes changent de pose en une image, l’assistance reste immobile ; consignes de la troisième dans `NOTE-14-v3.md` ; départ à la réouverture du forfait Claude (lundi 4 janvier, vers 16 h) ou à l’ajout de crédit |
| `launchcx.sh`, Astra 6.3 élevé, forfait Codex | `.tmp/claude/intro-score-u/MISSION.md` | `intro-score` (O1.129, musique, lieux et bruits du film) | maquette sonore livrée le 1/1 à 14 h 48, gardée ; reprise avec les vraies images (mêmes session et dossier) |
| `/tmp/claude-1000/critic2.sh <équipe> <plan> <version>`, Opus élevé, forfait Claude (Astra 6.3 sur forfait Codex jusqu’au plan 6 compris, changé pour garder le forfait Codex aux équipes) | `.tmp/claude/intro-critic-u/MISSION.md` | `intro-critic` (O1.129, critique indépendant, une session neuve par plan et par version ; dix versions au plus) ; 10 min par plan, 1 Go | en cours ; versions jugées : 09 v1 (acceptée, deux défauts mineurs), 10 v1 (acceptée, cinq mineurs), 01 v1 (refusée, un sérieux et deux mineurs), 08 v1 (refusée, un sérieux et un mineur), 09 v2 (acceptée, deux mineurs), 03 v1 (refusée, un bloquant, deux sérieux, trois mineurs), 12 bis v1 (acceptée, trois mineurs), 02 v1 (refusée, trois sérieux, quatre mineurs ; mains inversées vues par le responsable), 11 v1 (refusée, un sérieux, six mineurs), 01 v2 (acceptée, un mineur réglé au montage : noir pur sur les huit premières images), 06 v1 (refusée, quatre sérieux, cinq mineurs), 09 v3 (refusée, un sérieux, cinq mineurs), 16 v1 (refusée, un sérieux, cinq mineurs), 08 v2 (refusée, deux sérieux, six mineurs), 02 v2 (refusée, trois sérieux, cinq mineurs ; mains justes), 12 v1 (refusée, deux sérieux, six mineurs), 19 v1 (refusée, trois sérieux, sept mineurs), 07 v1 (refusée, un bloquant, huit sérieux, huit mineurs), 04 v1 (refusée, deux sérieux, sept mineurs), 10 v2 (refusée, deux sérieux, six mineurs), 05 v1 (refusée, un bloquant, sept sérieux, six mineurs), 15 v1 (refusée, quatre sérieux, huit mineurs), 08 v3 (refusée, deux sérieux, six mineurs), 16 v2 (refusée, un sérieux, trois mineurs), 17 v1 (refusée, six sérieux, trois mineurs), 02 v3 (refusée, un sérieux, quatre mineurs), 09 v4 (acceptée, cinq mineurs), 12 v2 (refusée, un sérieux, six mineurs), 11 v2 (refusée, un sérieux, cinq mineurs), 13 v1 (refusée, cinq sérieux, huit mineurs), 14 v1 (refusée, six sérieux, cinq mineurs), 04 v2 (refusée, deux sérieux, huit mineurs), 17 v2 (refusée, quatre sérieux, quatre mineurs), 07 v2 (refusée, quatre sérieux, quatre mineurs), 08 v4 (refusée, un sérieux, trois mineurs), 06 v2 (refusée, deux sérieux, dix mineurs), 16 v3 (acceptée, six mineurs), 10 v3 (acceptée, cinq mineurs), 19 v2 (acceptée, sept mineurs), 02 v4 (acceptée, quatre mineurs), 18 v1 (refusée, deux graves), 03 v2 (refusée, un bloquant, un grave), 17 v3 (refusée, deux graves), 04 v3 (acceptée, cinq mineurs), 13 v2 (refusée, deux graves), 08 v5 (acceptée, six mineurs), 12 v3 (acceptée, huit mineurs), 18 v2 (acceptée, trois mineurs), 03 v3 (refusée, deux graves, cinq mineurs), 12 bis v2 (refusée, un grave, trois mineurs ; la v1 reste acceptée), 11 v3 (refusée, deux graves, deux mineurs), 15 v2 (refusée, deux graves, dix mineurs), 17 v4 (refusée, deux graves, sept mineurs), 06 v3 (acceptée, neuf mineurs), 03 v4 (acceptée, six mineurs), 12 bis v3 (acceptée, deux mineurs ; elle remplace la v1), 17 v5 (refusée, un bloquant, un grave, quatre mineurs), 13 v1 à l’échelle réelle (refusée, un bloquant, douze graves, dix mineurs), 15 v3 (refusée, deux graves, sept mineurs), 05 v2 (refusée, un grave, sept mineurs), 07 v3 (refusée, deux graves, huit mineurs), 17 v6 (refusée, un grave, cinq mineurs), 11 v4 (refusée, un grave, sept mineurs), 07 v4 (refusée, deux graves, quatre mineurs), 06 v4 (refusée, un grave, huit mineurs ; la v3 acceptée reste dans le film), 13 v2 (refusée, cinq graves, douze mineurs), 17 v7 (acceptée, quatre mineurs), 05 v3 (refusée, un grave, quatre mineurs), 11 v5 (acceptée, quatre mineurs), 13 v3 (refusée, un grave, dix mineurs), 07 v5 (acceptée, trois mineurs), 05 v4 (acceptée, sept mineurs), 06 v5 (acceptée, quatre mineurs ; elle remplace la v3), 15 v4 (acceptée, cinq mineurs), 13 v4 (acceptée, neuf mineurs), 14 v2 (refusée, un bloquant, un grave, quatre mineurs) |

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
| 25/12 | `kilo-population` (O1.71) | Sonnet | forfait | 28 min | forfait | acceptée, textes attendus d’un essai complétés |
| 25/12 | `conquest-proofs` (O4.20) | Opus | forfait | non relevée | forfait | retouchée, une fonction en double retirée |
| 25/12 | `vaults-founding` (O2.37, O3.5) et sa relecture | Opus | forfait | non relevée | forfait | acceptée, nombres de colons repris en milliers |
| 25/12 | `ship-tabs` (O1.63) | Opus | forfait | non relevée | forfait | acceptée, essais ajoutés depuis sa base adaptés |
| 25/12 | `french-names` (O1.52, O1.62) | Opus | forfait | non relevée | forfait | retouchée, une lecture des rapports en double retirée, textes de la Constellation gardés |
| 25/12 | `settlement-dome` (O1.72) | Opus | forfait | 58 min | forfait | acceptée |
| 25/12 | `gear-table` (O2.44) | DeepSeek | OpenCode | 2 min, deux départs | gratuit | refaite par le coordinateur, limite gratuite atteinte |
| 25/12 | `space-debris` (O1.67) | Opus | forfait | 80 min | forfait | acceptée, une bulle traduite à l’intégration |
| 25/12 | relevé `oc-french-figures` (O1.74) | Gemini 3.5 Flash Lite | OpenCode | 2 min | gratuit | acceptée comme point de départ, à compléter par une recherche |
| 26/12 | `ds-star-digits` puis `star-digits` (registre) | DeepSeek, puis Sonnet 5.6 | OpenCode, puis forfait | 36 min perdues à la limite, puis 5 min | gratuit, puis forfait | acceptée telle quelle |
| 26/12 | `oc-red-refusal` (essai rouge) | Gemini Flash Lite | OpenCode | 4 min, pauses de quota comprises | gratuit | acceptée, cause vérifiée dans la source |
| 26/12 | `oc-memory-only` (O6.63) | Gemini 3.5 Flash Lite, après un refus de DeepSeek | OpenCode | 7 min, attentes de quota comprises | gratuit | acceptée |
| 26/12 | `auto-resume` (O6.62) | Sonnet | forfait | 15 min | forfait | retouchée, une coupure à code 0 passait pour une réussite |
| 26/12 | `auto-resume-exit` (O6.62) | Haiku | forfait | 3 min | forfait | acceptée |
| 26/12 | `oc-free-limit` (O6.64) | Gemini 3.5 Flash Lite | OpenCode | 10 min | gratuit | refaite : un repli lançait l’agent sans confinement, essais rouges dans le bac à sable |
| 26/12 | `free-limit` (O6.64) | Sonnet | forfait | 3 min | forfait | acceptée |
| 26/12 | `register-reading` (O6.65) | Haiku | forfait | 4 min | forfait | acceptée |
| 26/12 | `battlefields` (O4.22) | Opus | forfait | non relevée, une coupure de cinq heures | forfait | acceptée, fusionnée avec le dôme à l’intégration |
| 26/12 | `codex-chapters` (O1.53) | Sonnet | forfait | non relevée, une coupure de cinq heures | forfait | acceptée, une phrase d’O2.45 reportée à l’intégration |
| 26/12 | `crew-peoples` (O2.38) | Opus | forfait | non relevée, une coupure de cinq heures | forfait | acceptée, un appel d’O2.43 corrigé à l’intégration |
| 26/12 | `owner-rules` (O3.7, O2.43, O2.42) | Sonnet | forfait | non relevée, une coupure de cinq heures | forfait | acceptée, la règle du scan placée dans le chapitre Découverte à l’intégration |
| 26/12 | `oc-crew-words` (textes rendus faux par O2.38) | Gemini 3.5 Flash Lite | OpenCode | quelques minutes, attentes de quota comprises | gratuit | retouchée : aucun des quatre textes signalés ne porte sur un équipage, les trois phrases réellement fausses (et leur version française) manquaient et ont été trouvées par recherche |
| 26/12 | `oc-gemini-first` (O6.67) | Gemini Flash Lite | OpenCode | 2 passages | gratuit | retouchée : essai modifié hors consigne, renvoyé une fois, puis chemin d’import rétabli |
| 26/12 | relevé `oc-peoples-map` (O2.39) | Sonnet | forfait | non relevé | forfait | remis à `mixed-peoples` comme index ; elle vérifie chaque ligne dans la source |
| 26/12 | contrôle `oc-peoples-check` (O2.39) | DeepSeek | OpenCode | 55 min d’attente | gratuit | abandonnée sans résultat : limite gratuite à chaque reprise ; non relancée, `mixed-peoples` contrôle le relevé |
| 26/12 | `oc-supply-words` (six phrases du Codex, O2.38) | Qwen 3.6 | OpenCode | 2 min environ | gratuit | retouchée : les six phrases ont été reprises (vol stationnaire oublié, sens affaibli, apostrophes) ; a tenté d’écrire dans le projet, refusé par le bac à sable |
| 26/12 | `specialities` (O2.40) | Opus | forfait | 1 h 06 | forfait | acceptée ; à l’intégration, la veille des Forgés exclut leur bonus et le tarif scientifique passe dans le chapitre Gouvernance |
| 26/12 | relecture `oc-review-fixes` | DeepSeek | OpenCode | 50 min d’attente | gratuit | abandonnée sans résultat : limite gratuite à chaque reprise ; confiée à Gemini |
| 26/12 | relecture `gm-review-fixes`, premier passage (correctifs 1, 2, 6, 10, 12) | Gemini Flash Lite | OpenCode | 2 min | gratuit | sans valeur de preuve : « rien trouvé, 100 % » pour chacun, sans aucune ligne citée |
| 26/12 | `register-fixes` (O1.73 et onze entrées du registre) | Sonnet | forfait | 3 h environ, une coupure de cinq heures | forfait | acceptée ; à l’intégration, deux phrases du Codex placées dans les chapitres récents et deux erreurs de types corrigées ; relecture confiée à `gm-review-fixes` |
| 26/12 | `star-thresholds` (O2.49) | Sonnet | forfait | 1 h 30 environ | forfait | acceptée |
| 26/12 | `interiors` (O1.58) | Opus | forfait | 1 h 30 environ | forfait | acceptée à tort par le coordinateur ; aspect refusé par le responsable, à refaire (O1.76) |
| 26/12 | relecture `gm-review-fixes`, second passage (correctifs 3, 4, 5, 7, 8, 9, 11) | Gemini Flash Lite | OpenCode | 5 min | gratuit | acceptée : aucun défaut, cause et essai cités pour chacun, six titres d’essai contrôlés dans la source |
| 26/12 | `bridge-windows` (O1.66) | Opus | forfait | 1 h 50 environ, plus une première partie coupée à la fenêtre de cinq heures | forfait | acceptée ; à l’intégration, un bouton masqué par l’effet de survol corrigé par `gm-spec-fixes` |
| 26/12 | `red-specs` (sept fichiers d’essais rouges, preuves de O1.63) | Sonnet | forfait | 1 h 55 | forfait | retouchée : quatre essais encore fragiles, corrigés par trois missions Gemini |
| 26/12 | `oc-api-now` (O6.69) | Sonnet | API, OpenCode | moins de 10 min | environ 0,5 $ | acceptée |
| 26/12 | `gm-clock-review` (O5.22, O6.54) | Gemini 3.5 Flash Lite | OpenCode | 1 min environ | gratuit | acceptée, mais superficielle : aucun défaut trouvé, quelques fichiers seulement au lieu de chacun |
| 26/12 | `oc-crusader-review` (O2.46) | Sonnet 5.6 | OpenCode, API | 4 min environ | crédit API | acceptée : deux défauts mineurs, chacun avec sa suite de requêtes et ses lignes |
| 26/12 | `oc-peoples-review` (O2.39) | Sonnet 5.6 | OpenCode, API | 12 min environ | crédit API | acceptée : six défauts, chacun avec sa suite et ses lignes ; `shared/src/chassis.ts` oublié dans le dossier par le coordinateur, donc non relu |
| 26/12 | `hk-faces-survey` (O1.68) | Haiku 5.5 | OpenCode, API | 8 min environ | crédit API | acceptée ; textes français non épuisés, dit par la mission. Le même relevé par Gemini s’était arrêté à son quota du jour, sans résultat |
| 26/12 | `clock-medium` (O5.22, O6.54) | Sonnet 5.6 | forfait | 1 h 20 | forfait | acceptée ; à l’intégration, un commentaire réconcilié, `game/.env.example` laissé au responsable |
| 26/12 | `hk-orbital-survey` (O5.21) | Haiku 5.5 | OpenCode, API | 9 min environ | crédit API | acceptée : règles, contrôles, lecteurs et essais cités ligne par ligne, doutes nommés |
| 26/12 | `oc-chassis-review` (O2.39) | Sonnet 5.6 | OpenCode, API | 5 min environ | crédit API | acceptée : trois défauts vrais, un quatrième réfuté (la migration ne lui avait pas été donnée) |
| 26/12 | `crusader-build` (O2.46) | Opus | forfait | 1 h 20 | forfait | acceptée ; seuls des en-têtes en conflit |
| 26/12 | `oc-crusader-fixes` (O2.46) | Sonnet 5.6 | OpenCode, API | 5 min environ | crédit API | acceptée : verrous corrigés aussi au départ, au ravitaillement et au saut par porte |
| 26/12 | `hk-probe-words` (O2.46) | Haiku 5.5 | OpenCode, API | 3 min environ | crédit API | acceptée telle quelle, avec ses deux essais |
| 26/12 | `gm-port-word`, `gm-held-word`, `gm-moving-price` (registre) | Gemini 3.5 Flash Lite | OpenCode | quelques minutes chacune | gratuit | retouchées : trois points déclarés faits ne l’étaient pas ; relire tout le diff |
| 26/12 | `ds-double-order` puis `double-order` (registre) | DeepSeek, puis Sonnet 5.6 | OpenCode, puis forfait | une heure perdue à la limite gratuite, puis 7 min | gratuit, puis forfait | acceptée : aucun défaut du jeu, l’essai avait été remplacé pendant son exécution |
| 26/12 | `mixed-peoples` (O2.39) | Opus | forfait | 1 h 40 | forfait | retouchée : six défauts trouvés à la relecture |
| 26/12 | `oc-peoples-fixes` (O2.39) | Sonnet | OpenCode | non relevé | crédit API | acceptée |
| 26/12 | `chassis-work` (O2.39) | Sonnet | forfait | 35 min | forfait | acceptée |
| 26/12 | `own-faces` (O1.68) | Opus | forfait | non relevé | forfait | acceptée |
| 26/12 | `repeat-export` (O5.24) | Opus | forfait | non relevé | forfait | acceptée ; deux personnages d’essai complétés à la fusion avec O1.68 |
| 26/12 | `ds-register-causes` | DeepSeek, puis Sonnet | gratuit, puis forfait | 7 min pour Sonnet | forfait | acceptée ; trois causes prouvées sur quatre, celle de l’image reste probable ; DeepSeek n’a rien rendu, limite gratuite atteinte à chaque essai |
| 26/12 | `fair-orders` (O6.71) | Sonnet | forfait | 1 h 25 environ | forfait | acceptée sans retouche ; cinq défauts corrigés, quatre autres relevés |
| 26/12 | `ds-register-causes-2` | DeepSeek, puis Sonnet | gratuit, puis forfait | 7 min pour Sonnet | forfait | acceptée ; quatre causes relevées, deux entrées du registre infirmées ; DeepSeek encore bloqué par sa limite |
| 26/12 | `second-planet` (O6.49) | Opus | forfait | non relevée | forfait | acceptée, reportée ensuite sur les trois peuples |
| 26/12 | `second-planet-port` (O6.49) | Sonnet | forfait | 45 min environ | forfait | acceptée |
| 26/12 | `fleet-supplies` (O6.49) | Sonnet | forfait | 20 min environ | forfait | acceptée |
| 26/12 | `anywhere-world` (O5.21) | Opus | forfait | non relevée | forfait | acceptée, reportée ensuite sur les trois peuples |
| 26/12 | `anywhere-port` (O5.21) | Sonnet | forfait | 1 h 20 environ | forfait | acceptée |
| 26/12 | relevé `gm-crusader-screen` (O1.70) | Gemini 3.5 Flash Lite | OpenCode | 3 min environ | gratuit | acceptée ; rapport écrit dans un sous-dossier imbriqué, donner le nom du fichier seul |
| 26/12 | relevé `ds-lock-order` (O6.74) | DeepSeek, puis Sonnet | gratuit, puis forfait | 5 min environ pour Sonnet | forfait | acceptée ; DeepSeek n’a rien rendu, limite gratuite atteinte à chaque essai |
| 26/12 | `interiors-look` (O1.76) | Opus | forfait | non relevée | forfait | acceptée par le responsable ; suite dans `interiors-wiring` |
| 26/12 | `mass-loss` (O6.73) | Sonnet | forfait | 45 min environ | forfait | acceptée |
| 26/12 | `register-fixes-3` (O6.72) | Sonnet | forfait | 1 h environ | forfait | acceptée |
| 26/12 | relevé `gm-port-services` (O3.10) | DeepSeek, puis Gemini 3.5 Flash Lite | OpenCode | non relevée | gratuit | refusée ; DeepSeek à sa limite, Gemini sans aucune ligne de code et avec des faits inexacts sur le carburant. Relevé trop large pour lui ; il revient à la mission O3.10 |
| 26/12 | `hk-gemini-day` (O6.70) | Haiku 5.5 | OpenCode, API | moins de 10 min | crédit API | acceptée |
| 26/12 | `media-gen` (O6.75) | Sonnet | forfait | moins de 30 min | forfait | acceptée telle quelle |
| 26/12 | `gm-six` (O6.76) | Gemini 3.5 Flash Lite | OpenCode | 10 min, deux départs | gratuit | acceptée ; premier départ perdu, fichiers écrits hors de son dossier faute d’un chemin complet dans l’ordre |
| 26/12 | `four-each-2` (O6.77) | Sonnet | forfait | 6 min | forfait | acceptée telle quelle |
| 26/12 | `bench-q38low` (O6.68) | Qwen 3.8 | OpenCode | 1 h, arrêtée après six épreuves sur huit | gratuit | essai conclu : 3.6 reste |
| 26/12 | `image-prompts` (O1.76, O1.75, O1.68) | Sonnet | forfait | 40 min environ | forfait | acceptée ; 184 textes, dont six éprouvés |
| 26/12 | `image-trials` (O1.68) | outil d’images | crédit API | moins de 5 min | 0,38 $ | acceptée ; les textes suffisent, une image modèle fait copier des détails ; avis du responsable attendu avant la série |
| 26/12 | `interior-images` (O1.76, O1.75) | outil d’images | crédit API | 5 min | 1,09 $ | acceptées, les 22 regardées ; branchées par `interiors-wiring` et `debris-maps` |
| 26/12 | relevé `gm-post-effects` (O2.51) | Gemini 3.5 Flash Lite | OpenCode | 20 min | gratuit | refusée : ni ligne, ni formule. Les 29 bâtiments faisaient trop de fichiers pour lui. La table des effets de O5.23 (DESIGN_GUIDE §3.4.1) en tient lieu |
| 26/12 | relecture `gm-french-new` (O1.74) | Gemini 3.5 Flash Lite | OpenCode | 3 min | gratuit | refusée : « rien trouvé », alors qu’un test signalait un chiffre à point dans ses fichiers |
| 26/12 | `portrait-series` (O1.68) | outil d’images | crédit API | 10 min | 7,1 $ | acceptées, les 162 regardées, aucune refaite |
| 26/12 | `gm-faces` (O1.68) | Gemini 3.5 Flash Lite | OpenCode | 6 min | gratuit | en partie : images réduites acceptées ; liste des métiers échangée et textes inventés, refaits |
| 26/12 | `gm-two-edits` (O1.68, O3.8) | Gemini 3.5 Flash Lite | OpenCode | 2 min | gratuit | retouchée : ordre des déclarations oublié ; la consigne donnait aussi un carburant fixe, à tort |
| 26/12 | `portrait-andro` (O1.68) | outil d’images | crédit API | 3 min | 1,15 $ | acceptées, les 25 regardées ; trois essais d’abord |
| 26/12 | `gm-voice-survey` (O1.79) | Gemini 3.5 Flash Lite | OpenCode | 10 min environ | gratuit | retouchée : répliques et rôles justes, mais total faux (117 au lieu de 111) et table des occasions confondue avec les bruits de machine |
| 26/12 | `interiors-wiring` (O1.76) | Opus | forfait | 2 h 30, coupure exclue | part du forfait non isolée | acceptée ; entrée trop lente dans une pièce, corrigée par `interior-entry` |
| 26/12 | `planet-ledger` (O1.77) | Opus | forfait | 2 h 30, coupure exclue | part du forfait non isolée | acceptée ; tuée une fois par sa durée maximale, reprise |
| 26/12 | `debris-maps` (O1.75) | Sonnet | forfait | 1 h 15, coupure exclue | part du forfait non isolée | acceptée |
| 26/12 | `accessory-discovery` (O2.41) | Opus | forfait | 2 h 20 | part du forfait non isolée | acceptée |
| 26/12 | `fuel-payment` (O3.8) | Opus | forfait | 2 h 45, coupure exclue | part du forfait non isolée | retouchée : un essai lisait un carburant fixe, les taux français avaient un point |
| 26/12 | `service-staff` (O5.23) | Opus | forfait | 2 h 55, coupure exclue | part du forfait non isolée | acceptée ; seconde lecture par DeepSeek en attente |
| 26/12 | `world-regulator` (O5.20) | Opus | forfait | 1 h 40 avec les correctifs | part du forfait non isolée | retouchée : l’offre montrait encore les tonnes possibles, retirées par `offer-draw` |
| 26/12 | `colony-news` (O1.69) | Sonnet | forfait | 1 h | part du forfait non isolée | acceptée |
| 26/12 | `french-figures` (O1.74) | Sonnet | forfait | 1 h 40 | part du forfait non isolée | acceptée |
| 26/12 | `gm-ally-rights` (registre) | Gemini 3.5 Flash Lite | OpenCode | 2 min | gratuit | acceptée |
| 26/12 | `gm-stale-proofs` (O2.41) | Gemini 3.5 Flash Lite | OpenCode | 6 min | gratuit | acceptée |
| 26/12 | `offer-draw` (O5.20) | Sonnet | forfait | 40 min | part du forfait non isolée | acceptée ; a trouvé et fermé un tirage prévisible avant paiement |
| 26/12 | `gm-world-dna` (registre) | Gemini 3.5 Flash Lite | OpenCode | 2 essais, 6 min | gratuit | premier rendu refusé (imports effacés) ; second retouché d’une ligne de type |
| 26/12 | `voice-batch` (O6.78) | Sonnet | forfait | moins de 14 min | part du forfait non isolée | acceptée telle quelle |
| 26/12 | `gm-quay-review` (O5.23) | Gemini 3.5 Flash Lite | OpenCode | 5 min environ | gratuit | acceptée : calculs justes, comparés au code ; la question 4, hésitante, mène à un défaut |
| 26/12 | `voice-table` (O1.79) | Opus | forfait | 25 min pour 60 prévues | part du forfait non isolée | acceptée ; échantillon lu dans les deux langues, 1 986 répliques, 6,74 $ au plus |
| 26/12 | `four-each` (O6.77, O6.78) | DeepSeek, puis Sonnet | OpenCode, puis forfait | 33 min perdues à la limite, puis 4 min | gratuit, puis forfait | acceptée : un défaut mineur, plafond confirmé |
| 26/12 | `gm-media-codex` (O6.79) | Gemini 3.5 Flash Lite | OpenCode | 2 essais, 15 min | gratuit | code juste au second essai, compte rendu faux au premier ; essai à récrire, passé à DeepSeek |
| 26/12 | `register-fixes`, seconde série (quatre défauts du registre) | Sonnet | forfait | 56 min, pour 75 prévues | forfait | acceptée ; cinq défauts vus en passant ajoutés au registre |
| 26/12 | `ds-staff-review` (O5.23, seconde lecture) | Sonnet | API, après l’abandon de DeepSeek | 10 min environ | moins de 1,50 $ | acceptée ; cinq défauts vrais, vérifiés dans le code |
| 26/12 | `ds-media-codex` (O6.79) | DeepSeek, puis Sonnet | OpenCode gratuit, puis API | 2 lancements refusés, puis Sonnet | 2,32 $ au plus, relecture `ds-staff-review` comprise | acceptée telle quelle |
| 26/12 | `sn-register-small` (trois petits défauts du registre) | Sonnet | API | 12 min environ, pour 25 prévues | 1,50 $ environ | acceptée ; un essai de base ajouté à l’intégration, images regardées sur trois formats |
| 26/12 | `sn-staff-fixes` (O5.23, cinq défauts) | Sonnet | API | 10 min environ, pour 25 prévues | 1 $ environ | acceptée sans retouche ; essais de base verts au premier passage |
| 26/12 | `voice-fft` (O6.81) | Sonnet | API | environ 10 min | coût non isolé, 0,50 $ prévu | acceptée telle quelle, une proposition reçue écartée |
| 26/12 | `codex-arbitration` (O6.80) | Codex, Astra 6.3 moyen | API OpenAI | 8 min, puis deux retouches, 5 min environ | 7,76 $ en tout | acceptée après deux retouches : un essai en échec hors de son confinement, puis un essai qui faussait le vrai relevé de DeepSeek |
| 26/12 | `dash-codex-credit` (O6.82) | Sonnet | API | moins de 15 min | coût non isolé | acceptée ; fondue avec O6.80 à l’intégration, page regardée sur ordinateur et téléphone |
| 26/12 | `sn-voice-holder` (O1.79) | Sonnet | API | environ 5 min pour 25 prévues | coût non isolé | acceptée telle quelle |
| 26/12 | `sn-credits` (O1.79) | Sonnet | API | environ 6 min pour 25 prévues | coût non isolé | retouchée : textes des licences gardés mot pour mot, mention de l’IA étendue à la musique et aux bruitages |
| 26/12 | `forged-robot` (O1.79) | Sonnet | API | 8 à 10 min | environ 1 $ | acceptée, niveau B choisi par le responsable |
| 26/12 | `browser-proofs` (neuf livraisons) | Sonnet | forfait Claude | près de 4 h pour 90 min prévues | non isolé | acceptée ; trois fichiers fondus avec des versions plus récentes, parcours du monde seul rejoué |
| 26/12 | `voices-series` (O1.79) | script, sans agent | API OpenAI | environ 45 min | 6,63 $ | 1 958 voix sur 1 958, aucun refus ; effets posés ensuite sans frais |
| 26/12 | `browser-campaign` (O6.83) | Sonnet | API | moins de 45 min | coût non isolé, 4 $ prévus | acceptée ; 88 parcours sur 163 sans préparation écrite, signalés et non devinés |
| 26/12 | `gm-unit-journeys` (O6.83) | Gemini 3.5 Flash Lite | OpenCode | moins de 4 min | gratuit | retouchée : parcours justes, « seulement la campagne » trop souvent dit oui, à relire avant de clore |
| 26/12 | `campaign-recipes` (O6.83) | Sonnet | API | environ 20 min pour 40 prévues | coût non isolé, 4 $ prévus | acceptée : 52 lignes sur 88, preuve et certitude dites ; pour presque toutes les autres, seule l’horloge manque |
| 26/12 | `campaign-clocks` (O6.83) | Sonnet | API | moins de 15 min pour 20 prévues | coût non isolé, 3 $ prévus | acceptée telle quelle ; les 36 horloges choisies restent à prouver par la campagne |
| 26/12 | `register-fixes-4` (registre) | Sonnet | forfait | non relevée | forfait | acceptée : sept défauts, dont le seed refusé en production |
| 26/12 | `sn-voice-play` (O1.79) | Sonnet | API | environ 30 min pour 45 prévues | coût non isolé, 4 $ prévus | acceptée |
| 26/12 | `sn-register-5` (registre) | Sonnet | API | environ 20 min pour 40 prévues | coût non isolé, 3 $ prévus | acceptée |
| 26/12 | `sn-carrier-ledger` (O1.77) | Sonnet | API | environ 35 min pour 40 prévues | coût non isolé, 3 $ prévus | acceptée |
| 26/12 | `gm-workshop-level` (registre) | Gemini, puis Haiku | OpenCode puis API | environ 25 min pour 20 prévues | coût non isolé, 0,50 $ prévu | retouchée : un texte d’essai oublié ; les mondes plafonnés au niveau 1, hors de sa demande, confiés à `sn-level-cap` |
| 26/12 | `interior-entry` (O1.76) | Opus | forfait | plusieurs heures pour 90 min prévues | forfait | acceptée : première image d’une pièce en moins d’une seconde |
| 26/12 | `sn-level-cap` (registre, O2.41) | Sonnet | API | environ 12 min pour 25 prévues | environ 1 $ pour 2 $ prévus | acceptée ; trois essais de base non jouables par elle, corrigés à l’intégration |
| 26/12 | `hk-small-gaps` (registre, quatre petits écarts) | Haiku | API | 11 min | non relevé seul, 2,60 $ au plus | acceptée |
| 26/12 | `sn-alarms` (registre, trois écarts) | Sonnet | API | 20 min | environ 3 $ | acceptée, numéro de chapitre changé |
| 26/12 | `sn-pilot` (O2.40, grade du pilote) | Sonnet | API | 15 min | environ 2,50 $ | acceptée, une valeur attendue d’un essai corrigée ; annonce des gouverneurs remontée à l’intégration |
| 26/12 | `rooms-facts` (O1.59, relevé des bâtiments) | Haiku | API | 12 min | environ 1,50 $ | acceptée comme relevé, `.tmp/claude/rooms-facts-u/FACTS.md` ; un défaut trouvé |
| 26/12 | `port-sign` (registre, trois écarts) | Sonnet | API, DeepSeek ayant refusé | 22 min | environ 2 $ | acceptée ; `crew.play.ts` pas encore rejoué, sa carrière est en réparation |
| 26/12 | `openai-purse` (O6.84, O6.85) | Sonnet | API | 18 min pour 45 prévues | environ 4 $, 6 $ prévus | acceptée ; une phrase de règle changée entre-temps et la mention « Source » répétée retouchées à l’intégration |
| 26/12 | `sn-transponder` (O2.50, la balise) | Sonnet | API | 39 min pour 1 h 15 prévue | environ 5 $ | retouchée : marque hors de l’image dans l’essai, nom de coque, touche de fermeture |
| 26/12 | `hk-price` (O6.83, prix lu à deux moments) | Haiku | API | 7 min pour 15 prévues | moins de 1 $ | retouchée : la virgule de l’écran français |
| 26/12 | `sn-pause` (registre, trois écarts) | Sonnet | API | 23 min pour 40 prévues | environ 2,50 $ | acceptée |
| 26/12 | `api-week` (O6.86, O6.87) | Codex, Astra 6.3 moyen | OpenCode, crédit OpenAI | 6 min pour 25 prévues | non isolé ; 8,18 $ avec `cx-trades` | acceptée telle quelle ; premier passage réel de Codex par OpenCode |
| 26/12 | `lock-order` (O6.74) | Opus | forfait | 2 h environ pour 3 h prévues | forfait | acceptée telle quelle ; 47 fichiers, aucune retouche du code |
| 26/12 | `cx-trades` (O2.48) | Codex, Astra 6.3 moyen | OpenCode, crédit OpenAI | 5 min pour 1 h 30 prévues | 8,18 $ avec `api-week` | retouchée : cadre et unité de l’écran, effet de chaque métier, monde sans logement, montage d’un essai |
| 26/12 | `cx-cradle` (O2.50) | Codex, Astra 6.3 moyen | OpenCode, crédit OpenAI | 15 min pour 25 prévues | 9,31 $ avec `cx-landing` | retouchée : colliers du modèle à plat, deux portraits absents, deux essais voisins à accorder |
| 26/12 | `cx-landing` (O4.21) | Codex, Astra 6.3 moyen | OpenCode, crédit OpenAI | 10 min pour 30 prévues | 9,31 $ avec `cx-cradle` | retouchée : chiffres du manuel écrits à la main, montage d’un essai, formule française ambiguë ; règle et preuves jouées reprises telles quelles |
| 26/12 | `order-retry` (O6.74) | Sonnet | forfait | 1 h environ pour 1 h 30 prévues | forfait | acceptée ; seuls des documents à fusionner |
| 26/12 | `qw-stale-tests` (O6.83) | Qwen 3.6 | OpenCode | 40 min environ | 0 $ | acceptée ; un essai corrigé, l’autre était déjà juste, les cinq cas rejoués |
| 26/12 | `fuel-rest` (O3.8) | Sonnet | forfait | 2 h 50 | forfait | acceptée ; un essai à remettre dans l’ordre des verrous et une ligne de campagne ajoutée |
| 26/12 | `purpose-texts` (O1.85) | DeepSeek | OpenCode | 1 min | 0 $ | refusée : limite gratuite atteinte à 23 h 56, textes repris par `purpose-output` |
| 27/12 | `played-sweep` (O6.83) | Codex, Astra 6.3 moyen | OpenCode, crédit OpenAI | 4 min pour 40 prévues | 3,60 $ | acceptée telle quelle, sept essais accordés aux écrans ; preuve par la campagne à venir |
| 27/12 | `careers` (O6.83) | Sonnet | forfait | 4 h 35 pour 2 h 30 prévues | forfait | acceptée telle quelle ; sept préparations réparées, équipage, transporteur et porte rejoués à l’intégration |
| 27/12 | `pad-facts` (O5.25) | DeepSeek | OpenCode | 1 min | 0 $ | refusée : limite gratuite encore atteinte à 1 h 06, relevé repris par `one-pad` |
| 27/12 | `interiors-check` (O1.59) | Qwen 3.6 | OpenCode | 1 h 30 pour 30 min prévues | 0 $ | retouchée : l’essai passait si la phrase du décompte disparaissait, lecture des lignes réécrite plus court ; prouvé en échec puis en succès |
| 27/12 | `room-polish` (O1.78) | Opus | forfait | 7 h 50 en deux fois, puis report de 1 h 35 sur la version publiée | forfait | acceptée telle quelle ; ouverture d’une salle sous une seconde non prouvée, 28 enregistrements à faire |
| 27/12 | `motion-choice` (O1.80) | Sonnet | forfait | 2 h 30, dont une longue attente de la place d’essai | forfait | acceptée telle quelle ; carte des chartes non vue dans un navigateur |
| 27/12 | `build-stages` (O1.81) | Opus | forfait | 2 h 35 pour 3 h prévues | forfait | acceptée telle quelle ; deux défauts de place inscrits, campagne complète à jouer |
| 27/12 | `variants-check` (O1.94) | Qwen 3.6 | OpenCode | 1 h 39 pour 1 h prévue | 0 $ | retouchée : emplacements des coques et nombres des titres jamais comparés au code, essai réécrit en 77 lignes et vu échouer sur huit erreurs volontaires |
| 27/12 | `full-names` (O1.62) | Qwen 3.6 | OpenCode | 5 min pour 15 min prévues | 0 $ | retouchée : colonne bornée pour les noms longs, unité mal citée par la mission |
| 27/12 | `trade-star` (O1.97) | Sonnet | forfait | 1 h 25 pour 1 h prévue | forfait | acceptée ; confirmation d’O1.88 ajoutée au parcours, acier léger manquant non annoncé inscrit au registre |
| 27/12 | `two-journeys` (O6.83) | Qwen 3.6 | OpenCode | 34 min pour 10 prévues | gratuit | acceptée telle quelle, trois corrections dictées ligne par ligne ; preuve par la campagne |
| 27/12 | `purpose-output` (O1.85 à O1.88) | Sonnet | forfait | 3 h 10 pour 4 h prévues | forfait | acceptée ; retouche d’intégration : cartes de construction élargies et deux phrases françaises raccourcies, un parcours ancien accordé |
| 27/12 | `world-sky` (O1.95) | Opus | forfait | 2 h 20 pour 3 h prévues | forfait | acceptée ; chapitres renumérotés à la fusion |
| 27/12 | `sound-near` (O1.90) | Sonnet | forfait | 2 h 50 pour 1 h 30 prévue | forfait | acceptée ; cause de l’ancien échec du son trouvée, entrée du registre retirée |
| 27/12 | `steel-word` (O1.97) | Qwen 3.6 | OpenCode | 55 min pour 15 prévues | gratuit | retouchée : condition fausse (retraités seuls, ordre déjà envoyé) et essai accordé à l’erreur, guillemet en trop ; même très simple, une règle à lire est à relire ligne par ligne |
| 27/12 | `stock-cent` (O6.83) | Qwen 3.6 | OpenCode | 35 min environ pour 15 prévues | gratuit | acceptée ; commentaires remis en anglais. Quatre lignes dictées une à une : c’est le bon format pour ce modèle |
| 27/12 | `played-fixes` (O6.83) | Qwen 3.6 | OpenCode | 63 min pour 40 prévues | gratuit | retouchée : deux corrections justes sur six (`debrisField`, `battles` sans sa ligne 49) ; `diplomacy` inventée, `channel` et `evacuation` trop larges, `pickup` n’avait rien à corriger ; la suite part dans `played-fixes-2` avec les lignes dictées |
| 27/12 | `flow-fuel` (O2.52) | Opus | forfait Claude | 1 h 37 (2 h 30 prévues) | environ 15 % de la fenêtre (20 % prévus) | acceptée sans retouche ; aucune migration ; 1 645 essais de base à ×1 et ×3600, 4 parties jouées |
| 27/12 | `aboard-pay` (O2.46, O1.88) | Qwen 3.6 | OpenCode | 50 min pour 20 prévues | gratuit | acceptée ; le code est celui qui était dicté, les essais ont été resserrés |
| 27/12 | `hull-facts` (O1.82 à O1.84) | Gemini 3.5 Flash Lite | OpenCode | 3 min | 0 $ | refusée : capacités et équipages justes, mais fonctions, sons et champs inventés et aucune ligne citée ; relevé à refaire, jamais par Gemini |
| 27/12 | `player-hands` (O6.83) | Sonnet | forfait Claude | 5 h pour 4 h prévues, dont une longue attente du navigateur | environ 20 % de la fenêtre prévus, part réelle non mesurée | acceptée sans retouche : 38 gestes, cinq carrières ; six parcours non rejoués par la mission, laissés à la campagne |
| 27/12 | `berth-key` (O1.89) | Gemini 3.5 Flash Lite | OpenCode | 14 min | 0 $ | refusée : aucun fichier modifié, alors que le rapport décrit neuf fichiers changés ; à refaire par Qwen |
| 27/12 | `flow-works` (O5.28) | Opus | forfait | 2 h 36 | forfait | acceptée, retouchée : quatre tests de base accordés à ×3600, inventaire repris après O2.52 |
| 27/12 | `played-fixes-2` (O6.83) | Gemini 3.5 Flash Lite | OpenCode | 19 min en deux passes, pour 30 prévues | 0 $ | acceptée ; première passe arrêtée au quota par minute après quatre fichiers, avec trois défauts ; seconde passe juste sur treize points, dictés au mot près et sans autre lecture : c’est le bon format pour ce modèle. Preuve par la campagne |
| 27/12 | `changed-files` (O6.88) | Gemini 3.5 Flash Lite | OpenCode | 3 min en deux passes, pour 25 prévues | 0 $ | refaite : la première livraison ne changeait qu’un commentaire et inventait le reste ; la seconde recopie sans erreur le code dicté. Une protection ajoutée à l’intégration. À Gemini, dicter le code, ne pas lui faire concevoir |
| 27/12 | `hit-name` (O1.48) | Gemini 3.5 Flash Lite | OpenCode | 4 min | 0 $ | acceptée telle quelle : code dicté au mot près |
| 27/12 | `played-fixes-3` (O6.83) | Gemini 3.5 Flash Lite | OpenCode | 1 min environ pour 5 prévues | 0 $ | acceptée telle quelle, code dicté au mot près ; preuve par la campagne |
| 27/12 | `played-fixes-4` (O6.83) | Gemini 3.5 Flash Lite | OpenCode | 2 min au plus pour 5 prévues | 0 $ | acceptée telle quelle, code dicté au mot près ; carrière `primer` préparée jusqu’au bout, parcours à rejouer |
| 27/12 | `played-fixes-5` (O6.83) | Gemini 3.5 Flash Lite | OpenCode | 1 min environ pour 2 prévues | 0 $ | acceptée telle quelle, code dicté au mot près ; parcours à rejouer |
| 27/12 | `played-fixes-6` (O6.83) | Gemini 3.5 Flash Lite | OpenCode | 1 min environ pour 2 prévues | 0 $ | acceptée telle quelle, code dicté au mot près ; parcours à rejouer |
| 27/12 | `played-fixes-7` (O6.83) | Gemini 3.5 Flash Lite | OpenCode | 1 min environ pour 2 prévues | 0 $ | acceptée telle quelle, code dicté au mot près ; trois parcours à rejouer |
| 27/12 | `played-fixes-8` (O6.83) | Qwen 3.6 | OpenCode | 15 min environ pour 10 prévues | 0 $ | retouchée : un bloc posé trop haut dans `unitPrice`, sept fichiers justes ; huit parcours à rejouer |
| 27/12 | `played-fixes-9` (O6.83) | Qwen 3.6 | OpenCode | 5 min environ pour 25 prévues | 0 $ | acceptée telle quelle, code dicté au mot près ; trois parcours à rejouer |
| 27/12 | `played-fixes-10` (O6.83) | Qwen 3.6 | OpenCode | 23 min environ pour 10 prévues | 0 $ | acceptée telle quelle, code dicté au mot près ; deux parcours à rejouer |
| 27/12 | `played-fixes-11` (O6.83) | Qwen 3.6 | OpenCode | 6 min, pour 10 prévues | 0 $ | acceptée telle quelle : huit fichiers, code dicté recopié sans erreur |
| 27/12 | `played-fixes-12` (O6.83) | Qwen 3.6 | OpenCode | 3 min, pour 5 prévues | 0 $ | acceptée telle quelle, code dicté au mot près ; deux parcours à rejouer |
| 27/12 | `cabin-drift` (O5.21) | Qwen 3.6 | OpenCode | 1 h 40 | 0 $ | acceptée, retouchée : un effectif inventé dans un essai, une vérification supprimée, une propriété d’essai dans le jeu |
| 27/12 | `old-refund` (O5.28) | Gemini 3.5 Flash Lite | OpenCode | 3 min | 0 $ | acceptée, retouchée : une accolade en trop dans un essai, code dicté au mot près |
| 27/12 | `sheet-key` (O1.85) | Gemini 3.5 Flash Lite | OpenCode | 4 min | 0 $ | retouchée : texte dicté bien appliqué ; ma dictée cachait un avertissement, regroupé avec les touches |
| 27/12 | `recipe-words` (O5.27) | Gemini 3.5 Flash Lite | OpenCode | 4 min | 0 $ | retouchée : un commentaire remplacé à tort, une attente de parcours à accorder |
| 27/12 | `farm-foods` (O5.27) | Opus | forfait | 3 h 12 | forfait | retouchée : 27 conflits, réserve gardée pour les habitants, huit essais accordés |
| 27/12 | `berth-key` (O1.89) | Qwen 3.6 | OpenCode | 2 h 04 | 0 $ | retouchée : balises en double, apostrophes cassées, un contrôle supprimé, parcours `longwatch` à compléter |
| 27/12 | `wreck-converter` (O2.52) | Sonnet | forfait | 5 min | forfait | acceptée, documents écrits à l’intégration |
| 27/12 | `one-pad` (O5.25) | Sonnet | forfait | 54 min | forfait | retouchée : carte trop haute sur petit écran ; migration acceptée telle quelle |
| 27/12 | `desk-sounds` (O1.55, O3.2) | Gemini Flash Lite | OpenCode, gratuit | 2 min | 0 $ | acceptée : code dicté exact ; une ligne d’essai changée sans demande, rétablie |
| 27/12 | `follow-key` (O1.98) | Sonnet | forfait Claude | 1 h 10 | forfait, 7 % de la fenêtre prévus | acceptée : aucune retouche du code, chapitre du manuel renuméroté |
| 27/12 | `world-reports` (O5.25, O5.28) | Gemini Flash Lite | OpenCode, gratuit | 3 min | 0 $ | retouchée : code dicté exact ; l’essai qu’il devait écrire seul échouait alors que son compte rendu le disait lancé |
| 27/12 | `hull-ships` (O1.82, relevé) | Qwen 3.6 | OpenCode, gratuit | environ 2 h 10 | 0 $ | acceptée avec corrections (`hull-ships-u/CHECKED.md`) : quantités justes, chapitre « ce que voient les autres » faux, états du vaisseau incomplets |
| 27/12 | `energy-facts` (O5.30, O5.31) | DeepSeek | OpenCode | 1 min | 0 $ | refusée : limite gratuite encore atteinte à 14 h 18, relevé remis à Qwen |
| 27/12 | `garrison-ammo` (O4.25, O5.26) | Sonnet | forfait | 2 h 05 | environ 12 % d’une fenêtre de 5 h | acceptée telle quelle, chapitres renumérotés à la fusion ; sept vues rejouées par le lanceur de campagne |
| 27/12 | `unit-notes` (registre, O1.85) | Gemini 3.5 Flash Lite | OpenCode | 2 min | 0 $ | acceptée telle quelle, textes dictés mot pour mot ; six captures rejouées |
| 27/12 | `place-facts` (O1.83) | Qwen 3.6 | OpenCode | 1 h 05 | 0 $ | acceptée avec réserves : prix, populations et états justes ; volumes sonores pris pour des positions |
| 27/12 | `percent-sign` (O1.101) | Gemini Flash Lite | OpenCode | 1 min | 0 $ | refusée : quota du jour atteint, retour le 28/12 vers 9 h ; remise à DeepSeek |
| 27/12 | `percent-sign` (O1.101) | DeepSeek | OpenCode | 1 min | 0 $ | refusée : limite gratuite encore atteinte à 15 h 36 ; remise à Qwen |
| 27/12 | `energy-facts` (O5.30, O5.31) | Qwen 3.6 | OpenCode | 33 min | 0 $ | acceptée avec réserves : 78 lignes citées sur 86 justes ; quelques fichiers manquants et trois erreurs de sens, notés dans O5.30 |
| 27/12 | `percent-sign` (O1.101) | Qwen 3.6 | OpenCode | 1 h | 0 $ | acceptée avec retouches : texte dicté suivi, un import inutile et une espace perdue ; onze textes anglais oubliés par ma consigne ajoutés à l’intégration |
| 27/12 | `guard-facts` (O1.84) | Qwen 3.6 | OpenCode | 29 min | 0 $ | acceptée avec réserves : chiffres, états et modèles justes ; paiement du carburant pris pour une réparation, unités du modèle prises pour des parsecs |
| 27/12 | `percent-sign-2` (O1.101) | Qwen 3.6 | OpenCode | 1 h 57 pour 1 h prévue | 0 $ | retouchée : dix « $ » laissés dans le texte des écrans, une fonction existante recopiée, six fichiers sautés, pas de test ni de rapport ; vingt fichiers à la fois, c’est trop pour ce modèle |
| 27/12 | `population-ages` (O1.100) | Codex, Astra 6.3 élevé | forfait | 15 min pour 2 h prévues | 2 % de la semaine environ | acceptée telle quelle : recensement et prévision sur la même fonction, essais de base et parcours verts au premier passage |
| 27/12 | `sound-orders` (O1.78, O1.96) | Codex Astra 6.3, élevé | forfait | 25 min pour 2 h prévues | forfait | acceptée, visite jouée des deux salles réussie |
| 27/12 | `port-rates` (O3.12) | Astra 6.3 élevé | forfait Codex | 30 min pour 25 prévues | forfait | acceptée |
| 27/12 | `movement-study` (O1.91) | Codex Astra 6.3, élevé | forfait | 35 min pour 40 prévues | forfait | acceptée : 29 fiches, aucune image ni son vérifié |
| 27/12 | `played-fixes-13` (O6.83) | Codex Astra 6.3, élevé | forfait | non relevée | forfait | retouchée : `harbour` accepté, `unitPrice` réécrit, la réserve d’acier dictée ne suffisait pas |
| 27/12 | `silicon-share` (O5.33) | Codex Astra 6.3, élevé | forfait | 30 min pour 25 prévues | forfait | acceptée telle quelle |
| 27/12 | `ground-study` (O4.23, étude) | Codex Astra 6.3, persistant | forfait | 1 h 25 pour 3 h prévues | forfait | acceptée : règles et Round 53, le jeu servi reste à écrire |
| 27/12 | `day-lengths` (O1.99) | Codex Astra 6.3, persistant | forfait | 1 h 15 pour 3 h prévues | forfait | acceptée : seul le choix d’un voisin du parcours `worldSky` changé, deux mondes tirés à la même heure |
| 27/12 | `building-posts` (O2.51) | Codex Astra 6.3, persistant | forfait | 1 h 15 pour 60 min prévues | forfait | acceptée telle quelle, chapitres renumérotés à la fusion |
| 27/12 | `flying-radar` (O1.102) | Astra 6.3 élevé | `codex exec`, forfait | 25 min | 2 % de la semaine Codex | acceptée, migration renumérotée à la fusion |
| 27/12 | `generic-mine` (O5.34) | Astra 6.3 persistant | `codex exec`, forfait | 75 min | 4 % de la semaine Codex | acceptée, conflits de fusion repris, un essai voisin corrigé |
| 28/12 | `port-services` (O3.10) | Astra 6.3 persistant | Codex, forfait | 90 min, comme prévu | forfait | acceptée, deux essais adaptés à la branche et un geste de défilement des essais corrigé |
| 28/12 | `start-anyway` (O5.32) | Qwen 3.6 | OpenCode | 3 h pour 1 h prévue | 0 $ | retouchée : textes dictés réécrits par le modèle, remis tels quels |
| 28/12 | `sun-wind` (O5.30, O5.31) | Astra 6.3 persistant | Codex, forfait | 1 h 45 | forfait | retouchée : poste de personnage et assaut au sol corrigés à la fusion, chiffres coupés sur deux lignes |
| 28/12 | `refit-truth` (O5.36) | Astra 6.3 élevé | Codex, forfait | 24 min pour 40 prévues | forfait | acceptée, conflits résolus à la fusion |
| 28/12 | `clone-reading` (O6.89) | Qwen 3.6 | OpenCode | 20 min, pour 10 prévues | 0 $ | acceptée telle quelle, code dicté au mot près |
| 28/12 | `probe-journal` (O1.103) | Astra 6.3 persistant | Codex, forfait | 74 min | forfait | acceptée, un essai retouché (dernière milliseconde de carburant) |
| 28/12 | `depot-room` (O1.59) | Astra 6.3 persistant | Codex, forfait | 67 min | forfait | acceptée, deux attentes du parcours corrigées |
| 28/12 | `telescope-weather` (O2.53) | Astra 6.3 élevé | `codex exec`, forfait | 18 min | environ 2 % de la semaine Codex | acceptée sans retouche |
| 28/12 | `port-prices` (O3.13) | Astra 6.3, persistant | forfait Codex | 64 min | 4 % de la semaine environ | retouchée : un essai de carburant et les décimales du comptoir, le reste accepté |
| 28/12 | `faster-works` (O5.35, O5.37) | Astra 6.3, persistant | forfait Codex | 84 min | 4 % de la semaine environ | acceptée ; trois essais ajustés à l’intégration |
| 28/12 | `sky-sounds` (O1.96) | Astra 6.3, élevé | forfait Codex | 22 min | forfait | acceptée, sans retouche |
| 28/12 | `explore-chain` (O1.102, O1.103) | Astra 6.3, persistant | forfait Codex | 44 min | forfait | acceptée, sans retouche, quatre vues jouées |
| 28/12 | `training-food` (O2.54) | Astra 6.3, persistant | forfait Codex | 87 min | forfait | acceptée ; fusion délicate avec les équipes de chantier, reprise par le coordinateur |
| 28/12 | `fuel-limits` (O3.9) | Astra 6.3, persistant | forfait Codex | 74 min | environ 5 % de la semaine | acceptée après retouche : trois essais en base corrigés, case trop haute sur téléphone |
| 28/12 | `line-stops` (O2.47) | Astra 6.3, persistant | forfait Codex | 88 min | 5 % de semaine environ | acceptée, retouchée : croisement avec les limites de prix (O3.9), péage jamais vu, trois essais plus anciens |
| 28/12 | `water-moves` (O1.91, station de pompage) | Astra 6.3, persistant | forfait Codex | 91 min | 5 % de semaine environ | acceptée ; le contrôle de service supposait une production nulle sans équipe, la règle existante laisse 12 % (O5.38) |
| 28/12 | `grid-stable` (essai d’index instable) | DeepSeek V4.1 Flash | OpenCode | 1 min | gratuit | refus immédiat, limite gratuite encore atteinte à 05 h 14 ; travail à confier à Gemini |
| 28/12 | `paced-rest` (O5.29) | Astra 6.3, persistant | forfait Codex | 125 min en deux fois (coupée à 05:13, reprise) | environ 8 % de la semaine | retouchée : annonce des portails, clés de la carte, essais voisins et carrières |
| 28/12 | `ground-serve` (O4.23, partie servie) | Astra 6.3, persistant | forfait Codex | 103 min | environ 8 % de la semaine | retouchée : traversée de la carrière au sol, essais d’alerte, deux textes des rapports |
| 28/12 | `crusader-deck` (O1.70) | Astra 6.3, persistant | forfait Codex | 121 min | forfait | retouchée : touche de caméra perdue, bande des ponts sur téléphone, compte des travaux payés |
| 28/12 | `mine-moves` (O1.91, O1.94) | Astra 6.3, persistant | forfait Codex | 95 min | forfait | retouchée : sélecteur du parcours, capitale du badge de chantier |
| 28/12 | `no-crew-facts` (O5.38) | DeepSeek V4.1 Flash | OpenCode | 1 min | gratuit | refus immédiat, limite gratuite encore atteinte à 09 h 08 ; travail remis à Codex avec la règle entière |
| 28/12 | `grid-stable` (essai d’index instable) | Gemini 3.5 Flash Lite | OpenCode | 3 min | gratuit | retouchée : `ANALYZE` seul ne suffisait pas, table remplie puis annulée |
| 28/12 | `ground-desk` (O4.23) | Astra 6.3, persistant | forfait Codex | 60 min | forfait | retouchée |
| 28/12 | `phone-fit` (O6.90) | Astra 6.3, persistant | forfait Codex | 70 min | forfait | retouchée |
| 28/12 | `machine-sounds` (O1.90, O1.91) | Astra 6.3, persistant | forfait Codex | 90 min | forfait | retouchée |
| 28/12 | `storm-level` (O1.96) | Gemini 3.5 Flash Lite | OpenCode, gratuit | 2 min | 0 $ | retouchée, calcul du son récrit |
| 28/12 | `engine-words` (O6.90) | Gemini 3.5 Flash Lite | OpenCode, gratuit | 1 min | 0 $ | acceptée |
| 28/12 | `narrow-works` (O6.90) | Gemini 3.5 Flash Lite | OpenCode, gratuit | 1 min | 0 $ | acceptée, styles dictés |
| 28/12 | `store-moves` (O1.91, O1.94) | Astra 6.3, persistant | forfait Codex | deux passages, le second pour montrer l’intérieur | forfait | retouchée, visites corrigées |
| 28/12 | `no-crew` (O5.38) | Astra 6.3, persistant | forfait Codex | 64 min | 6 % de semaine environ | acceptée ; un essai de bourse au monde trop peu peuplé corrigé à l’intégration |
| 28/12 | `gm-lamp-code` (O6.90) | Gemini Flash Lite | OpenCode | 3 min | gratuit | acceptée telle quelle |
| 28/12 | `save-return` (O6.92) | Gemini Flash Lite | OpenCode | 3 min | gratuit | retouchée ; l’essai cherchait les langages parmi les fonctions |
| 28/12 | `dev-clock` (O6.91) | Astra 6.3, persistant | forfait Codex | 1 h 36 | forfait | retouchée : le curseur natif suivait aussi le doigt sur téléphone, corrigé pour tous les cadrans |
| 28/12 | `gm-pause-words` (O6.91) | Gemini 3.5 Flash Lite | OpenCode, gratuit | 5 min | 0 $ | refaite : relevé réduit à une liste de fichiers, phrases de l’horloge en marche cassées |
| 28/12 | `ds-forged-facts` (O5.39) | Gemini 3.5 Flash Lite, après refus de DeepSeek | OpenCode, gratuit | 2 min | 0 $ | acceptée comme point de départ : graphe et statistiques oubliés |
| 28/12 | `hidden-machines` (O1.105) | Astra 6.3, persistant | forfait Codex | 1 h 44 | forfait | acceptée sans retouche |
| 28/12 | `weather-ground` (O1.104) | Astra 6.3, persistant | forfait Codex | 1 h 23 | forfait | retouchée : gouttes trop serrées sur la mer, contrôle du cadre au téléphone |
| 28/12 | `radar-ships` (O2.55) | Astra 6.3, persistant | forfait Codex | 1 h 23 | forfait | retouchée : trois lectures ramenées à l’horloge du jeu, un essai corrigé |
| 28/12 | `announcements` (O3.14) | Astra 6.3, persistant | forfait Codex | 1 h 06 | forfait | retouchée : migration retour déplacée, lignes de biens écrasées, Communications en une colonne au téléphone ; code et essais bons du premier coup |
| 28/12 | `gm-transfer-facts` (O3.16) | Gemini 3.5 Flash Lite | OpenCode | 5 min | gratuit | refusée : « introuvable » partout, alors que le séquestre des enchères existe |
| 28/12 | `forged-loss` (O5.39) | Astra 6.3, persistant | forfait Codex | 51 min | forfait | acceptée, largeur du bilan corrigée sur téléphone |
| 28/12 | `meeting` (O3.15) | Astra 6.3, persistant | forfait Codex | 1 h 30 | forfait | acceptée, un essai en base corrigé |
| 28/12 | `ds-stale-tests` (registre) | Sonnet 5.6 | forfait Claude | 6 min | forfait | acceptée sans retouche, après un refus de Gemini |
| 28/12 | `generic-crew` (O5.41) | Astra 6.3, persistant | forfait Codex | 59 min | forfait | acceptée ; parcours joué corrigé quatre fois à l’intégration, un défaut du jeu trouvé (champ de l’équipe perdu depuis l’alerte) |
| 28/12 | `db-random` (O6.43, O2.47) | Sonnet 5.6 | forfait Claude | 67 min | forfait | acceptée, sans retouche |
| 28/12 | `oc-plate-stop` (O5.38) | Gemini Flash Lite | OpenCode | 3 min | gratuit | acceptée : code exact, un rappel du test corrigé à l’intégration |
| 28/12 | `furnace-machines` (O1.91, O1.94) | Opus 5.6 | forfait Claude | 104 min | forfait | acceptée, visite retouchée à l’intégration |
| 28/12 | `factory-sounds` (O1.90, O1.91, O1.59) | Astra 6.3 élevé | forfait Codex (son) | 26 min | forfait | acceptée, une lecture hors de son dossier relevée |
| 28/12 | `oc-follow-name` (O1.98) | Gemini 3.5 Flash Lite | OpenCode, gratuit | 5 min | 0 | acceptée sans retouche |
| 28/12 | `oc-low-pace` (O1.59) | Gemini 3.5 Flash Lite | OpenCode, gratuit | 3 min | 0 | acceptée sans retouche |
| 28/12 | `water-room` (O1.59) | Opus 5.6 | forfait Claude | 61 min, puis reprise de 152 min | forfait | acceptée, visite retouchée à l’intégration |
| 28/12 | `artificial-land` (O5.40) | Opus 5.6 | forfait | 86 min | forfait | retouchée : informations répétées dans les revues et le lecteur de plans |
| 29/12 | `near-sound` (O1.91, O1.59) | Sonnet 5.6 | forfait | 26 min | forfait | acceptée |
| 29/12 | `oc-narrow-tech` (O6.94) | Gemini 3.5 Flash Lite | gratuit | 1,5 min | 0 $ | acceptée |
| 29/12 | `crew-start` (O5.42) | Sonnet 5.6 | forfait | 55 min | forfait | retouchée |
| 29/12 | `crew-slider` (O5.43) | Sonnet 5.6 | forfait | ≈ 47 min | forfait | retouchée : les équipes de chantier manquaient au périmètre de la mission, à finir |
| 29/12 | `tech-search` (O1.109) | Sonnet 5.6 | forfait | ≈ 50 min | forfait | retouchée : textes de la fiche simplifiés à l’intégration |
| 29/12 | `clear-stats` (O1.107, O1.108) | Opus 5.6 | forfait | ≈ 115 min en deux lots | forfait | acceptée ; un paragraphe du Codex coupé, trois visites corrigées |
| 29/12 | `exchange-table` (O3.16) | Opus 5.6 | forfait | ≈ 59 min | forfait | refaite en partie : écran repris par clear-table |
| 29/12 | `clear-table` (O3.16, O1.107) | Sonnet 5.6 | forfait | ≈ 60 min | forfait | retouchée |
| 29/12 | `meeting-attack` (O3.17) | Opus 5.6 | forfait | 46 min | forfait | retouchée |
| 29/12 | `forged-recycle` (O5.44) | Sonnet 5.6 | forfait | 55 min | forfait | retouchée |
| 29/12 | `oc-room-line` (O1.106) | Gemini 3.5 Flash Lite | gratuit | 4 min | 0 $ | acceptée |
| 29/12 | `debris-rules` (O4.26) | Opus 5.6 | forfait | 60 min | forfait | retouchée |
| 29/12 | `oc-double-facts` (O1.107, relevé des doublons) | Gemini 3.5 Flash Lite | OpenCode, gratuit | 6 min | 0 $ | refaite : constats inventés, relevé rejeté |
| 29/12 | `retool-crew` (O5.46) | Sonnet 5.6 | forfait Claude | 44 min | 0 $ | retouchée : moteur d’origine nommé, parcours refaits avec assez d’adultes libres |
| 29/12 | `stock-uses` (O1.112) | Sonnet 5.6 | forfait Claude | 70 min | 0 $ | retouchée : plans rangés à part, deux images absentes, choix de la langue au clavier |
| 28/12 | `oc-plain-effects` (O1.106) | Gemini 3.5 Flash Lite | OpenCode gratuit | arrêtée au quota | 0 $ | refaite : phrases trop longues, chiffres en double |
| 29/12 | `building-table` (O1.106) | Sonnet 5.6 | forfait | 37 min | 0 $ | retouchée : ce qu’ouvre chaque niveau rajouté, phrase de la mine raccourcie |
| 29/12 | `oc-building-notes` (O1.106) | Gemini 3.5 Flash Lite | gratuit | 5 min | 0 $ | retouchée |
| 29/12 | `homes-room` (O1.59) | Opus 5.6 | forfait Claude | 84 min | 0 $ | retouchée : ciel trop court sur grand écran, parcours corrigé |
| 29/12 | `one-panel` (O1.110) | Opus 5.6 | forfait Claude | 77 min | 0 $ | retouchée : places libres dites deux fois, repère « 100 % » cassé, visites à relire |
| 29/12 | `stock-burn` (O5.45) | Sonnet 5.6 | forfait Claude | 61 min | 0 $ | acceptée |
| 29/12 | `recruit-clear` (O1.113) | Sonnet 5.6 | forfait Claude | 56 min | 0 $ | retouchée : horloge du compte de preuve, quantité manquante dite deux fois |
| 29/12 | `oc-recruit-words` (O1.113) | Gemini 3.5 Flash Lite | OpenCode | 4 min | gratuit | acceptée telle quelle ; six remplacements dictés exacts. Une répétition voisine retirée à la relecture |
| 29/12 | `oc-bound-words` (O1.113) | Gemini 3.5 Flash Lite | OpenCode | 4 min | gratuit | acceptée, 15 lignes exactes |
| 29/12 | `oc-pass-words` (O1.113) | Gemini 3.5 Flash Lite | OpenCode | 5 min | gratuit | acceptée, retouchée : mots exacts, virgules de fin oubliées et essais non cités |
| 29/12 | `oc-double-units` (O5.43) | Gemini 3.5 Flash Lite | OpenCode | 4 min | gratuit | utile : deux doublons vrais corrigés ; le troisième écart est voulu, une unité par ligne |
| 29/12 | `phone-room` (O1.114) | Sonnet | forfait Claude | 80 min | 0 $ | acceptée : un seul « ? » par bloc ajouté à la relecture |
| 29/12 | `gm-smelter-facts` (O1.59) | Gemini Flash Lite | OpenCode, gratuit | 14 min (dont pauses de quota) | 0 $ | acceptée : sept recettes exactes, vérifiées dans la source ; liste des sons des scènes à recouper |
| 29/12 | `gm-trade-facts` (O1.59) | Gemini Flash Lite | OpenCode, gratuit | 9 min | 0 $ | refaite par extraction directe : niveau des enchères faux, recettes, accessoires et sons du laboratoire manqués ; quatre bâtiments à la fois, c’est trop pour lui |
| 29/12 | `mine-room` (O1.59) | Opus 5.6 | forfait Claude | 90 min, deux coupures comprises | 0 $ | acceptée : aucune retouche d’image, seuls des essais joués à corriger |
| 29/12 | `gm-works-facts` (O1.59) | Gemini Flash Lite | OpenCode, gratuit | 25 min (dont pauses de quota) | 0 $ | retouchée : recettes exactes, formes des modèles et objets de l’atelier incomplets ; complétée par extraction directe (SOURCE.md). Trois bâtiments de familles différentes, c’est trop pour une lecture |
| 29/12 | `farm-room` (O1.59) | Opus 5.6 | forfait Claude | 150 min, coupures comprises | 0 $ | acceptée : aucune retouche d’image, un essai joué à corriger |
| 29/12 | `gm-crew-words` (O1.116, points 5 et 6) | Gemini Flash Lite | OpenCode, gratuit | 12 min (dont pauses de quota) | 0 $ | retouchée : un mot français dans le texte anglais, trois contrôles d’un essai retirés puis remis |
| 29/12 | `one-fact-ships` (O1.115) | Sonnet | forfait Claude | — | 0 $ | acceptée ; trois parcours périmés remis à jour à l’intégration |
| 29/12 | `gm-sky-facts` (O1.59, station d’observation, télescope, plateforme de sondes, chantier naval) | Gemini Flash Lite | OpenCode, gratuit | 13 min | 0 $ | acceptée comme point de départ ; couleurs des modèles et effets de niveau sans source, à vérifier dans chaque mission de salle |
| 29/12 | `gm-arms-facts` (O1.59, district militaire et fonderie d’armes) | Gemini Flash Lite | OpenCode, gratuit | 5 min | 0 $ | retouchée : recettes et pièces du modèle exactes sur l’échantillon relu, niveau requis des unités et fichiers de sons faux (CORRECTIONS.md) ; deux bâtiments à la fois lui conviennent |
| 29/12 | `gm-once` (O1.116, points 7 à 11) | Gemini Flash Lite | OpenCode, gratuit | 9 min | 0 $ | retouchée : cinq répétitions de plus vues sur les images, essais réécrits |
| 29/12 | `confirm-check` (O1.117) | Codex Astra 6.3, effort moyen | OpenCode, crédit OpenAI | 5 min | 1,41 $ | acceptée ; trois répétitions de « définitif » et la couleur de la coche retouchées à l’intégration |
| 29/12 | `refinery-room` (O1.59) | Opus 5.6 | forfait Claude | 66 min | 0 $ | acceptée ; seul le parcours joué est corrigé à l’intégration (un stock n’a pas de repère permanent) |
| 29/12 | `ds-ship-reading` (O1.116, points 1 à 4) | Qwen 3.6 | OpenCode, gratuit | 150 min | 0 $ | refaite à l’intégration : code d’espace affiché en toutes lettres, message placé du mauvais côté, aucun essai ; ne plus lui confier d’écran |
| 29/12 | `smelter-room` (O1.59) | Opus 5.6 | forfait Claude | 110 min | 0 $ | acceptée ; parcours joué et essai de confidentialité corrigés à l’intégration |
| 29/12 | `extractor-room` (O1.59) | Opus 5.6 | forfait Claude | 75 min | 0 $ | acceptée ; parcours retouché : le râtelier passait sous la console de caméra sur téléphone |
| 29/12 | `unlock-words` (O1.118) | Sonnet 5.6 | forfait Claude | 24 min | 0 $ | retouchée : prix dit deux fois, données d’un essai en base, nom d’un chapitre dans le parcours |
| 30/12 | `fuelcell-room` (O1.59, dixième salle) | Opus 5.6 | forfait Claude | 85 min, dont un arrêt mémoire | 0 $ | acceptée : un compte faux dans le parcours corrigé, le second monde s’arrête au niveau 1 |
| 30/12 | `qw-terra-facts` (O1.59) | Qwen 3.6 | OpenCode, gratuit | 22 min | 0 $ | acceptée, deux corrections (segments des pinces, heures de jeu) |
| 30/12 | `training-words` (O2.56) | Sonnet 5.6 | forfait Claude | 75 min | 0 $ | retouchée : première classe jamais dite renouvellement, attente dite une seule fois |
| 30/12 | `qw-sun-facts` (O1.59) | Qwen 3.6 | OpenCode, gratuit | 44 min | 0 $ | acceptée ; 16 lignes et 6 fichiers contrôlés, tous exacts |
| 30/12 | `ds-gate-facts` (O1.59) | Qwen 3.6 | OpenCode | 26 min | 0 $ | acceptée ; références justes sur l’échantillon relu, une erreur corrigée : le nombre de portes par niveau du chantier (`CORRECTIONS.md`) |
| 30/12 | `gm-civic-facts` (O1.59) | Qwen 3.6 | OpenCode | 44 min | 0 $ | retouchée ; extraits de code inventés (coût du district, règle des niveaux) et niveaux du district faux, justes dans `CORRECTIONS.md` ; relire chaque ligne de Qwen avant usage |
| 30/12 | `workshop-room` (O1.59) | Opus 5.6 | forfait Claude | 83 min | 0 $ | acceptée, visite retouchée (bruit de la colonie), six visites passées |
| 30/12 | `room-sounds` (O1.59, O1.90) | Astra 6.3 élevé | forfait Codex | 35 min | 0 $ | acceptée ; 32 sons des sept salles de travail, 14 visites réussies dont 3 rejouées après correction des essais, à écouter par le responsable |
| 30/12 | `room-slits` (O1.59) | Astra 6.3 élevé | forfait Codex | 55 min | 0 $ | acceptée ; plus de fente sous le sol, vu aux deux bouts dans les visites |
| 30/12 | `farm-preview` (O5.47) | Sonnet 5.6 | forfait Claude | 38 min | 0 $ | retouchée : colonne renommée « Sans blocage » ; neuf visites réussies |
| 30/12 | `hail-wait` (O1.119, O1.120) | Sonnet 5.6 | forfait Claude | 70 min | 0 $ | acceptée ; quatre visites réussies |
| 30/12 | `career-repair` (O6.95) | Sonnet 5.6 | forfait Claude | non relevé | 0 $ | acceptée ; le monde « civil » arrive au bout, huit mondes restent sous 10 % de marge |
| 30/12 | `good-sources` (O1.121) | Astra 6.3 persistant | forfait Codex | 74 min | 0 $ | retouchée : production annoncée comme un maximum, petits poids en kilos ; treize visites réussies |
| 30/12 | `clinic-room` (O1.59) | Opus 5.6 | forfait Claude | 75 min | 0 $ | retouchée ; six visites réussies, sons propres à la salle à enregistrer |
| 30/12 | `forged-world` (O2.57, O2.58) | Astra 6.3 persistant | forfait Codex | 154 min | 0 $ | acceptée ; 13 conflits de fusion réglés à l’intégration |
| 30/12 | `flight-parts` (O1.91, O1.94) | Astra 6.3 persistant | forfait Codex | 144 min | 0 $ | acceptée, visite jouée retouchée |
| 30/12 | `trade-parts` (O1.91, O1.94) | Astra 6.3 persistant | forfait Codex | 145 min | 0 $ | acceptée |
| 30/12 | `ds-farm-intake` (O5.27) | DeepSeek 4.1 Flash | gratuit | 1 min | 0 $ | non partie : limite gratuite atteinte, passée à Gemini |
| 30/12 | `gm-farm-intake` (O5.27) | Gemini Flash Lite | OpenCode, gratuit | 2 min | 0 $ | acceptée |
| 30/12 | `gm-held-colon` (O5.47) | Gemini Flash Lite | OpenCode, gratuit | 2 min | 0 $ | acceptée |
| 30/12 | `gm-service-full` (O5.48) | Gemini Flash Lite | OpenCode, gratuit | 2 min | 0 $ | acceptée |
| 30/12 | `market-room` (O1.59) | Opus 5.6 | forfait Claude | environ 75 min | 0 $ | acceptée ; dix minutes de jeu vérifiées sans collision et six visites réussies ; sons propres à enregistrer |
| 30/12 | `ds-order-host` (O5.29) | Gemini Flash Lite | OpenCode gratuit | environ 2 min | 0 $ | acceptée, prise par Gemini car DeepSeek était fermé |
| 30/12 | `yard-parts` (O1.91, O1.94) | Astra 6.3 persistant | forfait Codex | 169 min | 0 $ | acceptée ; une vérification de parcours corrigée, six visites réussies |
| 30/12 | `founder-stores` (O6.95) | Sonnet 5.6 | forfait Claude | 37 min | 0 $ | retouchée ; cause du minerai trouvée à l’intégration |
| 30/12 | `lab-room` (O1.59) | Opus 5.6 | forfait Claude | 90 min | 0 $ | acceptée ; lecture de la ligne reprise après les pièces du commerce |
| 30/12 | `telescope-room` (O1.59) | Opus 5.6 | forfait Claude | 74 min | 0 $ | acceptée |
| 30/12 | `obs-room` (O1.59) | Opus 5.6 | forfait Claude | 88 min | 0 $ | acceptée ; noms accordés avec le télescope à la fusion |
| 30/12 | `forged-work` (O2.60) | Astra 6.3 high | forfait Codex | 61 min | 0 $ | retouchée ; bras libres inventés par un arrondi corrigés, une touche du parcours reprise |
| 30/12 | `civic-parts` (O1.91, O1.94) | Astra 6.3 persistant | forfait Codex | 157 min | 0 $ | acceptée ; une vérification de parcours corrigée, visite au téléphone réussie |
| 30/12 | `supply-alarm` (O2.59) | Astra 6.3 persistant | forfait Codex | 161 min | 0 $ | acceptée ; un arrondi du parcours corrigé, essais en base réussis aux deux vitesses |
| 31/12 | `gm-trade2-facts` (O1.59) | Gemini Flash Lite | gratuit | 9 min | 0 $ | livrée, à vérifier dans la source avant emploi |
| 31/12 | `ds-nox` (registre) | Gemini Flash Lite, après refus de DeepSeek | gratuit | 3 min | 0 $ | acceptée, faits revus dans la source |
| 31/12 | `gm-inventory-check` (O6.97) | Gemini Flash Lite | gratuit | 3 min, en deux passes | 0 $ | acceptée après une reprise : ligne de commande et parenthèses oubliées au premier passage |
| 31/12 | `gm-nox-places` (O5.49) | Gemini Flash Lite | gratuit | 6 min | 0 $ | refusée : 359 lignes citées, aucune n’existe dans la source, compte final annoncé juste ; relevé refait par recherche directe |
| 31/12 | `ds-share` (O5.50) | Gemini Flash Lite, après refus de DeepSeek | gratuit | 6 min avec la précédente | 0 $ | acceptée, un essai et deux en-têtes retouchés |
| 31/12 | `gm-week-advice` (O6.98) | Gemini Flash Lite | gratuit | 9 min | 0 $ | refaite : rapport de réussite et essais annoncés, mais aucun fichier changé |
| 31/12 | `week-advice` (O6.98) | Sonnet 5.6 | forfait Claude | 28 min | 0 $ | acceptée : 155 essais verts ; une phrase du DAT hors mission corrigée à l’intégration |
| 31/12 | `research-room` (O1.59) | Opus 5.6 | forfait Claude | 91 min | 0 $ | acceptée ; six visites passées du premier coup |
| 31/12 | `small-screens` (O1.59, O1.114) | Sonnet 5.6 | forfait Claude | 231 min, surtout l’attente du verrou | 0 $ | acceptée ; deux visites de cartes à jouer par le coordinateur |
| 31/12 | `telescope-place` (O1.122) | Opus | forfait Claude | 92 min | 0 $ | retouchée, parcours corrigé à l’intégration, publiée |
| 31/12 | `inventory-fill` (O6.97) | Codex Astra, high | forfait Codex | 30 min | 0 $ | acceptée ; 260 inventaires, 15 constats, un total et une ancre corrigés à l’intégration |
| 31/12 | `gm-inventory-guard` (O6.97) | Gemini Flash Lite | gratuit | 2 min, après un premier lancement de 8 min au mauvais chemin | 0 $ | retouchée, deux détails |
| 31/12 | `gm-old-items` (O6.97) | Gemini Flash Lite | OpenCode | 9 min, dont une pause du quota par minute | gratuit | retouchée : un commentaire voisin supprimé en trop, remis ; type facultatif oublié par la consigne |
| 31/12 | `probe-room` (O1.59, O1.122) | Opus | forfait Claude | 11:08 à 18:26, dont une coupure du forfait | 0 $ | retouchée, refaite au grand air puis parcours corrigé à l’intégration, publiée |
| 31/12 | `battle-leaflet` (O4.24) | Astra 6.3 persistant | forfait Codex | 11:08 à 16:41 | 0 $ | acceptée, fusionnée avec la cargaison, publiée |
| 31/12 | `battle-cargo` (O4.27) | Astra 6.3 persistant | forfait Codex | 11:57 à 16:37 | 0 $ | acceptée, publiée |
| 31/12 | `phone-desktop` (O1.126) | Opus | forfait Claude | 82 min | 0 $ | retouchée : l’essai des doigts passait la taille de l’écran par un réglage ignoré, et n’attendait pas le premier monde |
| 31/12 | `hull-moves` (O1.92) | Astra 6.3 persistant | forfait Codex | 11:08 à 18:26 | 0 $ | retouchée ; la nouvelle parabole touchait la barre du râtelier et une tablette dans l’aire des sondes, corrigé à l’intégration, publiée |
| 31/12 | `meeting-lock` (O6.74) | Codex Astra élevé | forfait Codex | 35 min | 0 $ | acceptée ; 130 essais sur base aux deux vitesses et 4 310 essais serveur réussis à l’intégration, publiée ; visites en file |
| 31/12 | `ds-passenger-table` (O2.61) | Gemini Flash Lite, après refus de DeepSeek | gratuit | 11 min avec la précédente | 0 $ | refaite : coupée par sa limite à la minute, règles justes, tableau recalculé depuis le code |
| 31/12 | `auto-mine` (O5.51) | Codex Astra 6.3 persistant | forfait Codex | 60 min jusqu’à la livraison, puis ses suites complètes jusqu’à 21 h | 0 $ | acceptée ; type ajouté dans sa dernière version déjà en ligne |
| 31/12 | `site-visit` (O1.123) | Opus | forfait Claude | 209 min (16 h 27 à 19 h 56) | 0 $ | acceptée ; six visites jouées, suites complètes réussies, publiée à 21 h 32 ; reste l’écoute et un rejeu |
| 31/12 | `gm-idle-crew` (O5.48) | Gemini Flash Lite | gratuit | 4 min | 0 $ | retouchée : règle juste, un essai existant abîmé et rétabli, publiée |
| 31/12 | `gm-two-words` (O1.127) | Gemini Flash Lite | gratuit | 11 min | 0 $ | retouchée : arrêtée par la limite d’entrée par minute avant la fin, quatre lignes voisines abîmées et écartées, reste écrit à l’intégration, publiée |
| 31/12 | `yard-room` (O1.59) | Opus | forfait Claude | 398 min | 0 $ | retouchée, fusion et essais corrigés à l’intégration, publiée |
| 31/12 | `people-rescue` (O3.18) | Astra 6.3 persistant | forfait Codex | 477 min | 0 $ | retouchée, fusions et moment de mesure de la visite corrigés à l’intégration, publiée |
| 31/12 | `landed-words` (O1.57) | Sonnet 5.6 | forfait Claude | 102 min | 0 $ | acceptée, un import à corriger après la fusion avec les chantiers, publiée |
| 31/12 | `lab-place` (O1.122) | Opus 5.6 | forfait Claude | 166 min | 0 $ | acceptée : 4 655 essais de la salle et des écrans verts, types verts ; passages en cours |
| 31/12 | `ds-plurals` (O1.57) | Gemini 3.5 Flash Lite | OpenCode gratuit | 3 min | 0 $ | acceptée en partie : deux textes trouvés, lecture par sondage, le relevé n’est pas complet |
| 31/12 | `gm-french-one` (O1.57) | Gemini Flash Lite | gratuit | 2 min | 0 $ | acceptée : 177 lignes triées, une dizaine reclassées à la relecture |
| 31/12 | `water-place` (O1.122) | Opus 5.6 | forfait Claude | 131 min | 0 $ | acceptée : 5 964 essais verts après fusion ; un geste du passage corrigé pour le grand écran ; passages en cours |
| 31/12 | `gm-french-one2` (O1.57) | Gemini Flash Lite | gratuit | 2 min | 0 $ | acceptée : 30 remplacements sur 30 exacts ; quatre autres fichiers corrigés à la relecture |
| 1/1 | `install-fullscreen` (O1.128) | Astra 6.3 | forfait Codex | 51 min | 0 $ | retouchée : un essai tournait la fenêtre en plein écran, ce que le navigateur refuse |
| 1/1 | `intro-trial` (O1.129) | Astra 6.3 | forfait Codex | 24 min | 0 $ + 0,03 $ de voix | acceptée par le responsable, voix française ajoutée par l’API |
| 1/1 | `intro-silence` (O1.129) | Astra 6.3 | forfait Codex | 97 min | 0 $ | refusée par le responsable : mouvement par à-coups, vaisseaux collés sans perspective, marché figé, fin qui ne parle pas au joueur ; voix et sons gardés |
| 1/1 | `film-critic` (O1.129) | Opus 5.6 | forfait Claude | 32 min | 0 $ | acceptée : refuse seul le premier film, quatre reproches du responsable trouvés en entier, deux en partie ; deux exigences durcies à l’intégration |
| 1/1 | `intro-art` (O1.129) | Astra 6.3, effort high | forfait Codex | 54 min | 0 $ | acceptée ; premières Vess refusées, reprises sur une note du coordinateur ; contours à 20 à 100 px des guides |
| 1/1 | `clinic-place` (O1.122) | Opus 5.6, effort high | forfait Claude | 166 min | 0 $ | acceptée, publiée le 1/1 à 6 h 25 ; deux visites sur six jouées |
| 1/1 | `market-place` (O1.122) | Opus 5.6, effort high | forfait Claude | 280 min | 0 $ | acceptée, publiée le 1/1 à 6 h 25 ; deux visites sur six jouées |
| 1/1 | `extractor-place` (O1.122) | Opus 5.6, effort high | forfait Claude | 174 min | 0 $ | acceptée, publiée le 1/1 à 6 h 25 ; deux visites sur six jouées |
| 1/1 | `farm-place` (O1.122) | Opus 5.6, effort high | forfait Claude | 482 min | 0 $ | acceptée avec quatre effleurements de 3 cm nommés, publiée le 1/1 à 6 h 25 ; deux visites sur six jouées ; trop longue, arrêtée de peaufiner par un gel |
| 1/1 | `intro-walk` (O1.129) | Codex Astra 6.3, persistant | forfait Codex | 24 min | 0 $ | acceptée du premier coup ; peu servie, les marcheurs étant devenus de vrais corps 3D |
| 1/1 | `intro-art`, reprise (O1.129, cinq personnages au bras séparé) | Codex Astra 6.3, persistant | forfait Codex | 32 min | 0 $ | acceptée |
| 1/1 | `refinery-place` (O1.122) | Codex Astra 6.3, persistant | forfait Codex | 234 min | 0 $ | acceptée sans retouche, publiée le 1/1 à 7 h ; deux visites sur six jouées |
| 1/1 | `gm-order-quote` (O5.29) | Gemini 3.5 Flash Lite | gratuit | 4 min | 0 $ | retouchée : style encore utilisé effacé à tort, essai manquant |
| 1/1 | `intro-voice` (O1.129) | Astra 6.3 élevé | forfait Codex | 38 puis 12 min | 0 $ | acceptée, trois phrases copiées après l’accord du responsable |
| 1/1 | `fuelcell-place` (O1.122) | Astra 6.3 persistant | forfait Codex | 358 min | 0 $ | acceptée, conflits avec la raffinerie réglés à l’intégration |
| 1/1 | `gm-market-words` (O1.122) | Gemini 3.5 Flash Lite | OpenCode | 2 min | gratuit | acceptée telle quelle |
| 1/1 | `ds-pace-facts` (O1.131) | DeepSeek refusé, puis Gemini 3.5 Flash Lite | OpenCode | 3 min | gratuit | retouchée, la racine carrée cachée derrière le chiffre trouvée par le coordinateur |
| 1/1 | `gm-gallery-facts` (O1.125) | Gemini 3.5 Flash Lite | OpenCode | 8 min | gratuit | à refaire pour quatre chapitres sur six : « not found » sur des règles qui existent |
| 1/1 | `gm-real-hours` (O1.132) | Gemini 3.5 Flash Lite | gratuit | 15 min | 0 $ | refaite : limite par minute atteinte avant la fin, imports utiles supprimés ; confiée à Sonnet |
| 1/1 | `quay-hut` (O1.129) | Codex Astra | forfait | 12 min | 0 $ | acceptée, deux planches |
| 1/1 | `quay-gear` (O1.129) | Codex Astra | forfait | 12 min | 0 $ | acceptée, trois planches |
| 1/1 | `foundry-room` (O1.59, O1.122) | Codex Astra | forfait | voir journal | 0 $ | retouchée : avis sortis du sous-titre ; publiée en ce4f37d5 |
| 1/1 | `room-pace` (O1.131) | Sonnet | forfait | 20 min | 0 $ | acceptée, publiée en ce4f37d5 |
| 1/1 | `quay-people-a` (O1.129) | Codex Astra | forfait | 11 min | 0 $ | acceptée : trois planches, mains justes |
| 1/1 | `quay-people-b` (O1.129) | Codex Astra | forfait | 10 min | 0 $ | acceptée : trois planches, mains justes |
| 1/1 | `one-share` (O1.133) | Codex Astra | forfait | 65 min, essais complets compris | 0 $ | retouchée : un bâtiment arrêté affichait « 0 % » en rouge ; publiée en 56f3a8f4 |
| 1/1 | `real-hours` (O1.132) | Sonnet | forfait | 20 min | 0 $ | retouchée : durée écrite comme dans la confirmation ; publiée en 56f3a8f4 |
| 1/1 | `forged-hand` (O1.129) | Codex Astra | forfait | 4 min | 0 $ | acceptée : main juste, sans raccord visible |
| 1/1 | `gm-engine-table` (tableau des moteurs) | Gemini 3.5 Flash Lite | gratuit | 3 min, une pause de quota comprise | 0 $ | acceptée : texte dicté appliqué exactement ; visite au coordinateur |
| 1/1 | `intro-proof` (O1.129) | Opus 5.6 élevé | forfait Claude | neuf versions | 0 $ | acceptée par le critique puis par le responsable, règle des dix versions tirée de cet essai |
| 1/1 | `intro-voice` (O1.129, 20 plans) | Astra 6.3 élevé | forfait Codex | 24 min | 0 $ | acceptée, un arrêt pour l’accord de copie, levé pour toutes les missions |
| 1/1 | `intro-ship-art` (O1.129) | Astra 6.3, effort high | forfait Codex | 9 min | 0 $ | acceptée du premier coup ; cartes du monde agrandies de 1254 à 2048 points |
| 1/1 | `solar-room` (O1.59) | Astra 6.3 persistant | forfait Codex | 280 min | 0 $ | acceptée ; trois essais retouchés à l’intégration (type, noms de pupitres, blocs) ; en ligne à 15 h 29 ; terre autour du mât à reprendre avec l’éolienne |
| 1/1 | `intro-sleepers` (O1.129) | Astra 6.3, effort high | forfait Codex | 11 min | 0 $ | acceptée du premier coup, seize dormeurs remis à l’équipe du vaisseau |
| 1/1 | `intro-player` (O1.129, lecteur des films) | Astra 6.3 | forfait Codex | 60 min | 0 $ | acceptée ; fusionnée le soir sans film, 18 891 essais du client, quatre essais de navigateur et six visites passés |
| 1/1 | `player-review` (O1.129, relecture du lecteur) | Sonnet 5.6 | crédit API | 3 min | 0,69 $ | acceptée ; un défaut réel trouvé, corrigé avec son essai |
| 31/12 | `room-art` (O1.124, 128 images des intérieurs et des chantiers) | outil d’images | crédit API OpenAI | conduite par le coordinateur | voir O1.124 | acceptée, les 128 images sont au dépôt |
| 2/1 | `film-purse` (O6.98) | Gemini 3.5 Flash Lite | gratuit | 20 min | 0 $ | retouchée : script juste, un essai corrigé, un avertissement retiré à tort puis remis, quotas par minute |
| 2/1 | `intro-harvest` (O1.129, plan 11, v4 et v5) | Sonnet 5.6 moyen | API Claude | 420 min | 7,34 $ | acceptée à la v5, quatre mineurs |
| 2/1 | `intro-ash` (O1.129, plan 5, v2 à v4) | Sonnet 5.6 moyen | API Claude | 491 min | 11,67 $ | acceptée à la v4, sept mineurs |
| 2/1 | `intro-relay` (O1.129, plans 6 et 7, v2 à v5) | Opus 5.6 élevé | forfait Claude | 530 min | 0 $ | acceptée : plans 6 et 7 à la v5 |
| 2/1 | `intro-war` (O1.129, plan 15, v3 et v4) | Sonnet 5.6 moyen | API Claude | 496 min | 17,73 $ | acceptée à la v4, cinq mineurs ; une place sur l’API pour six heures coûte cher |
| 2/1 | `gm-cues` (O1.129, son) | Gemini 3.5 Flash Lite | gratuit | 7 min | 0 $ | refusée : « bourdon » mis partout, anciens repères recopiés ; refaite par petits lots avec contrôle |
| 2/1 | `gm-cues2` (O1.129, son, second essai) | Gemini 3.5 Flash Lite | gratuit | 3 min | 0 $ | refusée : « pas » mis sur les 752 lignes pour contenter le contrôle ; ne plus lui confier un long classement par lecture |
| 2/1 | `gm-shop-data` (O1.134) | Gemini 3.5 Flash Lite | gratuit | 12 min perdues en lecture, puis 4 min | 0 $ | première demande trop large, limite par minute atteinte ; acceptée au second essai, modifications dictées ; essai en base ajouté à l’intégration |

## Preuves du coordinateur

| Preuve | Pour | État |
|---|---|---|
| Campagne du navigateur, tous les parcours préparés (`.tmp/browser-campaign-suite.sh ffd101b6`, clone `.tmp/browser-campaign-clone`, base `atg-solo-main-pg`, verrou lourd rendu tous les dix passages) | O6.83 | lancée le 26/12 (charge prévue : 8 h, un seul navigateur) ; essai réel réussi, 7 passages sur 7 ; suivie par la session de l’outillage ; reprend par la même commande, qui saute ce qui est déjà joué |
| Jeu ouvert au téléphone sur le réseau local | O6.46 | arrêté 25/12 13:51 par la durée maximale d’une tâche de fond ; à rouvrir par le responsable |
