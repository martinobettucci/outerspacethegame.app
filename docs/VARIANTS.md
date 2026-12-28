<!-- @spec docs/BACKLOG.md#O5-41 | docs/DAT.md §14.185 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.157, 14.174 | docs/MANUAL_PLAN.md §§10.134, 10.152 | docs/MOVEMENTS.md §02 | docs/ANIMATION.md §23 | docs/AUDIO_PLAN.md §15 -->
<!-- @spec docs/BACKLOG.md#O1-105 | docs/MOVEMENTS.md §§01–03, 30–31 | docs/ANIMATION.md §25 | docs/DAT.md §14.175 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.176 | docs/MANUAL_PLAN.md §10.153 -->
<!-- @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§09, 10, 12 | docs/ANIMATION.md §24 | docs/DAT.md §14.172 | docs/DESIGN_SYSTEM_APP.md §14.173 | docs/MANUAL_PLAN.md §10.151 -->
<!-- @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§02, 03 | docs/ANIMATION.md §23 | docs/DAT.md §14.168 | docs/DESIGN_SYSTEM_APP.md §14.169 | docs/MANUAL_PLAN.md §10.148 -->
<!-- @spec docs/BACKLOG.md#O1-91 | docs/MOVEMENTS.md §01 | docs/DESIGN_SYSTEM_APP.md §14.167 -->
<!-- @spec docs/BACKLOG.md#O1-70 | docs/GAME_BOOK.md §14 | docs/DAT.md §14.167 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.168 | docs/MANUAL_PLAN.md §10.147 -->
# Register of the visible variants (O1.94)

BACKLOG O1.94, DESIGN_SYSTEM_APP §14.144. Every level and every part that can be fitted, and whether the player sees it. Movements belong to `docs/MOVEMENTS.md` (O1.91 to O1.93), interiors to `docs/INTERIORS.md`.

Two views count:

- **Placed**: the model on the colony, on the chart, at the dock or in a battle.
- **Large**: the model that is opened, turned and explored.

| State | Meaning |
|---|---|
| to do | the variant changes nothing in that view |
| shared | something is drawn, but another variant looks the same |
| own | the variant has its own shape in the code, not yet judged on pictures |
| seen | own shape, judged on pictures side by side, with its animation |

The states below come from reading the code. The waterworks, mine, farm, solar field, turbine, homes and stores await side-by-side review in the game. A line changes in the commit that changes its model. A new key of the catalogue adds its line in the same commit. `variants.test.ts` compares the names, the slots and the counts of this page with the code.

## Buildings: 32 types, three levels, 96 variants

The large view keeps the map building at the back. The open machine shows the work hidden from the map. A level keeps the earlier stages. In front of the waterworks the filter feeds a beam pump. A second pump and then a meter join it. The feed vessels and return distinguish heavy water. In a pit the seam and the skip feed open rolls, a second delivery lane and then a second drilling station. A well has a single inlet, a fork or a return, then an open cold column and a second stage of compression. The rotary separator fits only the generic mine at level 3 on natural ground. Its horizontal drum feeds individual bins and bottles. The farm exposes roots or culture vats, a tray per fitted food, then a nursery and raised dosing tanks.

The map keeps the solar leaves and the wind blades. Inside the solar field the tracking gears, electrical panel and cell rack serve an inverter bank, then a second bank and raised distribution bars. The turbine opens along its yaw ring, gearbox, brake and generator. It gains a cooling circuit, then a power converter. Both use the sky of the placed building.

Inside the homes the plant room serves the kitchen by lift, stair and risers. The sleeping floor adds a laundry and the common room adds heat recovery. The bulk section exposes a screw, vat and gas receiver, then a screen and a high circulation plant. The warehouse aisle feeds a stacker from the sorting belt, then fits a press and a cold room. Their exteriors on the other pad keep their own silhouettes and fittings. Remaining machines keep one shape at all three levels and several buildings share one. Their speed follows the output.

