# GEAR_TABLE — every accessory and upgrade of the game

> @spec docs/BACKLOG.md#O2-44 | docs/GEAR_CATALOG.md §§1–4

Generated from the constants the game applies, by `game/packages/shared/src/balance/gearTable.ts`.
Do not edit it by hand: `UPDATE_GEAR_TABLE=1 npx vitest run src/balance/gearTable.test.ts` in
`game/packages/shared` writes it again, and the same test fails when it is out of date.
Times are game hours. Every value is `[TUNE]`. The reasons are in GEAR_CATALOG.

## Accessories

| Name | Effect | Use | Slot | Made at | Price | Time | Fitting |
|---|---|---|---|---|---|---|---|
| colonizer<br>`colonizer` | A terraform seed-core — carry it to a wild world to found a colony. First per world is free. | passive | freight | spaceport L1 | 200 T ore, 100 T silicon | 48 h | never fitted |
| advanced refueling system<br>`advanced_refueling_system` | Twin anchor manifolds — two tanker probes may couple at once. | passive | accessory | workshop L2 | 30 T light steel, 15 T silicon, 5 T gold | 48 h | 10 T light steel, 12 h |
| harvest rig<br>`harvest_rig` | Stellar collector and Nox winch. Mind the heat or fit radio protection before a toxic pull. | passive | accessory | workshop L2 | 20 T light steel, 5 T virid crystal, 5 T gold | 24 h | 10 T light steel, 12 h |
| junk collector<br>`junk_collector` | collects 30 T of debris every 24 h | passive | accessory | workshop L2 | 15 T light steel, 5 T silicon | 24 h | 10 T light steel, 12 h |
| claim rig<br>`claim_rig` | Claims ownerless wrecks after two hours of held proximity. | passive | accessory | workshop L2 | 25 T light steel, 5 T gold | 24 h | 10 T light steel, 12 h |
| metamorphic hull<br>`metamorphic_hull` | Molecular-rewrite lattice — enables climate morphing. Fitted free on every new hull; strip it to free the slot. | passive | accessory | workshop L2 | 20 T light steel, 10 T silicon | 24 h | 5 T light steel, 12 h |
| electrolyzer<br>`electrolyzer` | 20 T water → 20 T oxygen + 20 T hydrogen per hour, 1 u of fuel | under way | accessory | workshop L2 | 25 T light steel, 15 T silicon, 5 T gold | 24 h | 10 T light steel, 12 h |
| electrolyzer L2<br>`electrolyzer_l2` | 20 T water → 20 T oxygen + 20 T hydrogen per hour, 1 u of fuel, both ways | under way | accessory | workshop L2 | 40 T light steel, 25 T silicon, 10 T gold | 48 h | 10 T light steel, 12 h |
| cell decompressor<br>`cell_decompressor` | 1 T fuel cells → 50 u of engine fuel in 24 h | stopped | accessory | fuel cell plant L1 | 25 T light steel, 10 T silicon, 5 T gold | 24 h | 10 T light steel, 12 h |
| vivarium<br>`vivarium` | 2.5 T oxygen → 5 T staple rations per hour, 1 u of fuel | under way | accessory | workshop L2 | 30 T light steel, 10 T phosphor, 10 T water | 48 h | 10 T light steel, 12 h |
| heat recycler<br>`heat_recycler` | hover fuel −15 % | passive | fuel | refinery L1 | 20 T light steel, 10 T silicon | 24 h | 10 T light steel, 12 h |
| cryo larder<br>`cryo_larder` | room for provisions +50 % | passive | accessory | lab L1 | 15 T light steel, 10 T silicon, 5 T phosphor | 24 h | 10 T light steel, 12 h |
| docking clamps<br>`docking_clamps` | stay at a foreign berth ×2 | passive | accessory | spaceport L1 | 25 T light steel, 10 T aluminium | 24 h | 10 T light steel, 12 h |
| signal mirror<br>`signal_mirror` | ship scan 60 pc instead of 20 | passive | obs | telescope L1 | 25 T silicon, 5 T gold | 24 h | 10 T light steel, 12 h |
| probe cradle<br>`probe_cradle` | probes carried for launch at rest: 1 | passive | cargo | probe pad L1 | 25 T light steel, 10 T silicon | 24 h | 10 T light steel, 12 h |
| beacon transponder<br>`beacon_transponder` | ship and route shown to friends, at any distance, when on | passive | obs | OBS station L1 | 20 T silicon, 5 T gold | 24 h | 10 T light steel, 12 h |
| survey suite<br>`survey_suite` | one more survey level while hovering, up to level 2 | passive | obs | research center L1 | 30 T silicon, 10 T gold | 24 h | 10 T light steel, 12 h |
| ballast shielding<br>`ballast_shielding` | debris damage −50 % | passive | armor | military district L1 | 30 T light steel | 24 h | 10 T light steel, 12 h |
| flare dampers<br>`flare_dampers` | star field and flare wear −50 % | passive | armor | OBS station L1 | 20 T light steel, 15 T silicon | 24 h | 10 T light steel, 12 h |
| trim vanes<br>`trim_vanes` | penalty of a full hold −50 % | passive | engine | shipyard L1 | 25 T light steel, 10 T aluminium | 24 h | 10 T light steel, 12 h |
| berth module<br>`berth_module` | passengers +25 % | passive | cargo | residential L1 | 30 T light steel, 10 T aluminium | 24 h | 10 T light steel, 12 h |
| course optimizer<br>`course_optimizer` | fuel of a course −10 % | passive | engine | research center L1 | 25 T silicon, 10 T gold | 24 h | 10 T light steel, 12 h |
| cargo netting<br>`cargo_netting` | containers +1 | passive | cargo | warehouse L1 | 15 T light steel | 24 h | 5 T light steel, 12 h |
| mooring winch<br>`mooring_winch` | time to leave a warehouse −50 % | passive | accessory | warehouse L1 | 20 T light steel | 24 h | 10 T light steel, 12 h |
| bilge purifier<br>`bilge_purifier` | supplies used by the crew −25 % | passive | accessory | waterworks L1 | 15 T light steel, 10 T silicon | 24 h | 10 T light steel, 12 h |
| stargate caller<br>`stargate_caller` | toll of a foreign stargate −25 % | passive | accessory | stargate yard L1 | 30 T silicon, 15 T gold | 24 h | 10 T light steel, 12 h |
| salvage grapnel<br>`salvage_grapnel` | claim of a wreck in 1 h instead of 2 | passive | accessory | workshop L2 | 25 T light steel, 5 T gold | 24 h | 10 T light steel, 12 h |
| haggler matrix<br>`haggler_matrix` | price of innate trade −10 % | passive | accessory | commerce district L1 | 20 T silicon, 10 T gold | 24 h | 10 T light steel, 12 h |
| ore hopper<br>`ore_hopper` | debris collected +50 % | passive | cargo | smelter L1 | 25 T light steel | 24 h | 10 T light steel, 12 h |
| solar sails<br>`solar_sails` | free hovering within 8 pc of a star | passive | fuel | fuel cell plant L1 | 30 T silicon, 15 T aluminium | 24 h | 10 T light steel, 12 h |
| escape thrusters<br>`escape_thrusters` | automatic retreat with 40 % of the provisions left instead of 25 % | passive | engine | military district L1 | 25 T light steel, 10 T fuel cells | 24 h | 10 T light steel, 12 h |
| gyro stabilizers<br>`gyro_stabilizers` | landing wear −50 % | passive | accessory | shipyard L1 | 15 T light steel, 5 T silicon | 24 h | 5 T light steel, 12 h |
| cell cracker<br>`cell_cracker` | 0.1 T fuel cells → 4 u of engine fuel per hour, 0.5 u of fuel | under way | fuel | fuel cell plant L1 | 25 T light steel, 15 T silicon | 24 h | 10 T light steel, 12 h |
| arc furnace<br>`arc_furnace` | 10 T space junk → 5 T light steel per hour, 1 u of fuel | under way | accessory | smelter L1 | 35 T light steel, 10 T silicon | 24 h | 10 T light steel, 12 h |
| med synth<br>`med_synth` | 2 T water + 1 T phosphor → 2 T field medicine per hour, 1 u of fuel | under way | accessory | lab L1 | 20 T light steel, 15 T silicon, 10 T phosphor | 24 h | 10 T light steel, 12 h |
| fab bay<br>`fab_bay` | 0.5 T light steel → 1 % of the hull per hour, 1 u of fuel | under way | accessory | workshop L2 | 40 T light steel, 15 T silicon, 5 T gold | 48 h | 10 T light steel, 12 h |
| electrolysis vat<br>`electrolysis_vat` | 20 T water → 22 T oxygen + 22 T hydrogen in 12 h | stopped | accessory | workshop L2 | 25 T light steel, 15 T silicon | 24 h | 10 T light steel, 12 h |
| hydroponic run<br>`hydroponic_run` | 10 T oxygen → 22 T staple rations in 12 h | stopped | accessory | farm L1 | 20 T light steel, 10 T water, 5 T phosphor | 24 h | 10 T light steel, 12 h |
| smelting run<br>`smelting_run` | 20 T space junk → 11 T light steel in 12 h | stopped | accessory | smelter L1 | 30 T light steel | 24 h | 10 T light steel, 12 h |
| apothecary still<br>`apothecary_still` | 10 T water + 5 T phosphor → 11 T field medicine in 12 h | stopped | accessory | lab L1 | 20 T light steel, 10 T silicon, 10 T phosphor | 24 h | 10 T light steel, 12 h |
| salvo router<br>`salvo_router` | Parallels the firing circuits for fan fire or armor piercing. | passive | accessory | weapon foundry L1 | 25 T light steel, 15 T silicon | 24 h | 10 T light steel, 12 h |
| repair cassette<br>`repair_cassette` | Sealed field parts for one in-flight patch without hold space. | passive | accessory | workshop L2 | 10 T light steel, 2 T silicon | 12 h | 1 T light steel, 2 h |
| hull patch kit<br>`hull_patch_kit` | 1 T light steel → 25 % of the hull in 12 h | stopped | accessory | workshop L2 | 20 T light steel | 24 h | 5 T light steel, 12 h |
| ram scoop<br>`ram_scoop` | 0.5 u of fuel per pc of matching field, for 0.2 HP per pc | under way | fuel | refinery L1 | 30 T light steel, 15 T silicon | 24 h | 10 T light steel, 12 h |
| gravity sling<br>`gravity_sling` | speed up to +50 % when leaving within 8 pc of a star, for up to 10 HP | under way | engine | shipyard L1 | 35 T light steel, 10 T fuel cells | 24 h | 10 T light steel, 12 h |
| jump primer<br>`jump_primer` | charge from 1 to 240 h, then speed ×1.5 for 3 times as long | stopped | engine | shipyard L1 | 30 T light steel, 20 T silicon, 5 T gold | 48 h | 10 T light steel, 12 h |
| kedge winch<br>`kedge_winch` | 5 pc without fuel in 24 h, 10 pc on an empty tank | stopped | accessory | spaceport L1 | 30 T light steel | 24 h | 10 T light steel, 12 h |
| deep scan pulse<br>`deep_scan_pulse` | level 3 survey of the nearest world in sight, in 12 h | stopped | obs | research center L1 | 35 T silicon, 15 T gold | 48 h | 10 T light steel, 12 h |
| cryo stasis pod<br>`cryo_stasis_pod` | supplies and ageing stopped for 168 h, waking in 10 min | stopped | accessory | lab L1 | 25 T light steel, 20 T silicon, 10 T phosphor | 48 h | 10 T light steel, 12 h |

