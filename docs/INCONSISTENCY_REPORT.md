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

### La garnison alliée et les places d’invité restent invisibles au premier niveau d’observation
- Status: open
- Constat : le serveur envoie `mayInstall` et `guestPlaces` quel que soit le niveau, la fiche du monde ne les montre qu’avec le détail des ports.
- Mesure : `game/packages/client/src/diplomacy/EntryPoints.tsx`, deux lignes sous la condition `free`. Lecture du code, sans essai joué.

### La preuve jouée `gate` n'atteint plus le chantier naval au clavier

- Status: open
- Constat : `packages/e2e/proof/gate.play.ts` passe tout le parcours, puis échoue à sa dernière action (ligne 215) : `pressTile` presse 90 fois Tab sans jamais trouver au focus la touche « Tile 2 — shipyard L3 ». La même aide avait atteint la case de la porte quelques lignes plus haut.
- Mesure : `play.sh` avec la carrière `gate`, `TIME_SCALE=3600`. Au moment de l'échec, le focus est sur « World index » et la page compte 94 commandes actives, dont la touche cherchée.
- Cause : non établie. Deux pistes non vérifiées : plus de 90 arrêts de tabulation sur cet écran, ou un focus qui tourne dans une partie de l'écran. Prochaine étape : relever `document.activeElement` à chaque Tab. Allonger la boucle sans ce relevé masquerait un éventuel défaut d'accès au clavier.

### Au téléphone couché, l'enseigne d'un port peut reposer hors de l'image

- Status: open
- Constat : sur un écran de 1280 × 534, l'enseigne du port de la case 1 repose à 41 px au-dessus de l'image. Il faut faire glisser le sol pour la toucher. La vue remontée pour montrer tout le dôme (§14.99) y contribue, sans suffire à l'expliquer.
- Mesure : `tests/whereabouts.spec.ts`, partie au doigt, avant le glissement.

### Un nombre d’équipage reste sans singulier dans deux phrases

- Status: open
- Constat : le chantier naval écrit « 1 membres d’équipage » pour une petite coque. Le combat écrit « Complétez l’équipage de 1 personnes. » et « Supply 1 more crew members. ».
- Mesure : `client/src/components/YardReadout.tsx` et `client/src/combat/copy.ts` (`resupply`), lecture du code, 26 décembre.
- Issue retenue : le singulier dans les deux phrases, dans les deux langues.

### Au téléphone couché, un repère « 1 » est coupé de 1,7 px sur la surface d’un monde

- Status: open
- Constat : le bas du chiffre d’un repère sort de son cadre de 1,7 px. Il reste lisible.
- Mesure : `tests/french-names.spec.ts`, vue téléphone, poste « planet » et les postes ouverts au-dessus.

### L’image d’un plan de bâtiment est vide dans les ateliers d’un Crusader

- Status: open
- Constat : la facture d’un plan montre un cadre sombre sans image. Un article et un véhicule montrent la leur.
- Mesure : `tests/crusaderBuild.spec.ts`, capture `crb-01-plan-bill`.
- Cause probable, non prouvée par une exécution : la capture part avant l’image, dont le chargement est différé (`InventoryVisuals.tsx`). Les 27 images de plans existent, et un article a le même cadre vide sur `crb-10-plans-small-en`.
- Issue retenue : l’essai attend l’image. Si elle reste vide après l’attente, c’est un défaut du jeu.

### Le district militaire et la fonderie ignorent les peuples de leur équipe

- Status: open
- Constat : leur vitesse se calcule sur l’effectif seul. Elle ignore la composition de l’équipe, les Forgés en veille et le premier jour d’une équipe (O2.39).
- Mesure : `server/src/services/combatIndustry.ts` et `gear.ts`, lecture du code. Cause : `districtClock` ne lit que l’effectif inscrit.
- Issue retenue : lire `teamWork` et l’effectif en service comme `computeRates`. Un travail en file garde la durée fixée à la commande. DAT §14.98 cesse alors de déclarer cette limite.

### L’atelier des Forgés ne dit pas que l’entretien prend tout le travail

- Status: open
- Constat : la révision passe avant la construction. Avec une équipe trop nombreuse et des Forgés usés, la commande n’avance presque pas et le panneau ne dit pas pourquoi.
- Mesure : 51k Forgés dont 1k usés, 40k ouvriers, commande de 6k immobile pendant environ sept jours de jeu (mission `chassis-work`, 26 décembre).
- Cause : `services/mixedColony.ts` calcule les révisions et ne les envoie pas. Son aperçu part des usés de la veille, alors que l’usure du jour passe avant l’atelier.
- Issue retenue : le panneau dit la part du travail du jour prise par les révisions, usure du jour comprise. La règle ne change pas.

