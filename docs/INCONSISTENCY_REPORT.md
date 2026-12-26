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

### En anglais, un refus montre une date brute
- Status: open
- Constat : la phrase anglaise d’un refus cite une date ISO. Le français montre une date lisible.
- Mesure : « Relisting opens at 2026-12-25T09:49:13.018Z. ». `game/packages/shared/src/refusals/details.ts`, premier argument de chaque `pair` qui reçoit un instant.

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

### Un avis de travail en cours reste après la fin du travail
- Status: open
- Constat : « Redéploiement en cours. » reste affiché quand le vaisseau est déjà à quai. L’avis ne part qu’à la main. La correction d’« Avis dépassé après un accord conclu » ne traite que les avis d’une offre en attente.
- Mesure : `game/packages/client/src/scenes/GalaxyMap.tsx` (`retrieveStarted`), captures `entry11-4-out-again-1440` et `-1152`. Les autres avis de travail lancé n’ont pas été relevés.

### La preuve jouée `gate` n'atteint plus le chantier naval au clavier

- Status: open
- Constat : `packages/e2e/proof/gate.play.ts` passe tout le parcours, puis échoue à sa dernière action (ligne 215) : `pressTile` presse 90 fois Tab sans jamais trouver au focus la touche « Tile 2 — shipyard L3 ». La même aide avait atteint la case de la porte quelques lignes plus haut.
- Mesure : `play.sh` avec la carrière `gate`, `TIME_SCALE=3600`. Au moment de l'échec, le focus est sur « World index » et la page compte 94 commandes actives, dont la touche cherchée.
- Cause : non établie. Deux pistes non vérifiées : plus de 90 arrêts de tabulation sur cet écran, ou un focus qui tourne dans une partie de l'écran. Prochaine étape : relever `document.activeElement` à chaque Tab. Allonger la boucle sans ce relevé masquerait un éventuel défaut d'accès au clavier.

### Deux noms anglais pour la même unité

- Status: open
- Constat : la carte des technologies dit « Turret light », « Turret heavy », « Tank ground » (`shared/src/vocabulary/names.ts`), le commandement de surface dit « Light turret », « Ground tank » (`client/src/combat/copy.ts`).
- Mesure : ouvrir en anglais la carte des technologies puis le commandement de surface.
- Liée : `packages/e2e/proof/unitPrice.play.ts` (lignes 49 et 62) cherche encore « Turret Light » avec une majuscule. Cette preuve n'a pas été rejouée ; elle échouerait selon toute vraisemblance.

### Au téléphone couché, l'enseigne d'un port peut reposer hors de l'image

- Status: open
- Constat : sur un écran de 1280 × 534, l'enseigne du port de la case 1 repose à 41 px au-dessus de l'image. Il faut faire glisser le sol pour la toucher. La vue remontée pour montrer tout le dôme (§14.99) y contribue, sans suffire à l'expliquer.
- Mesure : `tests/whereabouts.spec.ts`, partie au doigt, avant le glissement.

### « 1 membres » et décimales à point sur le panneau d'un vaisseau

- Status: open
- Constat : sous « Survie de l'équipage », la passerelle française écrit « 1 membres · 2.00 nourriture / 2.00 eau (T) » : pas d'accord au singulier, et un point à la place de la virgule, alors que le reste du panneau emploie la virgule.
- Mesure : ouvrir « Premier cargo », onglet Vol, en français (`captures/flight-programmes-key-first-opening-fr.jpeg`). Le mot vient de `client/src/i18n/colonyLabels.ts`, ligne 463. Lié à la limite déjà notée sous O1.52 (des décimales à point).

### Six défauts trouvés à la relecture d'O2.39, avant sa publication

- Status: open
- Constat et issue retenue, dans l'ordre de la relecture. Lecture du code seule, rien n'a été exécuté. Correction confiée à la mission `oc-peoples-fixes` ; O2.39 n'est pas publiée avant.
  1. La réserve des Vess est dite « stable » quand il n'y a aucune ration cultivée et que la ration de secours s'épuise (`sim/population.ts`, `vessForecast`). Issue : la prévision lit toujours les deux régimes et donne la date de la fin du dernier.
  2. Les repas des Vess baissent le bilan alimentaire des humains, donc leurs naissances (`populationIndicators`). Issue : la récolte de rations cultivées sert d'abord les Vess, jusqu'à leur besoin ; tout le reste de la récolte alimentaire compte pour les humains. Une ration prise dans la réserve ne compte contre personne.
  3. Une ration de secours partielle est comptée comme récolte cultivée (même fonction). Issue : on retire la part de secours, soit `consommé − part de secours × besoin`, jamais moins de zéro.
  4. Même erreur pour les naissances de Vess à bord d'un monde mobile (`sim/handlers.ts`). Même issue, par la même fonction.
  5. Plusieurs expéditions parties ensemble : le partage des vivres par vaisseau peut échouer après un accord, ou ne plus faire la somme de ce qui est pris au monde (`services/foundingSupplies.ts`). Issue : ce qui est pris au monde est réparti entre les vaisseaux, les Vess servis d'abord ; la somme des parts est exactement le prélèvement.
  6. Le minimum vital de la Bourse laisse vendre toutes les rations cultivées d'un monde sans silicium : les Vess meurent (`shared/src/bourse.ts`). Issue : après une vente, il doit rester trois jours d'un régime que les Vess peuvent vraiment manger, cultivé, de secours avec son silicium, ou les deux ensemble. La vente du silicium suit la même règle.

