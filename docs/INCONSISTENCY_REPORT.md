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

### Un Crusader n’a pas le détail de ses ressources

- Status: open
- Constat : le bilan d’un monde montre chaque production et chaque consommation (O1.77). Un Crusader, qui a aussi une population et un stock, ne montre que ses quantités.
- Mesure : `game/packages/client/src/**/CarrierOperations.tsx`, 26 décembre. À traiter avec O1.70.

### Le seed peut créer ses comptes sur un environnement déployé

- Status: open
- Constat : le seed crée des comptes dont le mot de passe est écrit dans le dépôt, et rien ne le refuse en préproduction ni en production.
- Mesure : vu en corrigeant les secrets d’un environnement déployé, 26 décembre. Aucune production n’existe encore.
- Issue retenue : le seed refuse de démarrer quand `NODE_ENV` vaut `staging` ou `production`. À faire avant tout déploiement.

### La valeur de développement du poivre est écrite deux fois

- Status: open
- Constat : `players.ts` recopie la valeur de développement de `LUCK_PEPPER` (`FALLBACK_LUCK_PEPPER`). Le serveur passe toujours la valeur configurée, mais un appel qui l’oublierait tirerait avec une valeur connue.
- Mesure : `game/packages/server/src/services/players.ts`, 26 décembre.
- Issue retenue : retirer la copie et rendre la valeur obligatoire dans l’appel.

### Un bâtiment hors de la grille donne un écran noir

- Status: open
- Constat : un bâtiment posé hors de la grille de son monde rend toute la vue 3D noire. Obtenu avec des données écrites à la main.
- Mesure : vu pendant les preuves jouées de l’alarme des repas, 26 décembre.
- Issue retenue : la vue ignore ce bâtiment et montre le reste de la colonie. Vérifier aussi que le serveur refuse une telle case.

### Au téléphone, une alarme vitale cache son stock et son débit

- Status: open
- Constat : sur un petit écran, les cartes d’alarme du bilan planétaire montrent les dates, sans la ligne du stock et du débit. Une alarme stable y est vide.
- Mesure : `1-alarm-phone-fr.jpeg` de la mission `register-fixes`, 26 décembre.
- Issue retenue : garder la ligne à toutes les tailles : elle dit pourquoi l’alarme existe.

### Trois alarmes vitales n’ont pas été relues

- Status: open
- Constat : la contradiction corrigée sur les repas cultivés, « stable » avec une date de rupture, n’a pas été cherchée dans les trois autres alarmes.
- Mesure : `survivalForecasts`, `game/packages/server/src/sim/population.ts`, 26 décembre.
- Issue retenue : relire les trois autres, avec un essai par cas limite.

### Une équipe à peine incomplète fait perdre un niveau entier de remise de recherche

- Status: open
- Constat : DESIGN_GUIDE §3.4.1 multiplie la remise du centre de recherche par son service. Le code arrondit ce produit au niveau inférieur. Un centre de niveau 3 avec 13 personnes sur 14 donne 20 % de remise au lieu de 29,7 %, et un centre de niveau 1 n’en donne plus.
- Mesure : `researchCostFactor`, `shared/src/diplomacy.ts`, `Math.trunc` ; `localResearchPrice`, `server/src/services/planets.ts`. Relecture de O5.23, vérifié dans le code, 26 décembre.
- Issue retenue : garder la fraction, bornée entre 0 et 3.

### Une colonie fondée sur un port en ruine s’ouvre sans équipe

- Status: open
- Constat : une nouvelle colonie s’ouvre avec le personnel conseillé. Un spatioport ou un dépôt déjà debout sort de cette liste et garde zéro personne, même avec des adultes libres.
- Mesure : `convertExpedition`, `server/src/services/settlement.ts`. Relecture de O5.23, vérifié dans le code, 26 décembre.
- Issue retenue : les bâtiments repris reçoivent leur équipe comme les neufs, le port d’abord.

### Un colis se charge à bord avant l’ouverture du quai

- Status: open
- Constat : reprendre un colis en attente vers une coque à quai ne compte pas l’attente, alors que tout autre chargement la compte.
- Mesure : `collectExchangeClaim`, `server/src/services/exchangeBase.ts`. Relecture de O5.23, vérifié dans le code, 26 décembre.
- Issue retenue : la même attente que pour le fret. Le colis repris vers le stock du monde n’attend pas.

### Une livraison automatique refuse de dépasser la place d’un dépôt sans équipe

- Status: open
- Constat : la règle dit qu’une livraison peut toujours dépasser la place. Le déchargement à la main le permet, le programme de vol se bloque.
- Mesure : `release`, `server/src/services/flightCargo.ts`. Relecture de O5.23, vérifié dans le code, 26 décembre.
- Issue retenue : le programme livre comme la main.

### La liste des marchés d’un port omet le plafond de l’équipe

- Status: open
- Constat : `GET /bodies/:id/markets` donne le plafond du jour réglé par le propriétaire, sans celui que l’équipe du marché impose. Aucun écran relevé ne l’affiche.
- Mesure : `listMarkets`, `server/src/services/market.ts`. Relecture de O5.23, vérifié dans le code, 26 décembre.
- Issue retenue : servir le plafond qui s’applique vraiment, celui de `remainingInputs`.
