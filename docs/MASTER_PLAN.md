<!-- @spec docs/BACKLOG.md#O5-29 | docs/DESIGN_GUIDE.md §6.0 | docs/DAT.md §14.164 -->
# MASTER PLAN — index d'exécution des programmes validés en juillet

> Index des programmes demandés par le responsable le 2026-07-21 (CLAUDE.md
> §5). Chaque unité dit ce qui tient et où c'est prouvé. Les règles chiffrées
> sont dans `docs/DESIGN_GUIDE.md`, les statuts détaillés dans
> `docs/BACKLOG.md`. La décision en vigueur sur chaque sujet et son état dans
> le jeu sont dans [`docs/DESIGN_STATE.md`](DESIGN_STATE.md).

## Programme W — Flotte, sondes v3, accessoires, Crusader (validé 2026-07-21)

- [x] **W1 — Réservoir multi-carburant des sondes.** Stocks séparés par type
  dans le jsonb `fuel`, ordre de consommation réglable par sonde. Les drains
  et les évaluations consomment type par type dans cet ordre (DG §8.1-v3).
- [x] **W2 — Moteurs typés à l'usinage.** `engine_type` est figé à la
  construction, selon l'outillage du chantier (`engine_<type>`, étoile natale
  par défaut, retool 24 h, instantané pour un monde tout Industrialist).
  Ravitaillement, transferts et vol suivent le moteur (DG §8.3). Preuves :
  engines.test, engines.spec.
- [x] **W3 — Sondes L3 : ancrage et transfert.** Pad L3, receveur à l'arrêt
  ou échoué dans le vide, type du moteur receveur, 20 u par heure de jeu,
  annulation au prorata, sonde vers sonde interdit, un ancrage à la fois
  (deux avec l'accessoire W6), déplacement verrouillé (DG §8.1). Preuves :
  anchor-transfer.test, anchor.spec.
- [x] **W4 — Vue de bord des sondes L2/L3.** Portée 260 pc continue, y
  compris en transit, halo à la sélection, renseignement par paliers. Preuve :
  onboard-sight.test.
- [x] **W5 — Champs climatiques stellaires et bouclier morphique.** Champ de
  0,5 × R_nova (S 20 / M ~31,7 / L ~50,4 pc, chaud, froid, gaz vers radio). À
  l'arrêt +5 %/j additif, à quai exempt, traversée réglée au bord (plancher
  1 HP). La coque morphique change de chimie en 24 h, une seule active, coque
  immobilisée pendant ce temps. Preuves : star-fields.test, wear.test,
  shields.spec.
- [~] **W6 — Accessoires et upgrades-items.** En jeu : fabrication sur un
  hôte actif, magasin d'items de 50 par niveau d'entrepôt actif,
  installation de 12 h sur une coque entreposée, emplacements de coque (L3
  remplace L2), rigs installés comme accessoires, fret d'un item par
  conteneur (chargement et déchargement à quai d'un monde possédé ou d'un
  Crusader, balance pleine refusée), marché des items (EXCHANGE), observation
  et armes actives en combat (COMBAT §2). Preuves : gear.test,
  item-cargo.test, gear.spec. Chaque monde étudie un accessoire avant de le
  fabriquer (GEAR_CATALOG §4.2, BACKLOG O2.41).
- [~] **Métiers (O2.48).** Deux registres par âge, formation quotidienne dans les logements, transmission aux colons et objectifs dans le bilan. Tour 50, essais sur base et parcours au navigateur verts ; campagne entière à jouer.
- [x] **W7 — Lignes d’usinage des usines de niveau 3.** Une seule commande
  à la fois sur chaque ligne, la plus ancienne d’abord. Sur tous les mondes,
  les travaux puisent dans le stock au fil de l’avancement. Une pénurie
  conserve leur place et une suspension la cède. Voir BACKLOG O5.28 et O5.29,
  DESIGN_GUIDE §6.0 et DAT §14.164.
- [x] **W8 — Le Crusader.** Il ne se pose jamais (GB §14, FLIGHT §14). Preuves :
  crusader.test, crusader-fab.test, crusader.spec.
  - Naissance en survol avec 25 % de la population source, en proportions
    d'âges, dans la limite de 2 000 [TUNE]. Le personnel source baisse d'autant.
  - Infrastructure fixe : residential L3, usines L3 et ligne de
    production à bord, 3 spaceports L3, 3 warehouses L3, ADN complet, fabrique tout,
    aucun market.
  - Stocks fongibles d'une planète S (800 T [TUNE]), apportés par cargo.
    Balance de 450 items.
  - Population v2 complète à bord : consommation et horloges sur le stock,
    oxygène compris, natalité L3, chômage contre 400 emplois fixes,
    surpopulation 0,25.
  - Docks volants 6/6/6 : amarrage à 1 pc au plus, réservoir gelé, équipages
    invités nourris par le stock du bord, voyage synchrone. Équipement des
    coques amarrées et construction à bord (née amarrée, plein de 25 %, jamais
    un Crusader).
  - Escorte : les vaisseaux en orbite suivent ses déplacements et consomment
    ses ressources au tarif du survol.
  - Chapitre Codex « Flying colony », visible après possession.

## Programme W9 — Accessoires de conversion et coque métamorphose (validé 2026-07-22)

`docs/GEAR_CATALOG.md` fait foi pour la liste, les prix et les effets.