### La Bourse n’annonce pas la réserve de silicium d’un monde de Vess

- Status: open
- Constat : la phrase de l’écran nomme l’eau, les vivres et l’oxygène. Le serveur garde aussi du silicium là où vivent des Vess.
- Mesure : `shareVital`, `game/packages/client/src/bourse/copy.ts`. Cause : `bourse/Command.tsx` a sa propre liste des ressources vitales, et un dépôt ne dit pas si le monde abrite des Vess.
- Même liste, second écart : elle annonce une réserve d’oxygène sur un monde tempéré, où le serveur n’en garde pas (`shared/src/bourse.ts`).
- Issue retenue : la phrase nomme le silicium quand le monde abrite des Vess, et l’oxygène seulement là où il est gardé.

### La date de fin des repas des Vess oublie que les humains en mangeront

- Status: open
- Constat : les humains passent aux repas de culture quand les vivres ordinaires manquent (DESIGN_GUIDE §4.2). L’alarme « Vivres » en tient compte, celle des repas de culture non. Elle annonce donc une fin trop tardive.
- Mesure : `peoples-01-no-workshop.jpeg`, 26 décembre, échelle 7200. Repas de culture épuisés à 14:01, alors que tous les vivres, repas compris, le sont à 09:07. `vessForecast`, `server/src/sim/population.ts`. La date se corrige d’elle-même quand les vivres ordinaires finissent.
- Même cause, relevée à la lecture et sans essai : l’alarme « Vivres » ignore que les Vess prendront des vivres ordinaires après leurs repas, et la date des pièces des Forgés (`services/mixedColony.ts`) ignore qu’ils prendront alors du silicium. Ces deux dates sont trop tardives.
- Issue retenue : la prévision des Vess compte la part des humains à partir de la fin des vivres ordinaires. Les deux autres dates suivent la même règle.

### Un essai de la Bourse échoue quand le capitaine reçoit plusieurs mondes de départ

- Status: open
- Constat : un compte sur cent reçoit deux mondes de départ, un sur mille trois (GAME_BOOK). `exchange.spec.ts` attend une seule place.
- Mesure : `e2e/tests/exchange.spec.ts`, premier essai, 26 décembre : trois places, « Ilrim », « Nula », « Orxax ». Vert au rejeu.
- Issue retenue : l’essai compte les mondes du capitaine et attend autant de places. La même attente est dans `sovereign-course`, `berths-supplies` et `colonization`, et dans les preuves jouées `exchange` et `homecoming` : même correction.

### D’autres chemins peuvent encore prendre deux verrous dans l’ordre inverse

- Status: open
- Constat : relevé en corrigeant O6.71, hors de son périmètre. Trois chemins ne garantissent pas l’ordre des identifiants.
  1. Une coque en vol dans des débris (`chargeLeg`) atteint `destroyShip` depuis des appelants qui la tiennent déjà.
  2. La formation d’un convoi verrouille les invitées après le porteur.
  3. `lockStationedShip` prend le monde puis le vaisseau, le changement d’équipement fait l’inverse. La nova prend l’étoile avant les coques, à l’inverse des ordres de récolte.
- Mesure : lecture du code, 26 décembre. Aucun blocage reproduit.
- Issue retenue : un seul ordre partout, monde ou étoile puis coques par identifiant, avec `services/hullLocks.ts`.

### Quatre fichiers d’intégration écrivent l’adresse de la base en dur

- Status: open
- Constat : `custodyCounter`, `custodyMobile`, `worldCharters` et `refusalDetails` nomment le port 55432.
- Mesure : recherche du port dans `server/test/integration`, 26 décembre.
- Issue retenue : lire l’adresse de `DATABASE_URL`, comme les autres.

### La carte des technologies nomme ses paliers de deux façons en français

- Status: open
- Constat : le sous-titre dit « N0 → N5 », les colonnes disent « T0 » à « T5 ».
- Mesure : écran français, mission `fair-orders`, 26 décembre.
- Issue retenue : « N » partout en français.

### La preuve jouée `printMine` ne peut plus ouvrir le port

