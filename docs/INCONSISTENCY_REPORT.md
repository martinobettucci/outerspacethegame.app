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

### Le grade d’un pilote ne change presque pas le risque des colons
- Status: open
- Constat : DESIGN_GUIDE §§3.2 et 4.2 retire 2 % de risque par niveau de pilote. Le jeu retire tout le tirage du personnage, qui dépasse souvent le risque de base de 5 %. Un pilote rare n’apporte alors rien de plus qu’un bon pilote commun.
- Mesure : `shared/src/pods.ts:68,144`, `shared/src/colonization.ts` (`settlerTripRisk`), `server/src/gen/spawn.ts:617`. Tirage de 2 à 6 % pour un commun, de 4 à 12 % pour un peu commun. Manche 38 de BALANCE_LOG : dès 5 % de tirage, le risque est nul.

### Une fondation nomme des gouverneurs sans aperçu
- Status: open
- Constat : GAME_BOOK §11 exige un aperçu avant de nommer un gouverneur, parce que le choix est définitif. À la fondation, les membres d’équipage de grade rare ou plus deviennent gouverneurs sans aperçu ni choix. FLIGHT §7 le prévoit ainsi.
- Mesure : `server/src/services/settlement.ts:97-107`. La fiche d’équipage dit seulement que l’officier peut gouverner une colonie (`client/src/i18n/fleetLabels.ts:126`).

### La configuration annonce encore la vitesse 1 en production
- Status: open
- Constat : la valeur de production de `TIME_SCALE` est 4 (O6.54). Un commentaire dit encore qu’elle vaut toujours 1. Le serveur refuse maintenant une autre valeur sur un environnement déployé.
- Mesure : `game/.env.example`, commentaire de `TIME_SCALE`.
- Arbitrage (cas 4) : ce fichier est fermé aux agents, le responsable le modifie.

### L’atelier fabrique les accessoires dès le premier niveau
- Status: open
- Constat : DESIGN_GUIDE §5.1 demande un atelier de niveau 2 pour les accessoires. Le catalogue n’impose aucun niveau.
- Mesure : `game/packages/shared/src/items.ts`, aucun niveau minimal sur les accessoires de l’atelier. Trouvé en récrivant les documents (O6.50).

### L’image d’un champ de débris dans la vérification de la route

- Status: open
- Constat : la carte montre cinq familles de débris depuis O1.67. La vérification de la route garde un dessin plat, le même pour toutes.
- Mesure : choisir un champ comme destination, puis lire l’image de la cible. `components/Rendezvous.ts` ne transmet pas la famille.

### La préparation de la carrière `conquest occupation` échoue
- Status: open
- Constat : la préparation s’arrête sur « Ship unavailable (warehoused) » quand le militariste fait le plein de sa coque neuve. Elle échoue de même avec les sources serveur de la base d105199.
- Mesure : `game/packages/server/src/db/conquestProof.ts:189` (`armBattalion`). Cause probable, non vérifiée : faute de quai libre, la coque neuve rejoint une place privée (O2.37). Le parcours joué `occupation` ne peut donc pas être rejoué.

### La route d’essai des points de coque verrouille le vaisseau avant son monde
- Status: open
- Constat : `setShipHullForTest` garde l’ordre que `setShipFuelForTest` avait. Le recalcul d’un monde verrouille dans l’ordre inverse.
- Mesure : `game/packages/server/src/services/ships.ts`, `lockOwnedShip` sans `lockStationedShip`. Aucun interblocage relevé. La route n’existe pas hors des essais.

### La preuve jouée `gate` n'atteint plus le chantier naval au clavier

- Status: open
- Constat : `packages/e2e/proof/gate.play.ts` passe tout le parcours, puis échoue à sa dernière action (ligne 215) : `pressTile` presse 90 fois Tab sans jamais trouver au focus la touche « Tile 2 — shipyard L3 ». La même aide avait atteint la case de la porte quelques lignes plus haut.
- Mesure : `play.sh` avec la carrière `gate`, `TIME_SCALE=3600`. Au moment de l'échec, le focus est sur « World index » et la page compte 94 commandes actives, dont la touche cherchée.
- Cause : non établie. Deux pistes non vérifiées : plus de 90 arrêts de tabulation sur cet écran, ou un focus qui tourne dans une partie de l'écran. Prochaine étape : relever `document.activeElement` à chaque Tab. Allonger la boucle sans ce relevé masquerait un éventuel défaut d'accès au clavier.

### Au téléphone couché, l'enseigne d'un port peut reposer hors de l'image

- Status: open
- Constat : sur un écran de 1280 × 534, l'enseigne du port de la case 1 repose à 41 px au-dessus de l'image. Il faut faire glisser le sol pour la toucher. La vue remontée pour montrer tout le dôme (§14.99) y contribue, sans suffire à l'expliquer.
- Mesure : `tests/whereabouts.spec.ts`, partie au doigt, avant le glissement.

### Au téléphone couché, un repère « 1 » est coupé de 1,7 px sur la surface d’un monde

- Status: open
- Constat : le bas du chiffre d’un repère sort de son cadre de 1,7 px. Il reste lisible.
- Mesure : `tests/french-names.spec.ts`, vue téléphone, poste « planet » et les postes ouverts au-dessus.

### La preuve jouée `printMine` ne peut plus ouvrir le port

- Status: open
- Constat : le repère des vaisseaux garés prend le clic destiné au spatioport. L’aide attend aussi « plan mine » là où l’écran dit « mine plan ». Les preuves `storage`, `commerce` et `landfall` l’emploient.
- Mesure : `e2e/proof/printMine.ts`, relevé par la mission `repeat-export`, 26 décembre.
- Issue retenue : ouvrir le port au clavier, comme `repeatExport.play.ts`, et lire le nom courant.

