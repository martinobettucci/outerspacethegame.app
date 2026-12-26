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

### Un Crusader n’a pas le détail de ses ressources

- Status: open
- Constat : le bilan d’un monde montre chaque production et chaque consommation (O1.77). Un Crusader, qui a aussi une population et un stock, ne montre que ses quantités.
- Mesure : `game/packages/client/src/**/CarrierOperations.tsx`, 26 décembre. À traiter avec O1.70.

### Un service dit que toute l’équipe est au travail quand personne ne travaille

- Status: open
- Constat : un bâtiment au complet dont les Forgés sont en veille affiche « 0 » au travail, puis « L’équipe est au complet. Son premier jour, ou des Forgés en veille, la font compter un peu moins. » En anglais : « Everyone is at work ». Ni le nombre de Forgés en veille ni ce qui leur manque ne sont nommés.
- Mesure : `game/packages/client/src/components/ServiceReading.tsx`, texte `teamSettling`, tous les services, district et fonderie compris. Le serveur donne, pour un district : 0 au travail, rythme 13 % (`combatGround.test.ts`). 26 décembre.
- Issue retenue : quand des Forgés du bâtiment sont en veille, les nommer avec ce qui leur manque, piles ou eau, dans les deux langues.

### L’alarme d’eau annonce une perte sur un monde qui n’a que des Forgés

- Status: open
- Constat : les Forgés sans eau passent en veille et ne meurent pas. L’alarme donne pourtant une date de perte.
- Mesure : `survivalForecasts`, `game/packages/server/src/sim/population.ts`. Essai jetable : 1 000 Forgés, 1 T d’eau, rupture au jour 3,3 et perte au jour 6,3. 26 décembre.
- Issue retenue : sans humain ni Vess à abreuver, l’alarme d’eau garde la date de rupture et ne donne pas de date de perte.

### L’alarme des vivres d’un monde de Vess repousse sa date chaque jour

- Status: open
- Constat : sans humain, l’alarme des vivres annonce une perte dix jours après la lecture, à côté du vrai compte à rebours des repas.
- Mesure : `survivalForecasts`, même fichier. Essai jetable : 1 000 Vess sans vivres, compte à rebours au jour 10. Lue le jour 3, l’alarme des vivres dit jour 13, celle des repas jour 10. 26 décembre.
- Issue retenue : sans humain, la date de perte vient des seuls repas des Vess.

### La fiche de route couvre le message et des touches de la carte

- Status: open
- Constat : à 1440 de large, la fiche « Vérifier la route » recouvre le message du bas de la carte et une partie des touches de la caméra.
- Mesure : capture jouée de `destination-name.spec.ts` en 1440, 26 décembre.
- Issue retenue : la fiche s’arrête au-dessus des touches, ou les touches se déplacent à gauche tant qu’elle est ouverte.

### Trois essais d’intégration dépendent de ce que les précédents laissent en base

- Status: open
- Constat : dans la suite entière, trois essais échouent ; les deux mêmes fichiers passent seuls.
- Mesure : `fuelPayment.test.ts:538` reçoit 0,9999999999999999 pour 1 ; `newsPeoples.test.ts:117` et `:136`, un lecteur sans droit reçoit l’avis d’une colonie, sans doute parce que le tirage l’a placé à portée de vue (hypothèse). Suite entière : 1 487 sur 1 490. Seuls, trois fois de suite : 48 sur 48. 26 décembre. Pas rejoué sur la base sans les corrections de ce jour.
- Issue retenue : comparer la quantité à une tolérance ; placer le lecteur à une position fixe, hors de portée.

### La carrière « porte, ravitaillement » ne tient plus dans sa durée

- Status: open
- Constat : sur l’arbre assemblé, l’histoire `gate supply` dépasse ses 920 jours avant d’avoir fini le port. Allongée, elle finit avec trop peu d’habitants pour embarquer les colons. Les preuves `storage` et `landfall` en partent. La règle des services qui suivent leur personnel est la cause supposée ; aucun passage sans elle ne l’établit.
- Mesure : `server/src/db/gateProof.ts`, 26 décembre. À 920 jours, arrêt « preparation window » au jour 919. Allongée à 1 000 jours, un passage s’arrête sur « Reserve residents » (311 milliers d’habitants demandés), un autre dépasse encore la fenêtre avec 179 milliers. La durée consommée change d’un passage à l’autre. `storage` est verte sur cette carrière arrêtée à la main après la construction du cargo, avec 90 T de minerai ; `landfall` est verte sur `gate founders`, mais son parcours de convoi ne peut pas être préparé.
- Issue retenue : doter les logements pendant l’histoire, puis mesurer la durée à nouveau.
