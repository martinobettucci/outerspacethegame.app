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

### La configuration annonce encore la vitesse 1 en production
- Status: open
- Constat : la valeur de production de `TIME_SCALE` est 4 (O6.54). Un commentaire dit encore qu’elle vaut toujours 1. Le serveur refuse maintenant une autre valeur sur un environnement déployé.
- Mesure : `game/.env.example`, commentaire de `TIME_SCALE`.
- Arbitrage (cas 4) : ce fichier est fermé aux agents, le responsable le modifie.

### La préparation de la carrière `conquest occupation` échoue
- Status: open
- Constat : la préparation s’arrête sur « Ship unavailable (warehoused) » quand le militariste fait le plein de sa coque neuve. Elle échoue de même avec les sources serveur de la base d105199.
- Mesure : `game/packages/server/src/db/conquestProof.ts:189` (`armBattalion`). Cause probable, non vérifiée : faute de quai libre, la coque neuve rejoint une place privée (O2.37). Le parcours joué `occupation` ne peut donc pas être rejoué.

### La preuve jouée `gate` n'atteint plus le chantier naval au clavier

- Status: open
- Constat : `packages/e2e/proof/gate.play.ts` passe tout le parcours, puis échoue à sa dernière action (ligne 215) : `pressTile` presse 90 fois Tab sans jamais trouver au focus la touche « Tile 2 — shipyard L3 ». La même aide avait atteint la case de la porte quelques lignes plus haut.
- Mesure : `play.sh` avec la carrière `gate`, `TIME_SCALE=3600`. Au moment de l'échec, le focus est sur « World index » et la page compte 94 commandes actives, dont la touche cherchée.
- Cause : non établie. Deux pistes non vérifiées : plus de 90 arrêts de tabulation sur cet écran, ou un focus qui tourne dans une partie de l'écran. Prochaine étape : relever `document.activeElement` à chaque Tab. Allonger la boucle sans ce relevé masquerait un éventuel défaut d'accès au clavier.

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

### La carrière « porte, ravitaillement » ne tient plus dans sa durée

- Status: open
- Constat : sur l’arbre assemblé, l’histoire `gate supply` dépasse ses 920 jours avant d’avoir fini le port. Allongée, elle finit avec trop peu d’habitants pour embarquer les colons. Les preuves `storage` et `landfall` en partent. La règle des services qui suivent leur personnel est la cause supposée ; aucun passage sans elle ne l’établit.
- Mesure : `server/src/db/gateProof.ts`, 26 décembre. À 920 jours, arrêt « preparation window » au jour 919. Allongée à 1 000 jours, un passage s’arrête sur « Reserve residents » (311 milliers d’habitants demandés), un autre dépasse encore la fenêtre avec 179 milliers. La durée consommée change d’un passage à l’autre. `storage` est verte sur cette carrière arrêtée à la main après la construction du cargo, avec 90 T de minerai ; `landfall` est verte sur `gate founders`, mais son parcours de convoi ne peut pas être préparé.
- Issue retenue : doter les logements pendant l’histoire, puis mesurer la durée à nouveau.

### L’alarme d’air pourrait dater une perte due aux seuls équipages en orbite

- Status: open
- Constat : les équipages en orbite prennent l’air après les habitants. Une réserve vidée par eux seuls daterait une perte, alors que les habitants sont encore servis.
- Mesure : `hoverSurvivalConsumption`, lu dans le code le 26 décembre, sans essai. Même forme que l’alarme d’eau, corrigée.
- Issue retenue : la règle de l’eau, après un essai pas à pas.

### Un bâtiment réglé sur zéro affiche peut-être qu’il tourne bien

- Status: open
- Constat : avec une allure à 0 %, le calcul laisse le facteur limitant à `ok`, que l’écran écrit « Running clean ». Un bâtiment en pause doit dire qu’il est en pause.
- Mesure : `server/src/sim/production.ts:212-220`, `client/src/i18n/en.ts:463`, 26 décembre, lu dans le code. L’écran n’est pas vérifié.
- Issue retenue : un seul mot pour la pause, partout où l’état d’un bâtiment s’affiche.