### La route d’un Crusader seul ne nomme pas les provisions de son escorte

- Status: open
- Constat : le contrôle d’une flotte les nomme (O6.72). La revue de route d’un Crusader seul ne les montre pas, alors que le départ les prélève.
- Mesure : relevé par la mission O6.72, 26 décembre, lecture du code.
- Issue retenue : la même ligne dans les deux revues.

### Trois carrières de démonstration laissent un monde sans vivres

- Status: open
- Constat : les états de démonstration « station orbitale » (dépôt et financement) et « conseil de conquête » s’arrêtent en route. La colonie Rysh n’a plus de vivres ni d’eau environ seize jours après sa mise en industrie.
- Mesure : `server/src/db/`, relevé par la mission O5.23, 26 décembre. Même arrêt au même endroit sans cette règle.
- Issue retenue : ravitailler Rysh dans le script de la carrière, comme les autres mondes.

### La carrière « conquête, occupation » ravitaille une coque en entrepôt

- Status: open
- Constat : la préparation s’arrête sur « Vaisseau indisponible (en dépôt) ». Le script ravitaille la coque « Comet Watch » alors qu’elle se trouve en entrepôt.
- Mesure : `armBattalion` dans `server/src/db/conquestProof.ts`, relevé par la mission O5.23, 26 décembre. Même arrêt, à la même commande, sans cette règle.
- Issue retenue : ressortir la coque avant le plein.

### La carrière de démonstration « civile » ne tient plus dans sa durée

- Status: open
- Constat : avec les services qui suivent leur personnel, le monde produit son acier lourd plus lentement, et l’histoire s’arrête avant la fin du chantier.
- Mesure : `server/src/db/civilProof.ts`, relevé par la mission O5.23, 26 décembre. Jour 1 472 : 200 T d’acier encore à livrer. Sans la règle, il en reste 100 T au jour 1 007.
- Issue retenue : doter la fonderie avant les services pendant cette phase, ou allonger l’histoire.

### Le refus d’un district dont les Forgés sont en veille ne dit pas la cause

- Status: open
- Constat : quand toute l’équipe est faite de Forgés en veille, la commande répond « ajoutez du personnel ».
- Mesure : `server/src/services/combatIndustry.ts`, message `staffDistrictRaiseProductionRate`, relevé par la mission O6.72, 26 décembre. La fonderie suit le même chemin.
- Issue retenue : nommer les Forgés en veille et les piles qui leur manquent.

### Le nom de la destination peut passer sous la revue de route

- Status: open
- Constat : à 1152 de large, quand la destination est serrée contre deux autres mondes, son étiquette est repoussée sous la fiche. Le monde et son repère restent visibles.
- Mesure : `trip-sight.spec.ts`, un échec en 1152 sur six passages, carte tirée au hasard, étiquette 13 px trop à droite, 26 décembre.
- Issue retenue : une fiche ouverte compte comme un panneau pour le placement des étiquettes, et la destination choisie est placée la première.

### L’alarme des repas cultivés peut se contredire

- Status: open
- Constat : la même alarme peut dire que le stock est stable au débit actuel et annoncer une rupture immédiate.
- Mesure : `survivalForecasts`, `game/packages/server/src/sim/population.ts`. Vu pendant O1.77, 26 décembre.

### Un Crusader n’a pas le détail de ses ressources

- Status: open
- Constat : le bilan d’un monde montre chaque production et chaque consommation (O1.77). Un Crusader, qui a aussi une population et un stock, ne montre que ses quantités.
- Mesure : `game/packages/client/src/**/CarrierOperations.tsx`, 26 décembre. À traiter avec O1.70.

### Un essai de l’image d’un scan échoue parfois à grande vitesse

- Status: open
- Constat : à TIME_SCALE 3600, deux essais de `scanPicture.test.ts` ont échoué une fois : la seconde impulsion n’a pas remplacé l’image. On ne sait pas si le défaut est dans l’essai ou dans le jeu.
- Mesure : un échec sur neuf passages, machine chargée, 26 décembre. Le même groupe de fichiers, rejoué tel quel, est vert. À chercher dans `pulse()` de l’essai et dans `processDueEvents`.

### Un environnement déployé accepte les secrets de développement

- Status: open
- Constat : `SESSION_SECRET`, `UNIVERSE_SEED` et `LUCK_PEPPER` ont des valeurs par défaut écrites dans le code. PROD_MIGRATIONS exige des valeurs propres, mais un serveur déployé démarre sans elles. Il signerait alors ses sessions avec un secret connu, et ses capsules seraient tirées d’une graine connue.
- Mesure : `game/packages/server/src/config.ts:34-51`. Lecture du code, 26 décembre. Aucune production n’existe encore.
- Issue retenue : en staging et en production, le serveur refuse de démarrer si l’une des trois manque ou garde sa valeur de développement, comme il refuse déjà une autre vitesse. À faire avant tout déploiement.

### Un quai ouvert peut se refermer quand l’équipe du port s’en va

- Status: open
- Constat : DESIGN_GUIDE §3.4.1 dit qu’une coque déjà à quai au départ de l’équipe n’attend pas de nouveau. Le code compte l’attente depuis l’arrivée à quai avec le taux du moment. Une petite coque arrivée depuis une heure, quai ouvert, attend donc encore 5,4 h si l’équipe part. Au-delà de l’attente entière (6,4 h, 19 h ou 38 h), rien ne se referme.
- Mesure : `game/packages/server/src/services/serviceRates.ts`, `quayOpensAt`. Trouvé en relisant O5.23, 26 décembre.
- Issue retenue : une coque dont le quai a déjà ouvert le garde ouvert. L’essai part d’un port au complet, puis retire l’équipe.
