<!-- @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§16–18, 28–29, 32 | docs/ANIMATION.md §31 | docs/DAT.md §14.215 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.226 | docs/MANUAL_PLAN.md §10.204 | docs/AUDIO_PLAN.md §20 -->
<!-- @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§24–27 | docs/ANIMATION.md §30 | docs/DAT.md §14.210 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.221 | docs/MANUAL_PLAN.md §10.199 | docs/AUDIO_PLAN.md §19 -->
<!-- @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§11, 19–21 | docs/ANIMATION.md §28 | docs/DAT.md §14.208 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.219 | docs/MANUAL_PLAN.md §10.197 -->
<!-- @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§08, 13–15, 22 | docs/ANIMATION.md §29 | docs/DAT.md §14.209 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.220 | docs/MANUAL_PLAN.md §10.198 -->
<!-- @spec docs/BACKLOG.md#O5-41 | docs/DAT.md §14.185 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.157, 14.174 | docs/MANUAL_PLAN.md §§10.134, 10.152 | docs/MOVEMENTS.md §02 | docs/ANIMATION.md §23 | docs/AUDIO_PLAN.md §15 -->
<!-- @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§04–07, 23 | docs/ANIMATION.md §27 | docs/DAT.md §14.184 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.184 | docs/MANUAL_PLAN.md §10.161 -->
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

The states below come from reading the code. The machine stages await side-by-side review in the game. A line changes in the commit that changes its model. A new key of the catalogue adds its line in the same commit. `variants.test.ts` compares the names, the slots and the counts of this page with the code.

## Buildings: 32 types, three levels, 96 variants

The large view keeps the map building at the back. The open machine shows the work hidden from the map. A level keeps the earlier stages. In front of the waterworks the filter feeds a beam pump. A second pump and then a meter join it. The feed vessels and return distinguish heavy water. In a pit the seam and the skip feed open rolls, a second delivery lane and then a second drilling station. A well has a single inlet, a fork or a return, then an open cold column and a second stage of compression. The rotary separator fits only the generic mine at level 3 on natural ground. Its horizontal drum feeds individual bins and bottles. The farm exposes roots or culture vats, a tray per fitted food, then a nursery and raised dosing tanks.

The map keeps the solar leaves and the wind blades. Inside the solar field the tracking gears, electrical panel and cell rack serve an inverter bank, then a second bank and raised distribution bars. The turbine opens along its yaw ring, gearbox, brake and generator. It gains a cooling circuit, then a power converter. Both use the sky of the placed building.

The smelter opens its furnace over a casting line. A rolling stand joins the table, then a filter tower. The refinery dips a crystal into a stirred vessel between two cut columns. A condenser with its receiver joins them, then a third receiver and a flare. The crystal extractor holds one crystal on its shaking bed and cuts it with a disc, then with a second one, then with a bridge saw over a sorting comb. The fuel cell plant opens three cores over a turntable, then adds a transformer bridge and a high coil. The workshop turns the part of its order between two welders. A press and a rail hoist join them, then a third welder with its wire reel. The recipe changes the charge, the mould, the crystal and the number of cells.

Inside the homes the plant room serves the kitchen by lift, stair and risers. The sleeping floor adds a laundry and the common room adds heat recovery. The bulk section exposes a screw, vat and gas receiver, then a screen and a high circulation plant. The warehouse aisle feeds a stacker from the sorting belt, then fits a press and a cold room. Their exteriors on the other pad keep their own silhouettes and fittings. The terminal opens the radar drive and the guides of each pair of berths. A captive probe gains an optical test and a fuel coupling. The telescope opens the receiver, weather wheel and scan reader. The OBS station opens the guidance table, measuring rail and long-range relay.

The laboratory changes both the mineral inlet and the pack at the dosing head, with a sample lift and then a filtered outlet. The research center opens a carousel, then its drawers and high scanner. The clinic opens the scanning bay, recovery bed and exhaust. The market adds a desk for each slot, the reserves and bid box at level two and a fee dial at level three. The commerce district checks daily limits on a register, a second register and a totaliser.

The shipyard fits the engine tool and holds the ordered hull between the keel gauge and the upper bridge. The gate yard presents a curved sector. The foundry gauges weapon fittings and reads the salvo router. The military district tests the ordered unit at its own grade. Equipment has a separate bench in both yards and the district. Empty supports remain visible.

The diplomatic exchange has sockets and sharing keys, then shutters and a high relay. The casino has a fee drum, side wheel and checking scale. The faction table has a reader, seal stand and archive lift. The climate chamber gains a return circuit and a nozzle. The habitat bed gains a height gauge and a bridge. Its frame, fitted colonizers and reactor cradle follow assembly. The platform gains one jack and pump per plot.

**Parts key.** 32 of 32 buildings have it. `FlightRegister.test.tsx` compares the table with the rendered key at every level in both languages. Each machine column counts a level once. Pairs count the actual map and machine comparisons, including different recipes and ordered food lines.