- [x] **W9a — Démontage, désassemblage, coque métamorphose.** Démonter rend
  l'item à la balance du monde, refus si elle est pleine. Désassembler détruit
  un item entreposé et rend 50 % de son coût [TUNE]. `metamorphic_hull` est
  installée sans surcoût sur toute coque à emplacements. Changer de chimie
  (W5) l'exige, la démonter efface l'adaptation active.
- [x] **W9b — Moteur d'actifs.** Conversions réglables par pas de 5 %
  (0–100 %), partout (survol, transit, arrêt), à 0 % dès qu'un intrant manque.
  Les continus marchent en vol et brûlent du carburant. Les batchs
  immobilisent, sont plus efficaces et n'en brûlent pas, avec pause et
  reprise. Preuve : conversions.spec.
- [x] **W9c — Familles d'emplacements partagées.** Upgrades et accessoires
  consomment la capacité de leur famille (`HULLS.slots`). Le grade ENHANCED
  demande un hôte L3 et se fige à la fabrication. L'installation n'exige
  aucune technologie.
- [x] **W9d — Passifs (19 × 2 grades).** Effets câblés dans les drains,
  l'usure, la survie, le trajet, les conteneurs, les passagers, le scan, le
  péage, la réclamation et le négoce. Chapitre Codex « Ship gear ». Preuve :
  passives.test.
- [x] **W9e — Actifs restants.** Les 9 recettes, les postures `ram_scoop` et
  `gravity_sling`, `jump_primer`, `kedge_winch`, `deep_scan_pulse`
  (instantané L3 conservé, migration 037) et `cryo_stasis_pod`. Preuves :
  actives.test, actives2.test.
- [x] **W9g — Réparation.** Au sol, à quai d'une planète, payée en acier
  léger d'abord à 0,1 T/HP, puis lourd à 0,05 T/HP [TUNE], tout ou rien. Le
  Crusader se répare par `fab_bay` (DG §8.7). Preuve : repair.test.
- [x] **W9f — Équilibrage des accessoires.** BALANCE_LOG, dont la balise
  et le berceau de sondes (tours 49 et 52, BACKLOG O2.50).

## Programme R — Restes d'avant les sondes L3

- [x] **R1 — Repli de la main de cartes.** Tranche nommée de 64 px, dépliage
  au survol, au focus ou à la sélection, mouvement réduit respecté, plancher
  1280 × 800. Preuves : card-hand-fold.spec, CardHand.test.
- [x] **R2 — Plafonds `maxInstances`.** Les 14 bâtiments uniques portent
  `maxInstances: 1` dans la table partagée et le service refuse le second
  (`max_instances`). Preuve : codexBuildings.test.
- [x] **R3 — Stock du HUD.** Livré par O1.38 du BACKLOG, spécimens 3D.
- [x] **R4 — Population v2.** Univers saturé : `universe_saturated`, 503, aucun
  joueur créé (spawn-saturation.test). Parcours visuel de naissance
  (spawn-visual.spec). Scan riche des sondes (intel.test). Renseignement des
  vaisseaux L1/L2/L3 : cap, destination puis chargement selon le télescope
  (COMBAT §2). Un bâtiment non industriel est actif ou inactif, sans seuil de
  personnel.
- [x] **R5 — Tests du census.** Un agrégat global se vérifie par référence et
  écart, jamais par une valeur absolue (census.test, pods.test).
- [x] **R6 — Captures §16.** Halo, cercles, panneau des sondes, zoom et Codex.
  Halo du télescope local : unité O1.38 du BACKLOG.
- [x] **R7 — Cap des sondes.** Cinq départs de production par pad et par
  jour glissant. Une perte ne rend pas de place (DESIGN_GUIDE §8.1).

## Programme D — Discussions closes

- [x] Permissions d'atterrissage → DIPLOMACY §4.
- [x] Table des effets de voyage par type de carburant → DESIGN_GUIDE §8.3,
  valeurs [TUNE], construite en O2.29.
- [x] Trous noirs → puits pur, GAME_BOOK §22.
- [x] Supernova et mondes possédés ou achetés → aucune mitigation,
  GAME_BOOK §22, FLIGHT §16.
- [x] Leviers anti-stagnation → la frontière née de chaque arrivée suffit,
  GAME_BOOK §27, BALANCE_LOG Round 25.
- [x] Usure des routes et portails → aucune, GAME_BOOK §6. Perte d'une
  extrémité, unité O2.24 du BACKLOG.
- [x] Planètes artificielles → ARTIFICIAL_WORLDS §§2–3, valeurs [TUNE].
- [x] docs/MVP.md — la tranche verticale « one planet, solo ».
- [x] Attaquabilité des sondes et attaque nulle pendant un transfert →
  COMBAT §2, prouvées par combat-anchor.test.

## Réponses finales du 2026-07-21 (référence rapide)

1. Crusader : oxygène au stock, cap pop 2 000 [TUNE].
2. Naissance Crusader : hovering direct + migration de 25 % de la
   population source (proportions d'âges, staff décrémenté).
3. Usinage partiel : n'importe quelle usine L3.
4. Champ climatique stellaire : 0,5 × R_nova [TUNE] (R_nova = 40×∛mult
   → S 40 / M 63,5 / L 100,8 pc).
5. Combat M atterrit ; échelle docks confirmée (L1=S, L2=+M, L3=+L) ;
   seul le Crusader ne se pose jamais.

## O4.21 — Descente sous le feu

- [~] COMBAT §29.2, BALANCE_LOG Round 51. Le calcul commun, les échéances et la revue sont en place. Vérifié sur base (`descent.test.ts`) et à deux comptes (`landing.play.ts`, `occupation.play.ts`). Reste la campagne complète.
