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
- Constat : la valeur de production de `TIME_SCALE` est 4 (O6.54). Deux commentaires disent encore qu’elle vaut toujours 1.
- Mesure : `game/.env.example`, commentaire de `TIME_SCALE`, et `game/packages/server/src/config.ts:49-55`.

### Deux libellés annoncent des échanges qui existent déjà
- Status: open
- Constat : `comingAuctions` et `comingTrading` promettent pour plus tard les enchères et les échanges entre joueurs, qui sont servis. Aucun écran ne les lit. Ils sont à retirer.
- Mesure : `game/packages/client/src/i18n/en.ts:141-142` et `fr.ts:133-134`, aucun lecteur trouvé par recherche dans le client.

### Colonie vendue encore dans le menu du vendeur

- Status: open
- Constat : après la vente, le menu principal du vendeur affiche toujours le monde, alors que le comptoir le classe déjà « Visiteur ». `ExchangeDeck` ne relit le joueur que pour l’acheteur. `GalaxyMap` et `RegistryRoom` le relisent déjà.
- Mesure : toujours présent plus de cinq secondes après « Collection completed. », captures `worldSale-1440-08` et `worldSale-1440-09`. Il disparaît à l’ouverture de la carte.

### Autorisation d’atterrir invisible au premier niveau d’observation

- Status: open
- Constat : le serveur envoie `combatGrant` au visiteur, mais la fiche du monde (`diplomacy/EntryPoints.tsx`) ne montre « Autorisation de combat · Accordée » qu’à partir d’une meilleure observation. Le visiteur apprend son droit en essayant d’atterrir.
- Mesure : autorisation enregistrée, monde vu au niveau 1, aucune ligne sur la fiche.

### Avis dépassé après un accord conclu

- Status: open
- Constat : « Report offered. Awaiting local payment. » reste au-dessus du relevé déjà livré. « Listing published. » reste au-dessus de la vente conclue. L’avis ne part qu’à la main.
- Mesure : captures `scanSale-1440-06` et `worldSale-1440-08`.

### Place d’un nouveau monde non reproductible

- Status: open
- Constat : `gen/spawn.ts` (`activeForeignAssets`) lit les mondes voisins sans ordre, puis en tire un par son rang. Avec les mêmes graines et les mêmes mondes, une inscription peut donc aboutir à deux endroits. Les deux places respectent la règle.
- Mesure : même adresse et mêmes voisins, 151,2 pc dans trois préparations et 195,5 pc dans une quatrième. Le calcul avec les deux ordres donne exactement ces deux distances. Un tri par position suffirait.

### Contrôles E2E sans vérification de types

- Status: open
- Constat : `pnpm typecheck` passe sur `packages/e2e` sans rien vérifier, faute de script et de configuration dans ce paquet.
- Mesure : trois paquets sur quatre vérifiés dans la sortie de la commande.

### En anglais, un refus montre une date brute
- Status: open
- Constat : la phrase anglaise d’un refus cite une date ISO. Le français montre une date lisible.
- Mesure : « Relisting opens at 2026-12-25T09:49:13.018Z. ». `game/packages/shared/src/refusals/details.ts`, premier argument de chaque `pair` qui reçoit un instant.

### L’atelier fabrique les accessoires dès le premier niveau
- Status: open
- Constat : DESIGN_GUIDE §5.1 demande un atelier de niveau 2 pour les accessoires. Le catalogue n’impose aucun niveau.
- Mesure : `game/packages/shared/src/items.ts`, aucun niveau minimal sur les accessoires de l’atelier. Trouvé en récrivant les documents (O6.50).

### Sight of a ship docked aboard a carrier

- Status: open. Found during O1.65. Older than that unit.
- Finding: `services/fleetRadar.ts` gives no radar to a ship docked aboard a carrier (COMBAT §15). The `sight` query in `services/world.ts`, and the similar one in `bodyIntel`, still count that ship.
- Measure: a freighter with a basic signal mirror, docked aboard a stopped carrier, reveals a planet 50 pc away. The carrier alone sees 20 pc. No circle shows this range.
- To decide: remove that sight on the server, or grant and draw it. Removing it takes sight away from players who carry a probe or a mirror.
### L’aperçu d’un gouverneur écrit « -0 perdus »
- Status: open
- Constat : dans la gouvernance d’une colonie, l’aperçu écrit « -0 lost » ou « -0 perdus » quand aucune technologie n’est perdue. Vu dans `voices.play.ts`, image `1b-seal`.

### La liste des travaux couvre un avis sur téléphone
- Status: open
- Constat : sur téléphone, à partir de trois travaux en cours, leur liste couvre l’avis « Chantier lancé » en bas à gauche. Vu dans `voices.play.ts`, images `3-` à `5-`.

### Interblocage possible dans une route réservée aux essais

- Status: open
- Constat : `POST /test/ship-fuel` (`setShipFuelForTest`, `services/ships.ts`) verrouille le vaisseau avant son monde. Le recalcul d’un monde verrouille dans l’ordre inverse.
- Mesure : un interblocage relevé une fois dans le journal de la base pendant `colonization.spec.ts`, le 2026-12-25. L’essai échoue alors à la ligne qui remplit le réservoir. La route n’existe pas hors des essais. Les ordres des joueurs verrouillent d’abord le monde.

### Un vaisseau remisé sans port reste bloqué

- Status: open
- Constat : la commande de remise reste offerte sur un monde sans spatioport. Depuis O2.37, le vaisseau n’en ressort que vers un quai. Un nouveau joueur peut donc remiser son seul cargo, puis ne plus pouvoir s’en servir avant son premier spatioport. Rien ne le prévient avant l’ordre.
- Mesure : `stationTabs.play.ts` sur un compte neuf, bouton Retrieve sans effet après Warehouse.

### L’image d’un champ de débris dans la vérification de la route

- Status: open
- Constat : la carte montre cinq familles de débris depuis O1.67. La vérification de la route garde un dessin plat, le même pour toutes.
- Mesure : choisir un champ comme destination, puis lire l’image de la cible. `components/Rendezvous.ts` ne transmet pas la famille.

### Un parcours joué compte les vaisseaux comme des armes

- Status: open
- Constat : `proof/groundOpener.play.ts` attend un seul `.planet-post` sur la colonie. Depuis O1.57, chaque vaisseau présent porte aussi cette classe, avec `.planet-craft` (`scenes/ColonyBoard.tsx`). Le parcours s’arrête avant le combat. Le défaut existe sans O4.22.
- Mesure : deux repères au lieu d’un sur Velix, carrière `damage battery`, TIME_SCALE=3.
- Issue proposée : lire `.planet-post:not(.planet-craft)` à la ligne 38.