- Status: open
- Constat : le repère des vaisseaux garés prend le clic destiné au spatioport. L’aide attend aussi « plan mine » là où l’écran dit « mine plan ». Les preuves `storage`, `commerce` et `landfall` l’emploient.
- Mesure : `e2e/proof/printMine.ts`, relevé par la mission `repeat-export`, 26 décembre.
- Issue retenue : ouvrir le port au clavier, comme `repeatExport.play.ts`, et lire le nom courant.

### `vitest run` sans `DATABASE_URL` atteint la base locale partagée

- Status: open
- Constat : dans `packages/server`, l'adresse par défaut de la base vise le port local partagé. Lancer `vitest run` sans `DATABASE_URL` y exécute les essais d'intégration, au lieu de les refuser.
- Mesure : `game/packages/server/src/config.ts`, valeur par défaut de `DATABASE_URL` ; une mission a ainsi atteint le port partagé le 26 décembre.

### Les provisions d’une escorte de Crusader partent sans être nommées

- Status: open
- Constat : une escorte de compagnie d’un Crusader peut porter une expédition. Ses provisions sont prélevées après celles de la flotte, mais le contrôle du départ ne la compte pas parmi les coques.
- Mesure : `server/src/services/fleetTravel.ts`, lecture du code (O6.49, 26 décembre). Aucun essai joué.
- Issue retenue : le contrôle nomme aussi la charge de l’escorte, par le même appel que le prélèvement.

### La colonne « Prélevé » d’un vaisseau seul affiche le besoin

- Status: open
- Constat : quand les repas de culture manquent, le tableau écrit « 3 T » prélevées pour 2,2 T en stock, avec « 0,8 T en moins » à côté. Le contrôle d’une flotte écrit ce qui part.
- Mesure : `03-supplies-fr-1152`, preuve `homeReserve.play.ts`, 26 décembre.
- Issue retenue : la colonne affiche ce qui part, comme la flotte. Le manque reste écrit à côté.

### La console de propulsion garde « PROPELLANT % OF NEED » en anglais

- Status: open
- Constat : en version française, le cadran de carburant de la console de propulsion affiche sa légende en anglais, « PROPELLANT % OF NEED ».
- Mesure : `game/packages/client/src/engineering/telegraph.ts:168`, texte dessiné sans passer par les libellés traduits. Relevé par la mission O5.21, 26 décembre.

### Une perte de coques groupées recalcule chaque coque voisine à chaque perte

- Status: open
- Constat : `destroyShip` dépose les débris d'une coque, puis `refreshCell` relit et réécrit toutes les coques arrêtées dans la même case. Une nova qui détruit n coques au même endroit fait environ n²/2 recalculs, pour des coques qu'elle va détruire juste après. Le worker ne sert rien d'autre pendant ce temps.
- Mesure : `services/junk.ts`, `sim/stoppedHazards.ts`, 26 décembre. Avec 367 coques au même point, la nova n'avait pas fini après 60 s. La base n'attendait aucun verrou.
- Issue retenue : une perte de groupe dépose ses débris, puis règle chaque case une seule fois, après la dernière perte. Les débris, l'usure des coques survivantes et les rapports ne changent pas.

### L'essai des verrous d'une nova prépare parfois des centaines de coques

- Status: open
- Constat : `hullLockOrder.test.ts` tire des coques au hasard jusqu'à ce que l'identifiant tombe du bon côté de celui du porteur, et laisse les autres sur place. Un porteur au très petit identifiant en demande des centaines. La nova les détruit toutes et l'essai dépasse 300 s.
- Mesure : 26 décembre, échelle 3600. Un échec sur la campagne complète ; au rejeu, un porteur en `02771b` avec 366 coques ; un autre tirage en a laissé 1 351.
- Issue retenue : l'essai choisit les deux identifiants au lieu de les tirer. Le délai revient à une valeur courte.

### Cinq essais du navigateur échouent sur la version publiée

- Status: open
- Constat : `game-flow.spec.ts` attend un texte « Population : » que l'écran du monde ne montre plus sous cette forme, et les essais suivants du fichier ne partent pas. `trip-sight.spec.ts` attend le nom d'une cible sur la carte (`.galaxy-label`), qui n'apparaît jamais, dans ses trois vues et dans l'essai de la perte d'affichage.
- Mesure : `game-flow.spec.ts:107` et `trip-sight.spec.ts`, fonction `inView`, 26 décembre. Mêmes cinq échecs sur O6.71 publié et sur O6.49 avec O5.21. Commit d'origine non trouvé.
- Issue retenue : corriger l'attente de `game-flow` si l'écran est juste. Pour la carte, chercher d'abord si le nom manque aussi au joueur ; si oui, corriger le jeu et non l'essai.
