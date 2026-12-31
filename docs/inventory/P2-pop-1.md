# P2.pop.1 · Warehouse and vehicle freight

`@spec` docs/BACKLOG.md#P2-pop-1. Drawn from the named implementation paths, matching test files and campaign.json against docs/BACKLOG.md:1119. Updated 2026-12-31.

| Place | What it needs | State | Proof |
|---|---|---|---|
| Warehouse policy | Read guestParking separately from visibility | done | services/storageRooms.ts:9–11 |
| Guest storage | Forward requested room and disable the owner buffer for guests | done | services/diplomacyPorts.ts:335–338 |
| ‘S’ | Full guest room beside an empty private room, wrong owner and revoked rights | to do | to check · diplomacyPorts.ts:322–348 |
| ‘M’ | Full guest room beside an empty private room, wrong owner and revoked rights | to do | to check · diplomacyPorts.ts:322–348 |
| ‘L’ | Full guest room beside an empty private room, wrong owner and revoked rights | to do | to check · diplomacyPorts.ts:322–348 |
| combat_s | Load, cross and unload, or refuse a non-landable hull | to do | to check · BACKLOG:1121, vehicleFreight.ts:68 |
| combat_m | Load, cross and unload, or refuse a non-landable hull | to do | to check · BACKLOG:1121, vehicleFreight.ts:68 |
| combat_l | Load, cross and unload, or refuse a non-landable hull | to do | to check · BACKLOG:1121, vehicleFreight.ts:68 |
| cargo_s | Load, cross and unload, or refuse a non-landable hull | to do | to check · BACKLOG:1121, vehicleFreight.ts:68 |
| cargo_m | Load, cross and unload, or refuse a non-landable hull | to do | to check · BACKLOG:1121, vehicleFreight.ts:68 |
| cargo_l | Load, cross and unload, or refuse a non-landable hull | to do | to check · BACKLOG:1121, vehicleFreight.ts:68 |
| civil_s | Load, cross and unload, or refuse a non-landable hull | to do | to check · BACKLOG:1121, vehicleFreight.ts:68 |
| civil_m | Load, cross and unload, or refuse a non-landable hull | to do | to check · BACKLOG:1121, vehicleFreight.ts:68 |
| civil_l | Load, cross and unload, or refuse a non-landable hull | to do | to check · BACKLOG:1121, vehicleFreight.ts:68 |
| turret_light | Load, cross and unload, or refuse a non-landable hull | to do | to check · BACKLOG:1121, vehicleFreight.ts:68 |
| turret_heavy | Load, cross and unload, or refuse a non-landable hull | to do | to check · BACKLOG:1121, vehicleFreight.ts:68 |
| cannon | Load, cross and unload, or refuse a non-landable hull | to do | to check · BACKLOG:1121, vehicleFreight.ts:68 |
| tank_ground | Load, cross and unload, or refuse a non-landable hull | to do | to check · BACKLOG:1121, vehicleFreight.ts:68 |
| tank_antiair | Load, cross and unload, or refuse a non-landable hull | to do | to check · BACKLOG:1121, vehicleFreight.ts:68 |
| tank_combined | Load, cross and unload, or refuse a non-landable hull | to do | to check · BACKLOG:1121, vehicleFreight.ts:68 |
| ‘Zero drain while stored’ | Verify warehouse and vehicle freight in the integrated game | to do | to check · docs/BACKLOG.md:1119 |
| ‘Release into an occupied dock’ | Verify warehouse and vehicle freight in the integrated game | to do | to check · docs/BACKLOG.md:1119 |
| ‘Factory blocked by capacity’ | Verify warehouse and vehicle freight in the integrated game | to do | to check · docs/BACKLOG.md:1119 |
| ‘Private article entry and exit’ | Verify warehouse and vehicle freight in the integrated game | to do | to check · docs/BACKLOG.md:1119 |
| ‘Freight · identity and damage’ | Verify warehouse and vehicle freight in the integrated game | to do | to check · docs/BACKLOG.md:1119 |
| ‘Freight · siege and active orders’ | Verify warehouse and vehicle freight in the integrated game | to do | to check · docs/BACKLOG.md:1119 |
| ‘Freight · shared containers’ | Verify warehouse and vehicle freight in the integrated game | to do | to check · docs/BACKLOG.md:1119 |
| ‘Freight · carrier title and destruction’ | Verify warehouse and vehicle freight in the integrated game | to do | to check · docs/BACKLOG.md:1119 |
| client/src/components/VehicleFreight.tsx · freight | Check useVehicleFreight against warehouse and vehicle freight | to do | to check · line 61 |
| server/src/services/vehicleFreight.ts · freight | Check landFreightHulls against warehouse and vehicle freight | to do | to check · line 238 |
| shared/src/vehicleFreight.ts · freight | Check freightRefusal against warehouse and vehicle freight | to do | to check · line 68 |
| `client/src/components/VehicleFreight.test.tsx` | Regression · vehicle freight cells shared by both decks | to do | to check · line 19 |
| `e2e/tests/vehicleFreight.spec.ts` | Technical browser · a stored hull can travel in a hold and return to the same size balance | to do | to check · line 19 |
| `e2e/tests/warehouse.spec.ts` | Technical browser | to do | to check · line 23 |
| `server/test/integration/alliedVaults.test.ts` | Database ×1 and ×3600 · a guest stores a hull at an allied world | to do | to check · line 47 |
| `server/test/integration/vehicleFreight.test.ts` | Database ×1 and ×3600 · vehicle freight · one physical manifest | to do | to check · line 43 |
| `server/test/integration/warehouse.test.ts` | Database ×1 and ×3600 · tampon au sol (aucun warehouse) : 2 M + 2 S, jamais de L | to do | to check · line 115 |
| `shared/src/vehicleFreight.test.ts` | Regression · vehicle freight | to do | to check · line 20 |
| `vehicleFreight.play.ts` · desk | Warehouse and vehicle freight | to do | to check · campaign.json:207 ×1440 |
| `vehicleFreight.play.ts` · small | Warehouse and vehicle freight | to do | to check · campaign.json:207 ×1440 |
| `vehicleFreight.play.ts` · view-off | Warehouse and vehicle freight | to do | to check · campaign.json:207 ×1440 |
| `alliedVault.play.ts` · desk | Warehouse and vehicle freight | to do | to check · campaign.json:6 ×1800 |
| `alliedVault.play.ts` · small | Warehouse and vehicle freight | to do | to check · campaign.json:6 ×1800 |
| `storagePort.play.ts` · desk | Warehouse and vehicle freight | to do | to check · campaign.json:190 ×3600 |
| Full campaign | Both full suites on the integrated revision | to do | to check · O6-83.md · technical specs and campaign.json |

Count: 45 places, 2 done, 43 to do.
