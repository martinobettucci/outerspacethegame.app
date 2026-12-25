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
- Mesure : `shared/src/pods.ts:68,144`, `shared/src/colonization.ts` (`settlerTripRisk`), `server/src/gen/spawn.ts:617`. Tirage de 2 à 6 % pour un commun, de 4 à 12 % pour un peu commun. Lecture du code, sans essai joué. Voir aussi BACKLOG O2.40.

### Une fondation nomme des gouverneurs sans aperçu
- Status: open
- Constat : GAME_BOOK §11 exige un aperçu avant de nommer un gouverneur, parce que le choix est définitif. À la fondation, les membres d’équipage de grade rare ou plus deviennent gouverneurs sans aperçu ni choix. FLIGHT §7 le prévoit ainsi.
- Mesure : `server/src/services/settlement.ts:97-107`. La fiche d’équipage dit seulement que l’officier peut gouverner une colonie (`client/src/i18n/fleetLabels.ts:126`).

### Un monde moyen sans gouverneur perd la moitié de sa production
- Status: open
- Constat : GAME_BOOK §11 ne prévoit la demi-efficacité que pour les grands mondes. Le jeu l’applique aussi aux moyens, choix d’un agent du 18 juillet 2026 marqué [TUNE]. DESIGN_GUIDE §4.1 le signale. Le responsable doit confirmer ou refuser.
- Mesure : `shared/src/governance.ts:25,58-72`.

### La configuration annonce encore la vitesse 1 en production
- Status: open
- Constat : la valeur de production de `TIME_SCALE` n’est pas décidée (OVERHAUL §O6.34). Deux commentaires disent encore qu’elle vaut toujours 1.
- Mesure : `game/.env.example`, commentaire de `TIME_SCALE`, et `game/packages/server/src/config.ts:49-55`.

### Les fichiers de méthode ne disent pas tous la même chose
- Status: open
- Constat : le responsable a levé la règle du rédacteur unique le 23 décembre 2026. CLAUDE.md §1, AGENTS.md et docs/AUTOMATION.md §1 la gardent. AUTOMATION.md dit aussi que le dépôt n’a pas de CI distante, alors qu’une vérification à lancement manuel existe. CLAUDE_PROJECT.md décrit encore le site Jekyll retiré et l’ancienne direction artistique. Ces fichiers ne changent que sur instruction du responsable.
- Mesure : AUTOMATION.md lignes 12-14 et 161, AGENTS.md ligne 44, CLAUDE_PROJECT.md lignes 11-15 et 27-32, `.github/workflows/verify.yml`.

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