## Enhanced accessories

| Name | Effect | Use | Slot | Made at | Price | Time | Fitting |
|---|---|---|---|---|---|---|---|
| electrolyzer enhanced<br>`electrolyzer_enhanced` | 30 T water → 30 T oxygen + 30 T hydrogen per hour, 1 u of fuel | under way | accessory | workshop L3 | 50 T light steel, 30 T silicon, 10 T gold | 48 h | 10 T light steel, 12 h |
| electrolyzer L2 enhanced<br>`electrolyzer_l2_enhanced` | 30 T water → 30 T oxygen + 30 T hydrogen per hour, 1 u of fuel, both ways | under way | accessory | workshop L3 | 80 T light steel, 50 T silicon, 20 T gold | 96 h | 10 T light steel, 12 h |
| vivarium enhanced<br>`vivarium_enhanced` | 3.75 T oxygen → 7.5 T staple rations per hour, 1 u of fuel | under way | accessory | workshop L3 | 60 T light steel, 20 T phosphor, 20 T water | 96 h | 10 T light steel, 12 h |
| cell decompressor enhanced<br>`cell_decompressor_enhanced` | 1 T fuel cells → 50 u of engine fuel in 16 h | stopped | accessory | fuel cell plant L3 | 50 T light steel, 20 T silicon, 10 T gold | 48 h | 10 T light steel, 12 h |
| heat recycler enhanced<br>`heat_recycler_enhanced` | hover fuel −25 % | passive | fuel | refinery L3 | 40 T light steel, 20 T silicon | 48 h | 10 T light steel, 12 h |
| cryo larder enhanced<br>`cryo_larder_enhanced` | room for provisions +100 % | passive | accessory | lab L3 | 30 T light steel, 20 T silicon, 10 T phosphor | 48 h | 10 T light steel, 12 h |
| docking clamps enhanced<br>`docking_clamps_enhanced` | stay at a foreign berth ×3 | passive | accessory | spaceport L3 | 50 T light steel, 20 T aluminium | 48 h | 10 T light steel, 12 h |
| signal mirror enhanced<br>`signal_mirror_enhanced` | ship scan 100 pc instead of 20 | passive | obs | telescope L3 | 50 T silicon, 10 T gold | 48 h | 10 T light steel, 12 h |
| survey suite enhanced<br>`survey_suite_enhanced` | one more survey level while hovering, up to level 3 | passive | obs | research center L3 | 60 T silicon, 20 T gold | 48 h | 10 T light steel, 12 h |
| ballast shielding enhanced<br>`ballast_shielding_enhanced` | debris damage −75 % | passive | armor | military district L3 | 60 T light steel | 48 h | 10 T light steel, 12 h |
| flare dampers enhanced<br>`flare_dampers_enhanced` | star field and flare wear −75 % | passive | armor | OBS station L3 | 40 T light steel, 30 T silicon | 48 h | 10 T light steel, 12 h |
| trim vanes enhanced<br>`trim_vanes_enhanced` | penalty of a full hold −75 % | passive | engine | shipyard L3 | 50 T light steel, 20 T aluminium | 48 h | 10 T light steel, 12 h |
| berth module enhanced<br>`berth_module_enhanced` | passengers +50 % | passive | cargo | residential L3 | 60 T light steel, 20 T aluminium | 48 h | 10 T light steel, 12 h |
| course optimizer enhanced<br>`course_optimizer_enhanced` | fuel of a course −15 % | passive | engine | research center L3 | 50 T silicon, 20 T gold | 48 h | 10 T light steel, 12 h |
| cargo netting enhanced<br>`cargo_netting_enhanced` | containers +2 | passive | cargo | warehouse L3 | 30 T light steel | 48 h | 5 T light steel, 12 h |
| mooring winch enhanced<br>`mooring_winch_enhanced` | time to leave a warehouse −66.67 % | passive | accessory | warehouse L3 | 40 T light steel | 48 h | 10 T light steel, 12 h |
| bilge purifier enhanced<br>`bilge_purifier_enhanced` | supplies used by the crew −50 % | passive | accessory | waterworks L3 | 30 T light steel, 20 T silicon | 48 h | 10 T light steel, 12 h |
| stargate caller enhanced<br>`stargate_caller_enhanced` | toll of a foreign stargate −50 % | passive | accessory | stargate yard L3 | 60 T silicon, 30 T gold | 48 h | 10 T light steel, 12 h |
| salvage grapnel enhanced<br>`salvage_grapnel_enhanced` | claim of a wreck in 0.5 h instead of 2 | passive | accessory | workshop L3 | 50 T light steel, 10 T gold | 48 h | 10 T light steel, 12 h |
| haggler matrix enhanced<br>`haggler_matrix_enhanced` | price of innate trade −15 % | passive | accessory | commerce district L3 | 40 T silicon, 20 T gold | 48 h | 10 T light steel, 12 h |
| ore hopper enhanced<br>`ore_hopper_enhanced` | debris collected +100 % | passive | cargo | smelter L3 | 50 T light steel | 48 h | 10 T light steel, 12 h |
| solar sails enhanced<br>`solar_sails_enhanced` | free hovering within 15 pc of a star | passive | fuel | fuel cell plant L3 | 60 T silicon, 30 T aluminium | 48 h | 10 T light steel, 12 h |
| escape thrusters enhanced<br>`escape_thrusters_enhanced` | automatic retreat with 50 % of the provisions left instead of 25 % | passive | engine | military district L3 | 50 T light steel, 20 T fuel cells | 48 h | 10 T light steel, 12 h |
| gyro stabilizers enhanced<br>`gyro_stabilizers_enhanced` | landing wear −75 % | passive | accessory | shipyard L3 | 30 T light steel, 10 T silicon | 48 h | 5 T light steel, 12 h |
| cell cracker enhanced<br>`cell_cracker_enhanced` | 0.15 T fuel cells → 6 u of engine fuel per hour, 0.5 u of fuel | under way | fuel | fuel cell plant L3 | 50 T light steel, 30 T silicon | 48 h | 10 T light steel, 12 h |
| arc furnace enhanced<br>`arc_furnace_enhanced` | 15 T space junk → 7.5 T light steel per hour, 1 u of fuel | under way | accessory | smelter L3 | 70 T light steel, 20 T silicon | 48 h | 10 T light steel, 12 h |
| med synth enhanced<br>`med_synth_enhanced` | 3 T water + 1.5 T phosphor → 3 T field medicine per hour, 1 u of fuel | under way | accessory | lab L3 | 40 T light steel, 30 T silicon, 20 T phosphor | 48 h | 10 T light steel, 12 h |
| fab bay enhanced<br>`fab_bay_enhanced` | 0.75 T light steel → 1.5 % of the hull per hour, 1 u of fuel | under way | accessory | workshop L3 | 80 T light steel, 30 T silicon, 10 T gold | 96 h | 10 T light steel, 12 h |
| electrolysis vat enhanced<br>`electrolysis_vat_enhanced` | 20 T water → 22 T oxygen + 22 T hydrogen in 8 h | stopped | accessory | workshop L3 | 50 T light steel, 30 T silicon | 48 h | 10 T light steel, 12 h |
| hydroponic run enhanced<br>`hydroponic_run_enhanced` | 10 T oxygen → 22 T staple rations in 8 h | stopped | accessory | farm L3 | 40 T light steel, 20 T water, 10 T phosphor | 48 h | 10 T light steel, 12 h |
| smelting run enhanced<br>`smelting_run_enhanced` | 20 T space junk → 11 T light steel in 8 h | stopped | accessory | smelter L3 | 60 T light steel | 48 h | 10 T light steel, 12 h |
| apothecary still enhanced<br>`apothecary_still_enhanced` | 10 T water + 5 T phosphor → 11 T field medicine in 8 h | stopped | accessory | lab L3 | 40 T light steel, 20 T silicon, 20 T phosphor | 48 h | 10 T light steel, 12 h |
| hull patch kit enhanced<br>`hull_patch_kit_enhanced` | 1 T light steel → 25 % of the hull in 8 h | stopped | accessory | workshop L3 | 40 T light steel | 48 h | 5 T light steel, 12 h |
| ram scoop enhanced<br>`ram_scoop_enhanced` | 0.5 u of fuel per pc of matching field, for 0.15 HP per pc | under way | fuel | refinery L3 | 60 T light steel, 30 T silicon | 48 h | 10 T light steel, 12 h |
| gravity sling enhanced<br>`gravity_sling_enhanced` | speed up to +50 % when leaving within 8 pc of a star, for up to 5 HP | under way | engine | shipyard L3 | 70 T light steel, 20 T fuel cells | 48 h | 10 T light steel, 12 h |
| jump primer enhanced<br>`jump_primer_enhanced` | charge from 1 to 240 h, then speed ×1.5 for 4.5 times as long | stopped | engine | shipyard L3 | 60 T light steel, 40 T silicon, 10 T gold | 96 h | 10 T light steel, 12 h |
| kedge winch enhanced<br>`kedge_winch_enhanced` | 5 pc without fuel in 16 h, 10 pc on an empty tank | stopped | accessory | spaceport L3 | 60 T light steel | 48 h | 10 T light steel, 12 h |
| deep scan pulse enhanced<br>`deep_scan_pulse_enhanced` | level 3 survey of the nearest world in sight, in 8 h | stopped | obs | research center L3 | 70 T silicon, 30 T gold | 96 h | 10 T light steel, 12 h |
| cryo stasis pod enhanced<br>`cryo_stasis_pod_enhanced` | supplies and ageing stopped for up to 2400 h, even under way | stopped | accessory | lab L3 | 50 T light steel, 40 T silicon, 20 T phosphor | 96 h | 10 T light steel, 12 h |
| beacon transponder enhanced<br>`beacon_transponder_enhanced` | ship and route shown to friends and faction, at any distance, when on | passive | obs | OBS station L3 | 40 T silicon, 10 T gold | 48 h | 10 T light steel, 12 h |
| probe cradle enhanced<br>`probe_cradle_enhanced` | probes carried for launch at rest: 2 | passive | cargo | probe pad L3 | 50 T light steel, 20 T silicon | 48 h | 10 T light steel, 12 h |