### Atelier des Forgés : trois défauts trouvés à la seconde relecture d'O2.39

- Status: open
- Constat : lecture de `shared/src/chassis.ts` et calcul des formules, 26 décembre.
  1. Le dernier millier de Forgés usés n'est jamais révisé : l'usure est continue, mais l'atelier ne traite que des milliers entiers.
  2. Un atelier de niveau 1 avec tout son personnel ne fait rien. L'efficacité culmine à 70 % des postes, comme dans tout le jeu, et le résultat, inférieur à 1, est arrondi à zéro.
  3. Le panneau dit alors « Construisez un atelier et affectez-y une équipe », alors que les deux sont faits. Le Codex promet 4, 10 ou 20 par jour à « un atelier au complet ».
- Issue retenue : l'atelier travaille en continu, une fraction de millier est faite et payée en proportion ; la commande et le reste à construire suivent. Garder l'arrondi en l'affichant a été écarté : une partie des Forgés resterait usée pour toujours. L'efficacité du jeu ne change pas. Les textes donnent le rendement au meilleur effectif, 70 % des postes, et le panneau distingue l'absence d'atelier d'une équipe trop petite ou trop nombreuse.
- Une commande laissée par l'ancien propriétaire avait aussi été signalée : c'est faux, le déclencheur de la migration 120 la remet à zéro.
- Correction confiée à la mission `chassis-work`. O2.39 n'est pas publiée avant.

### Un essai d'intégration échoue quand une coordonnée ressemble à un chiffre caché

- Status: open
- Constat : `starThreshold.test.ts` cherche le seuil caché d'une étoile dans les réponses. Le 26 décembre, à l'horloge 3600, des coordonnées tirées au sort (`519 472,8…`) ont été prises pour une fuite. À l'horloge 1, le même code passe.
- Mesure : `test/integration/starThreshold.test.ts:290`. Correction de l'essai confiée à la mission `ds-star-digits`.

### Le démontage terminé d'un article verrouille encore l'amarré avant son Crusader

- Status: open
- Constat : suite de la correction d'O2.46. Dans `sim/handlers.ts`, `itemUninstalled` prend le vaisseau amarré puis le porteur, à l'inverse des commandes. Un ordre reçu au même moment peut être annulé par la base. La nova (`handlers.ts`) et la destruction d'un porteur (`services/combatDamage.ts`) ont le même risque.
- Mesure : lecture du code, sans exécution. Issue retenue : l'ordre des identifiants là aussi, par `services/hullLocks.ts`.

### Au téléphone couché, un repère « 1 » est coupé de 1,7 px sur la surface d’un monde

- Status: open
- Constat : le bas du chiffre d’un repère sort de son cadre de 1,7 px. Il reste lisible.
- Mesure : `tests/french-names.spec.ts`, vue téléphone, poste « planet » et les postes ouverts au-dessus.

### L’image d’un plan de bâtiment est vide dans les ateliers d’un Crusader

- Status: open
- Constat : la facture d’un plan montre un cadre sombre sans image. Un article et un véhicule montrent la leur.
- Mesure : `tests/crusaderBuild.spec.ts`, capture `crb-01-plan-bill`.

### Une capsule peut être payée à un autre prix que celui du bouton

- Status: open
- Constat : le prix d'une capsule suit le stock de tout l'univers. Le serveur prend le prix du moment de la commande, qui peut dépasser celui que le bouton affiche ; après un refus, le bouton garde l'ancien prix.
- Mesure : `services/pods.ts` et `screens/MarketScreen.tsx`, relevé par la mission `double-order`, 26 décembre.
- Issue retenue : la commande porte le prix lu. Si le prix du moment est plus haut, elle est refusée avec le nouveau prix et le bouton se met à jour. S'il est plus bas, le joueur paie le plus bas.

### Un identifiant tiré au hasard est pris pour un mot anglais

- Status: open
- Constat : l'essai `french-names` compare les textes français et anglais. Un identifiant de vaisseau fait surtout de lettres, « 00DABB », passe pour un mot non traduit. L'essai échoue selon le tirage.
- Mesure : `tests/french-names.spec.ts`, ligne 96, vue 1440 × 900, station « fleet », 26 décembre. Vert à 1152 × 720 dans la même campagne.
- Issue retenue : l'essai écarte les six signes de l'identifiant, et rien d'autre.