| Building | Recipes that must differ | Placed, L1 to L3 | Machine of the large view | Shared with | Machine, L1 | Machine, L2 | Machine, L3 |
|---|---|---|---|---|---|---|---|
| telescope | — | own | Tracking array | — | own | to do | to do |
| probe pad | — | own | Probe cradle | — | own | to do | to do |
| depot | — | own | Bulk storage gallery | — | own | own | own |
| warehouse | — | own | Automated aisle | — | own | own | own |
| mine | each mined resource and the generic mine at L3 | own | Underground haulage and rolls, cut gas column or sorting drum | — | own | own | own |
| farm | staple rations, preserved food, cultured meals: one crop each, one to three at once by level | own | Roots and vats, one tray per fitted food | — | own | own | own |
| waterworks | water, heavy water | own | Filter and beam pump, opposed pump, meter and extra sample | — | own | own | own |
| smelter | light steel, heavy steel | own | Pressure vessels | refinery | shared | to do | to do |
| crystal extractor | each crystal | own | Crushing line | — | own | to do | to do |
| refinery | fuel cells from Ignis crystal, fuel cells from Glace crystal, fuel cells from Virid crystal, fuel cells from Nox crystal | own | Pressure vessels | smelter | shared | to do | to do |
| fuel cell plant | fuel cells from Ignis crystal, fuel cells from Glace crystal, fuel cells from Virid crystal, fuel cells from Nox crystal | own | Plasma loop | — | own | to do | to do |
| spaceport | — | own | Freight apron | — | own | to do | to do |
| workshop | — | own | Assembly line | — | own | to do | to do |
| market | — | own | Customs barrier | commerce district | shared | to do | to do |
| residential | — | own | Inside the homes | — | own | own | own |
| lab | field medicine, clinical medicine, advanced medicine | own | Vacuum chamber | research center | shared | to do | to do |
| clinic | — | own | Medical transfer | — | own | to do | to do |
| OBS station | — | own | Radio link | diplomatic district, faction HQ | shared | to do | to do |
| shipyard | — | own | Gantry crane | stargate yard | shared | to do | to do |
| military district | — | own | Flight trainer | — | own | to do | to do |
| weapon foundry | — | own | Defence turret | — | own | to do | to do |
| research center | — | own | Vacuum chamber | lab | shared | to do | to do |
| diplomatic district | — | own | Radio link | OBS station, faction HQ | shared | to do | to do |
| casino | — | own | Passenger lift | — | own | to do | to do |
| commerce district | — | own | Customs barrier | market | shared | to do | to do |
| faction HQ | — | own | Radio link | OBS station, diplomatic district | shared | to do | to do |
| stargate yard | — | own | Gantry crane | shipyard | shared | to do | to do |
| terraformer | — | own | Air intake | — | own | to do | to do |
| artificial planet yard | — | own | Solar collectors | — | own | to do | to do |
| solar field | — | own | Inverter hall | — | own | own | own |
| wind turbine | — | own | Nacelle drive | — | own | own | own |
| artificial land | — | own | Pump gallery | — | own | own | own |