## Upgrades

| Name | Effect | Use | Slot | Made at | Price | Time | Fitting |
|---|---|---|---|---|---|---|---|
| cargo L1<br>`cargo_l1` | containers ×2, cargo ships only | passive | cargo | shipyard L1 | 50 T light steel, 15 T fuel cells | 24 h | 10 T light steel, 12 h |
| cargo L2<br>`cargo_l2` | containers ×3, cargo ships only | passive | cargo | shipyard L1 | 140 T light steel, 45 T fuel cells | 72 h | 10 T light steel, 12 h |
| engine L2<br>`engine_l2` | speed +15 % | passive | engine | shipyard L1 | 40 T light steel, 20 T fuel cells | 24 h | 10 T light steel, 12 h |
| engine L3<br>`engine_l3` | speed +30 % | passive | engine | shipyard L1 | 60 T heavy steel, 50 T fuel cells | 72 h | 10 T light steel, 12 h |
| armor L2<br>`armor_l2` | hull +30 %, weight of 8 % of a full hold | passive | armor | shipyard L1 | 50 T light steel | 24 h | 10 T light steel, 12 h |
| armor L3<br>`armor_l3` | hull +60 %, weight of 16 % of a full hold | passive | armor | shipyard L1 | 80 T heavy steel | 72 h | 10 T light steel, 12 h |
| fuel L2<br>`fuel_l2` | tank +50 % | passive | fuel | shipyard L1 | 30 T light steel, 10 T silicon | 24 h | 10 T light steel, 12 h |
| fuel L3<br>`fuel_l3` | tank +100 % | passive | fuel | shipyard L1 | 45 T heavy steel, 20 T silicon | 72 h | 10 T light steel, 12 h |
| OBS L2<br>`obs_l2` | aim +20 %, range of fire +25 % | passive | obs | shipyard L1 | 40 T silicon, 10 T gold | 24 h | 10 T light steel, 12 h |
| OBS L3<br>`obs_l3` | aim +40 %, range of fire +50 % | passive | obs | shipyard L1 | 80 T silicon, 25 T gold | 72 h | 10 T light steel, 12 h |
| weapon L2<br>`weapon_l2` | Stronger anti-ship and ground batteries. | passive | weapon | weapon foundry L1 | 60 T light steel, 15 T fuel cells | 24 h | 10 T light steel, 12 h |
| weapon L3<br>`weapon_l3` | Maximum power for every battery on this hull. | passive | weapon | weapon foundry L1 | 90 T heavy steel, 40 T fuel cells | 72 h | 10 T light steel, 12 h |
