<!-- @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.243 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.115, 14.237, 14.246 | docs/ANIMATION.md §43 | docs/MANUAL_PLAN.md §10.220 | docs/AUDIO_PLAN.md §13 -->
<!-- @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.244 | docs/DESIGN_SYSTEM_APP.md §14.247 | docs/ANIMATION.md §44 | docs/MANUAL_PLAN.md §10.221 -->
<!-- @spec docs/BACKLOG.md#O1-122 | docs/DAT.md §14.238 | docs/DESIGN_SYSTEM_APP.md §§14.206, 14.237 | docs/ANIMATION.md §41 | docs/MANUAL_PLAN.md §10.184 -->
<!-- @spec docs/BACKLOG.md#O1-122 | docs/DAT.md §14.239 | docs/DESIGN_SYSTEM_APP.md §§14.210, 14.237 | docs/ANIMATION.md §42 | docs/MANUAL_PLAN.md §10.188 -->
<!-- @spec docs/BACKLOG.md#O5-51 | docs/DAT.md §14.229 | docs/SCHEMA.md §175 | docs/DESIGN_SYSTEM_APP.md §14.240 | docs/MANUAL_PLAN.md §10.215 -->
<!-- @spec docs/BACKLOG.md#O1-123 | docs/DAT.md §14.227 | docs/DESIGN_SYSTEM_APP.md §14.238 -->
<!-- @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.211 | docs/DESIGN_SYSTEM_APP.md §14.222 -->
<!-- @spec docs/BACKLOG.md#O1-59 | docs/BACKLOG.md#O1-90 | docs/AUDIO_PLAN.md §17 | docs/ASSET_PIPELINE.md §10.20 | docs/MANUAL_PLAN.md §10.94 -->
<!-- @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.206 | docs/DESIGN_SYSTEM_APP.md §14.115 | docs/MANUAL_PLAN.md §10.94 -->
<!-- @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.96 -->
# Interiors

`@spec` docs/BACKLOG.md#O1-59, #O1-82, #O1-83, #O1-84. Look and rules: DESIGN_SYSTEM_APP §14.115. Facts of each building: the rule of its own chapter.

Owner rule, 2026-12-26: **everything can be visited**: every building, hull, dome, gate, garrison. Interiors are in scale, fully animated, with the people working inside. This page tracks all of them. An interior that is missing here is a defect.

## What every interior must respect

1. **In scale.** A person is the measure. The room fits inside the outline of its model, and a bigger hull or a higher level has more room, not bigger furniture.
2. **People at work.** Real staff, crew or residents of this place, by people and age, each with a job that can be read. Nobody at work when nobody serves.
3. **Fully animated.** Machines, doors, loads and people move, in step with the real recipe, stock, level and condition. Nothing goes through anything. At zero output (paused, input missing, store full, staffed line without hands) an industry stops and its lights go out, as on the map (DESIGN_SYSTEM_APP §14.143). A crew on duty then waits under one duty lamp by the control desk. The lamp that names the cause and the red marks of the doors stay lit. A line starved but still turning keeps its lights. A place where people live keeps its residents and its lights without a crew: only its shared services are dim.
4. **Heard.** Spatial sound follows each visible movement and stops with it. AUDIO_PLAN §17 and ASSET_PIPELINE §10.20 cover the mine cage and gas line, the farm drum, jar table and tools, the two casting weights and drum feed, the refinery bath and lids, crystal breakage, the charging banks and the workshop plates. The seven mixes need another recorded visit and listening. The visit results below cover the pictures and the earlier mix.
5. **Its own.** One composition for each row below, not a room with other furniture.
6. **Private.** An interior shows only what its captain may already read. A visitor learns nothing more.
7. **The same way in everywhere.** The key « Go inside » at the top of its panel. Until a room opens, its panel shows no key and says nothing (DESIGN_SYSTEM_APP §14.115).
8. **A continuous cut.** Daylight enters through openings and open sides. No sky shows between the pipes under the floor, along the roof or at a corner. The entry in `rooms.ts` puts every level in `roomSky.test.ts` (DAT §14.206).