**Map and machine check (O1.105).** The [comparison](MOVEMENTS.md#the-front-machines) covers 193 pairs over all 32 buildings, including recipes, levels and ordered combinations of foods. All 79 pairs in these six buildings clear the copy check (water 6, mine 37, farm 27, solar 3, wind 3, artificial land 3). Other failures among the 114 pairs of the other 26 buildings are **none**. Reuse between different buildings in the Shared with column is a separate issue. The geometry result leaves the picture rating at **own** until the played review.

## Hulls: nine, with their slots

| Hull | Engine | Armour | Fuel | Radar | Weapon | Accessory | Cargo | Bare hull |
|---|---|---|---|---|---|---|---|---|
| fighter | 1 | 1 | 2 | 0 | 1 | 1 | 0 | own |
| medium combat hull | 2 | 2 | 2 | 2 | 1 | 1 | 0 | own |
| large combat hull | 2 | 4 | 4 | 4 | 4 | 4 | 4 | own |
| small cargo hull | 2 | 2 | 2 | 0 | 0 | 1 | 1 | own |
| medium cargo hull | 2 | 2 | 2 | 0 | 0 | 1 | 4 | own |
| large cargo hull | 2 | 2 | 4 | 0 | 0 | 2 | 16 | own |
| small civil hull | 2 | 1 | 2 | 0 | 0 | 1 | 1 | own |
| medium civil hull | 2 | 2 | 2 | 0 | 0 | 1 | 2 | own |
| large civil hull | 2 | 2 | 4 | 0 | 0 | 2 | 4 | own |

| Other vessel | Variants | State |
|---|---|---|
| Personal ship | one | own |
| Probe | level 1, 2, 3 | own |
| Crusader | large combat hull, docking collars by size | own, collars follow the docks |

## Upgrades: 12

On combat and civil hulls they come from `outfitting.ts`, on cargo hulls from `freighters.ts`. An upgrade is drawn once per grade: the number of slots of the hull is not shown.

| Upgrade | Hulls that take it | Placed and large |
|---|---|---|
| cargo L1 | large combat hull, small cargo hull, medium cargo hull, large cargo hull, small civil hull, medium civil hull, large civil hull | own on cargo hulls, to do on large combat hull, small civil hull, medium civil hull, large civil hull |
| cargo L2 | large combat hull, small cargo hull, medium cargo hull, large cargo hull, small civil hull, medium civil hull, large civil hull | own on cargo hulls, to do on large combat hull, small civil hull, medium civil hull, large civil hull |
| engine L2 | fighter, medium combat hull, large combat hull, small cargo hull, medium cargo hull, large cargo hull, small civil hull, medium civil hull, large civil hull | own |
| engine L3 | fighter, medium combat hull, large combat hull, small cargo hull, medium cargo hull, large cargo hull, small civil hull, medium civil hull, large civil hull | own |
| armor L2 | fighter, medium combat hull, large combat hull, small cargo hull, medium cargo hull, large cargo hull, small civil hull, medium civil hull, large civil hull | own |
| armor L3 | fighter, medium combat hull, large combat hull, small cargo hull, medium cargo hull, large cargo hull, small civil hull, medium civil hull, large civil hull | own |
| fuel L2 | fighter, medium combat hull, large combat hull, small cargo hull, medium cargo hull, large cargo hull, small civil hull, medium civil hull, large civil hull | own |
| fuel L3 | fighter, medium combat hull, large combat hull, small cargo hull, medium cargo hull, large cargo hull, small civil hull, medium civil hull, large civil hull | own |
| OBS L2 | medium combat hull, large combat hull | own |
| OBS L3 | medium combat hull, large combat hull | own |
| weapon L2 | fighter, medium combat hull, large combat hull | own |
| weapon L3 | fighter, medium combat hull, large combat hull | own |

## Accessories: 90, of which 41 enhanced

In the store, the 90 accessories and the 12 upgrades each have their own model (`buildGear` in `props.ts`, 102 different geometries, measured on 2026-12-27, not yet judged on pictures). The hull does not use them: it draws a family shape. The table below is about the hull.

The shape is the one drawn on the hull. The enhanced grade only adds two brass bars and another lamp, except the probe cradle and the beacon, which gain a part. Placed far away, an accessory is a plain box: its shape appears in the fine model only.

| Accessory | Slot | Shape on the hull | Variants with that shape | Standard | Enhanced |
|---|---|---|---|---|---|
| beacon transponder | OBS | beacon | 1 | own | own |
| advanced refueling system | accessory | canisters | 20 | shared | none in the catalogue |
| apothecary still | accessory | canisters | 20 | shared | shared |
| arc furnace | accessory | canisters | 20 | shared | shared |
| berth module | cargo | canisters | 20 | shared | shared |
| bilge purifier | accessory | canisters | 20 | shared | shared |
| cell decompressor | accessory | canisters | 20 | shared | shared |
| colonizer | cargo | canisters | 20 | shared | none in the catalogue |
| cryo larder | accessory | canisters | 20 | shared | shared |
| cryo stasis pod | accessory | canisters | 20 | shared | shared |
| electrolysis vat | accessory | canisters | 20 | shared | shared |
| electrolyzer | accessory | canisters | 20 | shared | shared |
| electrolyzer L2 | accessory | canisters | 20 | shared | shared |
| fab bay | accessory | canisters | 20 | shared | shared |
| hull patch kit | accessory | canisters | 20 | shared | shared |
| hydroponic run | accessory | canisters | 20 | shared | shared |
| med synth | accessory | canisters | 20 | shared | shared |
| repair cassette | accessory | canisters | 20 | shared | none in the catalogue |
| salvo router | accessory | canisters | 20 | shared | none in the catalogue |
| smelting run | accessory | canisters | 20 | shared | shared |
| vivarium | accessory | canisters | 20 | shared | shared |
| cell cracker | fuel | coiled tube | 2 | shared | shared |
| heat recycler | fuel | coiled tube | 2 | shared | shared |
| course optimizer | engine | coiled tube, lit | 5 | shared | shared |
| escape thrusters | engine | coiled tube, lit | 5 | shared | shared |
| gravity sling | engine | coiled tube, lit | 5 | shared | shared |
| jump primer | engine | coiled tube, lit | 5 | shared | shared |
| trim vanes | engine | coiled tube, lit | 5 | shared | shared |
| metamorphic hull | accessory | collar plates | 1 | own | none in the catalogue |
| probe cradle | cargo | cradle | 1 | own | own |
| gyro stabilizers | accessory | gyroscope | 1 | own | own |
| deep scan pulse | OBS | mast and dish | 5 | shared | shared |
| haggler matrix | accessory | mast and dish | 5 | shared | shared |
| signal mirror | OBS | mast and dish | 5 | shared | shared |
| stargate caller | accessory | mast and dish | 5 | shared | shared |
| survey suite | OBS | mast and dish | 5 | shared | shared |
| solar sails | fuel | sails | 1 | own | own |
| ballast shielding | armor | slats | 3 | shared | shared |
| cargo netting | cargo | slats | 3 | shared | shared |
| flare dampers | armor | slats | 3 | shared | shared |
| claim rig | accessory | small crane | 9 | shared | none in the catalogue |
| docking clamps | accessory | small crane | 9 | shared | shared |
| harvest rig | accessory | small crane | 9 | shared | none in the catalogue |
| junk collector | accessory | small crane | 9 | shared | none in the catalogue |
| kedge winch | accessory | small crane | 9 | shared | shared |
| mooring winch | accessory | small crane | 9 | shared | shared |
| ore hopper | cargo | small crane | 9 | shared | shared |
| ram scoop | fuel | small crane | 9 | shared | shared |
| salvage grapnel | accessory | small crane | 9 | shared | shared |

## Printed plans: 30

A plan is carried, never fitted: it is a token with the sign of its building in the store and in the hold. telescope, probe pad, depot, warehouse, mine, farm, waterworks, smelter, crystal extractor, refinery, fuel cell plant, spaceport, workshop, market, residential, lab, clinic, OBS station, shipyard, military district, weapon foundry, research center, diplomatic district, casino, commerce district, faction HQ, stargate yard, solar field, wind turbine, artificial land. State: own. Each plan comes with a level limit of 1, 2 or 3 written beside its name. The token is the same.

## Combat units: 6 types, two levels for the turrets and the cannon, three for the tanks

| Unit | Placed, every level | Large, every level |
|---|---|---|
| light turret | own | own |
| heavy turret | own | own |
| orbital cannon | own | own |
| ground tank | own | own |
| anti-air tank | own | own |
| combined tank | own | own |

## Counts

| Family | Variants | Own in the large view | Shared | To do |
|---|---|---|---|---|
| Machines of the buildings | 96 | 39 | 11 | 46 |
| Accessories | 90 | 9 | 81 | 0 |

## The upper decks of a Crusader (O1.70)

The fixed housing, industrial tools, three ports, three warehouses, pad and weapon mounts take their levels and counts from the shared ship rules. They have no player-built variants. The near apron uses the carrier's actual followers and their own fitted parts. Finished units use the catalogue shape at their stored level, probes their grade and the service strip its fitted sleds. A case on the warehouse roof marks a stocked kind, with separate finishes for plans, upgrades and accessories. A promise occupies no physical place in this picture. The register keeps every variant and its exact total beyond the drawing limits of DESIGN_SYSTEM_APP §14.168. The same geometry shows the cold or working shop, free or taken lock, whole or damaged hull, shield adaptations, available or damaged batteries and the moving ship.
