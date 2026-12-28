<!-- @spec docs/BACKLOG.md#O5-29 | docs/DESIGN_GUIDE.md §6.0 | docs/DAT.md §14.164 -->
# GEAR_CATALOG — le catalogue COMPLET des accessoires

> Document faisant foi, miroir de `game/packages/shared/src/items.ts`
> et `conversions.ts`. Trois classes :
> **PASSIF** (avantage permanent) · **CONTINU** (mobile, modulable 5 %,
> brûle du carburant, passe à 0 % si un intrant manque) · **BATCH** (la
> soute fournit les intrants à mesure que le lot avance, coque immobile
> et aucun carburant de procédé). Chaque accessoire occupe une place.
> Les améliorations et les accessoires partagent les places de leur famille.
> Grade **enhanced** : fabriqué sur bâtiment hôte L3, figé à la
> fabrication (continu ×1,5 débit ; batch ÷1,5 temps ; passif effet
> supérieur). L'installation n'exige AUCUNE techno ; la fabrication exige
> une étude (§4.2). Mesures : BALANCE_LOG Round 11.

Tous les chiffres, tels que le jeu les applique : [GEAR_TABLE](GEAR_TABLE.md).

## Statuts : ✔ servi en jeu

## 1. Accessoires PASSIFS

| Accessoire | Slot | Gate (fabrication) | Effet std / enhanced | Statut |
|---|---|---|---|---|
| metamorphic_hull | accessory | workshop L2 | permet la morphose climatique ; d'office sur toute coque, démontable | ✔ |
| advanced_refueling_system | accessory | workshop L2 | 2 sondes tanker ancrées (au lieu d'1) | ✔ |
| harvest_rig | accessory | workshop L2 | récolte stellaire (gradient ≤ 8 pc) | ✔ |
| junk_collector | accessory | workshop L2 | scoop de junk 30 T/j | ✔ |
| claim_rig | accessory | workshop L2 | réclamation d'épaves (2 h de proximité) | ✔ |
| heat_recycler | fuel | refinery | drain de survol −15 % / −25 % | ✔ |
| cryo_larder | accessory | lab | capacité de provisions +50 % / +100 % | ✔ |
| docking_clamps | accessory | spaceport | séjour à quai étranger ×2 / ×3 | ✔ |
| signal_mirror | obs | telescope | scan vaisseau 20 → 60 / 100 pc | ✔ |
| survey_suite | obs | research_center | +1 palier d'intel en survol (cap L2 / L3) | ✔ |
| ballast_shielding | armor | military_district | dégâts de junk −50 % / −75 % | ✔ |
| flare_dampers | armor | obs_station | usure champ/flare −50 % / −75 % (CUMULABLE avec la morphose) | ✔ |
| trim_vanes | engine | shipyard | pénalité de charge ÷2 / ÷4 | ✔ |
| berth_module | cargo | residential | pax +25 % / +50 % | ✔ |
| course_optimizer | engine | research_center | burn de trajet −10 % / −15 % | ✔ |
| cargo_netting | cargo | warehouse | +1 / +2 conteneurs | ✔ |
| mooring_winch | accessory | warehouse | redéploiement d'entrepôt ÷2 / ÷3 | ✔ |
| bilge_purifier | accessory | waterworks | drain de survie équipage −25 % / −50 % | ✔ |
| stargate_caller | accessory | stargate_yard | péage de gate étranger −25 % / −50 % | ✔ |
| salvage_grapnel | accessory | workshop L2 | réclamation 2 h → 1 h / 0,5 h | ✔ |
| haggler_matrix | accessory | commerce_district | prix du négoce inné −10 % / −15 % | ✔ |
| ore_hopper | cargo | smelter | scoop de junk +50 % / +100 % | ✔ |
| solar_sails | fuel | fuelcell_plant | survol GRATUIT à ≤ 8 / ≤ 15 pc d'une étoile | ✔ |
| escape_thrusters | engine | military_district | alarme d'auto-fuite à 40 % / 50 % | ✔ |
| gyro_stabilizers | accessory | shipyard | usure à l'atterrissage −50 % / −75 % (DIPLOMACY §5) | ✔ |
| beacon_transponder | obs | obs_station | éteinte à la pose ; montre le vaisseau, sa position et sa route aux amis du capitaine (canal ouvert, en paix, sans bannissement), à toute distance / aussi à sa faction. Coques Combat M et L, seules à avoir un emplacement d'observation. N'ouvre aucun droit (DAT §14.135) | ✔ |
| probe_cradle | cargo | probe_pad | Porte 1 / 2 sondes finies. Lancement depuis la position du vaisseau à l’arrêt, sans nouveau décompte journalier (DAT §14.139). | ✔ |

**Berceau de sondes.** Cargo et Civil de toute taille, Combat L. Un seul
berceau, tous grades confondus. Fabrication : 25 t d’acier léger, 10 t de
silicium, 24 h ; au niveau 3, le double pour le grade supérieur. Pose :
10 t d’acier léger, 12 h. Comme la trémie, avec en plus le guidage du tir.

À l’arrêt : à quai sur un monde, en survol ou immobile dans l’espace, sans
suivre une autre coque. Charger et décharger sur son monde doté d’une
rampe active ou auprès de son propre Crusader à l’arrêt, au même point.
La sonde voyage éteinte, avec son carburant et son usure. Vider avant
démontage. Elle reste à bord au stockage et à quai dans un Crusader,
inaccessible jusqu’à la sortie. Perdue avec la coque, à la prise, à la vente,
au changement de capitaine ou si le berceau est arraché.

## 2. Accessoires ACTIFS CONTINUS (mobiles, brûlent du carburant)

| Accessoire | Slot | Gate | Conversion (à 100 %) std / enh | Statut |
|---|---|---|---|---|
| electrolyzer | accessory | workshop L2 | eau → O2+H (1:1:1), 20 / 30 T/h, 1 u fuel/h | ✔ |
| electrolyzer_l2 | accessory | workshop | idem + INVERSE (O2+H → eau) | ✔ |
| vivarium | accessory | workshop L2 | 0,5 O2 → 1 nourriture, 5 / 7,5 T/h, 1 u fuel/h | ✔ |
| cell_cracker | fuel | fuelcell_plant | 0,1 cell/h à 100 % → 40 u moteur/cell (< 50 du batch), 0,5 u fuel/h | ✔ |
| arc_furnace | accessory | smelter | 2 junk → 1 steel_l, 5 réf/h à 100 %, 1 u fuel/h | ✔ |
| med_synth | accessory | lab | 1 eau + 0,5 phosphore → 1 med_1, 2 réf/h à 100 %, 1 u fuel/h | ✔ |
| ram_scoop | fuel | refinery | STANCE — traversée d'un champ du TYPE MOTEUR : +0,5 u/pc × runPct au réservoir CONTRE usure 0,1 HP/pc ×2 / ×1,5 (réglée au départ) | ✔ |
| gravity_sling | engine | shipyard | STANCE — départ ≤ 8 pc d'une étoile : vitesse ×(1+runPct/200 %) contre 10 HP × runPct (enhanced ÷2) | ✔ |
| fab_bay | accessory | workshop L2 | auto-réparation 1 %/h × runPct, 0,5 T steel_l/% de SOUTE + 1 u fuel/h (voie du Crusader) ; bord de plein → 0 % | ✔ |

## 3. Accessoires ACTIFS BATCH (immobiles, zéro carburant, efficaces)

Les lots payants prennent leurs matières à mesure (DESIGN_GUIDE §6.0).
Une commande sans stock attend de quoi repartir. Le capitaine peut
suspendre le travail ou y renoncer et récupérer la moitié du prélèvement.
Le lot livre sa production à la fin. Un procédé sans intrants conserve
sa durée et ses conditions propres.

| Accessoire | Slot | Gate | Procédé et durée de travail std / enh | Statut |
|---|---|---|---|---|
| cell_decompressor | accessory | fuelcell_plant | 1 fuel_cell → 24 h / 16 h → +50 fuel moteur (au réservoir) | ✔ |
| cryo_stasis_pod | accessory | lab | stase 7 j — survie ET vieillissement GELÉS, coque immobile ; réveil à la demande en 10 min ; L2 (enhanced) : AUTOPILOTE — durée choisie (≤ 100 j), voyage en stase, irréveillable | ✔ |
| jump_primer | engine | shipyard | charge LIBRE (1 h–10 j, gratuite, à l'arrêt) → boost vitesse ×1,5 pendant 3 × la charge (enhanced : ×4,5) | ✔ |
| deep_scan_pulse | obs | research_center | 12 h → IMAGE DATÉE du corps sous scan le plus proche (cible figée à l'activation) : la lecture de palier 3 à la fin de l'impulsion, avec son instant. La vue vivante l'emporte champ par champ, l'image ne complète que les paliers qu'elle n'atteint pas, jamais le 4ᵉ. Une nouvelle impulsion remplace l'image | ✔ |
| hull_patch_kit | accessory | workshop L2 | 1 T steel_l → 12 h → +25 % des HP MAX (borné au plein) | ✔ |
| kedge_winch | accessory | spaceport | 1 j → 5 pc sans carburant. Sous 1 u, le treuil parcourt 10 pc et prélève le reliquat du réservoir au fil du halage | ✔ |
| electrolysis_vat | accessory | workshop L2 | 20 eau → 22 O2 + 22 H, 12 h (rendement +10 %) | ✔ |
| hydroponic_run | accessory | farm | 10 O2 → 22 food_1, 12 h (+10 %) | ✔ |
| smelting_run | accessory | smelter | 20 junk → 11 steel_l, 12 h (+10 %) | ✔ |
| apothecary_still | accessory | lab | 10 eau + 5 phosphore → 11 med_1, 12 h (+10 %) | ✔ |

## 4. UPGRADES (rappel — pas des accessoires, mêmes familles de slots)

Engine, armor, fuel, observation and weapon upgrades use L2/L3. The shipyard
builds them, except for weapons at the weapon foundry. Observation and
weapon grades affect combat. Hold extensions use the grades below.

### 4.1 · Soutes agrandies et commandes de fabrication (O2.28)

Only Cargo hulls can fit these shipyard upgrades. Each takes one cargo slot
shared with cargo accessories. Either grade fits directly. The higher one
replaces and consumes the lower one in the same slot. Equal and lower
grades are refused. The grade names follow DESIGN_GUIDE §8.2 literally.

| Item | Base hold multiplier | S / M / L containers | Fabrication [TUNE] | Installation [TUNE] |
|---|---|---|---|---|
| cargo_l1 | ×2 | 6 / 12 / 48 | 50 light steel + 15 fuel cells, 24 h | 10 light steel, 12 h |
| cargo_l2 | ×3 | 9 / 18 / 72 | 140 light steel + 45 fuel cells, 72 h | 10 light steel, 12 h |

Apply the best fitted netting bonus after multiplying the base hold.
The small freighter has just one cargo slot. A grade and netting can
share a medium or large hull. The new capacity starts at completion.
The fitted grade is removable like an accessory. Keep the physical
article identifier through the refit. Refuse removal if the remaining
hold cannot take the whole manifest, including rounded resource stacks,
loose articles and vehicles. Check again at completion. Existing return
and recycling rules apply (§1, EXCHANGE §8).

Each active host offers its own recipes, including enhanced variants
marked with their minimum level. The order follows the selected site,
even if a more advanced one is present. A world first studies an
accessory (§4.2), then the host and its level make it. The spaceport's
clamps and kedge winch are fittings. The colonizer is cargo. Printed
construction plans remain freight in the separate Plan press (§O5.6a).

#### Output and room aboard (O2.31)

The junk collector, batches and continuous systems read the fitted hold.
A part-filled box takes more of its own material. Slack in another
material's box is unavailable. The settlement and the forecast shown
before the order use the same function, `shared/src/holdOutput.ts`.

| Order | Shown before it | Without room |
|---|---|---|
| Junk collector | Tonnes loaded and tonnes left | Junk stays in the field. A full hold refuses the order |
| Batch | Output at completion, or missing inputs | The excess goods, fuel or repair are lost |
| Continuous | Output of the next 24 game hours, within inputs and fuel | Excess goods are lost. A full tank or hull stops the system |
| Nox winch | Tonnes that fit (FLIGHT §19) | The order is limited to that mass |
| Stellar harvest | Tank level and rate (FLIGHT §18) | Refused with a full tank |

The forecast assumes the present load. For a system already running it
starts from now and first deducts the work done since the last
settlement. Freight moved during the process changes the result. Idle
fuel drain and other systems running at the same time are not counted.
A full hold does not stop a continuous system, which keeps consuming
inputs and fuel.

#### Price and flight comparison [TUNE]

With the same engine, armour and trim, the only change to mass is the
fraction of occupied boxes (FLIGHT §12). No extra tare is specified.
For a Cargo M carrying 6 T of one material the fractions are 1, 1/2 and
1/3. Speed rises from 15.3 to 16.65 and 17.1 pc/day. Burn falls from
0.75 to 0.625 and about 0.5833 u/pc. At their respective full loads all
three travel at 15.3 pc/day and burn 0.75 u/pc.

For the same 12 T shipment, two stock M ships each carry 6 T. The pair
burns 1.5 u/pc at 15.3 pc/day. One full L1 burns 0.75 u/pc at the same
speed. One L2 is two-thirds full, travels at 16.2 pc/day and burns about
0.6667 u/pc. At 18 T one L2 carries the payload of three full stock hulls
for the burn of one. These figures assume one material per shipment,
stock armour and no trim or other modifiers.

At a level-two yard a second M costs 90 light steel and 22.5 cells after
the bulk discount. Including fitting, L1 costs 60 and 15 for the same
extra six boxes. Direct L2 costs 150 and 45 for twelve extra boxes,
against 180 and 45 for two more discounted M hulls. Fitting both in
sequence costs 210 and 60. The second hull keeps an independent route,
tank and cargo slot and can be built while the first flies. L1 costs
more than a second S (40 and 10), whereas a second L takes 300 heavy
steel and 150 cells. The larger the ship, the stronger the incentive to
concentrate cargo and the larger the loss if that freighter is destroyed.

### 4.2 · Discovering an accessory (O2.41)

Owner decision, 2026-12-25: each world draws the accessories it can learn, a
study unlocks one, the host building still makes it, and a bought item mounts
anywhere without study. Parts already made stay valid.

**One tree.** An accessory is a technology of the same tree as the buildings
(GAME_BOOK §18). Its key is `gear_` and the key of the item, its only
prerequisite is its host building. The study uses the same command, the same
review, the same words and the same discounts. Nothing else is stored than a
line of `tech_unlocks`.

**The draw.** An accessory has the tier of its host plus one, five at most, and
the probability of that tier: 95 / 80 / 55 / 30 / 12 % for tiers 1 to 5, raised
by the same bonus on a rich world (DESIGN_GUIDE §5). With the tier of the host
itself, a workshop world would learn 95 % of its accessories and a telescope
all of them: nothing to discover. No new number is added. A world learns an
accessory only if its technology DNA holds the host too, or if the host already
stands there. Each accessory has a draw of its own, addressed by its key: a new
accessory never changes what a world knew how to learn, and the building DNA of
every existing world stays what it was.

**The level.** The cap of the host must also reach the level the item asks for:
a workshop capped at level 1 carries none of its accessories. A building that
stands outside the DNA cannot be raised, so only its standing level counts. An
accessory already studied stays listed, though its level is still asked.

**The cost.** A study costs twice the materials of one standard copy [TUNE],
less the research discounts. For 30 of the 31 buildings, study costs 1.8 to
2.0 times the placement price. For the depot the two prices are equal.

**What one study gives.** The accessory and its enhanced grade, which still
needs a host of level 3. `electrolyzer_l2` is another machine: it has its own
study. An accessory has no politics of its own: its host already carries it.

**Never drawn, never studied.** The colonizer (its colony programme is
unchanged), the metamorphic hull and the harvest rig. Upgrades and printed plans
are not accessories. A Crusader makes everything it can carry, without study
(GAME_BOOK §14).

**The repair cassette (`repair_cassette`).** A workshop accessory in the
accessory slot, of the same tree. The workshop makes it from level 2 for 10 T
light steel and 2 T silicon, in 12 h. Fitting it costs 1 T light steel and 2 h.
Its sealed parts make one patch in flight without taking hold space. Figures
from `shared/src/items.ts`.

**Existing worlds.** The draw comes from the seed, so every world has one at
once. Migration 124 writes as known each accessory that a world has made or is
making. A part held in store proves nothing: it may have been bought. Orders
under way finish.

Measured: BALANCE_LOG Round 45.

## 5. Accessoires décrits, pas encore servis

`fermentation_vats` reste hors du catalogue tant que la nourriture ne périme pas.

## 6. Manœuvres de flotte (O4.3)

Deux accessoires installés, chacun dans un emplacement général, sans variante de rang. Ce sont des passifs qui ouvrent une manœuvre de COMBAT §12. Aucun cycle autonome et aucune consommation de carburant au repos. Prix et durées de développement à éprouver.

| Clé | Fabrication | Installation | Usage |
|---|---|---|---|
| `salvo_router` | Fonderie d’armes, 25 t d’acier léger et 15 t de silicium, 24 h | 10 t d’acier léger, 12 h | Répartiteur de salve. Un soldat peut ventiler le tir. Un ingénieur peut calculer une trajectoire perforante. |
| `repair_cassette` | Atelier, 10 t d’acier léger et 2 t de silicium, 12 h | 1 t d’acier léger, 2 h | Cassette de dépannage à usage unique, y compris sans conteneur de soute. Retirer un seul exemplaire à l’activation payée. |

Un atelier ou un nécessaire de réparation déjà installé peut alimenter l’intervention d’un ingénieur avec l’acier libre de la soute. Le fonctionnement hors combat de ces appareils reste inchangé.