9. **The inside of this building.** Owner rule, 2026-12-31. Someone who knows the building from outside recognises where they stand: its great shape is the room itself, seen from within and cut open. Inside a telescope one stands under the dish and its mount, at their true size. Never a hall or a warehouse with a small copy of the building in it. Test before building a room: hide its name and its machines; the space alone must still say which building it is. Review of the rooms already served: BACKLOG O1.122.

How to build one, step by step: [« To add a room »](DESIGN_SYSTEM_APP.md#to-add-a-room) in DESIGN_SYSTEM_APP §14.115. The first two rooms, `spaceport` and `warehouse`, were made that way.

States: to do, next, in progress, served (in the game), finished (movement, sound, both languages, phone and full campaign proved).

## Buildings (32, three levels each)

| # | Key in the code | What is inside | Unit | State |
|---|---|---|---|---|
| 1 | `waterworks` | Water plant: the aqueduct in the open, its canal behind glass on three arches, round tanks under and before it, two feeds, rotors, cabin, loading arm, walkway, sails and fog nets above | O1.59 | served, remade in its true place (O1.122), volumes checked over ten game minutes at the three levels, for both recipes and in each state; visits of the new place, listening and full campaign open |
| 2 | `spaceport` | Spaceport | O1.59 | served with all room recordings, listening and full campaign open |
| 3 | `warehouse` | Warehouse | O1.59 | served with all room recordings, listening and full campaign open |
| 4 | `residential` | Residential: homes and shared floors, by age group | O1.59 | served, volumes checked by day and by night at the three levels; played in both languages, wide, small and phone, filmed with its sound (2026-12-29); listening by the owner and full campaign open |
| 5 | `farm` | Farm: under the great glass vault of the map, planted steps with walks and stairs, bed on the roof and its small vault, two silos outside, washing drum, one line for each food, under the hour and the weather of the world (O1.122) | O1.59 | served, volumes checked over ten game minutes at the three levels, with one, two and three foods and in each state; the visits of the former place were played in both languages, wide and phone, and filmed (2026-12-29); this place is live since 2027-01-01, its six visits played and looked at; left: listening by the owner and full campaign |
| 6 | `mine` | Mine: five looks: ore, dry extraction, and the wells of hydrogen, oxygen and deuterium; and the Autonomous Generic Mine (O5.51), whose separator has nine solid faces, three gas lines and no worker | O1.59 | served, volumes checked over ten game minutes at the three levels in the five looks and for the empty separator; ordinary looks played wide in English and on a phone in French, pictures seen, sound levels measured in the film; visits of the autonomous mine, listening by the owner and full campaign open |
| 7 | `smelter` | Smelter: the furnace, one casting line for each level, light or heavy steel, and the burner | O1.59 | served, volumes checked over ten game minutes at the three levels with both steels and while a stock burns; played, filmed and looked at; listening and full campaign open |
| 8 | `refinery` | Refinery on the open apron, banded columns with a spiral stair, galleries and tanks on legs, bath and filling line, cabin with the accessory bench | O1.59 | served in its true place, live since 2027-01-01 (O1.122), volumes checked over ten game minutes at the three levels with the four crystals and in each state; privacy proved on a database; its six visits played and looked at on 2027-01-01; opening times, listening and full campaign open |
| 9 | `crystal_extractor` | Crystal extractor: living spires far taller than a person in their shaking bed, in the open, one arm for each level, washing and sorting under a low roof, padded racks, cabin, gallery | O1.59 | served in its true place, live since 2027-01-01 (O1.122), volumes checked over ten game minutes at the three levels with the four crystals and in each state; privacy proved on a database; its six visits played and looked at; listening and full campaign open |
| 10 | `fuelcell_plant` | Fuel cell plant under the sky, saw and press below three great leaning banks, turret, control house, transformers and coil | O1.59 | served in its true place, live since 2027-01-01 (O1.122, DAT §14.239), volumes checked over ten game minutes at all three levels with each crystal and in each state; privacy proved on a database; its six visits played and looked at; opening times, listening and full campaign open |
| 11 | `depot` | Depot · bulk silos, bins, tanks, weighing and loading | O1.59 | served, visit played and filmed, conveyor and scale sounds, listening and campaign to do |
| 12 | `workshop` | Workshop: Forged bay with one couch for each level, sorted bins, benches with the article under way | O1.59 | served, volumes checked over ten game minutes at the three levels with each job of the day; privacy proved on a database, played in both languages on three screens and filmed (2026-12-30); listening and full campaign open |
| 13 | `market` | Market: paved square under the sky, globe on its stone foot in front of the stepped tower, two arcades with their galleries, one stall under a striped vault for each slot with its great scales and two lifts, pool columns, auction floor with its bell, panoramic lift | O1.59 | served; its true place, the square of the building itself, is live since 2027-01-01 (O1.122): volumes checked over ten game minutes at the three levels and in each state; private to its owner at both speeds (2026-12-30); the six visits of the new place played and looked at; opening time on the built client, listening and full campaign open |
| 14 | `clinic` | Clinic: curved storeys around the healing garden, reception and seats, consulting room, three sets of medicine shelves, beds on each storey, side ward under its dome, analysis tower | O1.59 | served in its own place, in the open, live since 2027-01-01; volumes checked over ten game minutes at the three levels and in each state; privacy proved on a database; the six visits of the new place played and looked at; listening and full campaign open |
| 15 | `lab` | Lab: pale core cut open with its spiral stair, its lift and its lantern, three glazed pods on columns joined by bridges, one line for each level in a pod of its own, plants in the others, terrace with water tank, jars, control table, packing, rack of medicine and accessory bench | O1.59 | served; its true place, the building itself on its terrace under the sky, is delivered (O1.122): volumes checked over ten game minutes at the three levels, for each medicine and in each state; the six visits of the new place, its privacy on a database, opening time on the built client, listening and full campaign open |
| 16 | `research_center` | Research center: reading table and lens under the floating pyramid, archive wall, drawing table, bench of ship accessories, drawer towers and cold stores, comparison heads and desk | O1.59 | served, volumes checked over ten game minutes at the three levels and in each state; private to its owner at both speeds, played and filmed in both languages on three screens, pictures seen on a phone in English and wide in French (31 December); listening and full campaign open |
| 17 | `obs_station` | Observation station: dome and sight, guidance table, desks, bench of two ship accessories, receiver and timing columns | O1.59 | served, volumes checked over ten game minutes at the three levels in the watch, the battle and with damage; private to its owner at both speeds, played and filmed on a phone in English and wide in French, pictures seen (30 December); the four other views, listening and full campaign open |
| 18 | `telescope` | Telescope: great dish in the open on its mount, control house with the plotting table, pointing desk and weather desk, bench house with accessories, plates and phase column, comparison dishes | O1.59 | served in its true place, under the sky at the foot of the great dish; volumes checked over ten game minutes at the three levels and in each state; private to its owner at both speeds; six visits of the new place played and looked at; listening and full campaign open |
| 19 | `probe_pad` | Probe pad: the probe on its booster in the open, between the tower with its crane and the mast, ramp lamps, control house with test console and accessory bench, store house with rack of waiting probes, two bins, optical bench and coupling post | O1.59 | served in its true place, under the sky at the foot of the tower; volumes checked over ten game minutes at the three levels and in each state; privacy proved on real databases at both speeds; six visits played, pictures seen (31 December); listening and full campaign open |
| 20 | `shipyard` | Shipyard: the open slip of the map, with the ordered hull at its true size, built by its real progress under the portal that stands across it, tower crane, jib crane that brings the plates, control house, then at the foot of the deck three bays of goods, engine stand, accessory bench, plate rolls, large slip and gauge, under the sky and the weather of the world (O1.122) | O1.59 | served, volumes checked over ten game minutes at the three levels, for each hull, stage and state, privacy test on a database, six visits played and filmed (2026-12-31); listening, opening time on a browser and full campaign open |
| 21 | `military_district` | Military district: barracks, armoury and garage: see also Garrison | O1.59 | to do |
| 22 | `weapon_foundry` | Weapon foundry, saw-tooth casting hall and open portal, travelling gauge, furnace and channel above the stores, desk and article bench | O1.59 | served, 213 ten-minute checks across the three levels, private in the database, visits small EN and phone FR looked at; opening times, four other visits, film, listening and full campaign open |
| 23 | `commerce_district` | Commerce district | O1.59 | to do |
| 24 | `diplomatic_district` | Diplomatic district | O1.59 | to do |
| 25 | `casino` | Casino | O1.59 | to do |
| 26 | `faction_hq` | Faction hq | O1.59 | to do |
| 27 | `stargate_yard` | Stargate yard | O1.59 | to do |
| 28 | `terraformer` | Terraformer | O1.59 | to do |
| 29 | `artificial_planet_yard` | Artificial planet yard | O1.59 | to do |
| 30 | `solar_field` | Solar field under the moving leaves, cut mast, converters, cable gallery and cell racks | O1.59 | served, DAT §14.244 and `roomCheck.solar.test.ts`. Six `solarRoom.play.ts` visits and privacy passed on 1 January 2027. Land of the world around the mast, opening on the built client, listening and full campaign open |
| 31 | `wind_turbine` | Wind turbine, yaw drive and generator | O1.59 | to do |
| 32 | `artificial_land` | Artificial land, pump gallery under the deck | O1.59 | to do |

## Hulls (11)

With the real crew, cargo, fuel, equipment and damage. In flight, at berth, and stranded.

| # | Key in the code | What is inside | Unit | State |
|---|---|---|---|---|
| 33 | `personal` | Personal ship: cockpit and cabin | O1.82 | to do |
| 34 | `cargo_s` | Small cargo: cockpit, bunk, hold with the real containers | O1.82 | to do |
| 35 | `cargo_m` | Medium cargo: bridge, mess, engine room, hold | O1.82 | to do |
| 36 | `cargo_l` | Large cargo: bridge, crew deck, engine room, vehicle deck and holds | O1.82 | to do |
| 37 | `civil_s` | Small civil hull: cockpit and the seats of its passengers | O1.82 | to do |
| 38 | `civil_m` | Medium civil hull: bridge, cabins, supplies | O1.82 | to do |
| 39 | `civil_l` | Large civil hull: bridge, decks of settlers, supplies | O1.82 | to do |
| 40 | `combat_s` | Small combat hull: cockpit, weapon and ammunition feed | O1.82 | to do |
| 41 | `combat_m` | Medium combat hull: bridge, gun deck, damage control, engine room | O1.82 | to do |
| 42 | `combat_l` | Crusader: a flying colony with its dock, its city and its people | O1.82 | to do |
| 43 | `probe` | Probe, levels 1 to 3: instruments and drive, no crew because nobody flies in it | O1.82 | to do |

## Places and works (6)

| # | Key in the code | What is inside | Unit | State |
|---|---|---|---|---|
| 44 | `settlement_dome` | Settlement dome: streets, homes, gardens and the residents by age and people | O1.83 | to do |
| 45 | `settlement_dome_derelict` | Abandoned dome: the same place without its people | O1.83 | to do |
| 46 | `gate` | Stargate: control room and ring chamber, in construction, charging, open, closed and one-way | O1.83 | to do |
| 47 | `orbital_platform` | Artificial world: living deck and city | O1.83 | to do |
| 48 | `orbital_dock` | Artificial world: docks and rail | O1.83 | to do |
| 49 | `wreck` | Wreck of a hull, dark and open to space | O1.83 | to do |

## Garrison (7)

| # | Key in the code | What is inside | Unit | State |
|---|---|---|---|---|
| 50 | `garrison` | Garrison of a world: guard room, quarters, armoury, command post | O1.84 | to do |
| 51 | `turret_light` | Light turret: gunner post and ammunition | O1.84 | to do |
| 52 | `turret_heavy` | Heavy turret: gun chamber and crew | O1.84 | to do |
| 53 | `cannon` | Orbital cannon: charging hall and fire control | O1.84 | to do |
| 54 | `tank_ground` | Ground tank: driver, gunner, commander | O1.84 | to do |
| 55 | `tank_antiair` | Anti-air tank: crew and radar | O1.84 | to do |
| 56 | `tank_combined` | Combined tank: crew and both weapons | O1.84 | to do |

## Building sites (32, three unfinished stages each)

`@spec` docs/BACKLOG.md#O1-123, DESIGN_SYSTEM_APP §14.238, DAT §14.227. A building at its first works opens at the stage it has reached. Outline, frame and walls are those of its outside model. The table says what is its own in the yard. State of all 32: built, volumes checked at the three stages, visit played in six views on 2026-12-31; listening left.

| Key in the code | Made in its pit | Under covers | Beside it |
|---|---|---|---|
| `waterworks` | round tank bases | tanks, cases | basins |
| `spaceport` | a flame trench | a long hull, cases | masts |
| `warehouse` | square footings | racks, tanks | rails |
| `residential` | square footings | cases | young trees |
| `farm` | two glass vaults on cream ribs, two silos | tanks, cases, large fruit | planted steps, rails, yellow stairs |
| `mine` | the shaft and its first gallery | cases, a tall machine | a heap of ore, rails |
| `mine`, gas well | buried pipes | tanks | basins |
| `smelter` | a cellar for machines | a tall machine, cases | a heap of ore |
| `refinery` | round tank bases | cases, a long hull, tanks | nets |
| `crystal_extractor` | a cellar for machines | arms, tanks | crystals |
| `fuelcell_plant` | square footings | cases | strings of bulbs, nets |
| `depot` | a cable trench | a long hull, cases | rails, panels |
| `workshop` | square footings | a long hull, arms | a long barrel, rails |
| `market` | round tank bases | cases, a round machine | a brass globe, strings of bulbs |
| `clinic` | round tank bases | cases, a long hull | young trees, strings of bulbs |
| `lab` | round tank bases | tanks, a tall machine | nets, strings of bulbs |
| `research_center` | great steps | a round machine, cases | strings of bulbs |
| `obs_station` | a cellar for machines | cases, a round machine | masts |
| `telescope` | round tank bases | tanks, cases | panels, strings of bulbs |
| `probe_pad` | a flame trench | a tall machine, tanks | rails, masts |
| `shipyard` | a cable trench | a long hull, cases | rails, panels |
| `military_district` | a cellar for machines | cases, arms | masts, nets |
| `weapon_foundry` | a cellar for machines | a long hull, a tall machine, cases | a long barrel, a heap of ore |
| `commerce_district` | great steps | a round machine, cases | stone steps, rails, a brass globe |
| `diplomatic_district` | great steps | a round machine, cases | stone steps, young trees |
| `casino` | a cellar for machines | a round machine, cases | stone steps, strings of bulbs |
| `faction_hq` | great steps | a tall machine, cases | basins, stone steps |
| `stargate_yard` | a cellar for machines | cases, tanks | parts of a ring, nets |
| `terraformer` | a buried tank | a round machine, tanks | basins, parts of a ring |
| `artificial_planet_yard` | round tank bases | a round machine, cases | parts of a ring, masts |
| `solar_field` | a cable trench | cases, tanks | panels |
| `wind_turbine` | round tank bases | cases, a long hull | blades |
| `artificial_land` | open water, worked from a barge | cases, tanks | the sea and its piles, stone steps |

Three are plainer than the others. `depot`: its artwork shows a gantry and racks, its outside model silos and tanks, and the model rules. `shipyard`: a thin frame with much sky. `artificial_planet_yard`: the ring shows, the planet that it carries does not.

## Count

56 interiors: 22 served, 34 to do.

A unit test (`shared/src/interiors.test.ts`) compares this page with the keys of the code (`ALL_BUILDING_KEYS`, `ALL_HULL_KEYS`, `ALL_UNIT_KEYS`). A new building, hull or unit without a row here fails the test.
