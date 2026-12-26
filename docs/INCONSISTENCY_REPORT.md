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

### La préparation de la carrière `conquest occupation` échoue
- Status: open
- Constat : la préparation s’arrête sur « Ship unavailable (warehoused) » quand le militariste fait le plein de sa coque neuve. Elle échoue de même avec les sources serveur de la base d105199.
- Mesure : `game/packages/server/src/db/conquestProof.ts:189` (`armBattalion`). Cause probable, non vérifiée : faute de quai libre, la coque neuve rejoint une place privée (O2.37). Le parcours joué `occupation` ne peut donc pas être rejoué.

### La preuve jouée `gate` n'atteint plus le chantier naval au clavier

- Status: open
- Constat : `packages/e2e/proof/gate.play.ts` passe tout le parcours, puis échoue à sa dernière action (ligne 215) : `pressTile` presse 90 fois Tab sans jamais trouver au focus la touche « Tile 2 — shipyard L3 ». La même aide avait atteint la case de la porte quelques lignes plus haut.
- Mesure : `play.sh` avec la carrière `gate`, `TIME_SCALE=3600`. Au moment de l'échec, le focus est sur « World index » et la page compte 94 commandes actives, dont la touche cherchée.
- Cause : non établie. Deux pistes non vérifiées : plus de 90 arrêts de tabulation sur cet écran, ou un focus qui tourne dans une partie de l'écran. Prochaine étape : relever `document.activeElement` à chaque Tab. Allonger la boucle sans ce relevé masquerait un éventuel défaut d'accès au clavier.

### Au téléphone couché, l'enseigne d'un port peut reposer hors de l'image

- Status: open
- Constat : sur un écran de 1280 × 534, l'enseigne du port de la case 1 repose à 41 px au-dessus de l'image. Il faut faire glisser le sol pour la toucher. La vue remontée pour montrer tout le dôme (§14.99) y contribue, sans suffire à l'expliquer.
- Mesure : `tests/whereabouts.spec.ts`, partie au doigt, avant le glissement.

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

### La carrière « porte, ravitaillement » ne tient plus dans sa durée

- Status: open
- Constat : sur l’arbre assemblé, l’histoire `gate supply` dépasse ses 920 jours avant d’avoir fini le port. Allongée, elle finit avec trop peu d’habitants pour embarquer les colons. Les preuves `storage` et `landfall` en partent. La règle des services qui suivent leur personnel est la cause supposée ; aucun passage sans elle ne l’établit.
- Mesure : `server/src/db/gateProof.ts`, 26 décembre. À 920 jours, arrêt « preparation window » au jour 919. Allongée à 1 000 jours, un passage s’arrête sur « Reserve residents » (311 milliers d’habitants demandés), un autre dépasse encore la fenêtre avec 179 milliers. La durée consommée change d’un passage à l’autre. `storage` est verte sur cette carrière arrêtée à la main après la construction du cargo, avec 90 T de minerai ; `landfall` est verte sur `gate founders`, mais son parcours de convoi ne peut pas être préparé.
- Issue retenue : doter les logements pendant l’histoire, puis mesurer la durée à nouveau.

### Le parcours de l’équipage attend un verrou que sa carrière n’a plus

- Status: open
- Constat : `crew.play.ts` attend le verrou d’âge du recrutement, alors que le compte de la carrière `flight` a 345 jours de jeu. La campagne prépare la base à ×3600 et joue à ×1 pour que le compte paraisse jeune.
- Mesure : `game/packages/e2e/proof/crew.play.ts:62`, 26 décembre, lu dans le code.
- Issue retenue : jouer le verrou d’âge avec un compte neuf, à part, et rendre à ce parcours une seule horloge.