| Building | Recipes that must differ | Placed, L1 to L3 | Machine of the large view | Shared with | Machine, L1 | Machine, L2 | Machine, L3 | Pairs | Parts |
|---|---|---|---|---|---|---|---|---|---|
| telescope | — | own | Receiver and focus, filter wheel, scan reader | — | own | own | own | 3 | fitted |
| probe pad | — | own | Wing test, probe optics, anchoring coupling | — | own | own | own | 3 | fitted |
| depot | — | own | Bulk storage gallery | — | own | own | own | 3 | fitted |
| warehouse | — | own | Automated aisle | — | own | own | own | 3 | fitted |
| mine | each mined resource and the generic mine at L3 | own | Underground haulage and rolls, cut gas column or sorting drum | — | own | own | own | 37 | fitted |
| farm | staple rations, preserved food, cultured meals: one crop each, one to three at once by level | own | Roots and vats, one tray per fitted food | — | own | own | own | 27 | fitted |
| waterworks | water, heavy water | own | Filter and beam pump, opposed pump, meter and extra sample | — | own | own | own | 6 | fitted |
| smelter | light steel, heavy steel | own | Cut furnace, casting line, rolls and filter tower | — | own | own | own | 6 | fitted |
| crystal extractor | each crystal | own | Shaking bed, cutting discs, bridge saw and sorting comb | — | own | own | own | 12 | fitted |
| refinery | fuel cells from Ignis crystal, fuel cells from Glace crystal, fuel cells from Virid crystal, fuel cells from Nox crystal | own | Stirred vessel, cut columns, condenser and flare | — | own | own | own | 12 | fitted |
| fuel cell plant | fuel cells from Ignis crystal, fuel cells from Glace crystal, fuel cells from Virid crystal, fuel cells from Nox crystal | own | Three open cores, turntable, transformer bridge and high coil | — | own | own | own | 12 | fitted |
| spaceport | — | own | Terminal with small, medium and large berth guides | — | own | own | own | 3 | fitted |
| workshop | — | own | Turning fixture, welders, press and hoist | — | own | own | own | 3 | fitted |
| market | — | own | Trading floor with balance, reserves, bid box and fee dial | — | own | own | own | 3 | fitted |
| residential | — | own | Inside the homes | — | own | own | own | 3 | fitted |
| lab | field medicine, clinical medicine, advanced medicine | own | Dosing line, sample lift, hood and outlet guard | — | own | own | own | 9 | fitted |
| clinic | — | own | Care bay, recovery bed and high filter | — | own | own | own | 3 | fitted |
| OBS station | — | own | Aiming table, baseline, upper relay | — | own | own | own | 3 | fitted |
| shipyard | cold, hot or gas tooling | own | Keel supports, forming rolls and high bridge | — | own | own | own | 9 | fitted |
| military district | — | own | Assembly pit, sight checker and clearance frame | — | own | own | own | 3 | fitted |
| weapon foundry | — | own | Weapon gauge, alignment light and extractor fan | — | own | own | own | 3 | fitted |
| research center | — | own | Sample reader, archive drawers and three-way scanner | — | own | own | own | 3 | fitted |
| diplomatic district | — | own | Hail sockets, relay cabinet and high relay | — | own | own | own | 3 | fitted |
| casino | — | own | Fee drum, side wheel and checking scale | — | own | own | own | 3 | fitted |
| commerce district | — | own | Daily limits office with readers, drums and totaliser | — | own | own | own | 3 | fitted |
| faction HQ | — | own | Charter reader, seal stand and archive lift | — | own | own | own | 3 | fitted |
| stargate yard | — | own | Curved saddle, feed tower and rim sight | — | own | own | own | 3 | fitted |
| terraformer | — | own | Vanes, return circuit and upper nozzle | — | own | own | own | 3 | fitted |
| artificial planet yard | — | own | Hull supports, height gauge and overhead bridge | — | own | own | own | 3 | fitted |
| solar field | — | own | Inverter hall | — | own | own | own | 3 | fitted |
| wind turbine | — | own | Nacelle drive | — | own | own | own | 3 | fitted |
| artificial land | — | own | Jack and ballast pump per plot, cell rack | — | own | own | own | 3 | fitted |

**Map and machine check (O1.94, O1.105).** The [comparison](MOVEMENTS.md#the-front-machines) covers 199 pairs over all 32 buildings. It rejects a copy of the plot. For the five factories, four flight services, five stations of medicine, study, care and trade, four assembly floors and six civic or civil sites it also rejects a shared front or a repeated stage. The picture rating remains **own** until the played review.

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
| Machines of the buildings | 96 | 96 | 0 | 0 |
| Accessories | 90 | 9 | 81 | 0 |

## The upper decks of a Crusader (O1.70)

The fixed housing, industrial tools, three ports, three warehouses, pad and weapon mounts take their levels and counts from the shared ship rules. They have no player-built variants. The near apron uses the carrier's actual followers and their own fitted parts. Finished units use the catalogue shape at their stored level, probes their grade and the service strip its fitted sleds. A case on the warehouse roof marks a stocked kind, with separate finishes for plans, upgrades and accessories. A promise occupies no physical place in this picture. The register keeps every variant and its exact total beyond the drawing limits of DESIGN_SYSTEM_APP §14.168. The same geometry shows the cold or working shop, free or taken lock, whole or damaged hull, shield adaptations, available or damaged batteries and the moving ship.
