# BACKLOG — ATG / Across The Galaxies

> **Index d'exécution des programmes validés en juillet :
> [`docs/MASTER_PLAN.md`](MASTER_PLAN.md)** (W flotte, sondes, accessoires,
> Crusader, R restes, D discussions).
>
> **Decision in force on each subject: [`docs/DESIGN_STATE.md`](DESIGN_STATE.md).**
> Read it before opening a unit. **What the owner asked for, by date:
> [`docs/OWNER_DIRECTIVES.md`](OWNER_DIRECTIVES.md).**

> Statuses (CLAUDE.md §5): `[ ]` not started · `[~]` in progress or
> insufficiently verified · `[x]` done **and fully verified** (Definition of
> Done, CLAUDE.md §17).
>
> **Functional reference rule (owner directive):** every implementation unit
> cites its canon sections — `GB §x` = docs/GAME_BOOK.md, `DG §y` = docs/DESIGN_GUIDE.md
> (v0.11). **The unit's Definition of Done INCLUDES verifying the delivered
> behavior against the cited sections** (rules conformity review + the §15
> tests + §16 visual checks). An item with no reference may not start.
>
> Every implementation unit requires its own unit test + E2E test, plus an
> API/integration test when it touches API/DB/services/authz (CLAUDE.md §15).
> **P1 and later phases were opened by the owner on 2026-07-12.** Each unit
> carries its own status.

---

<a id="work-stack"></a>
## Work stack

Owner rule, 2026-12-25: new feedback goes to the bottom of this list with what was observed. It does not interrupt the item in progress. Finish the top item (code, documents, proof, commit, push), remove its line, then take the next one.

1. O1.76, the two interiors seen from the side: in the game, the opening of a room is being made faster. Then O1.78, rooms finished cleanly and heard: in the game, 28 recordings and the campaign left. Then O1.59, inside every other building, the water plant first, then O1.82 to O1.84, every hull, dome, gate and garrison (docs/INTERIORS.md), and O1.79, every voice of the game, before 6 January 2027.
2. O1.66, every window still in the former interface moves to the bridge look: owner feedback, every surface converted, full browser campaign and the surfaces not yet seen in play are left.
3. O1.68, characters whose face is their own: gender, face number, texts and the 162 pictures served, full campaign left. Their statistics, O2.40, are served.
4. O6.49, a second planet inside its window: served, waiting for the full browser campaign.
5. O1.69, the people of a new colony in the news: served, waiting for the full campaign.
6. O5.21, an artificial world placed anywhere: served, waiting for the full browser campaign.
7. O2.41, accessories discovered world by world: served, waiting for the full browser campaign. O1.70, a Crusader shown as a mobile planet: owner decision of 2026-12-25, specified, not started.
8. O5.20, the regulator of purchased worlds, before any real sale, and O5.24, repeatable export with the share of the maker, owner decision: found by O6.47. O5.20 and O5.24 served, waiting for the full campaign.
9. O3.8, O3.9, O3.10, then O2.47, fuel accepted everywhere, its limits, the services of a port sold by its owner, and the worlds met on the way: owner decision. O3.8 is served on eighteen payments of twenty (EXCHANGE §11.7), the two others belong to O2.47 and O3.10. The other units are specified, not started.
10. O5.23, service buildings that follow their staff: in the game, full campaigns to run.
11. O2.48, then O4.21, O4.23 and O4.24: trades of the population, landing under fire, taking a world by the ground, surrender. Owner decisions, proposals to study first.
12. O1.74, French figures with a comma: served, waiting for the full browser campaign. O1.77, the resources in the statistics of a world: served, same.
13. O1.75, painted maps for the debris, through the OpenAI API credit (O6.75): served, full campaign left.
14. O2.50, the probe cradle and the transponder: both delivered, full campaign pending.
15. Full campaign on the synchronised tree, then statuses and report.

## O — Across The Galaxies overhaul (owner directive 2026-12-23)

The execution order, acceptance and evidence boundary are in
[OVERHAUL.md](OVERHAUL.md). This index tracks cross-cutting work. The P0–P7
and W/R rows remain the inventory for individual mechanics.

<a id="O1"></a>
- [~] **O1 — Playable 3D universe and controls.** GB §§2, 17, 26, DAT §2,
  ASSET_PIPELINE §10, DESIGN_SYSTEM_APP §14, MANUAL_PLAN §§3–6. Includes the
  Fermi pocket, planetary terrain, all building and hull models, prop art,
  camera, accessible selection, fleet and on-screen guidance. Also includes
  the ship indices, powered gate, works and long-session display checks in DESIGN_SYSTEM_APP §§14.5–14.7 and
  the instrument, encounter, individual source and radio response requirements
  in [Audio Plan §§8–10](AUDIO_PLAN.md#9-acoustic-perspective-and-radio-responses)
  including procedural music, variations and instrument light, and
  OVERHAUL §§O6.11–O6.12.
  Follow the owner's consolidated direction and motion criteria in OVERHAUL
  §§O1.1–O1.2, ASSET_PIPELINE §10.6 and DESIGN_SYSTEM_APP §§14.14–14.16.
  See [Animation](ANIMATION.md) for miniatures, wildlife, aftermath and
  [Broadcast](BROADCAST.md) for the retractable TV and the three newsreaders.
  Include the close contacts and aftermath of DESIGN_SYSTEM_APP §14.28,
  ANIMATION §§2–3, MANUAL_PLAN §10.6 and OVERHAUL §O6.15.
  Connect condition and incident effects to COMBAT §§9.1–10 and
  DESIGN_SYSTEM_APP §14.17. See SCHEMA §§072–074 for persistence.
<a id="O2"></a>
- [~] **O2 — Logistics and discovery.** P1–P4, W6, W9f, R3–R7, GB §§4–10,
  14–15, 18–22. See [Flight](FLIGHT.md) for crewing, rescue, discovery,
  the colony bootstrap, return supplies (§10), the mass and fuel rules (§12),
  rendezvous (§13), carrier supply, delivery, convoy risks and gate passage (§§14–14.5).
  Include the recovery watch under DESIGN_SYSTEM_APP §§14.13, 14.28–14.29,
  MANUAL_PLAN §10.7, OVERHAUL §O6.16 and the starter reserve in FLIGHT §12.
<a id="O3"></a>
- [~] **O3 — Diplomacy and exchange.** P4, GB §§5, 9, 11–13, 19, 23,
  DG §§4, 6, 11–12, 15, 18. Includes protection of transfers.
  See [Diplomacy](DIPLOMACY.md) and [Exchange](EXCHANGE.md) for the controls,
  transfer authority, coordination, refusal scenarios and the pre-signature receipt (§9).
  Enforce the observer and event rules in BROADCAST §§3–4.
<a id="O4"></a>
- [~] **O4 — Defense and conquest.** P1, P5, GB §§6, 11, 14–15, 19–22,
  DG §§9–10, 18. Includes ground units, policy, reports and host fate.
  [Combat](COMBAT.md) specifies protections before transfers and combat.
  Include shipyard and machining losses under OVERHAUL §O6.7 and the damage
  and recovery cycle under ANIMATION §3, COMBAT §§10–10.1, DESIGN_SYSTEM_APP §14.18 and OVERHAUL §O6.10.
<a id="O5"></a>
- [~] **O5 — Late game and optional services.** P6–P7, GB §§3, 6, 16, 19,
  25, DG §§13–14, 16–19. No real payment, chain broadcast or deployment
  during development. Fund advanced research and complete terraforming
  under CIVIL_ENGINEERING §§1–4, SCHEMA §076, DAT §§14.8–14.9,
  DESIGN_SYSTEM_APP §§14.23–14.24 and MANUAL_PLAN §10.2.
  Build and move artificial worlds under ARTIFICIAL_WORLDS §§1–6, including missed approaches, reviewed positions, gate boundaries and recovery,
  SCHEMA §077, DAT §14.10, DESIGN_SYSTEM_APP §14.25 and MANUAL_PLAN §10.3.
<a id="O6"></a>
- [~] **O6 — Qualification.** P0–P7, CLAUDE.md §§15–17, MANUAL_PLAN §7.
  Keep technical exercises and playthroughs with ordinary controls distinct.
  Qualify Relay after connection waits, identical appointments and manual
  navigation of arrivals under BROADCAST §7.3 and SCHEMA §075.
  Check the global simulation clock and balance as specified in OVERHAUL §§O6.2–O6.12.
  Keep the two development campaigns separate under OVERHAUL §O6.13.

<a id="O2-15"></a>
- [x] O2.15 · Ship instructions and the policy clock under FLEET_INSTRUCTIONS §§1–3, GAME_BOOK §15, DESIGN_SYSTEM_APP §14.30, DAT §14.12, MANUAL_PLAN §10.8.
<a id="O6-17"></a>
- [x] O6.17 · Campaign indicators M1–M12 under OBSERVATORY §§1–4, SCHEMA §079, BALANCE_LOG, DESIGN_GUIDE §19 and DAT §§14.12,14.15.
<a id="O1-30"></a>
- [x] O1.30 · First-hour instruments under FIRST_HOUR §§1–2, DESIGN_GUIDE §17, DESIGN_SYSTEM_APP §14.30, MANUAL_PLAN §10.8 and DAT §14.12.
<a id="O1-31"></a>
- [x] O1.31 · Call up the correct planet from the rail or world index under DESIGN_SYSTEM_APP §14.40 and MANUAL_PLAN §10.19. Compare long holdings and compact input.

<a id="O2-16"></a>
- [x] O2.16 · Recovery authority and disambiguation under FLIGHT §15, OVERHAUL §O6.16, DESIGN_SYSTEM_APP §14.31, MANUAL_PLAN §10.9.

<a id="O2-17"></a>
- [x] O2.17 · Signed strategies, intermediate gates, service receipts, wake and ownership under FLEET_INSTRUCTIONS §§4–8.1, GAME_BOOK §15, DESIGN_GUIDE §17, SCHEMA §078, DAT §14.14, DESIGN_SYSTEM_APP §14.33, MANUAL_PLAN §10.11.

<a id="O2-18"></a>
- [x] O2.18 · Physical stores and people inside a supernova under FLIGHT §16, GAME_BOOK §§16,21–22, EXCHANGE §§4–6, OBSERVATORY §4 and MANUAL_PLAN §10.12.

<a id="O2-19"></a>
- [x] O2.19 · Stellar working distance and warnings under FLIGHT §17, GAME_BOOK §22, DAT §14.16, ANIMATION §2, DESIGN_SYSTEM_APP §14.34 and MANUAL_PLAN §10.13.

<a id="O2-20"></a>
- [x] O2.20 · Confirmed Starfall under FLIGHT §18, GAME_BOOK §22, DAT §14.17, ANIMATION §5, DESIGN_SYSTEM_APP §14.35, AUDIO_PLAN §10 and MANUAL_PLAN §10.14.

<a id="O6-18"></a>
- [x] O6.18 · Study only, nothing served: the game change is O2.38. Mixed-crew supply study under OVERHAUL §O6.18, GAME_BIBLE §3, GAME_BOOK §12, DESIGN_GUIDE §4.2 and BALANCE_LOG round 17.

<a id="O6-19"></a>
- [x] O6.19 · Study only, nothing served: the game change is O2.39. Mixed colony study and a silicon blockade under OVERHAUL §O6.19, GAME_BIBLE §3, GAME_BOOK §§10,12, POP_V2_PLAN, DESIGN_GUIDE §3.2-v2 and BALANCE_LOG round 18.

<a id="O5-4"></a>
- [~] O5.4 · Charter and custodial service boundaries under OPTIONAL_SERVICES §§1–4, GAME_BOOK §§16,19, DESIGN_GUIDE §§14,16, DAT §14.13, OBSERVATORY §2, DESIGN_SYSTEM_APP §14.32 and MANUAL_PLAN §10.10.

<a id="O2-21"></a>
- [x] O2.21 · Physical extraction at a poison world under FLIGHT §19, GAME_BOOK §§3,8,22,24,27, DESIGN_GUIDE §8.8, DAT §14.18, SCHEMA §080, ANIMATION §5.1, DESIGN_SYSTEM_APP §14.36 and MANUAL_PLAN §10.15.

<a id="O2-22"></a>
- [x] O2.22 · Projecting a loaded return under FLIGHT §19.1, ANIMATION §5.2, DESIGN_SYSTEM_APP §14.37 and MANUAL_PLAN §10.16.

<a id="O5-5"></a>
- [x] O5.5 · World charters and first residents under OPTIONAL_SERVICES §§1–2,4–5, GAME_BOOK §§3,10,19, DESIGN_GUIDE §§2,16,19, OBSERVATORY §2, DAT §§14.13,14.19, SCHEMA §081, DESIGN_SYSTEM_APP §§14.32,14.38 and MANUAL_PLAN §10.17.
<a id="O5-5b"></a>
- [x] O5.5b · First freight and the first workshop on a bare settlement under OPTIONAL_SERVICES §5.4, DESIGN_SYSTEM_APP §14.39 and MANUAL_PLAN §10.18. Show the actual shortfall when construction has no actionable orders. Test delivery, research and placement via controls.
<a id="O5-6a"></a>
- [x] O5.6a · Single-use physical building designs. GAME_BOOK §§9/16/18, DESIGN_GUIDE §14, OPTIONAL_SERVICES §6, DAT §14.20, DESIGN_SYSTEM_APP §14.41 and MANUAL_PLAN §10.20. Verify printing, an actual shipment and sale, research, preservation of identity and permanent knowledge.

<a id="O5-6b"></a>
- [x] O5.6b · Persistence for local custody. GAME_BOOK §16, DESIGN_GUIDE §14, OPTIONAL_SERVICES §§3–4,7, SCHEMA §082, DAT §14.21. Demonstrate the two clocks, record history, strict inputs, exact subject selection, incident detection, held timers, competing intentions and rollback in a development database.

<a id="O5-6c"></a>
- [x] O5.6c · Hold and release articles and construction plans at their physical world. GAME_BOOK §§9/16, DESIGN_GUIDE §§6/14, OPTIONAL_SERVICES §§3–4,6–7, EXCHANGE §§3–5, SCHEMA §§082–083, DAT §§14.21–22, DESIGN_SYSTEM_APP §14.42, MANUAL_PLAN §10.21. Verify sealed items, interrupted packing, availability of another copy, sale isolation, loss and restoration.

<a id="O6-20"></a>
- [x] O6.20 · Repeatable clocks and destinations. OVERHAUL §O6.20, GAME_BOOK §§9/14/19, FLIGHT §§1–12, DAT §14, DESIGN_SYSTEM_APP §14.40, MANUAL_PLAN §10.19. Compare equal departures, retry actual machining deadlines, distinguish a toxic surface and choose a world by its group.

<a id="O5-6d"></a>
- [x] O5.6d · Stored ships, ground vehicles and unassigned personnel. GAME_BOOK §§9/14/16, DESIGN_GUIDE §§6/14, OPTIONAL_SERVICES §§3–4,7, EXCHANGE §§3–5, SCHEMA §082, DAT §14.23, DESIGN_SYSTEM_APP §14.43, MANUAL_PLAN §10.22. Protect physical assignments and allow the rightful owner to collect the same subject.

<a id="O6-21"></a>
- [x] O6.21 · Deep scanner target stability. OVERHAUL §O6.21, FLIGHT §3, GAME_BOOK §14, DAT §14. Persist the original choice of two eligible targets after moving.

<a id="O1-32"></a>
- [x] O1.32 · A view through the storage gantry. GAME_BOOK §17, DESIGN_SYSTEM_APP §14.44, MANUAL_PLAN §10.23, OPTIONAL_SERVICES §7.4, ASSET_PIPELINE §10. Verify the fitted hull and the turret with mouse and keyboard and revisit a guest's reserved berth.

<a id="O2-23"></a>
- [x] O2.23 · Port departure watches. FLIGHT §19.2, DESIGN_GUIDE §8.6, GAME_BOOK §14, DESIGN_SYSTEM_APP §14.45 and MANUAL_PLAN §10.23. Check measured visitor dwell and obsolete departures, including a guest's retrieved ship.

<a id="O6-22"></a>
- [x] O6.22 · Technical planet navigation. OVERHAUL §O6.22, DESIGN_SYSTEM_APP §14.40, MANUAL_PLAN §10.19. Reconcile all affected technical journeys and exercise the browser suite.

<a id="O5-6e"></a>
- [x] O5.6e · Stopping and resuming a world's domestic clock. OPTIONAL_SERVICES §§3–4,7.5, GAME_BOOK §§7/10/16, DESIGN_GUIDE §§3/8/14, SCHEMA §084, DAT §14.24. Validate an ordered, loss-aware pause in the simulation.

<a id="O5-6f"></a>
- [x] O5.6f · Put a planet into hibernation and recover it. OPTIONAL_SERVICES §§3–4,7.5–7.6, GAME_BOOK §§7/10/16/19, DESIGN_GUIDE §§3/8/14, SCHEMA §084, DAT §§14.24–25, DESIGN_SYSTEM_APP §14.46 and MANUAL_PLAN §10.24. Secure economic commands and incident handling. Check a full visit from sign-in.

<a id="O1-33"></a>
- [x] O1.33 · Accessible bridge and shared English/French controls. P7, OVERHAUL §O1.33, DESIGN_SYSTEM_APP §§8/14.47, MANUAL_PLAN §10.25 and CLAUDE.md §§22–23. Verify focus, motion, contrast, keyboard access, text size, translation and persistence.

<a id="O1-34"></a>
- [x] O1.34 · Local port traffic and emergency work. ANIMATION §§1–3/5.3, DESIGN_SYSTEM_APP §14.48, MANUAL_PLAN §10.26. Verify the coastline, camera, staffed service, on-site damage and suspended work in the player view.

<a id="O1-35"></a>
- [x] O1.35 · Fleet watch and foreign berth access under EXCHANGE §10.1. OVERHAUL §O1.35, FLIGHT §§11–12/19.2, ANIMATION §5.4, DESIGN_SYSTEM_APP §14.49 and MANUAL_PLAN §10.27. Check repeat names, filters, mixed port duties, provisions and maintenance without changing simulation clocks.

<a id="O1-36"></a>
- [x] O1.36 · Find and return to a handbook topic. OVERHAUL §O1.36, DESIGN_SYSTEM_APP §14.50, MANUAL_PLAN §§1/6/10.28.

<a id="O6-23"></a>
- [x] O6.23 · Development suites on a shared workstation. OVERHAUL §O6.23, DAT §14.26. Choose the loopback ports and the Chromium binary from the environment, keep the documented defaults and refuse an invalid value.

<a id="O6-24"></a>
- [x] O6.24 · Resolve the engineering register in order under CLAUDE.md §5/15–17/24, OVERHAUL §O6.24 and P0.2. Check mechanical references, migration coverage, launch commands, header traceability and isolated proof.

<a id="O4-1"></a>
- [x] O4.1 · Read condition and operations separately on a colony, including keyboard, mouse, reduced movement and the static board. IR-013, OVERHAUL §O4.1, COMBAT §10, ANIMATION §6, DESIGN_SYSTEM_APP §14.51 and MANUAL_PLAN §10.29.

<a id="O3-2"></a>
- [x] O3.2 · Galactic Exchange and delivery convoys (owner rules of 24 December). BOURSE §§1–13, EXCHANGE §§1/5/9, GAME_BOOK §§9/13–15, BROADCAST §§1/7, DESIGN_GUIDE §11, MANUAL_PLAN §§5/10.
  <a id="O3-2a"></a>
  - [x] O3.2a · Pure rules in shared. BOURSE §§2–4, 6, 10.
  <a id="O3-2b"></a>
  - [x] O3.2b · Places, orders, titles, settlement and deadlines on the server. BOURSE §§1–4, 6, 8.
  <a id="O3-2c"></a>
  - [x] O3.2c · Sealed parcels, manifest and carriers. BOURSE §5.
  <a id="O3-2d"></a>
  - [x] O3.2d · Exchange screen, Player Codex and played proof. A station of the bridge (key X). BOURSE §§9–10. Two Sovereigns from first visit to refusal, resale, convoy, delivery, withdrawal and collection after reconnect. BALANCE_LOG Round 27.
  <a id="O3-2e"></a>
  - [x] O3.2e · Forwards and covered options. BOURSE §§7/13, DAT §14.32, SCHEMA §088, DESIGN_SYSTEM_APP §14.53, MANUAL_PLAN §10.31. Three-player resale, maturity and lapse in BALANCE_LOG Round 28.
  <a id="O3-2f"></a>
  - [x] O3.2f · Joint arrival signal without carrier tracking, animated loading and delivery. BOURSE §§5/12, DAT §14.31, ANIMATION §7, DESIGN_SYSTEM_APP §14.52, MANUAL_PLAN §10.30.

<a id="O2-24"></a>
- [~] O2.24 · A gate whose far world is lost. GAME_BOOK §§6/22/27, DESIGN_GUIDE §9.3, FLIGHT §16, DAT §14, MANUAL_PLAN §5. One-way exit near the lost world, no gate lost by a founding world spared at the edge of a nova, a frame under construction or a doubly orphaned gate removed. Unit, database, technical browser and played proof.

<a id="O6-31"></a>
- [x] O6.31 · Stations loaded on demand, login page under 100 kB of compressed script, colony sea drawn before its floor. DAT §14.30. Unit proof, paired captures and all 56 development browser journeys on c249fd3.

<a id="O1-37"></a>
- [x] O1.37 · Spoken replies, station idents and Exchange sounds. AUDIO_PLAN §§11–11.1, AUDIO_TAKES. Catalogue decoded. Played the three stations, the helm, a cargo selection with and without speech, an order and five Exchange cues. Measured each source in Chromium.

<a id="O2-25"></a>
- [x] O2.25 · A new course in flight. FLIGHT §20, DESIGN_GUIDE §9.1, SCHEMA §095. Unspent burn returned by grade, stale events ignored, lone ship released from its expedition, running programme paused. Unit, database at ×1 and ×3600, full technical browser campaign and played proof in both languages.
<a id="O2-26"></a>
- [~] O2.26 · Hazards on the way. FLIGHT §21, GAME_BOOK §22, DESIGN_GUIDE §§8.8, 10.4, SCHEMA §101, DAT §14.67. Debris crossings, black holes and flares charged along each leg, added to climate and rig wear. Stopped hulls exposed from the start of a flare. Known hazards in the course review, both languages. Unit, database at ×1 and ×3600, one technical browser path and a played proof in both languages. Full technical browser campaign still to run after integration.
<a id="O2-27"></a>
- [~] O2.27 · Attribution of dumps and harvests, dumping ban, claims that end. FLIGHT §22, DAT §14 items 18–20, SCHEMA §§102, 104, DESIGN_SYSTEM_APP §5, MANUAL_PLAN §§10.7/10.9. Rules in `shared/junk.ts` and `shared/stars.ts`. Database proof in `attribution.test.ts` and `claimEnd.test.ts` at ×1 and ×3600, technical proof in `attribution.spec.ts`, played proof in `attribution.play.ts`. The full browser campaign after integration is missing.
<a id="O2-28"></a>
- [~] O2.28 · Cargo grades and local gear orders in every host building. GEAR_CATALOG §4.1, DESIGN_GUIDE §8.2, DAT §14.70, DESIGN_SYSTEM_APP §14.88, MANUAL_PLAN §10.68. One server reader of the fitted hold in `services/hold.ts`, vehicle freight included. Database proof `cargoGrades.test.ts`, technical proof `cargoGrades.spec.ts`, played proof in both languages `cargoGrades.play.ts`. Prices and durations stay [TUNE]. Remaining: the full browser campaign.
<a id="O3-3"></a>
- [x] O3.3 · Automatic entries stay private, automatic purchases proven against a real pool. EXCHANGE §§2–3, DESIGN_GUIDE §3.5, MANUAL_PLAN §10.61. One rule in `shared/privateStorage.ts` for items, vehicles and hulls. Database proof in `privateEntries.test.ts` and `hoverPool.test.ts`, technical proof in `privateEntries.spec.ts`, played proof in `commerce.play.ts`. Read again in French. Full browser campaign 121/121 on `e36e8ea`.
<a id="O1-38"></a>
- [x] O1.38 · Stock icons of the command deck at 32 px, proof of the selected telescope halo. DESIGN_SYSTEM_APP §§5.1, 14.9.

<a id="O2-29"></a>
- [~] O2.29 · Travel effects of the engine's fuel. DESIGN_GUIDE §8.3, BALANCE_LOG Round 25, FLIGHT §8, MANUAL_PLAN §10.70. Speed, burn and stellar wear by chemistry. The yard compares the three engines before the keel is laid and the course review names the effect. Table in `shared/ships.ts` (`ENGINE_TRAVEL`), applied by `flightDrive` and the server's stellar toll. Database tests in engineTravel at ×1 and ×3600, technical proof in `engine-effects.spec.ts`, played proof in `engine.play.ts`. Remaining: the full browser campaign. longwatch.play now expects the fuel a gas engine leaves (57.4 of 90); corrected, not replayed.
<a id="O2-30"></a>
- [~] O2.30 · A primer boost ends with its charge. DESIGN_GUIDE §8.3, BALANCE_LOG Round 26, FLIGHT §§8/20/21, SCHEMA §095, MANUAL_PLAN §10.71. Arrival, position, interception, debris, stellar toll, refund and new course read the same two-speed trip in `shared/trip.ts`. Database tests in primerTrip at ×1 and ×3600, technical proof in `primer-trip.spec.ts`, played proof in `primer.play.ts`. Remaining: the full browser campaign.
<a id="O2-31"></a>
- [~] O2.31 · Harvesting gear reads the effective hold. GEAR_CATALOG §4.1, BALANCE_LOG Round 26, DAT §14.70, DESIGN_SYSTEM_APP §14.88, MANUAL_PLAN §10.68. One rule in `shared/holdOutput.ts` settles the output and announces it before the order. Database proof `holdOutput.test.ts`, played proof in both languages `outputForecast.play.ts`. Remaining: the full browser campaign.
<a id="O3-4"></a>
- [x] O3.4 · Exchange incentives. BOURSE §§2–5, BALANCE_LOG Round 26. Late freight pays the claims it left unpaid, half of a remote stock at most is pledged, fees round up, spot delivery in 10 days.
<a id="O1-39"></a>
- [x] O1.39 · Warn before spending the ore of the first mine. DESIGN_GUIDE §17, BALANCE_LOG Round 26, DESIGN_SYSTEM_APP §14.79, MANUAL_PLAN §10.59. The order stays possible. Rule in `shared/firstMine.ts`, one notice in every panel that takes ore. Technical proof in `first-mine.spec.ts`, played proof in `first-mine.play.ts`. Full browser campaign 121/121 on `e36e8ea`.

<a id="O6-26"></a>
- [x] O6.26 · World generation uses the real sight footprint and star limits. DESIGN_GUIDE §§2.2/2.2b, GAME_BOOK §§19/22. Bonus worlds and stars stay unseen by probes, mirrors and hulls in transit. No later star can hold a founding world in its blast. A foreign hull isolates a new pocket. A saturated universe answers 503 with its own message. Database tests in spawn-luck and spawn-saturation.

<a id="O6-43"></a>
- [~] O6.43 · Hulls cannot close the universe to newcomers. DESIGN_GUIDE §2.2, GAME_BOOK §19, O6.26. A pocket keeps 150 pc from foreign hulls while such a place exists, then counts owned worlds only. Stars, the reachable neighbour and the privacy of bonus worlds are unchanged. Unit proof in `spawn-pocket.test.ts`, database proof in `spawn-full-sky.test.ts`, played proof in `fullSky.play.ts`. Remaining: the full browser campaign.

<a id="O6-44"></a>
- [~] O6.44 · A free place is always found. DESIGN_GUIDE §2.2. After 512 random draws, the search turns around the outermost owned worlds, where worlds alone always leave a place. It does so before accepting a place among hulls. Only stars can still refuse. Unit proof in `spawn-pocket.test.ts`, database and public form proof in `spawn-full-sky.test.ts`, played proof in `fullSky.play.ts`. Remaining: the full browser campaign.

<a id="O4-18"></a>
- [~] O4.18 · Combat rules that agree with their contract. COMBAT §§2, 3, 5, 9, DIPLOMACY §5, DESIGN_GUIDE §§9.2, 10.1, SCHEMA §112. External OBS from a Crusader follows its current position, in flight and in formation. A boarding stops when the target has usable fuel and somebody aboard, in either order. Fuel alone does not stop it. Defense shows, compares and debits the discounted bundle of a unit card. A ship that asked to retreat leaves once its term is served, also when no enemy can reach it: 20 rounds for the initiator, one for a defender. Database proof in `combatRules.test.ts`, browser proof in `combat-rules.spec.ts`, played proof of the price in `unitPrice.play.ts`. Remaining: the full browser campaign, and a played payment with a discount, which needs a soldier governor on a world with a research centre.

<a id="O4-19"></a>
- [~] O4.19 · Ground positions on the colony surface. COMBAT §§4, 26, DESIGN_GUIDE §10.1, DESIGN_SYSTEM_APP §14.75, MANUAL_PLAN §10.54, DAT §14.55. The colony view already drew the installed units since O4.15. Each belt of posts now starts with the two sides facing the camera, so a roof no longer hides the first units, and no plant grows where it would hide a gun. The surface radar lists the same units, with the same numbers, ahead of the plots. The name of a marker says whether the unit is powered. Same access on a sealed world, where a unit keeps its real power state. Remaining: the full browser campaign.

<a id="O4-20"></a>
- [~] O4.20 · Played proofs of conquest and salvage. CLAUDE.md §15, COMBAT §§3–5, DIPLOMACY §5, GAME_BOOK §§9, 11, 22, DESIGN_GUIDE §§4.1, 8.7, 10.3–10.4, DAT §14.86, DESIGN_SYSTEM_APP §14.103, MANUAL_PLAN §10.86. Career `conquest`, stages `occupation`, `raider` and `council`. Four played proofs, each in English at 1440 × 900, in French at 1152 × 720 and on a phone: `occupation.play.ts` (forced landing held 24 game hours, title, captured reserve, claim of the founder, both reload), `boarding.play.ts` (two game hours, the hull changes fleet on both accounts), `wreck.play.ts` (hull destroyed, debris collected, 3 T of junk melted into 1.5 T of light steel) and `voices.play.ts` (the same depot takes 6, 4.5, 3.6, 3 and 3 hours with 0 to 4 industrialist voices). `tests/governor-voices.spec.ts` covers the first voices and the refusal of a stranger. `portWear.test.ts` covers the port that wears hulls and the freight order at a dock. Six defects of the game corrected on the way, see JOURNAL. Remaining: the full campaign.

<a id="O4-21"></a>
- [~] O4.21 · Contested landing. Round 51, shared rules, lazy descent, review and manual served without migration. Proof: unit suites, 12 database files at ×1 and ×3600, `landing.play.ts` with two accounts on a desk, a small French desk and a phone, `occupation.play.ts` through the whole hold. The occupation career these plays start from is prepared again. **Remains**: the full campaign. COMBAT §§25, 28, 29.2, 29.4. Owner decision, 2026-12-25: yes, with preparation, and a boost by the class of the hero aboard. The study of O4.17 gave 18 successes out of 24 without a limit on preparation, too many. First step of COMBAT §29: the descent under fire, its review and its losses. DAT §14.138, DESIGN_SYSTEM_APP §14.135, MANUAL_PLAN §10.118.

<a id="O4-23"></a>
- [ ] O4.23 · Take a world by the ground. COMBAT §§29.1, 29.3, 29.4, 29.6, 29.7. Owner decision, 2026-12-25. A party of inhabitants with trades occupies the buildings one by one, above 51 % a building is taken, above 51 % of the buildings the world falls, the survivors join the population. The defending population does the same. After O4.21 and O2.48. The numbers are proposals: simulated campaign first, and its targets, then migration, tests, Codex, played proof on both sides.

<a id="O4-24"></a>
- [ ] O4.24 · The battle leaflet. COMBAT §29.5. Owner decision, 2026-12-25. A diplomat hero offers a surrender and opens a truce in which nobody can attack. One per operation, a refusal by default, a standing instruction for an absent owner. After O4.23.

<a id="O4-25"></a>
- [ ] O4.25 · The garrison spends materials to fire. DESIGN_GUIDE §10.1.1, COMBAT §30. Owner decision, 2026-12-27. All six units: ore to fire at all, 50 % of the power with ore alone, 75 % or 100 % with one of two other materials. Charged per shot, only when firing, on the stock of the planet. Fuel cells stay the daily upkeep and nothing else. Same rule for the hover round (`combatRound.ts`), the forecast (`surfaceForecast`), the manual order (`combatOrders.ts`) and the descent (`shared/src/descent.ts`). With it: the garrison screen, the battle reports, the stock statistics of the world, the Codex, the demonstration data, and a balance round that measures how long a starting world can defend itself. Proof: unit, database (two batteries on the last shot of ore, dry battery, allied unit) and a played battle.

<a id="O4-22"></a>
- [~] O4.22 · Three battlefields over a world. COMBAT §25, DESIGN_SYSTEM_APP §14.107, DAT §14.91, MANUAL_PLAN §10.91. Owner feedback, 2026-12-24: orbit, hover and landing each have their own battlefield. Each range has its framing, ground and light (`client/src/combat/battleRange.ts`, `rangeView.ts`). A unit out of a range is not drawn on its field: it stays in the list with the name of its field, and choosing it shows that field. No rule of combat changes. Pictures of the three, from both sides, at 1440 × 900, 1152 × 720 in French and on a phone: `proof/battlefields.play.ts`, `tests/battlefields.spec.ts`. Left before `[x]`: the full browser campaign, and a landing prepared by a career instead of a database fixture.

<a id="O2-38"></a>
- [~] O2.38 · A crew draws what its people need. OVERHAUL §O6.18, GAME_BOOK §12, DESIGN_GUIDE §§4.2, 8.8, BALANCE_LOG round 17. Owner decision, 2026-12-25: a person has the same needs aboard as in the population of a world, and those needs depend on the people. Observed on the demonstration cargo: a Forged pilot, and a panel with food, water and oxygen for a human. No rule or screen read the people of a crew member. Decided: (1) one table per people in `shared`, read by ships and worlds, with the values of DESIGN_GUIDE §4.2, `[TUNE]`. Human: water, oxygen, any food. Forged: coolant water and fuel cells, no food and no oxygen. Vess: water, oxygen and cultured food, or ordinary food with silicon as an emergency. (2) Cells for the Forged have their own reserve, apart from the drive tank, cargo and tolls. (3) Without cells a Forged goes on standby and wakes when supplied. It gives no bonus meanwhile. A flight still needs its minimum active crew. (4) The first pilot of any people receives a starter allowance that fits its needs, and ships already crewed receive the same at migration, so no one is stranded by the change. Contracts already paid run to their end. Settle first the basis of the table: a crew member draws 0.010 T of food and of water a day (`shared/src/ships.ts:412`), a resident 0.001 T (`shared/src/formulas.ts:106`). One figure for both, chosen by a balance round. (5) The ship panel, fleet, course review, forecast, alarms and Codex show the supplies of the actual crew and name the first function that will be lost. (6) A mixed crew adds the needs of its members, and cultured food goes to the Vess first. Prove both clocks, boarding and leaving in flight, each people alone, a mixed crew and the emergency adapter, then run a balance round on range and first departure. Built on 2026-12-25: `PEOPLE_NEEDS` in `packages/shared/src/crewSupplies.ts` is the one table, on the basis of a resident, 0.001 T of food and of water a day (BALANCE_LOG Round 35). Six reserves aboard, migration 116, allowance of 200 days, standby of the Forged, emergency diet of the Vess. DAT §14.90, SCHEMA §116, DESIGN_SYSTEM_APP §14.106, MANUAL_PLAN §10.90. Known limits: a Forged carried by a carrier without cells counts as awake in combat while it stays attached; a flight programme has no condition on fuel cells, because the departure is already refused.

<a id="O2-39"></a>
- [~] O2.39 · Mixed populations on each world. OVERHAUL §O6.19, GAME_BOOK §§10, 12, DESIGN_GUIDE §§3.2-v2, 4.2, POP_V2_PLAN, BALANCE_LOG round 18. After O2.38, same table. O6.19 measured this on 23 December in an offline study. Nothing of it is in the game: a world counts inhabitants without their people. Decided: (1) the population of a world is kept by people and by age class. Settlers keep their people from boarding to landing, and founding, conquest, sale and reload never draw it again. (2) Worlds that exist today become human, because their inhabitants eat human rations now. (3) Each people draws its own supplies, weighted by age for humans and Vess. (4) Every job stays open to everyone. The modest work differences of the study apply only to people actually employed, `[TUNE]`. (5) Forged are commissioned in a workshop for steel, silicon and energy, then age by wear, standby and overhaul. They do not take part in births. (6) When silicon is short, the player orders three priorities: Forged maintenance, Vess food, fleet cells. A subsistence floor is protected. (7) The colony screen shows the mix, its needs, the next shortage and an estimate before a change of priority. Split into schema and consumption, settlers and growth, Forged workshop, work and priorities, screens and Codex. (8) Gap found on 2026-12-25: with (1) to (7) a Vess resident never appears. New starters and extra starters are born with a mix of the three peoples `[TUNE]`, drawn once from the seed and shown before the first order, with starting supplies that fit it. A purchased world stays empty until its founders land, as today, and they keep their people as in (1): a draw there would change people already aboard. A world of one people stays possible. One basis for a person, aboard and on a world: 0.001 T of food and of water a day, set by O2.38. (9) Write whether the cells of a Forged (DESIGN_GUIDE §4.2) and its maintenance silicon (study of O6.19) both apply. Balance round before closing, including the time to the second colony. Since O2.38 the table is `PEOPLE_NEEDS`, per person and per day. `crewNeeds(watch, days)`, `hostMenus` and `TABLE_ORDER` take counts of people and carry nothing of a ship. The human row is read from `POP_NEEDS_PER_1000_PER_DAY`, so a world of humans keeps its consumption. Delivered on 2026-12-26, all steps (a) to (g). (9) is decided: both apply. Cells and coolant are the energy of a Forged, and without them it goes on standby. Silicon parts are its upkeep, and without them it wears out twice as fast and loses its extra output, but keeps working. Rules in DESIGN_GUIDE §3.2-v2 n, storage in SCHEMA §120, code in DAT §14.98, screens in DESIGN_SYSTEM_APP §14.117, manual in MANUAL_PLAN §10.98, figures in BALANCE_LOG Round 39: the second colony moves by −0.25 to +2 days. The workshop works continuously, to the inhabitant, and its panel names the crew that works best (DAT §14.98). Left out on purpose: the news (O1.69), and the speed of military districts and foundries, read from the team since O5.24. Not done: the full browser campaign, the played proof after merging, a played career.

<a id="O2-40"></a>
- [~] O2.40 · Every speciality does what its card says. GAME_BOOK §12, DESIGN_GUIDE §§6, 11.4. Owner decision, 2026-07-12: two characters of one type and rarity have different statistics. Measured on 2026-12-25: `shared/src/pods.ts` draws six statistics, the reveal and the crew list show them, and only the pilot’s settler risk is read (`server/src/sim/handlers.ts:1101`). The bonuses of engineer, merchant, diplomat, soldier and scientist do nothing. Roles already act by post and rarity, and a statistic must not pay the same effect twice: discount of a scientist (`server/src/services/planets.ts:806-820`), role privileges (`shared/src/diplomacy.ts:42-66`), specialists of tactics (`shared/src/fleetVolley.ts:77-97`). The −10 % per tier of an engineer on building time (DESIGN_GUIDE §6) is not applied either. Give each of the five one effect where its holder is posted, `[TUNE]`: construction time, house fee or barter terms, hails, ground or battery fire, study cost. The privileges of a government stay constants (DESIGN_GUIDE §4.1). An effect that does not exist yet is not shown as a bonus. One test per speciality through the ordinary order, Codex, balance round. Served: one rule table, `shared/src/speciality.ts`, read by the server and by the card. The percentage drawn is the percentage applied, and the best holder at a post counts alone. Engineer: building time. Scientist: study cost, in place of the former 5 % per tier. Diplomat: more hails per 24 h. Merchant: house fee paid aboard a docked ship, house fee collected by the governed world. Soldier: battery fire of their ship, ground fire of the governed world. A Forged on standby gives nothing. Pilot: a sixth of the draw comes off the risk of the crossing (DESIGN_GUIDE §3.2, BALANCE_LOG Round 48), and the card gives the points removed. At work on a world means governing it, or serving aboard a ship of its owner docked there. An office where the statistic does nothing says so. → DG §§4.2, 5, 6, 11.2, 11.4; DIPLOMACY; SCHEMA §119; DAT §14.97; DESIGN_SYSTEM_APP §14.116; MANUAL_PLAN §10.97; BALANCE_LOG Round 38. Proofs: speciality.test (shared), specialityRound.test, speciality.test (integration, two clocks), specialityLabels.test, specialities.spec, specialities.play.

<a id="O2-41"></a>
- [~] O2.41 · Discover an accessory before making it. GEAR_CATALOG §4, GAME_BOOK §18. Owner decision, 2026-12-25: each world draws the accessories it can learn, a study unlocks one, the host building still makes it, a bought item mounts anywhere without study. The colonizer, the metamorphic hull and the harvest rig are never masked. Parts already made stay valid. Existing worlds draw at the migration and keep what they already make. Write the draw and the cost of a study first, measure that every accessory exists somewhere in a galaxy of 100 players. Migration, tests, Codex, played proof. Served: 44 accessories drawn by each world on the technology tree of the buildings, a study worth two copies [TUNE], an accessory absent from the DNA of a world whose host cannot reach the level it asks for (studies already paid stay, BALANCE_LOG Round 45), migration 124, the site that makes an accessory and Technology DNA both open the same review, Codex in both languages (GEAR_CATALOG §4.2, DAT §14.112, BALANCE_LOG Round 45). Left: the full browser campaign.

<a id="O2-42"></a>
- [~] O2.42 · A deep scan is a dated picture. GEAR_CATALOG §3, DESIGN_GUIDE §9.2. Accepted by the owner on 2026-07-22 as a picture that ages and never reaches the fourth step. Measured: `server/src/services/conversions.ts:206-213` stores the step only and `world.ts:348-368` applies it to live data, so an old scan keeps showing the present state. Store what was visible at that time, show its date and age, never later changes. Live sight wins when it exists. Scans already made keep their date and are filled at the next pulse. Migration, direct request test, both languages, played proof. Code and targeted proofs done: migration 114 `player_body_intel.picture`; the pulse keeps the step 3 reading with its instant; `GET /bodies/:id/intel` returns live sight first and fills only the steps it does not reach from that picture, marked `scan.takenAt` / `scan.from`; a scan made before the migration keeps its date and has no picture until the next pulse; port notices read live sight only. Chart note and Player Codex in both languages. Proved by `scanPicture.test.ts` (shared, and database at TIME_SCALE 1 and 3600), `ScanStamp.test.tsx`, `scan.spec.ts` and the played proof `scan.play.ts` at three sizes in both languages. No full suite or full browser campaign; remaining before `[x]`: full campaign and deployment.

<a id="O2-43"></a>
- [~] O2.43 · A Crusader leaves with its whole orbit. GAME_BOOK §14, FLIGHT §14. Owner decision, 2026-07-21: everything hovering with the Crusader moves with it. Today only the hulls ordered into escort follow. Decided: every own hull hovering at the Crusader joins its escort by default and a visible control keeps one behind. The departure review names those who follow and those who stay, with the fuel of each. Unit test, database test, played proof. Delivered: the server settles the company under the departure locks (`orbitCompany.ts`), `GET /ships/:id/company` lists it, both departure reviews name who follows and who stays with the fuel of each, and Keep behind holds one hull for one departure. Proved by `orbitCompany.test.ts` (database, TIME_SCALE 1 and 3600), `company.test.ts`, `OrbitCompany.test.tsx` and the played proof `company.play.ts`. No migration. Remaining before `[x]`: full campaign. An expedition that has not taken its founding supplies (O2.37) stays, with the reason, unless ordered into escort.

<a id="O2-44"></a>
- [~] O2.44 · Final gear table for the owner. GEAR_CATALOG. Promised on 2026-07-22 for after the balance round, no delivery found. One table of every accessory and upgrade with its effect, slot, host, price, time and rank, generated from the shared constants. Delivered: GEAR_TABLE, written by `shared/src/balance/gearTable.ts` from the functions and constants the game applies, and refused by its unit test when out of date. The full campaign remains.

<a id="O2-45"></a>
- [~] O2.45 · Gyro stabilizers. GEAR_CATALOG §1, DIPLOMACY §5, DESIGN_GUIDE §8.6. A passive accessory from the shipyard, general slot. Landing wear −50 %, enhanced −75 %. The civic waiver and the personal craft are unchanged. 3D model and its image, both languages, table, Codex, balance round 36, unit and database tests.

<a id="O2-46"></a>
- [~] O2.46 · What a Crusader can build. GAME_BOOK §14, DESIGN_GUIDE §8.1. Owner decision, 2026-07-21: a Crusader makes everything aboard. Probes, printed plans and ground vehicles follow the decision. Shipboard stores, berths, storage and the daily limit of probes apply as on a world. **The two other refusals are confirmed by the owner, 2026-12-25**: no other Crusader, no colonizer. Served: the workshops print every building plan, build the fifteen variants of ground vehicles and the three levels of probes, all paid from the shipboard stores. One pad gives five probes per rolling game day, the three warehouses give 54 / 36 / 18 vehicle places in S / M / L, and a docked hold carries vehicles out and back. A direct request for a colonizer or another Crusader is still refused. Migration 121, SCHEMA §121, DAT §14.100, DESIGN_SYSTEM_APP §14.118, MANUAL_PLAN §10.99, BALANCE_LOG Round 40. Proofs: `crusaderIndustry.test.ts` (TIME_SCALE 1 and 3600), `CarrierOperations.test.tsx`, `crusaderBuild.spec.ts`, `crusaderBuild.play.ts`. Not done: the full browser campaign, the played proof after merging, the rollback of the migration and a simulated balance round.

<a id="O2-47"></a>
- [ ] O2.47 · A world on the line is a stop. FLIGHT §29, GAME_BOOK §§6, 7, DESIGN_GUIDE §9.1, DIPLOMACY §4. Owner decision, 2026-12-25. A leg that passes within 1 pc of a world stops there for one day at least, even if the world was unknown. It appears when the ship sees it. Automatic trades and events apply. The world may ask a toll, paid if possible, otherwise the mission waits for the player. Decided: every hull but the personal ship, one stop per world and per leg, nothing in the review or in a direct request reveals an unknown world, the way back is always free. Rejected: an invisible delay at departure, which would betray the unknown world. After O3.8. Frequency measured, the radius stays at 1 pc (BALANCE_LOG Round 32). The geometry exists and is tested (`balance/worldsOnLine.ts`), no trip uses it yet. Measure the settlers lost before serving. Migration, unit, database and direct request tests, Codex, played proof in both languages.

<a id="O2-48"></a>
- [~] O2.48 · The population has trades. DESIGN_GUIDE §4.4. Owner decision, 2026-12-25: civilians, engineers, medics, officials and soldiers. Round 50, migration 133 and the Population desk implemented. Database tests at both clocks and the browser path are green. Left: a class followed in the browser until its trade gives its gain, and the full campaign. After O2.39, which changes the same counters. A trade is a bonus and never stops an existing building. Balance round on the bonuses and on the training time, migration that makes everybody a civilian, unit and database tests, one reading on the planet screen, Codex, played proof.

<a id="O2-49"></a>
- [~] O2.49 · Each star has its own secret threshold. DESIGN_GUIDE §2.1, GAME_BOOK §22. Owner decision, 2026-12-25. With 5 % for all, a captain who adds up what was harvested knows the initial stock at the first flare, then the exact end. Draw 1 to 20 % per star behind the secret of the luck draw, at creation and once for the existing stars. An existing star that already flares keeps flaring. A telescope says "unstable", without a figure. Direct request tests: neither the threshold nor a stock leaves the server. Measure the time left: 1 % of the smallest star is 25,000 u, 208 days for one harvester and two days for a hundred. Measure also the wear of a star that flares for a long time. Migration, unit and database tests, Codex, played proof. Delivered: migration 118 (`bodies.star_flare_fraction`, one `star_threshold` event per older star), draw `HMAC(LUCK_PEPPER, 'star-flare:' + star seed)` uniform 1–20 %, a star already flaring keeps 5 %, label "unstable", Codex EN and FR, measures in BALANCE_LOG Round 37. DAT §14.95, SCHEMA §118, MANUAL_PLAN §10.96. Proofs: starThreshold.test (integration, two clocks), starFlareRound.test, starThreshold.spec, starThreshold.play. The full browser campaign remains.

<a id="O2-50"></a>
- [~] O2.50 · Probe cradle and beacon transponder. GEAR_CATALOG §1 describes both. A cradle carries finished probes and launches them from a stopped ship. A transponder shows a ship to the friends of its captain, and grants no right to land. Two deliveries: the transponder first, then the cradle. The transponder is off when it is fitted, and its captain turns it on and off. The cradle follows O2.46, which opens the launch of probes aboard. Migration if the state of a transponder is stored, direct request tests on who sees the ship, 3D models, Codex, balance round, played proof. **Transponder delivered** (DAT §14.135, migration 132, Round 49): rule, switch, chart marks, Codex, the two portraits, unit tests, integration at ×1 and ×3600, `transponder.spec.ts` in the browser. **Cradle delivered** (DAT §14.139, migration 135, Round 52): study, both grades, loading, unloading, chart launch, portraits, Codex, integration at ×1 and ×3600, `probeCradle.spec.ts` in the browser at 1440 px. **Remains**: the cradle looked at in French and on a phone, and the full campaign.
<a id="O2-52"></a>
- [ ] O2.52 · A trip burns its fuel along the way. DESIGN_GUIDE §6.0, FLIGHT §§10, 12 and 20. Owner feedback, 2026-12-27. Observed in the code: the departure writes the tank already lowered by the whole trip (`remaining` in `fleetTravel.ts`), so the gauge falls at the launch. Now the gauge falls with the distance, for every craft and every kind of trip: alone, in formation, pursuit, rescue, carried craft, gate crossing, new course in flight. The launch still checks that the tank covers the trip. To check with it: the food, water, air and cells of the people aboard, and every other consumable of a trip. Proofs: units (tank at any moment, arrival equal to today's figure), integration at ×1 and ×3600 (trip cut, new course, wreck and salvage with what was left, trip already under way at the migration), played proof with the gauge read three times during a flight.

<a id="O2-37"></a>
- [~] O2.37 · Berths for new hulls and supplies of a founding expedition. GAME_BOOK §§9, 14, 19, DESIGN_GUIDE §§3.2, 4.2, 12, FLIGHT §5, DAT §14.88, DESIGN_SYSTEM_APP §14.104, MANUAL_PLAN §10.87, SCHEMA §108. A hull leaves the yard or a vault only into a free berth of an eligible port. Without one, a new hull goes to a private place, or the order is refused before payment. A carrier, a small combat hull and the first departure of a civil M keep their exceptions. The founding supplies, 12 T of food, 12 T of water and 8 T of oxygen for a group of humans (O6.49), each people taking its own goods (O2.39), are taken from the departure world with the order, travel with the settlers and are lost with them. Nothing is created on arrival. The course review shows the debit and what is missing. A colony names its next berth upgrade. Proofs: `founding.test.ts`, `yardExits.test.ts`, `foundingSupplies.test.ts`, `berths-supplies.spec.ts`, played `voyage.play.ts` and `evacuation.play.ts`. Time to the second colony in BALANCE_LOG Round 33. The course review and the confirmation of the establishment name the governors that the founding will appoint for good (GAME_BOOK §11, FLIGHT §7, DESIGN_SYSTEM_APP §14.104; `FoundingGovernors.test.tsx`, `governance.test.ts`, `colonization.test.ts`, `colonization.spec.ts`). Remaining: the full browser campaign.

<a id="O3-5"></a>
- [~] O3.5 · Allied vaults follow the opt-in of each warehouse. DIPLOMACY §4, DESIGN_GUIDE §6, VEHICLE_FREIGHT. A guest docked at an allied world stores its hull from the ship panel when an active warehouse open to guests has a free private place of its size. The world card lists the sizes that still have a place. Ground freight already read the opt-in of the chosen room since b5900b9. Proofs: `alliedVaults.test.ts`, `AlliedVault.test.tsx`, `berths-supplies.spec.ts`, played `alliedVault.play.ts`. Remaining: the full browser campaign.

<a id="O6-48"></a>
- [~] O6.48 · A register of background missions. Owner request, 2026-12-25, after an out-of-memory stop. `docs/MISSIONS.md` is written, committed and pushed before each launch or resumption, and names the run, its script, its folder and its units. A finished mission leaves the register. In use; closed after the first full recovery made from it.

<a id="O6-47"></a>
- [x] O6.47 · One coherent design state. `docs/OWNER_DIRECTIVES.md` lists every request, rule and accepted proposal of the owner by date. `docs/DESIGN_STATE.md` gives, by subject, the decision in force, its date, its chapter and its state. When two entries disagree, the most recent one wins, and a recent agent entry that reverses an owner decision is listed for the owner. The decisions never put into the game became units here.

<a id="O6-73"></a>
- [~] O6.73 · A mass loss of hulls costs each cell once, and five browser tests pass again. DAT §14.100, FLIGHT §14. A nova or any grouped loss settles the stopped hulls of a cell once, after the last loss, with the same debris, wear and reports. The lock test chooses its identifiers. `game-flow` and `trip-sight` pass, and the ship console leaves the chart again while the captain aims. Proofs: `groupedLosses.test.ts`, `hullLockOrder.test.ts`, `game-flow.spec.ts`, `trip-sight.spec.ts`. The full campaigns remain to be run. DESIGN_SYSTEM_APP §14.96, JOURNAL 2026-12-26 O6.73.

<a id="O6-71"></a>
- [~] O6.71 · Five defects of the inconsistency register: a capsule order carries the price read; a finished removal, the loss of a hull and a nova lock the hulls in identifier order; a refusal writes its date like the rest of the bridge; each ground unit has one English name; the French sweep leaves hull codes out. GAME_BOOK §13, FLIGHT §14, DAT §14.100, DESIGN_SYSTEM_APP §5, MANUAL_PLAN §5. JOURNAL 2026-12-26 O6.71.

<a id="O6-72"></a>
- [~] O6.72 · Second round of register corrections: end dates of the meals of the Vess and parts of the Forged, team of the military district and foundry, picture of a blueprint, silicon reserve at the Bourse, overhauls in the workshop of the Forged, tests with several starting worlds, singular of crew counts, supplies really taken by a single ship and named for a Crusader escort, integration tests refused without `DATABASE_URL`, level names of the technology chart, English words of the propulsion console. DAT §14.27/§14.88/§14.98, DESIGN_SYSTEM_APP, MANUAL_PLAN. Implemented with its targeted proofs; left: the full campaigns. JOURNAL 2026-12-26 O6.72.

<a id="O6-74"></a>
- [~] O6.74 · One order of locks on the whole server. DAT §§14.100, 14.134, 14.140. Worlds and stars by identifier, then hulls by identifier. The table of the paths, before and after, is in DAT §14.100. Done on 2026-12-26: eight pairs of real paths, orders, events and a supernova, reproduced as `40P01` on the previous code, then green; one helper, `lockGround`, with five tries and an existing refusal; one ordered hull lock in the accounts of a world; an event waits 100 ms at most, then the batch is cut before it; a guard on every integration test. Done on 2026-12-26, second part (DAT §14.140): an order stopped by the database runs again, three tries, on every surface, then answers an existing sentence or, for diplomacy and registration, a new one, with 409; the row of a battle is taken after the hulls by every order. Left: the order of the locks in the sales, bids and manual offers of the Exchange; a declaration of war that sends the garrison of a former host back (`refreshAllyUnits`), which locks that world after the hulls of the order; the full browser campaign.

<a id="O6-77"></a>
- [x] O6.77 · Four of each, 20 $ a week for images and voices, and every open way in use. Owner requests, 2026-12-26. CLAUDE_PROJECT.md, DAT §§14.75, 14.105. `LIMITS.agents.claude` is 4. The limit of `scripts/media-gen.mjs` covers seven days in a row. `scripts/ventilation.mjs` shows what is left of that credit and lists the free places way by way, to fill or to justify. No tool advises a maximum duration any more. Proof on 2026-12-26: `tests/ventilation/` 36, `tests/media-gen/` 30, `tests/mission/` 26 and `tests/dashboard/` 19, all green, and one real reading with 5.42 $ of 20 $ over seven days.

<a id="O6-78"></a>
- [x] O6.78 · Make a whole series of voices from a table. Serves O1.79. DAT §14.130, AUDIO_PLAN §11. `scripts/voice-batch.mjs` reads a versioned table, says the cost before any call, stays under the limit of seven days, resumes without paying a line twice, and keeps the originals apart. A second step applies the effects of each people from the originals and costs nothing. Written on 2026-12-26: `tests/voice-batch/` 21 and `tests/media-gen/` 32, all green, against a local stand-in and the real ffmpeg. The cost of a voice now counts its instructions. Proved on the real service the same day: 28 trial lines of O1.79, then the whole series launched after the owner listened to them. The service closes on 6 January 2027.

<a id="O6-79"></a>
- [x] O6.79 · Corrections of the spending tools. DAT §§14.75, 14.130. The review of 2026-12-26 found no defect in the limit, the count of the calls or the originals. (1) `scripts/ventilation.mjs` offered the API credit for images and voices even with the plan of Codex open or renewed, which happens on 31 December. (2) `scripts/voice-batch.mjs` names the paid sound that a killed run can leave behind, so that it is not paid twice. (3) Owner rule of 2026-12-26, 18:38: `scripts/ventilation.mjs` also orders a launch by the Claude API when the four Claude places are taken or DeepSeek is at its limit. DeepSeek then stays closed for one hour after a refusal, no longer ten minutes. Proof on 2026-12-26, after integration: `tests/ventilation/` 45, `tests/voice-batch/` 22, `tests/media-gen/` 32, `tests/mission/` 26 and `tests/dashboard/` 19, all green, and one real reading.

<a id="O6-80"></a>
- [x] O6.80 · The choice of the models, reviewed and repaired by Codex. Owner request, 2026-12-26. CLAUDE_PROJECT.md « Deux agents, deux forfaits », OWNER_DIRECTIVES, DAT §14.75. Codex CLI, Astra 6.3, medium effort, on the OpenAI API. It compares each owner request with the rule written for it, with `scripts/ventilation.mjs` and with the missions really launched. It removes contradictions, additions that the owner did not ask for and reasons to wait, then corrects the rules, the script and its tests. Proof: a report line by line, the tests, and one real reading.

<a id="O6-81"></a>
- [x] O6.81 · A filter for the robotic voice of the Forged. Serves O1.79. DAT §14.130. `finish` of `scripts/voice-batch.mjs` accepts `afftfilt`, with a closed grammar for its expressions. Proof: a test that accepts the two real settings and one that refuses each expression outside the grammar.

<a id="O6-87"></a>
- [x] O6.87 · An OpenCode mission says how it ended. Question of the owner, 2026-12-26: why are some agents « Arrêté »? DAT §§14.74, 14.87. Measured that day: three OpenCode missions read « Arrêté » and none had failed; two had succeeded, one had never started. The launcher leaves no outcome, so the page falls back on the register until somebody writes « livré ». The launcher writes the start, the end and the outcome in the mission folder. The page reads « Livré, à intégrer » after a success, « Arrêté » with its cause after a failure, a limit or a cut, and « Prête » for a mission of the register that never started. Same count of the places in `ventilation.mjs`. The help of O6.85 explains these words. Proof: tests of each ending with a stand-in, then the real page. Proof on 2026-12-26: `tests/opencode-sandbox/` 6 and 74 checks outside the sandbox, `tests/dashboard/` 28, page viewed.

<a id="O6-86"></a>
- [x] O6.86 · The Claude API follows its real month and a weekly limit. Owner request, 2026-12-26, 21:39. CLAUDE_PROJECT.md, DAT §14.75. 100 $ from the 7th to the next 7th, 20 $ over seven rolling days. The reading counted from the 1st and had no weekly limit. The reading, the dashboard and its help show both, close the way at the first one reached and say when it opens again. Proof: tests around the 7th and at the exact limit, then the real reading. Proof on 2026-12-26: `tests/ventilation/` 58; the real reading says 53.86 $ of 20 over seven days, way closed, back on 3 January at the earliest.

<a id="O6-85"></a>
- [x] O6.85 · The rules of the missions, one button away on the dashboard. Owner request, 2026-12-26, 21:45. DAT §14.87. A help button opens a full summary in plain French: who does what, order of the models, thresholds, places, purses, launch, resumption, register. The numbers come from the constants of the tools, so the page cannot say another rule than the one applied. Each way also says if it is open now. Keyboard, computer and phone. Proof: tests of the content and of the numbers, then the page viewed by mouse and keyboard. Proof on 2026-12-26: `tests/dashboard/` 28, browser included; page read at 1366 and 390 px, opened and closed with the keyboard.

<a id="O6-84"></a>
- [x] O6.84 · One purse for everything paid to OpenAI. Owner request, 2026-12-26, 21:31. CLAUDE_PROJECT.md, DAT §§14.75, 14.87, 14.105. Images, voices and Codex agents share 35 $ until 6 January 2027, then 100 $ from each 6th to the next. The reading and the dashboard show what is left and open or close the way of the Codex agents; the image and voice tool refuses what would pass the purse. Above 85 % of the Codex plan used, its agents go through OpenCode on this purse (owner, 21:40), and the launcher accepts their model. The end of the period does not depend on the time zone of the machine. Proof: tests of the periods, of the sum and of the refusals, then the page viewed. Proof on 2026-12-26: `tests/openai-purse/` 7, ventilation 57, media-gen 34, voice-batch 25, codex-credit 10, mission 28, sandbox green; the real reading says 0.08 $ of 35. Known limit: a Codex agent is counted only after it has spent.

<a id="O6-83"></a>
- [~] O6.83 · The whole browser campaign in one command. DAT §14.131. Measured on 2026-12-26: about forty units wait only, or almost only, for the full browser campaign, and no tool plays it. 95 technical files and 163 played files; most played files do not say which career and clock they need. A table gives the preparation of each played file, a command plays everything and resumes after a cut. Proof: unit tests of the table and of the resumption, then a real start on a few files of each kind, then the campaign itself. Written on 2026-12-26: 21 unit tests. All 163 played files have their preparation; 36 clocks are chosen and wait for a passed run. The campaign runs. Left: its end and its failures. Decided on 2026-12-26: a clock no document gives is chosen from what the journey waits for; its line says so, and a passed run proves it. Trial on 2026-12-26: 7 runs out of 7. On 2026-12-27, the first 30 played runs give 5 failures, mostly journeys written before the screen changed. One mission reads all the played journeys against the present screens instead of finding them one run at a time. It changed seven of them, tabs of the ship and words that moved; each still waits for a passed run. Sixteen files open the local registry or its custody desk, or start after one that does (`landfall`, `manual`, `registry`, `registerHistory`, `pickup`, `hibernate`, `reserves`, `table`, `repeatExport`, `storage`, `custodyAge`, `reserveVisit`, `fleetWatch`, `redock`, `worldIndex`, `worldRegulator`). They need a database on port 55432, which the guard of the registry requires; the campaign leaves them blocked and they are played last, on a throwaway database that holds this port in its own network. The guard does not change. Found on 2026-12-27: `pnpm test:config` is red. Thirty-eight gestures in thirteen journeys and one helper are not those of a player (`selectOption`, `fill`, `check`, `focus`, `scrollIntoViewIfNeeded`, `request`). They are replaced by mouse and keyboard once O1.88 has published its journeys, and the check runs before each publication that touches a journey. Five careers join the same mission. `conquest council` starts with a seat already taken, no rare engineer to compare and no lithium: three journeys fail on it. `salvage` and `flight` leave too little light steel: the careers produce more, the refusals stay. `gate lost` needs a world whose workshop reaches level 2; the cap of the tech DNA is the rule and stays. `civil` staffs its terraformer before the cycle, since a work lasts 24 h divided by its service (DESIGN_GUIDE §3.4.1).

<a id="O6-82"></a>
- [x] O6.82 · The API credit of Codex on the dashboard. Owner request, 2026-12-26. DAT §14.87. The page shows the images and voices on their 20 $ of seven days, and what Codex CLI spends on the OpenAI API: the last seven days, the month, and the cost of each mission. Proof: tests of the count and of the page, on a computer and on a phone.

<a id="O6-87"></a>
- [x] O6.87 · A version to play on the local network. Owner request, 2026-12-26. README. The client, the API and the worker run in development mode from their own copy of the published branch, with their own database that keeps the games. The client answers on the local network, the API and the database only on the machine. A follower reads the branch, takes each publication, applies the new migrations after a copy of the database, and restarts what must be. A publication that fails to start is said and does not delete a game. DAT §14.137. `game/scripts/live.sh`, clock at ×60. Proofs on 2026-12-26: page opened at the network address and account created in a browser; on a separate copy, a publication with a migration taken, one that breaks the API refused with code and database back, one with documents only taken without a stop, a killed service started again. Remains: the feedback of the owner, and a scripted test of the follower, played by hand so far. Proof on 2026-12-26: `tests/opencode-sandbox/` 6 and 74 checks outside the sandbox, `tests/dashboard/` 28, page viewed.

<a id="O6-76"></a>
- [x] O6.76 · Six Claude missions at most (four since O6.77), and the whole conversation read again after a crash. Owner requests, 2026-12-26. CLAUDE_PROJECT.md, DAT §14.75. The two rules are written and sent to the coordinator. `LIMITS.agents.claude` is 6 in `scripts/ventilation.mjs`, which every tool reads. Proof on 2026-12-26: `tests/ventilation/` 28, `tests/mission/` 26 and `tests/dashboard/` 19, all green; the real reading says « claude 5 sur 6 ».

<a id="O6-75"></a>
- [x] O6.75 · Images and voices on the OpenAI API credit. Owner request, 2026-12-26. CLAUDE_PROJECT.md, DAT §14.105. 20 $ at most in all, for audiovisual generation only, so that this work does not wait for the plan of Codex (31 December, 08:48). `scripts/media-gen.mjs` calls the image and speech service directly: an agent of Codex would spend the same credit on its own reasoning. It counts the cost of each call and refuses what could pass the limit. The key is outside the repository. Sound effects and music are not offered by this service: they wait for the plan. Proof on 2026-12-26: `tests/media-gen/` 26 of 26; three real calls, one sky, one portrait with a reference and one voice, 0.0965 $ (JOURNAL).

<a id="O6-70"></a>
- [x] O6.70 · Haiku only when Gemini is spent. Owner request, 2026-12-26. DAT §14.75. `scripts/ventilation.mjs` reads the quota of the day (500 requests, renewed at 09:00) from the logs of the missions: open, Haiku is not proposed; spent, it says so with the time of renewal and proposes Haiku. One Gemini mission at a time stays: alone, it already meets the 250,000 tokens a minute. Proof: `tests/ventilation/`, and one real reading.
<a id="O6-69"></a>
- [x] O6.69 · The API credit starts as soon as the plan is tight. Owner report, 2026-12-26. DAT §14.75. `scripts/ventilation.mjs` answered « AUCUN DÉPART » because four deliveries waited, which also closed the API credit and the free models, and it called Haiku a mere fallback. The deliveries now hold back only the missions that write new code. When the plan is tight, the tool says to launch through the API now and how many places are free. Proof: `tests/ventilation/`, and one real reading.
<a id="O6-68"></a>
- [x] O6.68 · Qwen 3.8 27B in place of Qwen 3.6 35B on the owner's server. Owner proposal, 2026-12-26. DAT §14.74. Both do the tasks of O6.53. If 3.8 is at least as right within ten minutes, it replaces 3.6 in `scripts/opencode-sandbox` and CLAUDE_PROJECT.md, with its uses fixed on the result. Decided on 2026-12-26: 3.6 stays. With its default reasoning, then with reduced reasoning, 3.8 is slower and finishes fewer tasks. Proof: JOURNAL O6.68 and `tests/opencode-sandbox/test-sandbox`.
<a id="O6-67"></a>
- [x] O6.67 · Gemini 3.5 Flash Lite takes every task meant for Haiku. Owner request, 2026-12-26. DAT §14.75. Haiku stays only for a refusal of Gemini, its daily quota or a use closed to it (long document, confinement script). `scripts/ventilation.mjs` names Gemini first and says when it stands idle. Proof: `tests/ventilation/`.
<a id="O6-66"></a>
- [x] O6.66 · Free Nemotron models through OpenRouter in OpenCode. Owner request, 2026-12-26. DAT §14.74. OpenRouter has no 3.5 Ultra, and the free Nemotron 3 Ultra answers 404. Nemotron 3.5 Super VL is configured and works. The terms of the free model forbid production use and confidential content, so it never receives the project. The settings stay in OpenCode, for other uses of the owner, and the launcher of this project refuses the model. The other free services are listed in the journal. GLM 5.3 through OpenRouter, whose terms fit, was refused at every try of the day (429): not kept. CLAUDE_PROJECT.md leaves OpenRouter out of this project (O6.80). Proof: JOURNAL O6.66.
<a id="O6-65"></a>
- [x] O6.65 · The dashboard lists only missions, and a finished one reads as delivered. Found on the real page, 2026-12-26. DAT §14.87. Any word between backticks in the register became a mission, such as a file name in a description. A mission that had succeeded stood in red under « Arrêté » until its row was rewritten by hand. Proof: `tests/dashboard/`, and the real page.
<a id="O6-64"></a>
- [x] O6.64 · A DeepSeek mission refused by its free limit fails, then resumes. Found by the game session, 2026-12-26. DAT §14.74. `scripts/opencode-sandbox` ended with code 0 when DeepSeek answered « Free usage limit reached » and returned nothing: a refused mission looked finished. It now resumes, then fails. Proof: `tests/opencode-sandbox/test-sandbox`, and one real refusal on 2026-12-26 (JOURNAL).
<a id="O6-63"></a>
- [x] O6.63 · The load of the processor forbids no start. Owner correction, 2026-12-26. DAT §14.75. `scripts/ventilation.mjs` refused every start above twice the number of cores, and test campaigns above that number. Only the free memory refuses now. Proof: `tests/ventilation/`.
<a id="O6-62"></a>
- [x] O6.62 · A mission cut by a plan limit resumes by itself, and its coordinator knows. Owner agreement, 2026-12-26. DAT §14.94. On 2026-12-25 the five-hour limit cut four missions around 21:10. The plan reopened at 23:50 and nothing restarted before a person asked. The dashboard also shows as stopped, and does not count, an OpenCode mission whose launcher waits for its quota (found by the game session at 00:17). Proof: `tests/mission/` with a false `claude` that reaches its limit then succeeds, the dashboard tests, and one real mission. Proved on 2026-12-26: four missions cut at 12:40 resumed by themselves between 15:01 and 15:04 (JOURNAL).
<a id="O6-61"></a>
- [x] O6.61 · The dashboard names the right tool and says why a mission stopped. Owner request, 2026-12-26. DAT §14.87. The tool and the model of a mission without a process were guessed from its folder name too, so `codex-chapters`, run by Sonnet, stood under Codex. They come from the « Run » column alone. A mission cut by the limit of its plan showed only « Sans activité », while the register still said it was running. The page now says « Arrêté » and names the limit read at the end of `run.log`. Proof: `tests/dashboard/`, and the real page.
<a id="O6-59"></a>
- [x] O6.59 · NVIDIA NIM in OpenCode: tried, not kept. Owner decision, 2026-12-25. CLAUDE_PROJECT.md. The provider is not used, not even to search the code. The terms of the free trial allow testing and evaluation, not production, and let NVIDIA reuse what is sent. The models tried bring little over Gemini. Provider and key are removed from the OpenCode settings. Measurements: JOURNAL O6.59.
- [x] O6.60 · A finished sub-agent leaves the running agents of the dashboard. Owner request, 2026-12-25. DAT §14.87. A sub-agent that has handed its report back stayed "En cours" for up to thirty minutes and held a Claude place. Its transcript ends with the hand-back tool and its result, not with a closed answer. The same held for a workflow agent that returns a structured report, and for an agent cut by the plan limit or by the closing of Claude Code: these last two now read as stopped. Proof: a unit test on both endings, and the real page.

<a id="O6-58"></a>
- [x] O6.58 · Gemini in OpenCode, one mission at a time. Owner request, 2026-12-25. CLAUDE_PROJECT.md, DAT §14.74, §14.75 and §14.87. List the models that the key of the owner opens, configure them in OpenCode, prove that one works through the sandbox, then add one place for Gemini. The key lives in the user's OpenCode settings, never in the repository. Its uses are decided on the tasks of O6.53: 3.5 Flash Lite for daily work, 4 Hydrogen in reserve. The script resumes a mission stopped by the quota per minute. Proof: `tests/opencode-sandbox/test-sandbox`, `tests/ventilation/`, `tests/dashboard/`, and real tasks through the sandbox.

<a id="O6-57"></a>
- [x] O6.57 · Free places and plans on the dashboard, and more work for DeepSeek. Owner request, 2026-12-25. DAT §14.75 and §14.87, CLAUDE_PROJECT.md. The page shows for each tool the agents that run, the places left and the state of its plan: the five hours and the week of Claude, the week of Codex, the API credit of the month and the free limit of DeepSeek, each with its time of renewal when it is known. A reading that failed is said, never estimated. DeepSeek becomes the first choice for every bounded task it may take, one at a time like Qwen, and the script says when it is idle. Proof: `tests/dashboard/`, `tests/ventilation/`, twenty-nine checks, the real page in a browser, and a measure of the free limit of DeepSeek (JOURNAL O6.57).

<a id="O6-56"></a>
- [x] O6.56 · A web dashboard of the delegated agents. Owner request, 2026-12-25. DAT §14.87, CLAUDE_PROJECT.md. One page lists every delegated agent under Claude, Codex or OpenCode, with its way of payment (plan, API credit or free), its model, its units, its state, its duration and its last activity. It starts with each agent through `scripts/mission` or `scripts/opencode-sandbox`, unless it already runs. It opens on the local network, for a phone. A mission removed from the register stays only in the IndexedDB of the browser, with its outcome. It never acts on a mission and never shows the text given to an agent. Proof: `tests/dashboard/`, eleven checks on the readings, the launcher and the page in a browser, and one real reading through the address of the local network.

<a id="O6-55"></a>
- [x] O6.55 · What to launch and where, said by a script. Owner agreement, 2026-12-25. CLAUDE_PROJECT.md, DAT §14.75. Cost first, speed second. `scripts/ventilation.mjs` reads the Claude plan, the Codex plan, the month of API credit, the load of the machine and the register of missions. It says which way to use, whether a long mission may start, and what is forbidden now. It never guesses a reading it could not take. It launches nothing. The register keeps one line per finished mission: model, way, cost, outcome. Proof: `tests/ventilation/test-ventilation.mjs` on the decision, and one real reading.

<a id="O6-53"></a>
- [x] O6.53 · Uses of the OpenCode models, decided on tests. Owner request, 2026-12-25. CLAUDE_PROJECT.md, DAT §14.74. The same tasks, taken from this repository and checked by a script, are given to Sonnet 5.6, Haiku 5.5, DeepSeek Flash v4.1 and Qwen 3.6 through the sandbox. Measure the correctness, the time, the cost and the load on the machine. Then write for the main agent which model takes which task, what replaces it when its limit is reached and how many run at once. The sandbox accepts Haiku. Results and limits of the test: JOURNAL O6.53. Proof: `tests/opencode-sandbox/test-sandbox`, seventeen checks.

<a id="O6-54"></a>
- [~] O6.54 · The clock of production: six real hours for a game day. DESIGN_GUIDE §1, OVERHAUL §O6.34. Owner decision, 2026-12-25: ×4. The configuration, `game/.env.example`, `runStaging` and `runProd` must carry 4 and refuse another value there. The present default of 1 stays for tests. The wait before the first recruitment becomes 45 game days, about eleven real days (owner, same day). Read every other delay in real time that protects a player (60 days of bond, quotas): each now covers four times more game time. Replay the integration suite at 4, and a balance round on absence: what is lost in a night of 8 real hours. No deployment. Delivered in development: `staging` and `production` run at 4 and refuse another value, `runStaging` and `runProd` set it, the first recruitment waits 45 game days at the running speed, DAT §14.101, BALANCE_LOG Round 42. The custody deposit keeps 45 real days. Left: the full browser campaign, the comment of `game/.env.example`, which the owner edits, and the environments themselves, which do not exist yet.

<a id="O6-52"></a>
- [x] O6.52 · Qwen 3.6 in OpenCode, for the most basic tasks. Owner request, 2026-12-25. CLAUDE_PROJECT.md, DAT §14.74. The model runs on a private server of the owner. Its address and its key live in the user's OpenCode settings, never in the repository. `scripts/opencode-sandbox` accepts it beside the two others. It takes a CSS class, a label, the summary of a document or the search of a dependency, and nothing that asks for a judgement. Proof: `tests/opencode-sandbox/test-sandbox`, sixteen checks, and three real tasks through the sandbox: a CSS class, a search of dependencies and the summary of a document.

<a id="O6-51"></a>
- [x] O6.51 · OpenCode confined to the repository. CLAUDE_PROJECT.md, DAT §14.74. Owner decision, 2026-12-25. `scripts/opencode-sandbox` reads what Git tracks and writes only in the folder of the mission. Proof: `tests/opencode-sandbox/test-sandbox`, thirteen checks with a stand-in for OpenCode.

<a id="O6-50"></a>
- [x] O6.50 · Documents that state only what holds. Owner request, 2026-12-25. Rewrite every document so that it says the rule in force, once, in the present. Remove what is superseded, the reminders of what a rule replaces, the notes about how a sentence changed and the finished delivery notes. Git and the journal keep the history. Keep every chapter number that the code or another document cites, every value and every rule in force. The journal, the changelog and the balance log are chronicles and keep their entries. The method files change only on instruction. A script proves that each cited chapter still exists, and a second reader compares before and after to prove that no rule in force was lost. Delivered on 2026-12-25: 32 documents, about 800 lines fewer. Two second readers, their findings restored. Links and cited chapters checked by script.

<a id="O6-49"></a>
- [~] O6.49 · A second planet inside its window. DESIGN_GUIDE §§5, 12 and 19, DAT §14.88, DESIGN_SYSTEM_APP §14.104, MANUAL_PLAN §10.87, BALANCE_LOG Round 43. The window is 45 to 60 game days: the first recruitment opens on day 45 and no price can come under day 49. Founding load of 12 / 12 / 8 T for humans and the same sixty days for each people, first shipyard at half its former price, Civil M unchanged. On worlds of three peoples, 48 scripted careers of 48 settle, median 52.49 days, two of them after day 60 by less than one day. The course review and the check of a fleet departure name what the departure world would run out of within 14 game days [TUNE], and never forbid the launch. A fleet departure debits the founding supplies of its expeditions once, and its check names the goods and tonnes that each hull takes. Proofs: `founding.test.ts`, `residents.test.ts`, `starterRound.test.ts`, `FoundingSupplies.test.tsx`, `foundingSupplies.test.ts`, `berths-supplies.spec.ts`, played `homeReserve.play.ts`. Remaining: the full browser campaign.

<a id="O6-46"></a>
- [~] O6.46 · Play the development game from a phone on the local network. DAT §14.69, README. `ATG_LAN=1 ./runDev` opens the client to the network and prints its address. Order identifiers no longer need a secure page. A phone shows the desktop layout scaled to its screen, DESIGN_SYSTEM_APP §7. Checked by touch at the network address, portrait and landscape, on the login, chart, colony and market. The other stations still need the owner's feedback.

<a id="O6-45"></a>
- [~] O6.45 · Exchange fees in the balance report. OBSERVATORY §§1, 2, 4.1, 5, BOURSE §2, BALANCE_LOG M8. Each house fee of a trade, premium or exercise is recorded once with the settlement and counted as a commission in M8. M11 and reference prices do not read it. Proof in `bourseFees.test.ts` and `observatory/report.test.ts`. No screen changes. Remaining: the full browser campaign.

<a id="O1-53"></a>
- [~] O1.53 · Codex backfill and help at the station. MANUAL_PLAN §§3, 6, 7, 10.75, DESIGN_SYSTEM_APP §14.93, DAT §14.78. The Buildings chapter explains how to change the recipe of a running building and what the production pause costs. Production and trade controls carry a `?` that opens the matching part. The Codex opened from the Market shows the part of the tab in use. Unit, technical browser and played proofs cover both languages. The Discovery and telescopes chapter and the Governance chapter close MANUAL_PLAN §6, items 6 and 7 (§10.89, DESIGN_SYSTEM_APP §14.105): ? marks stand beside the local telescope, the telescope panel, the knowledge badge, the governance panel and the personal ship. Unit, technical browser (codex-chapters.spec.ts) and played proofs (codexChapters.play.ts) cover both languages. Remains: the full campaign.

<a id="O3-6"></a>
- [~] O3.6 · Played proofs of trade and diplomacy. CLAUDE.md §15, DIPLOMACY §§1, 3, 7, EXCHANGE §7, COMBAT §1, GAME_BOOK §§11, 19, 23. Four journeys start on the home page: `scanSale` (price, debit, receipt, dated copy reopened after the world has changed), `factionHail` (hail through a member world, then the retired banner), `worldSale` (typed name, disclosure, title and seated governor at the buyer, proceeds collected) and `landingClearance` (refusal, clearance, truce at the dock, engagement in the hover band). Each one plays at 1440 × 900 and 1280 × 800 and reads one of its screens in French. `foundingBond` proves in the database that a bound founding world refuses sale and occupation, also after it is settled again. `treatyRequests` sends the refused orders directly to the server. Delivered and reviewed. The full campaign remains.

<a id="O3-7"></a>
- [~] O3.7 · The share exposed on the Exchange is free. BOURSE §§3, 11, SCHEMA §087. Owner decision, 2026-12-24. Delivered: 0 to 100 % per world and resource, 50 % until the owner chooses, vital minimum unchanged, orders in force unmoved, migration 115. Before signing, the screen says what a conqueror can no longer take, and the Codex says it in both languages. Proven by shared, client and server tests at TIME_SCALE 1 and 3600, direct requests, one technical browser spec and a played proof at three sizes in both languages. Plunder round: BALANCE_LOG Round 34. Remaining: full campaign.

<a id="O3-11"></a>
- [~] O3.11 · A carrier reward nobody accepted is no shelter from plunder. BOURSE §§3, 11, BALANCE_LOG Round 34. Measured in O3.7: one trade of 0.1 T allows a carrier reward that locks a whole stock with no bond and no deadline. A conquest leaves it, and the former owner takes it back afterwards. Decided on the precedent of the resting order: an offer that no pilot has accepted returns to the stock before the world changes hands. The shipment stays due without its offer. No separate notice: resting orders have none either. An accepted reward keeps its cover. Delivered: `withdrawOpenRewards` in `server/src/bourse/places.ts`, two conquest tests through the public routes, warning on the share setting and Codex in both languages. No migration. Remaining: full campaign, with `share.play.ts`.

<a id="O3-8"></a>
- [~] O3.8 · Fuel is accepted everywhere. EXCHANGE §§11.1–11.3, 11.5–11.7, GAME_BOOK §13, DESIGN_GUIDE §§11.2, 11.5, SCHEMA §§125, 131, DAT §§14.106, 14.133. Owner decision, 2026-12-25: nobody is stuck for lack of the asked good. Each world sets its rate for each good against the three star-fuels and can refuse none. Fuel itself is sold only as a pair of a market. The game proposes a fair value to the owner who sets a rate, without saying how. One payment function (`server/src/services/fuelPayment.ts`) and one screen part (`client/src/payment/FuelTender.tsx`) serve every surface. Delivered: twelve of the twenty payments of EXCHANGE §11.7, that is pairs, pools, routes, automatic purchases, trade flights, hospitality, sales at a fixed price, scan reports, gate tolls, recruitment pods, the bond of a sale and the fee of a charter; the rates of a world with migration 125 and their tab; the reason of an automatic order that buys nothing; seed, Codex in both languages. Proven by shared, client and server tests, integration at TIME_SCALE 1 and 3600, one technical browser spec and two played proofs (`fuelPayment.play.ts`, `fuelCouncil.play.ts`) at three sizes in both languages. Then the six other payments of the unit: accepted manual offers (7), sealed bids (9), orders, premiums, exercises and haulage pay of the Exchange (11 to 14), with migration 131, DAT §14.133 and DESIGN_SYSTEM_APP §14.132, proven by shared, client and server tests, integration with direct requests at TIME_SCALE 1 and 3600 and the played proof `fuelExchange.play.ts` at three sizes in both languages. Remaining: the full campaign. The balance round of EXCHANGE §11.6 is BALANCE_LOG Round 47. Lines 16 and 17 belong to O2.47 and O3.10.

<a id="O3-12"></a>
- [ ] O3.12 · Nobody sets the price of the goods of another. EXCHANGE §11.7, BALANCE_LOG Round 47. Observed: at a sale, the owner of the port sets the fuel rate and the seller receives the fuel, so a rate of 0.001 buys the goods of a third captain for almost nothing. (1) The fair value applies when the seller does not own the port, at a fixed price and in a sealed sale. (2) The seller and the buyer read which rate applies before they sign. (3) Same task: sales, bids and manual offers take all their hulls at once with `lockGround` (DAT §§14.134, 14.140), and the exception of the guard is removed. Red tests first, direct requests at TIME_SCALE 1 and 3600, played proof, Codex.

<a id="O3-9"></a>
- [ ] O3.9 · Fuel as a last resort, with its limits. EXCHANGE §11.4, DESIGN_GUIDE §3.5. Owner decision, 2026-12-25. Each ship and each automatic order sets the most it pays in fuel and the fuel it never spends. The good comes first, fuel last. Active by default with a safe reserve. After O3.8, which keeps a fixed safe reserve on unattended payments: `unattendedTender` and `restingReserve` in `fuelPayment.ts` are the places to replace. Tests of the reserve at its limit, balance round on hulls out of fuel, Codex, played proof.

<a id="O3-10"></a>
- [ ] O3.10 · The services of a port are sold. EXCHANGE §12, GAME_BOOK §11, DESIGN_GUIDE §8.7, DIPLOMACY §4. Owner decision, 2026-12-25: a player may live on services. Measured: a visitor's repair uses the steel of the host and pays nothing (`server/src/sim/rebase.ts:241`), and a ship can only take fuel from its own world (`services/ships.ts`, `refuelOnClient`). Landing, berth, parking, repair, fuel and provisions each get a price set by the owner, with an ally price. Decided: what uses the stock of the host is never free by default, landing is, a repair is paid in advance and its unused part is given back, no debt holds a ship. Rejected: every service free, which makes the host pay for others. After O3.8, before O2.47. Migration, unit, database and direct request tests, balance round, Codex, played proof with two accounts.

<a id="O5-20"></a>
- [~] O5.20 · Purchased worlds and the inflation of cells. DESIGN_GUIDE §§16, 19, OBSERVATORY §2, OPTIONAL_SERVICES §5.5, DAT §14.108, DESIGN_SYSTEM_APP §14.126, MANUAL_PLAN §10.108. To close before any real sale. Decided on 2026-12-26: M1 over thirty game days triggers the regulator above +20 %, only when a world was sold in the window and once the universe has two windows of history. Every deposit of a world sold then is multiplied by 120 / (100 + growth), never under 50 %. The quote keeps its share and a delivered world never changes. The offer never shows the world nor the tonnes it could hold, only the price, the odds by grade and one sentence on a reduction, on the offer and beside the switch that arms the docket; the title keeps the percentage (owner, 2026-12-26, GAME_BOOK §19, DESIGN_GUIDE §16). The world is drawn after the confirmation from a seed that the server takes then, so nothing read before the payment forecasts it. Check the law of each country on the sale of random draws. No migration: the share is part of the terms of the docket. Built and proven by unit tests, on a database at both clock speeds, by direct request and by a played career (`regulator`), in both languages at three screen sizes. Round 44 gives the trigger, the return and the limits. Left: the full campaigns, and the values marked [TUNE] on real players.

<a id="O5-21"></a>
- [~] O5.21 · An artificial world placed anywhere. GAME_BOOK §25, DESIGN_GUIDE §13, ARTIFICIAL_WORLDS §2. Decision of 2026-07-11: the position is arbitrary. Accept any known free position at 1 pc from every body, carried there by the same commissioning, with a review of the distance and the supplies. The position check reveals nothing unknown. Unit test, direct request, played proof. Decided on 2026-12-26: the distance limit goes. A place is known when the captain sees now the whole disc of 1 pc around it, by the sight function of the chart. A place not seen and a place blocked by a body the captain cannot see get the same answer, "survey this place first", so nothing unknown is revealed; a warning that differs was refused for that reason. Commissioning keeps its supplies, settlers, gate, cost and delay: only the review gains the distance, the days the supplies last and the flight time. Built and proven by unit tests, by direct request and by a played career: the check of ARTIFICIAL_WORLDS §2 for commissioning and courses, the private note of a course stopped by an obstacle, the chart of the navigator with the seen area, and the review. Left: the full browser campaign.

<a id="O5-22"></a>
- [~] O5.22 · A medium world without a governor loses a quarter, not half. GAME_BOOK §11, DESIGN_GUIDE §4.1. Owner decision, 2026-12-25. `shared/src/governance.ts:25,58-72` applies 0.5 to both sizes. Large stays at 0.5. Every reading of the rate follows: governance preview, planet statistics, forecast, sale card, Codex. Balance round on the start of a second medium world. Unit and database tests, played proof. Delivered in development: the rate of an understaffed world is read by size from `GOVERNANCE_UNDERSTAFFED_G` (medium 0.75, large 0.5), DAT §14.101, DESIGN_SYSTEM_APP §14.119, MANUAL_PLAN §10.100, BALANCE_LOG Round 41. Left: the full browser campaign.

<a id="O5-24"></a>
- [~] O5.24 · Repeatable export and the maker's share. GAME_BOOK §16, DESIGN_GUIDE §14, OPTIONAL_SERVICES §3/§7.7, SCHEMA §123, DAT §14.103, DESIGN_SYSTEM_APP §14.121, MANUAL_PLAN §10.102. Owner decision, 2026-12-25. An asset that came back may be exported again: new packing, new claim, the former one void for ever. Each article keeps the account that made it. The claim names that account and its share, 5 % [TUNE], paid on each resale. The counter says before the order that an outside marketplace may ignore the share. Local registry only: no real chain, no key, no payment. Proof: two successive exports of the same article, replay of the first claim refused by a direct request, share shown to its maker, played proof at the counter. Decided on 2026-12-26: migration 123. An article made before it shows no maker unless the database proves one, and the counter says so. Delivered: migration 123, `asset_makers`, terms frozen on the receipt, void claim refused by name, counter, receipts and hibernation desk in both languages, Codex. Proofs: repeatExport.test (integration, two clocks), makerShare.test, makerLabels.test, repeatExport.play. The full integration and browser campaigns remain.

<a id="O5-25"></a>
- [ ] O5.25 · One probe pad per planet, and its level sets the quota. GAME_BOOK §18, DESIGN_GUIDE §3.4.1, FLIGHT §2. Owner decision, 2026-12-27. A second pad brought nothing but five more probes a day, without limit nor plot. Now: one pad per planet, 5, 10 and 15 probes a day at levels 1, 2 and 3 [TUNE], times the crew rate, at least one. Migration 137 keeps on each world the pad of the highest level, then the one in service, then the oldest. It removes the others, in works included, and gives back in full to the world's store everything paid for them, placement and levels, even above the storage. Their crew is free again, probes already built and the starts of the day stay, and the owner of the world gets one message with the amount. A pad that nobody paid for (ruin, founding) gives back nothing. The server refuses a second pad and the card says so before the click. The pad of a Crusader keeps its five a day. Proofs: unit, integration at both clocks with a world of three pads, direct request, played proof on desk and phone, Round 54 of BALANCE_LOG. The Codex page in the same commit.
<a id="O5-26"></a>
- [ ] O5.26 · A service says that extra people bring nothing. DESIGN_GUIDE §3.4.1, MANUAL_PLAN §5. Owner question, 2026-12-27: the screen of a telescope or a probe pad lets the player send more people than needed and shows no penalty, so the player looks for one. There is none, and the rule does not change. The staff setting of every service must say it: full service from the recommended staff, the number of people who bring nothing above it, and that they would be more useful elsewhere. Industries keep their curve, which drops when there are too many people, and the screen makes the difference clear.

<a id="O5-27"></a>
- [ ] O5.27 · Three foods that both peoples eat, and a farm that makes several. GAME_BOOK §§9, 12, DESIGN_GUIDE §§2, 3.2-v2, 4.2, 5.1, 12, BOURSE, MANUAL_PLAN §5. Owner request, 2026-12-27. Observed: Humans eat the three foods with the same value, Vess live only on cultured meals or on ordinary food with silicon, and a farm makes one food at every level. So a world without silicon cannot feed its Vess, and choosing a food means nothing for Humans. (1) **Value of each food**: staple rations 75 % for both, preserved food 100 % for Humans, cultured meals 100 % for Vess, the fine food of the other people 50 % [TUNE]. One table in `shared`, read everywhere: residents, crews, hosts, hibernation, growth, death clock, first supplies of a world and of a colony, vital minimum of the exchange, automatic trade, forecasts, alarms. (2) **Order at the table** of DESIGN_GUIDE §4.2. The emergency diet of the Vess and its silicon disappear, one food clock remains for both peoples. (3) **Aboard**, the reserve keeps the kind of each food. Migration 138 moves the present reserves without losing a day of life, and returns the emergency silicon to the hold or the port. Clocks under way are counted again. (4) **Farm**: one, two then three lines, capacity shared equally, own resources, a starved line gives its share to the others. The present farms keep their food and rate. (5) **Screens**: the farm shows its lines, what each lacks and makes; the purpose of each food says whom it feeds and how well; the population shows what each people is eating and its value; reserves in days of real meals. Both languages, phone, Codex in the same commit. The model of the farm shows each food in service. (6) **Balance**, Round 56: starting worlds of the three peoples and mixed ones, with and without phosphor, sulfur or silicon, before and after. The first supplies of a new world keep their present quantities (owner, 02:25): the start may lose days of life, and the round measures how many and checks that a farm can still feed each people in time. Proofs: unit, integration at both clocks, migration replayed on careers with crews in flight and clocks running, direct requests for the refused lines (level too low, wrong recipe), played proof of the farm at the three levels. After O1.85 (same panels).
<a id="O5-28"></a>
- [ ] O5.28 · Constructions and levels are paid as they progress. DESIGN_GUIDE §6.0, DAT §14.143, MANUAL_PLAN §5. Owner feedback, 2026-12-27. Observed in the code: `planets.ts` takes the whole price at the placement and at the level up, and `buildings.completes_at` is fixed from the start. First step of the rule, which carries what the others reuse: the inventory of every payment made in advance (file, line, duration, future behaviour), the pure rule in `shared` (progress, take, stop, restart, order between works, half back), the stored state and its migration, then placement and level up with their review (O1.88), the works list, the resource ledger, the alert and the abandon key. Proofs: units (one long step equals many short ones, a store that runs dry and fills again, three works on one store, goods conserved to the gram), integration at ×1 and ×3600 (two orders at the same moment, a stop during an absence, abandon twice, works paid before the migration, conquest during the works), played proof from the home page, French on a phone, a balance round on the first ten days of a new world.
<a id="O5-29"></a>
- [ ] O5.29 · Every other work is paid as it progresses. DESIGN_GUIDE §6.0. After O5.28, with its rule and never a second one: ships and hulls, items and accessories, ground units, probes, printed plans, repairs, refits, retools, trainings, and each line that the inventory of O5.28 adds. The list is closed only when no work with a duration takes its goods in advance, checked by a test over the inventory.

<a id="O5-23"></a>
- [~] O5.23 · Service buildings work according to their staff. GAME_BOOK §10, DESIGN_GUIDE §§3.4, 4.4. Owner decision, 2026-12-25: port, market, warehouse, clinic, telescope and every other service without a recipe slow down when people are missing and never stop. List them all, with what slows down in each (loading and landing delay, daily limits, care, range) and a floor that keeps food imports possible. A world with enough staff changes nothing. Balance round on the starting world, unit and database tests, one reading on each panel, Codex, played proof.

<a id="O6-27"></a>
- [x] O6.27 · Pooled reserves bring the storage brake forward. DESIGN_GUIDE §3.3b, DAT §14. The next threshold counts ready goods and AMM reserves together, as the rate already did. Database test in clockEdges at ×1 and ×3600.

<a id="O6-28"></a>
- [~] O6.28 · Remote verification on demand. DAT §14.29. Written and parsed. It has not run on GitHub yet: a manual start needs the file on the default branch, or a pull request.
<a id="O6-29"></a>
- [x] O6.29 · Server messages in the language of the interface. English by default. O1.40–41 add French by explicit choice and keep the reason for correction. DESIGN_SYSTEM_APP §§14.54–55.
<a id="O6-30"></a>
- [x] O6.30 · Exact famine clocks. Start at stock-out, no early extinction, relief at once, no false *Stable*. DESIGN_GUIDE §3.2-v2 i, GAME_BOOK §10, MANUAL_PLAN §10.4. Database proof at ×1 and ×3600.

<a id="O6-25"></a>
- [x] O6.25 · Reliable simulation, signal handling, limited operator diagnostics, command correlation and spatial indices. OVERHAUL §O6.25, DAT §14.28.

<a id="O6-32"></a>
- [~] O6.32 · Reconcile and replay interrupted work on the integrated branch. OVERHAUL §O6.32, BOURSE §10, AUDIO_PLAN §11, P0.4, CLAUDE.md §§15–17.

<a id="O1-40"></a>
- [~] O1.40 · One interface language per session and self-explanatory TV presets. P7, DESIGN_SYSTEM_APP §14.54, BROADCAST §7.4, MANUAL_PLAN §10.32, OVERHAUL §O1.40. The language setting now reaches the orbit, surface, flight, defense, market, diplomacy and training views. The television labels its keys. All fourteen Codex chapters and the three teaching diagrams follow the chosen language. Continue checking secondary controls and conditional feedback under O1.41.

<a id="O6-33"></a>
- [x] O6.33 · Census evidence isolated by snapshot identity. OVERHAUL §O6.33, DESIGN_GUIDE §11.5 and DAT §14.

<a id="O1-41"></a>
- [x] O1.41 · Operational refusals in the bridge language. O1.40, DAT §14.33, DESIGN_SYSTEM_APP §14.55, MANUAL_PLAN §10.33 and OVERHAUL §O1.41.

<a id="O6-34"></a>
- [x] O6.34 · Show durations in game time and real time. Reserve the global rate for development operators. DESIGN_GUIDE §1, OVERHAUL §O6.34, DESIGN_SYSTEM_APP §14.56, MANUAL_PLAN §10.34, DAT §2.7.

<a id="O4-2"></a>
- [x] O4.2 · Fleet action study. COMBAT §§2–3, 8–9, 11, OVERHAUL §O4.2 and DESIGN_SYSTEM_APP §14.57. A development preview and comparison only. Preserve simultaneous damage and the public contract.

<a id="O4-3"></a>
- [~] O4.3 · Fleet firing rotation, targeted damage and crew tactics. COMBAT §12, GEAR_CATALOG §6, OVERHAUL §O4.3, SCHEMA §089, DAT §14.34, DESIGN_SYSTEM_APP §14.58 and MANUAL_PLAN §10.35. Include the development study, simultaneous server resolution, fitting, orders, private playback, persistence and play evidence.

<a id="O4-4"></a>
- [~] O4.4 · Live operations watch. COMBAT §13, OVERHAUL §O4.4, DESIGN_SYSTEM_APP §14.59, DAT §14.35 and MANUAL_PLAN §10.36. Include all current space engagements, raids and ground screens involving the commander.

<a id="O2-32"></a>
- [~] O2.32 · Persistent formations and expedition dispatch. FLEET_INSTRUCTIONS §§1–9, FLIGHT §23, COMBAT §§12–14, SCHEMA §090, DAT §14.36, OVERHAUL §O2.32, DESIGN_SYSTEM_APP §14.60 and MANUAL_PLAN §10.37. Include a lone probe and reinforcement flights to a specific ongoing battle.

<a id="O4-5"></a>
- [~] O4.5 · Vengeance. COMBAT §15, FLIGHT §24, OVERHAUL §O4.5, DAT §14.37, SCHEMA §091, DESIGN_SYSTEM_APP §14.61 and MANUAL_PLAN §10.38. Witnessed attacks, mobile fleet radar, private hostility records, explicit pursuit, contact loss and re-acquisition.

<a id="O2-33"></a>
- [~] O2.33 · Signed departure review and pursuit limits. FLIGHT §§23–25, COMBAT §§14–15, SCHEMA §092, DAT §14.38, DESIGN_SYSTEM_APP §14.62 and MANUAL_PLAN §10.39.

<a id="O4-6"></a>
- [~] O4.6 · Keep a scheduled firing slot through relief and projected arrivals. COMBAT §16, SCHEMA §093, DAT §14.39, DESIGN_SYSTEM_APP §14.63 and MANUAL_PLAN §10.40.

<a id="O6-35"></a>
- [x] O6.35 · Play through the last radar handoff. COMBAT §§15–17, FLIGHT §§23–25, DAT §14.40.

<a id="O4-7"></a>
- [~] O4.7 · Radar source, contact range and current flight signals. COMBAT §18, DAT §14.41, DESIGN_SYSTEM_APP §14.64 and MANUAL_PLAN §10.41.

<a id="O4-8"></a>
- [~] O4.8 · Attach a live vengeance receipt to its exact engagement. COMBAT §18, SCHEMA §094, DAT §14.41, DESIGN_SYSTEM_APP §14.64 and MANUAL_PLAN §10.41.

<a id="O2-34"></a>
- [~] O2.34 · Exact contact, limited replenishment and release ordering. COMBAT §19, FLIGHT §26, DAT §14.42 and MANUAL_PLAN §10.42.

<a id="O1-42"></a>
- [~] O1.42 · Live facility inspection and machinery across climates. OVERHAUL §O1.42, ANIMATION §8, ASSET_PIPELINE §10.9, DESIGN_SYSTEM_APP §14.65, DAT §14.43 and MANUAL_PLAN §10.43.

<a id="O1-43"></a>
- [~] O1.43 · Work lights, independent material channels and close terrain. OVERHAUL §O1.43, ASSET_PIPELINE §10.10, ANIMATION §9, DAT §14.44 and MANUAL_PLAN §10.44.

<a id="O1-44"></a>
- [~] O1.44 · Inspection recovery, camera reacquisition and keyboard focus. OVERHAUL §O1.44, ASSET_PIPELINE §10.11, DESIGN_SYSTEM_APP §14.66, DAT §14.45 and MANUAL_PLAN §10.45.

<a id="O1-45"></a>
- [~] O1.45 · Listen through the site monitor. AUDIO_PLAN §11.2, DAT §14.46, DESIGN_SYSTEM_APP §14.67 and MANUAL_PLAN §10.46.

<a id="O4-9"></a>
- [~] O4.9 · Command the named formation in contact. FLEET_INSTRUCTIONS §10, COMBAT §20, DAT §14.47, DESIGN_SYSTEM_APP §14.68 and MANUAL_PLAN §10.47.

<a id="O4-10"></a>
- [~] O4.10 · Keep the captain’s target and keyboard focus during command changes. COMBAT §21, DAT §14.48, DESIGN_SYSTEM_APP §14.69 and MANUAL_PLAN §10.48.

<a id="O2-35"></a>
- [~] O2.35 · Direct a formed group from the galaxy chart. FLIGHT §27, FLEET_INSTRUCTIONS §11, DAT §14.49, DESIGN_SYSTEM_APP §14.70 and MANUAL_PLAN §10.49.

<a id="O4-11"></a>
- [~] O4.11 · Match bombardment sights to the planet under the fleet. COMBAT §22, ANIMATION §10, ASSET_PIPELINE §10.5, DESIGN_SYSTEM_APP §14.71, DAT §14.50 and MANUAL_PLAN §10.50.

<a id="O6-36"></a>
- [x] O6.36 · Travel after the loss of a foreign gate end. DAT §14.51, DESIGN_GUIDE §9.3, GAME_BOOK §§6/22/27 and O2.24.

<a id="O4-12"></a>
- [~] O4.12 · Distinguish orbital interception, anti-aircraft fire, bombardment and occupation at the point of command. COMBAT §23, DAT §14.52, DESIGN_SYSTEM_APP §14.72, MANUAL_PLAN §10.51.

<a id="O4-13"></a>
- [~] O4.13 · Keep the firing site recognizable when the last salvo replays in a live orbital engagement. COMBAT §24, ANIMATION §11, DAT §14.53, DESIGN_SYSTEM_APP §14.73 and MANUAL_PLAN §10.52.

<a id="O4-14"></a>
- [~] O4.14 · Fight from the surface on either side of an air-ground engagement. COMBAT §25, ANIMATION §12, DESIGN_SYSTEM_APP §14.74, MANUAL_PLAN §10.53, DAT §14.54.

<a id="O4-15"></a>
- [~] O4.15 · Recognize the builder's colony during an aerial engagement, with the appropriate level of reconnaissance. COMBAT §26, ANIMATION §13, DESIGN_SYSTEM_APP §14.75, MANUAL_PLAN §10.54, DAT §14.55.

<a id="O4-16"></a>
- [~] O4.16 · Enlarge the live battle camera, inspect the colony and return without losing the tactical context. COMBAT §27, DESIGN_SYSTEM_APP §14.76, MANUAL_PLAN §10.55, DAT §14.56.

<a id="O4-17"></a>
- [x] O4.17 · Study only, nothing served: conquest rules are unchanged, the decision is O4.21. Compare actual atmospheric weapons and a contested landing in a development exercise. COMBAT §28, ANIMATION §14, DESIGN_SYSTEM_APP §14.77, MANUAL_PLAN §10.57, DAT §14.58.

<a id="O2-36"></a>
- [x] O2.36 · Show the surviving direction after loss of a gate endpoint on the chart, in the scope and in the passage controls. GAME_BOOK §6, DESIGN_GUIDE §9.3, FLIGHT §28, ANIMATION §15, DESIGN_SYSTEM_APP §14.78, MANUAL_PLAN §10.58 and DAT §14.59.

<a id="O1-46"></a>
- [x] O1.46 · Inspectable cargo, stock icons and the local telescope. O1.38, ASSET_PIPELINE §10.12, DESIGN_SYSTEM_APP §§5.1, 14.9, 14.80, MANUAL_PLAN §10.60, DAT §14.60.

<a id="O6-37"></a>
- [x] O6.37 · Open construction cards after placing another site. OVERHAUL §O6.37 and DESIGN_SYSTEM_APP §§5, 14.24.

<a id="O1-47"></a>
- [x] O1.47 · Identify concurrent works on a dense colony, switch language without stale feedback. O1.40, DESIGN_SYSTEM_APP §§14.51, 14.81, DAT §14.61 and MANUAL_PLAN §10.62.

<a id="O6-38"></a>
- [x] O6.38 · Five return journeys from a fresh career. OVERHAUL §§O6.32 and O6.38, FIRST_HOUR §§1–2, FLIGHT §§1, 5, 8, 10, 12, 15, COMBAT §§1–7, BROADCAST §7 and BOURSE §§1, 9.

<a id="O6-39"></a>
- [x] O6.39 · Preserve proportional staffing in a shrinking colony and the ability to bring water back. O6.30, O6.32, DESIGN_GUIDE §3.2-v2 g/i/j, GAME_BOOK §10, DAT §14.62, SCHEMA §096, DESIGN_SYSTEM_APP §14.82 and MANUAL_PLAN §10.63.

<a id="O6-40"></a>
- [x] O6.40 · Isolate the cost of the second planet with paid development openings. DESIGN_GUIDE §19, DAT §14.63, BALANCE_LOG rounds 12 and 30, O6.39.

<a id="O6-41"></a>
- [x] O6.41 · Keep keyboard and mouse evidence separate from technical browser setup. OVERHAUL §§O6.32 and O6.41, FLIGHT §20, COMBAT §§26–27.

<a id="O1-48"></a>
- [x] O1.48 · Translate the names assigned at launch in the private fleet, its chart and its course review without translating a captain’s own names. O1.40, DESIGN_SYSTEM_APP §14.83, DAT §14.64, SCHEMA §097 and MANUAL_PLAN §10.64.

<a id="O1-49"></a>
- [~] O1.49 · Every notice follows the bridge language. O1.40, O1.47, DESIGN_SYSTEM_APP §14.85, DAT §14.65. A confirmation or refusal already on screen changes language with the bridge, without repeating the command. Covers the colony (O1.47), the market and its automatic orders, the galaxy chart, recruitment, sign-in, programmes, research, the crew board, defense, diplomacy, custody, the registry, expeditions and civil engineering. Remaining: the full browser campaign after integration.

<a id="O1-50"></a>
- [~] O1.50 · Ten reading defects of the solo career. DESIGN_SYSTEM_APP §§14.51, 14.55, 14.81. Seen on captures at 1440 × 900 and 1152 × 720. (1) Active works counts four jobs and shows two, with nothing to say that the list scrolls. (2) A stable reserve carries a warning triangle. (3) Population has a decimal in Planet stats and none elsewhere. (4) The protection date has no time although it ends the same day at this speed. (5) The storage forecast uses UTC, alarms and arrivals use local time, without a label. (6) Tonnes read "t" in one panel and "T" in the next. (7) Staff-weighted efficiency reads 70% with nobody employed. (8) "Select a card" stays when a card is selected. (9) Names are cut in the Technology Constellation. (10) At 1152 × 720 the Apply button is below the fold when a shift is refused. Proof: `readingRules.test.ts`, `ColonyReadings.test.tsx`, `reading.spec.ts` at 1440 x 900 and 1152 x 720 in both languages, and `soloWorld.play.ts` at 1152 x 720. Remaining: the full browser campaign.

<a id="O1-51"></a>
- [~] O1.51 · Refusal details in both languages. O1.49, DESIGN_SYSTEM_APP §14.85, DAT §14.76, SCHEMA §113, MANUAL_PLAN §10.73. Every refusal with a sentence travels with a stable key and its arguments. The client writes it in the active language and writes it again after a change of language, with the same names, quantities and dates. Covers the orders of every desk, the raid and occupation reasons of the target panel, a lot that cannot be listed, a habitat that cannot launch and the reason that holds a flight programme. The English sentence stays in the reply for logs and older clients. Out of scope, still in English: titles and details of combat reports, and the closing reason of a listing. Delivered and reviewed. The full campaign remains. The recruitment refusal proof now compares the French price with the one just read in English, so another scenario's stock no longer turns it red.

<a id="O1-52"></a>
- [~] O1.52 · No English label on the French bridge. DAT §14.93, DESIGN_SYSTEM_APP §14.109, MANUAL_PLAN §10.93. Every screen, dialog, tooltip and accessible name was swept in both languages at 1440 × 900, 1152 × 720 and on a phone held sideways (`e2e/tests/french-names.spec.ts`, played by `e2e/proof/frenchNames.play.ts`). Identical captions must be on a short reviewed list. The names the server gives to the two starting ships are translated for their owner; a name chosen by a captain never is. Long French names wrap instead of ending in dots. Left: a few French decimals still use a point. "En activité" takes its capital: the status of a station table is a block, so the first-letter rule paints it.

<a id="O1-54"></a>
- [~] O1.54 · A slow answer still reaches the screen. DAT §14.68. The colony reads the server every 4 seconds and each read cancels the one before it. When answers take longer than 4 seconds every one is dropped and the colony stays on "Loading…" for good. The same rule is used by the ore notice (5 seconds) and the exchange deck (15 seconds). Seen on 2026-12-25 on a machine with a load above 40: twice in the browser campaign the colony was still loading after 5 seconds. Rule in `hooks/readingOrder.ts`, unit tests beside it, technical proof in `slow-answers.spec.ts`, where every answer takes 6 seconds. The full browser campaign remains.

<a id="O1-55"></a>
- [~] O1.55 · One selector on the television, and the Exchange as a station of the bridge. BOURSE §9, BROADCAST §§7.2/7.4, DESIGN_SYSTEM_APP §14.21, MANUAL_PLAN §10.32. Owner feedback from a phone, 2026-12-25: the set shows a drum and a row of keys for the same channels, and the Exchange can only be reached through the television. Remove the drum and channel 4, add the Exchange to the rail, the palette and the key X. A stored channel 4 opens channel 1. Same trading rules and same server routes. Technical proof `tests/exchange.spec.ts`, played proofs `proof/exchange.play.ts` with a finger on a phone in both languages and `proof/homecoming.play.ts` with the keyboard. Remaining: the full browser campaign.

<a id="O1-56"></a>
- [~] O1.56 · A course always has a way out. FLIGHT §27.1, DESIGN_SYSTEM_APP §14.5. Owner feedback from a phone, 2026-12-25, reproduced with the demo captain: the personal craft may only visit owned and allied worlds, so with a single colony it has no destination, yet Send ship opens the aiming mode and lists every known body. Review course then offers only Adjust course, which returns to aiming, and a locked Launch; the reason sits below the visible part of the sheet. To do: lock Send ship with its reason when no world is reachable, list only permitted worlds for that craft, keep the reason in view above the buttons, add Cancel course to the sheet, keep the chart's cancel button clear of the television. Unit test, browser test and played proof from the phone view, Codex in both languages. Unit test `courseReach.test.ts`, technical proof `tests/sovereign-course.spec.ts`, played proof `proof/wayOut.play.ts` on the phone view in both languages. Remaining: the full browser campaign.
- [~] O1.57 · See where every unit is. GAME_BOOK §17, DAT §14.77, DESIGN_SYSTEM_APP §14.92, ANIMATION §16, MANUAL_PLAN §10.74. Owner proposal, 2026-12-25: nothing on screen tells flight, anchor, orbit and ground apart. Flying, anchored and orbiting craft stay on the galaxy chart, each with its own look: wake and heading, still hull with an anchor light, slow turn around the world. Docked, landed and stored craft leave the chart. A mark on the world counts them. Selecting the mark or the world lists its craft by ground, dock, warehouse and orbit, and picking one selects it. In the colony, craft on the ground stand at the edge of the parcels, docked hulls sit on the berths of the spaceport model, one per real berth, and signs count the port, the hulls left without a berth and the warehouse. Client only. Delivered and reviewed. Open: the ship panel still says "Docked" for a craft that the lists place on the ground. The full campaign remains.
- [~] O1.58 · Walk into the spaceport and the warehouse. Follows O1.57. Owner proposal, 2026-12-25, with the cutaway base of XCOM 2 as reference. Opening the building shows a cutaway of its inside, seen from the side, built from its real state: berths and hulls, bays, stock, loose items, crew at work. Selecting an object opens its existing controls. The current panel stays available, for speed, keyboard and small screens. One interior loaded at a time, usable on a phone. A private warehouse of another player stays closed. Delivered: DAT §14.96, DESIGN_SYSTEM_APP §14.115, MANUAL_PLAN §10.94. « Go inside » in the panel of a standing port or warehouse opens the room. Client only, no route and no migration. Other players receive nothing of a warehouse: `interiorPrivacy.test.ts` at TIME_SCALE 1 and 3600. Unit tests, browser spec `interiors.spec.ts`, played proof `interiors.play.ts` at 1440×900, 1152×720 and on a phone, in both languages. The full campaign remains. The look was refused by the owner on 2026-12-26: O1.76.
- [ ] O1.59 · Walk into every other building. Follows O1.58, same scene kit and same rules. All building types are covered, one distinct interior each, with its workers, recipe, stock, level and condition. The types and their state are in docs/INTERIORS.md. New textures go through the OpenAI API credit (O6.75) within what is left of its budget. The look is accepted (2026-12-26) and the owner confirmed that every building has its own interior. Starts when the rooms of O1.76 are finished cleanly and heard (O1.78). **The water plant comes first**: on 2026-12-26 the owner looked for its interior and found none. Rooms are published one by one as they are ready, never all at the end.
<a id="O1-76"></a>
- [~] O1.76 · Interiors worth entering, seen from the side. Owner requests, 2026-12-26: the isometric rooms of O1.58 are refused. DESIGN_SYSTEM_APP §14.115. Reference: the ship of XCOM 2, a room cut open and seen from the side. (1) The camera faces the room, almost level, with a slight perspective. It slides along the room and moves closer. It never turns to an isometric view. (2) Three depths: a dark cut frame in front, the work floor, then a deep back full of the real contents. (3) Stored objects stand at their real size beside a person: a tank, a hull or a crate reads as such, stacked to the ceiling. A warehouse must feel like a warehouse at first sight, a spaceport like a hangar. (4) Life: people walk, carry, repair and talk; forklifts, cranes, lifts and carts pass and work. Their number follows the real staff, and an idle building is still. (5) Realistic matter and film light, at the level of the best pictures of the game. (6) The real state, the controls, the keyboard and the privacy served by O1.58 stay. Order: moving studies and still pictures of both rooms first, at levels 1 and 3, empty and full; the coordinator compares them with the reference and shows them to the owner before the wiring. The isometric rooms are then removed. **Look accepted by the owner on 2026-12-26**: the style of the two films serves for all interiors. Delivered: DAT §14.96, DESIGN_SYSTEM_APP §14.115, MANUAL_PLAN §10.94, ASSET_PIPELINE §10.15. (a) The roof comes down on what it shelters. The first view is set on a person: at least 60 px high in every room and at every size. The seventeen painted pictures serve the skies, the concrete, the containers, the canvas, the clothes and the faces. People give way to each other and to the machines. Rounds vary with the building. Three grades of picture are chosen by the program. (b) Both rooms open behind « Go inside » from the real state, with selection, controls, keyboard, screen reader, backup list and both languages. The scene loads on entry and is freed on leaving; a failed load shows the list and a key to try again. (c) The isometric rooms and the study page are removed. No migration. Proofs: unit tests of `sideview` and `interior`, `interiors.spec.ts`, `interiors.play.ts`, `interiorPrivacy.test.ts` at TIME_SCALE 1 and 3600. (d) Entering is quick: the walls and their light first, then the whole room as its lamps come up. Target: 1.5 s with an empty cache, 0.5 s when the room was opened before, nothing over 100 ms on the page. Measures in DAT §14.96. Each room has a budget, DESIGN_SYSTEM_APP §14.115, kept by `rooms.test.ts`. Both rooms are played at level 3 with the career `commerce rooms`. The full campaign remains.
<a id="O1-78"></a>
- [~] O1.78 · Rooms finished cleanly, and heard. Owner feedback, 2026-12-26: the interiors are good, but the animations show clipping and intersections, and the rooms are silent. DESIGN_SYSTEM_APP §14.115, AUDIO_PLAN. Before O1.59, because every room uses the same kit. (1) **Nothing goes through anything.** Bodies, limbs, tools, carried goods, machines, doors, shelves, hulls, floor and walls never intersect, still or moving, at every level and stock. Hands hold what they carry, feet stay on the ground and do not slide, a load leaves the shelf and lands on its place without a jump, every movement starts and stops with weight. Checked by a program over the whole cycle of each room, with the real volumes and not only the paths on the floor, then by eye on close films. (2) **Spatial sound that follows the screen.** Each sound belongs to a thing that is seen, starts with its movement (step, lift, belt, crate set down, door, engine, alarm) and comes from its place: left or right, near or far, following the slide and the zoom, softer behind the front frame. A room at rest, short of staff or out of service sounds like it. Same mixer, volumes, mute and limits as the rest of the game. Existing recordings first; the missing ones are listed for the sound order, never replaced by a wrong sound. Delivered: ANIMATION §18, AUDIO_PLAN §13, ASSET_PIPELINE §10.17, DAT §14.96, DESIGN_SYSTEM_APP §14.115, MANUAL_PLAN §10.94. Client only. (a) `roomCheck` measures the real volumes over the whole cycle of both rooms, at levels 1 to 3, empty, half full and full, with every size of hull: nothing found. Proofs: `roomCheck.store.test.ts`, `roomCheck.port.test.ts`, `gait.test.ts`, `drive.test.ts`, `volumes.test.ts`, `traffic.test.ts`, `spared.test.ts`. (b) The building, the hulls, the welder and the crane are heard from their place. Proofs: `chorus.test.ts`, `microphone.test.ts`, `roomRack.test.ts`, `roomTone.test.ts`, `interiors.spec.ts`, and `interiors.play.ts`, which records a visit and compares left and right with the picture. Remaining: 28 recordings to make (7 loops, 21 single sounds, ASSET_PIPELINE §10.17), without which steps, vehicles, forks, cases, keys and voices are silent; the opening time on a calm machine and on a phone (DAT §14.96); and the full campaign.
<a id="O1-80"></a>
- [~] O1.80 · The player decides whether the pictures move. DESIGN_SYSTEM_APP §14.137, MANUAL_PLAN §10.25. Owner feedback, 2026-12-26: the inspected buildings stand still and the screen says « Reduced motion », although nobody chose it. (1) The setting Motion has three choices: Follow the device (default), Full and Reduce. Full also wins over the device, in the scenes and in the style sheets. (2) Wherever a picture is held, the screen says why in plain words and its key plays it and sets the choice for the whole game, through one shared plate (`access/MotionHold`): building monitor, combat camera, engagement watch, expedition desk, television, charter chart, ship view and optical test of the settings. (3) One source of truth: `access/motionSignal.ts` writes the answer on the document root before the first picture; scripts read the signal and style sheets read the root. `access/motionDecision.test.ts` refuses a sheet or a script that decides alone. Proofs: unit tests; `proof/motionChoice.play.ts` with a device that asks for less motion, at 1440, 1152 and phone, in English and French. Remaining: the charter chart in a browser (the local registry opens only on the development database) and the full campaign.
<a id="O1-81"></a>
- [~] O1.81 · A building is seen being built. DESIGN_SYSTEM_APP §14.138, DAT §14.142, ANIMATION §19, MANUAL_PLAN §10.120. Owner request, 2026-12-26: four stages of the models, the grounds, the structure, semi-finished and finished (the full model), for the small model on the planet and for the full-scale model of the inspection. Built: the parts of the real model are sorted and laid by stage, the start of the works is served, and machines and people work on the site. Scope: the 29 building types at their three levels, both scales. (1) Each type has its own stages, taken from its own model, never one generic site for all. (2) The stage follows the real progress of the works. The server gives the start of the works beside their end when it is not served yet. (3) A level under way keeps the former level standing while the new parts rise. A demolition goes through the stages backwards. (4) The works are alive in the inspection: people and machines at their post. Proofs: a unit test over all types, levels and stages (nothing floats, nothing leaves the plot, the last stage is exactly the full model), the budget of the colony kept, pictures of every type at every stage looked at, the works played in the browser. The Codex page changes in the same commit. Open: the full browser campaign on the integrated branch.
<a id="O1-82"></a>
- [ ] O1.82 · Walk into every hull. Eleven interiors, from the personal ship to the Crusader. With the real crew, cargo, equipment, fuel and damage. After the first buildings of O1.59. Same rules as every interior: docs/INTERIORS.md, DESIGN_SYSTEM_APP §14.115. Owner rule, 2026-12-26: everything can be visited, in scale, fully animated, with the people working inside. The register is updated in the commit that serves an interior.
<a id="O1-83"></a>
- [ ] O1.83 · Walk into the domes, the gates, the artificial worlds and the wrecks. Six interiors. Same rules as every interior: docs/INTERIORS.md, DESIGN_SYSTEM_APP §14.115. Owner rule, 2026-12-26: everything can be visited, in scale, fully animated, with the people working inside. The register is updated in the commit that serves an interior.
<a id="O1-84"></a>
- [ ] O1.84 · Walk into the garrison, its turrets and its vehicles. Seven interiors. Same rules as every interior: docs/INTERIORS.md, DESIGN_SYSTEM_APP §14.115. Owner rule, 2026-12-26: everything can be visited, in scale, fully animated, with the people working inside. The register is updated in the commit that serves an interior.
<a id="O1-85"></a>
- [~] O1.85 · What a thing is for is said before it is paid. DESIGN_SYSTEM_APP §14.139. Owner feedback, 2026-12-26: a mine had to be placed to learn what a mine does, and the bilge purifier had to be paid only to guess its use. Observed: the texts exist in `shared/src/vocabulary/notes.ts`, but the fabrication choices of a building show only names and prices, the building cards show the effect in a mouse tooltip that a phone never opens, and many texts are figures without a purpose. Scope: all 29 buildings, every accessory and its enhanced grade, every hull upgrade, every combat unit, every hull and every freight article, in both languages, on every screen where one is chosen, unlocked, placed, made, installed or bought. Proofs: a unit test over every key and both languages, a test per screen, a played proof on a desk and a phone. The Codex page of each changed screen in the same commit. Served since 2026-12-27: the review windows, the cards, the constellation, the factories, the yard, the garrison, the refit, the warehouse and the Exchange, French and English. Remaining: the full campaign, and `purpose.play.ts` on a fresh `flight` career.
<a id="O1-86"></a>
- [~] O1.86 · The production settings show what they would give. DESIGN_SYSTEM_APP §14.140, GAME_BOOK §10. Owner feedback, 2026-12-26: the panel says « preview » when the staff or the rate moves, and no output follows. The forecast uses the very rule of the server, shared, never a second formula. Proofs: a unit test that compares forecast and server figure for every industry and level, a played proof where the applied setting gives the announced output, desk and phone. The Codex page of the building panel in the same commit. Served since 2026-12-27: `ShiftForecast.tsx` on the rule of the server (DAT §14.145). Remaining: the full campaign.
<a id="O1-87"></a>
- [~] O1.87 · The technology constellation shows the accessories. DESIGN_SYSTEM_APP §14.141. Owner feedback, 2026-12-26. The chart left out the 46 accessories a world can study. Scope: the 46 accessories, every state, both languages, desk and phone. Proofs: a unit test that finds every studied key of the catalogue in the chart, a played proof that studies an accessory from the chart. The Codex page in the same commit. **Built:** one small key per accessory under its building, its state, its file and the unlock from the chart; played proof `constellationAccessories.play.ts` at the desk, on the small screen and with a finger on the phone. Remaining: the full campaign.
<a id="O1-88"></a>
- [~] O1.88 · A spending asks first and says what it brings. DESIGN_SYSTEM_APP §14.142, MANUAL_PLAN §10.121. Code, unit and API proofs and the played proof `spendReview.play.ts` are done; the full browser campaign is still to be played. Owner feedback, 2026-12-27: a level up started on the first click, and nothing said what the new level gives. Observed: `api.levelUp` leaves directly from the building panel and from the list of the colony in `PlanetView.tsx`, while a technology already asks (O1.60). Scope: the level up of the 29 buildings from both places, then every other action that spends goods or cannot be undone and still leaves on the first click, all listed. Proofs: a unit test over every building and both level changes, a played proof where Cancel pays nothing and Confirm pays once, desk and phone. The Codex page in the same commit. Added on 2026-12-27: dismantling says « 50% refund » and never of what. The rule stays (DESIGN_GUIDE §6: half of what the owner really paid, levels included, unlock excluded). The review names each good and amount before the click, zero included, for a building and for a recycled accessory.
<a id="O1-89"></a>
- [ ] O1.89 · A stored ship leaves the warehouse from its Berth tab. DESIGN_SYSTEM_APP §14.5. Observed on 2026-12-27 by the played proof `longwatch`: a new hull that finds no free berth waits in the warehouse. Its panel then has no Berth tab, says « Not ready to leave » for its provisions, and the key Retrieve is in the Hold tab, where nobody looks for it. The key, its hint and its timer move to the Berth tab, and the message of the provisions says to retrieve the ship first. Installing equipment stays in the Hold tab. Proofs: `ship-tabs.spec.ts` and `longwatch.play.ts` corrected, both languages, phone. The Codex page in the same commit.
<a id="O1-90"></a>
- [~] O1.90 · A working place is heard when one comes close. DESIGN_SYSTEM_APP §14.143, AUDIO_PLAN §§8–11 and 14. Owner feedback, 2026-12-27: buildings have no looped sound when approached, and hulls and garrisons have the same fault. Observed: the 29 building loops exist in `public/audio/ambience` and the colony and the inspection submit them (`audio/locations.ts`, `audio/listeningDesk.ts`), yet the owner hears none. Cause found by the owner and confirmed in the code: nature and machines share the ambience bus and its single slider. The recordings have the same loudness (−21 to −23 LUFS). Nature plays at a fixed gain of about 0.55 and never drops when one comes close, while a building at half output reaches about 0.24 at the usual zoom and 0.49 at the closest: nature stays the louder of the two. The levels are computed from the code, to be measured in the game. Correction: two buses with two sliders, nature gives way when one comes close. A building without production still emits a tenth of its power, which the rule refuses. Built: a « Machines » slider beside « Ambience », the old value given to both; nature gives way near a working place; a stopped place is silent after a short slow-down; the garrison on watch and the landed hulls are heard. Proof: `nearSound.play.ts` and `workshopEar.play.ts`. Left: the owner’s ear on the levels, and the full campaign.
<a id="O1-91"></a>
- [ ] O1.91 · Every machine of a building moves when it works. DESIGN_SYSTEM_APP §14.143. Observed: `buildStructure` in `colonyModels.ts` gives a building at most one turning part; the fans of the water plant and most other machines are merged into the still body. Scope: the 29 buildings at three levels, on the colony and in the inspection. Each structure is first studied part by part and written in `docs/MOVEMENTS.md` (process, handling, flows, watch, people), never only its fans and turbines. The study is reviewed before the animation. After O1.81, which changes the same models.
<a id="O1-92"></a>
- [ ] O1.92 · Every hull moves and is heard. DESIGN_SYSTEM_APP §14.143. Scope: the nine hulls, the personal ship, the probe and the Crusader, in every state, on the chart, at the dock and in the inspection. Same study first, in `docs/MOVEMENTS.md`: thrusters, landing gear, hatches, turrets, radiators, antennas, loading, crew at the windows, and what each structure suggests. After O1.91.
<a id="O1-93"></a>
- [ ] O1.93 · The garrison, the gates, the domes and the artificial worlds move and are heard. DESIGN_SYSTEM_APP §14.143. Scope: the six combat units, the gate, the artificial world, the settlement dome. Same study first, in `docs/MOVEMENTS.md`: recoil, tracks, suspension, aiming, loading, patrol, and what each structure suggests. After O1.92.
<a id="O1-94"></a>
- [ ] O1.94 · Every level and every fitted part is seen in the large models. DESIGN_SYSTEM_APP §14.144, register `docs/VARIANTS.md`. Owner feedback, 2026-12-27: the level shows on the placed models, but the large models that can be explored all look the same. Observed in the code: the large view of a building draws the building at its level behind, and in front one machine chosen by `mechanismFor` from the type of building only, so 58 machines at levels 2 and 3 are missing and 19 buildings share theirs. On hulls, 81 of the 90 accessories share their shape with another one (20 are the same canisters), although each has its own model in the store, which the hull must take up, and the cargo upgrades are not drawn on civil hulls nor on the large combat hull. Scope: every line of the register. Order: machines by level (with O1.91, same models, after O1.81), then the accessories and the cargo upgrades (with O1.92), then units (with O1.93). Proofs: a unit test that finds every key and level of the catalogue in the register and refuses two variants with the same geometry, boards of pictures side by side judged by eye, a played proof that levels up a building and fits a part, then sees the change in the large view, desk and phone. The Codex page in the same commit.
<a id="O1-95"></a>
- [~] O1.95 · Each world has its own hour and its own weather. DESIGN_SYSTEM_APP §14.145, ANIMATION §20, DAT §14.146, MANUAL_PLAN §10.125. Owner request, 2026-12-27. Built: the shared function, the sky of the colony, of the battle and of the globe, the header, the Codex. Left: the full campaign. Observed before: no day and no night, the sun of the colony only sways a little (`surfaceRuntime.ts`, `render`), and each climate has one single weather that never changes: blowing dust, luminous spores, snow, pollen (`weather.ts`). Scope: the function in shared with its table of frequencies, the light of the colony over a whole day, the lamps at night, clouds, rain, snow, dust, storm and wind, the header, the same hour on the globe and on the battlefield over the world, the Codex. No migration. Proofs: units (same reading for everybody, fixed shift, spread of the hours and of the characters over a thousand worlds, no jump at a change), pictures of each climate at four hours and in each weather, contrast measured at night, picture time before and after, a played visit to three worlds at three different hours, desk and phone. After O1.81, which changes the same scene.
<a id="O1-96"></a>
- [ ] O1.96 · The ambience of a world follows its hour and its weather. DESIGN_SYSTEM_APP §14.145, AUDIO_PLAN §§8 to 11. Owner request, 2026-12-27. Observed: one recording per climate, the same day and night. New recordings to make: day and night of the four climates, rain, acid rain, wind, snow wind, sand, thunder. After O1.90 (separate settings) and O1.95. The recordings wait for the tool that makes sound effects, back on 31 December.
<a id="O1-97"></a>
- [~] O1.97 · Set the trades of the population on a radial map. DESIGN_SYSTEM_APP §14.146, DESIGN_GUIDE §4.4, MANUAL_PLAN §5. Owner feedback, 2026-12-27, with a picture of the tablet: five percentages typed by hand, whose total must be 100, are tiresome and lead to mistakes (`TradeSchool` in `client/src/components/ColonyPeoples.tsx`). Now one handle per trade, dragged on its ladder from the centre to the corner, in steps of 5 %. The rule of the server does not change. With it, the raw symbols of the births table in `PlanetStats.tsx` become words. Proofs: units (every handle to every rung from every kind of mix gives five multiples of 5 with a total of 100, a drag that comes back restores the mix, handles together at the centre), played proof with mouse, finger and keyboard from the home page, desk, tablet and phone, English and French. **Built:** `TradeMap.tsx` with its pure rules in `tradeMix.ts`, the births in words, the Codex in both languages; played proof `tradeMap.play.ts` on two desks and a phone, the finger drag in `residentPeoples.spec.ts`. Remaining: a try on the tablet itself and the full campaign.
<a id="O1-98"></a>
- [ ] O1.98 · The key that follows a craft says what it does. DESIGN_SYSTEM_APP §14.147, MANUAL_PLAN §5. Owner feedback, 2026-12-27, with a picture of the tablet. Observed in the code: `tracking` is on as soon as a craft is chosen (`GalaxyMap.tsx`), and the views of the chart (`orrery.ts`, `signalChart.ts`) only move when the craft has moved. On the same picture, the probe covers the start of « PROBE L1 » and the panel covers the strip of works. Proofs: units (word of each state, sentence of each change, centre of the free part), played proof with mouse, keyboard and finger, both views of the chart, desk, tablet and phone, English and French, Codex in the same commit.
- [~] O1.60 · Unlocking a technology asks first. DESIGN_SYSTEM_APP §14.94, MANUAL_PLAN §10.76, DAT §14.79. Owner feedback, 2026-12-25: a player could pay for a technology without understanding what the price buys, with no way back. Every unlock control now opens one review: what is paid now and is not returned, the right to build it grants, the construction price still to pay with what the store will hold after the unlock, and whether a plot is free. Missing materials or a missing plot are a warning, not a refusal. Cancel, the close key and Escape pay nothing. The key that names the price is the only one that pays, once. The same dialog serves the technology chart, the card hand, the colony programme, the combat units and a printed plan. Remaining: the full campaign.
- [~] O1.61 · Every window over a station wears the bridge hardware. DESIGN_SYSTEM_APP §14.95, MANUAL_PLAN §10.77. Owner feedback, 2026-12-25: planet statistics and technology DNA still looked like the former interface. Converted: planet statistics, technology chart, production routing, durations, combat confirmation, diplomatic decision, and the keys of the automatic orders. The six tiers of the chart share the width of the window, which only scrolls down. The states and the unlock key of the chart exist in French. The styles left without a user are removed. Remaining: the full campaign. Building names on the chart belong to O1.62. On the technology chart a state stays on one line, and the longest French building name keeps two lines in a 108 px key (12 px).
- [~] O1.62 · No raw key on a French screen. DAT §14.93, DESIGN_SYSTEM_APP §14.109. One name table per kind of item in both languages, in `shared/src/vocabulary/names.ts`, used by client and server. `client/src/i18n/frenchNames.test.ts` refuses `replace(/_/g, ' ')` and its variants in client, server and shared, and a hard-coded L beside a level in a component; `shared/src/names.test.ts` fails on a missing name. combat-rules and station-windows now read the chart names from the shared table.
- [~] O1.63 · Real tabs on the ship panel. DESIGN_SYSTEM_APP §14.5, DESIGN_SYSTEM §7, DAT §14.89, MANUAL_PLAN §10.88. Owner feedback, 2026-12-25. Flight, Berth, Hold, Cabin, Trade and Systems are tabs: one family of orders at a time. Only families that hold something for this ship are listed, and a ship with one family shows no tab row. The name, state, timer and launch key stay outside. Closed families stay mounted, so typed values survive. The chosen tab follows the commander to the next ship that has it. A round lamp marks work in progress, an amber diamond something that needs a decision. Jumps into a section open its tab. Arrow keys, Home and End, tab roles, finger. Codex in both languages. Lamp rule in `shipLamps.ts`, content rule in `bankContents.ts`, technical proof in `ship-tabs.spec.ts`, played proof in `stationTabs.play.ts` on two desks and a phone. Remaining: the full browser campaign. The "Flight programmes" key is laid out from the first opening of the ship panel. docks, whereabouts.play, population.play and scanSale.play open the right family or read the present label.
<a id="O1-64"></a>
- [~] O1.64 · See the target of a trip before sending. DESIGN_SYSTEM_APP §14.5, GAME_BOOK §4. Owner feedback, 2026-12-25: the trip selector only names the chosen destination. Choosing one in the list, or on the chart, also shows it: the same miniature as its own panel (planet, star, gate, wreck or ship) with its name, type, owner and distance, and the chart moves so that the ship, the course and the target are visible together. The review page keeps that picture. The picture uses only what the player already knows of that world: a contact seen without detail stays a plain silhouette marked as not surveyed. A course to free space shows the point, its coordinates and its distance over an empty chart, with the note that nothing is known there. It never says or hints that something hidden is near: neither the client data nor the refusals of the server may differ between an empty point and one close to an undiscovered body. That rule is proven by a direct request. Desktop and phone, both languages, Codex in the same commit. Built: the review sheet opens with the picture, type, owner and distance of the target, and the chart frames ship, course and target. DESIGN_SYSTEM_APP §14.96, DAT §14.80, MANUAL_PLAN §10.78. The server no longer credits an undiscovered star to a gravity sling or a ram scoop. Remaining: full campaign on the synchronised tree.
<a id="O1-65"></a>
- [~] O1.65 · Radar ranges are visible and alive. DESIGN_SYSTEM_APP §14.9, GAME_BOOK §4, MANUAL_PLAN §4. Owner feedback, 2026-12-25: selecting a ship does not show its own radar, and the ranges do not move. Confirmed in `GalaxyMap.tsx`: `scanHalo` exists only for a world with a telescope and a probe with one, while the server already grants every ship a scan range. Draw the real range of each selected ship, the personal vessel included, with its accessories, and let it follow the ship in flight. Animate every range with the rotating sweep of the telescope. First find why the existing sweep looked still to the owner on a phone. Reduced motion keeps a still but visible ring. The radius comes from the server or from the shared rule it uses, never from a second table. Both languages, Codex in the same commit. Built: every selected ship draws the range the server grants, from the shared `hullRadar`, and the circle follows it in flight. DESIGN_SYSTEM_APP §14.97, DAT §14.81, MANUAL_PLAN §10.79. Cause of the still sweep: a beam one pixel wide at 2.2:1 contrast, a boundary off the glass at the opening zoom, and a backup chart pushed below the glass after a graphics loss. Remaining: full campaign on the synchronised tree, and a check on the owner's own phone.
- [~] O1.66 · No window left in the former interface. DESIGN_SYSTEM_APP §§5, 14, DESIGN_SYSTEM. Follows O1.61. Owner feedback, 2026-12-25: the production selector shown when a building is placed (seen with the Farm, `RecipePicker.tsx`) still wears the former look. Convert it first. First take a complete inventory: every screen, window, panel, card, tooltip, menu, notice and empty or error state, reached as a player and read in the styles, with a capture, the control that opens it, its component, its styles and a verdict (bridge look, former look, mixed). Then convert every window that is not in the bridge look with the shared hardware tokens and instruments, keep the same data and controls, and remove the styles left without a user. The inventory stays in DESIGN_SYSTEM_APP as a table, so that a later window cannot escape it. Desktop and phone captures in both languages. **Inventory done on 2026-12-25** (DESIGN_SYSTEM_APP §14.91): 82 surfaces, fourteen batches of conversion. O1.61 converted eight surfaces, the production window included, and closed four batches. The planet inspector and its notices followed (§14.110), then every wait and failure (§14.111), then the building panels, the plan press and the warehouse (§14.112), then the galaxy panels (§14.113). The entrance, the stations, the settings, the Codex, the registry and custody closed the inventory (§14.114): no surface is former or mixed. Still to prove: the registry, custody and the sleeping world on the project database, the locked goods, the pod reveal and the "cannot run" card in play (all seen with sample answers only), the other surfaces read in the code only, then the full campaign.
- [~] O1.67 · Space debris worth looking at, in orbit and in deep space. GAME_BOOK §22, FLIGHT §§13, 15, 22, DESIGN_SYSTEM_APP §14.28, ANIMATION §2. Owner feedback, 2026-12-25: the player does not know whether debris in radar range show on the galaxy chart, nor whether they can be chosen as a target, perhaps with a recycler, and wants 3 to 5 different 3D models so that they do not look repetitive and cheap. Observed in the code: the server already sends every field inside a radar range (`visibleJunkFields`), the chart draws it and the trip selector offers it as a fixed rendezvous for any piloted hull, while only a hull with the junk collector gathers it. Every field uses the same four procedural pieces of `scenes/three/driftWreckage.ts`, with flat colours and no image map. A field beside a world is drawn like one in deep space. Decided: (1) Five families of field, each with its own large centrepiece and its own small pieces: broken hull ribs, burst cargo containers, torn engine block, solar and antenna wreckage, crushed plating and ore slag. The field id picks the family, so everybody sees the same one and it survives a reload. (2) Real geometry with colour, normal and bump maps, within the current triangle budget at 60 pieces. Reuse shipped hull maps first. New ImageGen maps go to Codex after its renewal. (3) Near a world the field spreads along an arc of the orbit, clear of the world, its label and the ships. In deep space it stays a drifting cloud. Its true position and its hazard radius do not change. (4) The field can be picked by mouse, by touch and from the contact index at every zoom. Its card gives tonnage, danger, required equipment and one order, « Send a ship », which lists first the hulls that carry the collector. (5) Say plainly when no hull can collect, and where the collector is made. (6) A field outside radar range is neither drawn nor named. Codex, both languages, played proof in orbit and in deep space. **Delivered on 2026-12-25.** Five families, arc on the orbit, drifting cloud, one order in the card, Codex in both languages. DESIGN_SYSTEM_APP §14.100, DAT §14.83, MANUAL_PLAN §10.82, ANIMATION §17. No migration and no server rule: `visibleJunkFields` already kept a field out of radar range out of the answer, and a direct request now proves it. The demo career `debris` prepares both captains, with and without a collector. Remaining: full campaign on the synchronised tree.

<a id="O1-75"></a>
- [~] O1.75 · Painted maps for the five debris families. DESIGN_SYSTEM_APP §14.100, DAT §14.83. O1.67 reuses the hull maps already shipped, tinted by the code. Ask the OpenAI API credit (O6.75, 1.50 $ at most) for the colour maps, and compute normal and bump from them, for cracked solar cells, cooled slag, a burnt nozzle, scratched corrugated steel and torn plating with burnt paint, in this order of use. Same triangle count and draw calls. Measure the drawing time before and after. Served on 2026-12-26: five painted sets with normal and height, same triangles and draws, drawing time unchanged within the noise, played before and after at three sizes. → DAT §14.113, DESIGN_SYSTEM_APP §14.130, ASSET_PIPELINE §10.16, MANUAL_PLAN §10.112. Left before `[x]`: the full campaign after integration.

<a id="O1-68"></a>
- [~] O1.68 · Characters with their own face. GAME_BOOK §12, GAME_BIBLE §3, ASSET_PIPELINE §10.14, SCHEMA §122, DAT §14.102, DESIGN_SYSTEM_APP §14.120, MANUAL_PLAN §10.101, BROADCAST §7.1. Owner decision, 2026-07-11: he, she or androgynous. Before this unit there was one picture per people and role, eighteen in all, and no gender. Draw a variant at creation, keep it for life, show it on passes, crew lists and bulletins, and make the French text agree. Existing characters receive theirs from their identifier. The pictures go to the image agent. Decided on 2026-12-26: a gender (she, he, androgynous) and a face number are drawn at creation by one shared function, stored by migration 122 and never changed. In French an androgynous character is described without agreement, in English by "they". Decided while building: three genders at equal odds, three faces for each people, role and gender, so 162 pictures; the draw has its own stream and moves no other draw; the database refuses a later change; stored sale cards and custody receipts receive the look too; a look that is not known is described without agreement. The 162 pictures are in the game (ASSET_PIPELINE §10.14, prompts in ART_DIRECTION, crew faces), accepted by the owner on 2026-12-26; twenty-five androgynous faces were drawn again at the owner’s request, because they read as women. Remaining: the full campaign.

<a id="O1-69"></a>
- [~] O1.69 · The news names the people of a new colony. After O2.39. BROADCAST §§3, 7.1, SCHEMA §074, MANUAL_PLAN §10.1. Owner request, 2026-12-23. The bulletin names the world and its founder only, because no people is recorded. It will carry the mix of the settlers who landed, written with the event and never drawn again. One people is named, several are listed from the largest. An older bulletin keeps its text. Permissions do not change. Both languages, a direct request of an unauthorised reader, played proof. Decided on 2026-12-26: the headcount of each people is stored on the founding event (SCHEMA §128, migration 128), only the ordered names leave the server, equal groups follow Human, Forged, Vess, and an artificial world counts the residents who move there. → DAT §14.109, DESIGN_SYSTEM_APP §14.127, MANUAL_PLAN §10.109. Served; left before `[x]`: the full campaign after integration.

<a id="O2-51"></a>
- [ ] O2.51 · Assign a character to a building for a bonus. GAME_BOOK §12. Owner idea, 2026-12-26: each building accepts only some characters (spaceport: engineer or pilot, never a merchant). After the interiors (O1.76, O1.59). This replaces « never on a building » in the canon.

  Decided by the coordinator, open to revision: (1) one post for each building, any rarity, any people. The strength is the personal statistic of the character (O2.40), with no second figure. (2) The post is optional: an empty one costs nothing and removes nothing. (3) The bonus runs only while the building works and the character is supplied. (4) It never adds to the same effect given by a governor or a docked ship: the best one counts alone. Existing caps stay. (5) The server refuses a role the building does not accept. The screen names the accepted roles and shows the bonus before the confirmation. (6) The character is seen at work inside the building. (7) Every value is `[TUNE]` until a balance round.

  Owner decision, 2026-12-26: the assignment is permanent, as for a governor. The screen says so before the confirmation. The character is lost if the building is destroyed or demolished, with a warning before a demolition, and passes to the winner of a conquest. They follow the world when it is sold, as its governors do.

  | Building | Roles accepted | Bonus |
  |---|---|---|
  | `mine`, `crystal_extractor`, `waterworks`, `smelter`, `refinery`, `fuelcell_plant` | engineer, scientist | output |
  | `farm` | scientist, engineer | output |
  | `lab` | scientist | output |
  | `clinic` | scientist | less illness |
  | `depot`, `warehouse` | merchant, engineer | room |
  | `spaceport` | engineer, pilot | engineer: repairs; pilot: landing wear |
  | `workshop` | engineer, scientist | making time |
  | `shipyard` | engineer, pilot | building time of hulls |
  | `weapon_foundry` | engineer, soldier | making time |
  | `military_district` | soldier, pilot | soldier: ground fire; pilot: making time of vehicles |
  | `telescope`, `obs_station` | scientist, pilot | range |
  | `probe_pad` | scientist, pilot | making time of probes |
  | `research_center` | scientist | unlock cost, within the present cap |
  | `market`, `commerce_district`, `casino` | merchant, diplomat | house fee collected |
  | `residential` | diplomat, merchant | room for residents |
  | `diplomatic_district`, `faction_hq` | diplomat | hails |
  | `stargate_yard`, `artificial_planet_yard` | engineer, scientist | building time |
  | `terraformer` | scientist, engineer | working time |

  The table covers the 29 building types of `shared/src/buildings.ts`. First step of the work: check that each effect exists in the simulation, replace one that does nothing, then measure.

<a id="O1-79"></a>
- [~] O1.79 · Every voice of the game, for every people. Owner request, 2026-12-26. AUDIO_PLAN §§11–12, AUDIO_TAKES, GAME_BIBLE §3, GAME_BOOK §12, DAT §§14.105, 14.130. In the game today, 17 vehicles and links have six spoken lines each and three presenters have three, in English only, with no people. (1) **Done.** The full table is specified in AUDIO_PLAN §12: 15 posts and hulls and six roles for the three peoples and the three genders of O1.68, two automatic links, three presenters, both languages, three takes for each occasion. 1,986 lines, 6.74 $ at most, 7.75 $ with 15 % made again. (2) **Done.** The lines, voices and instructions are in `game/content/voices/`. The Humans are varied and direct, the Forged exact and bound to their covenant, the Vess unhurried and rich. No line reveals something that the player has not discovered, and a receipt never promises a result. (3) **Done.** The owner accepted the trial on 26 December 2026. The 1,986 lines were recorded with `scripts/voice-batch.mjs` the same day. (4) **Done.** One treatment for each people in `effects.json`; the Forged take the robotic level B chosen by the owner (AUDIO_PLAN §12.5). Every file is between −19.6 and −18.9 LUFS and was compared with its text by transcription. To do: a second copy of the originals off this machine. (5) **Served.** The game asks for the voice of the real people and gender of who holds the post, in the language of the interface, and lets a selected character answer (AUDIO_PLAN §12.8). **Order reply** still turns speech off, and a missing file leaves the sound of the machine. Proof: `audio.test.ts` in shared over every line of the table, `recordings.test.ts` in the client, `voices.test.ts` in shared and in server integration. `e2e/tests/voices.spec.ts` in the browser and `checkAudio.mjs` over the whole catalogue pass. Still needed: the listening journeys. (6) **Served.** The credits and the Codex say that the voices are made by AI: the service demands it. The Credits open from the login screen and from Bridge settings, with the licences of the shipped packages (DESIGN_SYSTEM_APP §14.131). Proof: `credits.test.tsx`, `thirdParty.test.ts` and `credits.spec.ts`. Limits: 20 $ over seven days, shared with the images; the service closes on 6 January 2027. Weight to watch: 128 MB for both formats. Proof of the table: `voiceTable.test.ts`. Still needed: played journeys with sound for each people, the full browser campaign and the owner's ear on the series.

<a id="O1-77"></a>
- [~] O1.77 · The planet statistics show the resources again, with what makes and what uses them. GAME_BOOK §10, DESIGN_SYSTEM_APP §14.129, DAT §14.111, MANUAL_PLAN §10.111. Owner feedback, 2026-12-26. Cause: O2.39 placed the three peoples, the Forged workshop and the silicon priorities above the block « Net production by resource », which is now several screens down. That block also gives the net balance only. Decided: (1) the window gets tabs, as the ship panel has since O1.63: Resources, Population, Work. Resources opens first; survival alarms stay above the tabs. (2) Each resource shows its stock, what is produced a day, what is consumed a day and the balance. (3) Opening a resource lists every source and every use: each building with its recipe, each people, visitors, repairs, garrison, workshop and any other flow the simulation counts. The lines add up to the balance; a remainder is named, never hidden. (4) Resources in use come first, the others stay reachable. (5) The figures come from the server, from the same calculation as the simulation, for the owner of the world only. (6) Any other place that hides the same figures, starting with Supplies in the colony panel, gets the same reading. Both languages, phone, keyboard, Codex in the same commit. Built: `computeRates` writes the line that explains each change of a rate, `GET /planets/:id` serves them as `ledger` to the owner only, Planet stats has its three tabs, and Supplies opens the same reading. The workshop and the garrison pay once a day: they are shown apart, outside the balance. No migration. Demonstration: any new captain, and the career `damage battery` for a garrison, a workshop, ships above the world and stopped buildings. Left: the full campaigns.
  - [~] Crusader (inconsistency register, 2026-12-26): the panel of a flying colony gives the same reading, with the same shared types, component and words. Its stores have no rate: the lines are what the next daily service (residents, crews and fuel of the ships with it) and the order payments of the coming game day take, computed by the functions that take them (DAT §14.132). Served to the owner only, by `GET /fleet`. No migration. Left: the integration and browser runs. Its own view stays O1.70.

<a id="O1-70"></a>
- [ ] O1.70 · A Crusader shown as a mobile planet. GAME_BOOK §14, OVERHAUL §O5. Owner decision, 2026-12-25. The Crusader opens a view almost like the ground of a world: its decks, its turrets, its housing, factories, ports and warehouses at their real state, its people and its berths, with space around instead of a horizon. A view of its own with its own specifications, never the colony with another title. Same scene kit as O1.58. What the present panel shows (`CarrierOperations.tsx`, 2026-12-26): people, stock, items, docks and escorts, orders, making of articles, vehicles, probes and hulls, all as lists and figures. Turrets, housing, factories, ports and warehouses have no picture and no state of their own. Played proof, both languages, three sizes. The scene kit is the one accepted under O1.76.
<a id="O1-71"></a>
- [~] O1.71 · Population shown in thousands. GAME_BOOK §10, DESIGN_SYSTEM_APP §14.5. Owner decision, 2026-12-25, purely cosmetic and for the lore. One person of the simulation reads as one thousand: 178 of 12300 is shown as 178k of 12300k, and 18 employed as 18k. Nothing else changes: stored values, rules, costs, rates, server replies and inputs stay the same. Applies to every count of inhabitants: total, maximum, ages, employed, unemployed, jobs, housing, births, deaths, illness, settlers leaving or aboard, forecasts, refusals, notices, news and Codex, in both languages. A named character, a pilot or a governor stays one person. A field where the player types a number of people shows the k beside it and keeps the same number. One shared formatter writes the unit. Proof: unit test of the formatter, played journey on the colony, the settlers and the statistics in both languages, and a direct request showing unchanged server values. Built: one formatter, `packages/shared/src/people.ts`, writes the unit everywhere. DESIGN_SYSTEM_APP §14.98, MANUAL_PLAN §10.80. Proven by unit tests, by a direct request, and played in both languages on the colony, its statistics and the departure of settlers. Remaining: the full campaign.
- [~] O1.72 · The settlement dome. GAME_BOOK §10, DESIGN_SYSTEM_APP §14.5, ASSET_PIPELINE §10. Owner decision, 2026-12-25, purely cosmetic: a world with a population and no building is hard to believe. The surface of every inhabited world shows a small dome where its people live. It is not a building: no plot taken, no cost, no level, no job, no damage, absent from every list and count of buildings. It stands beside the plots, never over one. Selecting it, by mouse, finger or keyboard, opens the affairs of the world: population, supplies, government and statistics, through the windows that already exist, with no new order. Three looks: living, with lit windows, on an inhabited world; derelict, dark, cracked and dusty, on a world its people have left or lost; as new again once the world is settled or taken back. A wild world that never had a colony shows none. The look comes from what the server already lets the viewer know of that world, and it reveals nothing more. Real 3D geometry with colour, normal and bump maps, two levels of detail, quiet under reduced motion, and a mark on the backup display. Both languages, Codex in the same commit. Proof: unit tests of the state, measured drawing cost, played journey on an inhabited world without buildings, on an abandoned one and after its resettlement, with captures at the three sizes. Delivered: `scenes/settlement.ts` (look), `three/settlementPlot.ts` (place), `three/settlementDome.ts` (model), `SettlementCard`, marker and backup key in `ColonyBoard`, and `RuinSurface`, a read-only surface opened from the chart when a level 3 survey shows ruins on a free world. No server field, no migration. Cost on a 20-plot colony with 20 buildings and 20 guns: 24 more draw calls (408 to 432) and 0.5 % more triangles. Proof: unit tests of the look, the place, the model and the card, `settlementRuins.test.ts` by direct request, `settlement-dome.spec.ts`, and `settlementDome.play.ts` from the home page (bare world in both languages on three screens, last departure from Draxath, ruins, resettlement). Remaining: full browser campaign. On a phone held sideways, the docks proof drags the ground until a far port sign stands below the planet header, then taps it.
<a id="O1-74"></a>
- [~] O1.74 · French figures with a point. Seen on 2026-12-25 while proving O1.52: `toFixed` still prints "0.0/60 u" and "168.45 T" in the hull and the warehouse, "+3.9%" in the crew roster, "495825.0 · 492858.5 pc" in the fleet and chart headers, and percentages in `PlanetStats.tsx`. The Codex figures go through `facts.count`, which formats in English. "1 membres" is not put in the singular. To do: one number formatter for each language, with a unit test that refuses `toFixed` in a visible sentence. Built: `routeValue` is that formatter, `client/src/i18n/printedFigures.test.ts` the guard, `localizedBook.test.tsx` reads the French Codex figures, `e2e/tests/french-figures.spec.ts` walks every station in both languages, and French writes N before every level and tier. DAT §14.110, DESIGN_SYSTEM_APP §14.128, MANUAL_PLAN §10.110. « 1 membres » was already corrected (JOURNAL O2.38). Remaining: the full campaign.
- [~] O1.73 · The world keys follow a conquest, a sale or any change of title from every station. DESIGN_SYSTEM_APP §§14.103, 14.108, DAT §14.92, MANUAL_PLAN §10.92. The bridge reads the account again every five seconds, whichever station is open. Proofs: `client/src/titleWatch.test.tsx`, played journey `worldSale.play.ts`. Full campaign not run.

<a id="O6-42"></a>
- [x] O6.42 · Recheck the last departure and a permanent governor with the current population. O6.14, O6.39, OVERHAUL §O6.42, DESIGN_SYSTEM_APP §14.84, MANUAL_PLAN §10.65.

## P0 — Préproduction

### P0.1 Design canon
- [x] docs/GAME_BOOK.md — rule canon (27 sections)
- [x] docs/JOURNAL.md — decision log
- [x] Archaeology sweeps — all branches of the 3 repos and the 2021/2022 artist briefs salvaged
- [x] docs/GAME_BIBLE.md — lore canon (the Silence, three peoples, places, substances, tone)
- [x] docs/DESIGN_GUIDE.md — full mechanical spec, formulae, `[TUNE]` convention
- [x] Balance loop — simulated campaigns, findings and patches in docs/BALANCE_LOG.md

### P0.2 Standards & repository compliance (CLAUDE.md)
- [x] Register CLAUDE.md and the local rules of CLAUDE_PROJECT.md
- [~] Reconcile repo to standards — README/CHANGELOG/DAT/BACKLOG written; verification pending owner review
<a id="P0-runclaude"></a>
- [x] **P0-runclaude — Remote Control launcher that survives an OOM (owner request 2026-12-25)** — `./runClaude` starts `claude remote-control` in the caller's current directory and restarts it after an out-of-memory kill. Claude runs in its own systemd scope, so the launcher and its terminal tab outlive the kill. Contract: `docs/DAT.md` §6.1. **DoD:** `tests/run-claude/test-run-claude` green, including a real kernel OOM kill. Developer tool: no player-visible change, no browser E2E.

<a id="P0.2-factory"></a>
- [x] **P0.2-factory — P2Enjoy software factory method (owner request 2026-12-23)** — `P2Enjoy/software-factory-base` (`886ba5a`) is adapted to this repository for Claude Code **and** Codex. Local adaptations: CLAUDE_PROJECT.md. Proof: `tests/git-hooks/test-hooks`.
- [x] Legacy site removed. The Jekyll site and its workflow are absent from the working tree (`39fdbbe`) and README directs readers to the game rules.

### P0.3 Art direction & design system
- [x] UI prototypes (galaxy map, iso colony and card hand, market, governance) — `docs/design/prototypes/01–04`
- [x] Visual review of the prototypes — DESIGN_SYSTEM_APP §11
- [x] docs/DESIGN_SYSTEM_APP.md — dark P2Enjoy palette, space opera and tube picture (§14)
- [x] **Icon-first command deck / “open the object” management (owner directive 2026-07-23)** — stocks, fabrication, warehouse and ship management show resource and item icons in physical grids, and actions attach to the selected object. Keyboard selection and text labels are complete equivalents. The interaction feel follows UFO: Enemy Unknown, never a copied skin. → GB §9/§17/§26; DG §6/§7/§8.8; DESIGN_SYSTEM_APP §5.1/§9.
- [x] docs/ASSET_PIPELINE.md — sizes, layers, naming and swap contract, 3D models (§10)
- [x] Stub set and its manifest (`generate_stubs.py`, manifest.json)
- [x] HTML prop sheet (`docs/design/props/index.html`)
- [x] Prototypes 05 (card) and 06 (layered lighting), drawn from the HTML sheet
- [x] Full stub catalogue with its gallery (`gallery.html`)
- [~] Sprite/asset production plan — manifest + specs done; artist schedule & 2022-PSD reuse audit remaining
- [x] Ground units are placed like buildings. Their picture is the 3D model (ASSET_PIPELINE §10).
- [x] Prop formats: 3D models in the scenes, still pictures for cards (ASSET_PIPELINE §10).

### P0.3-audio — Audio system (owner request 2026-07-24)
> Spec in [AUDIO_PLAN.md](AUDIO_PLAN.md). Current sound, edit
> procedure, verification and mix are covered in §§8–10 and O1.
- [~] **A — Audio layer (music + industrial ambience + selection SFX)** — per-screen BGM at background volume (`menu`/`galaxy`/`planet`), looping ambience driven by the buildings on the ground (one loop per `BuildingKey`), StarCraft-style one-shot when a unit/ship/hull is selected. `@atg/shared/audio.ts` manifest (anti-drift, live in Codex), `genAudio.mjs` fal generator, Web-Audio `AudioManager` (buses, autoplay-gesture gate, cross-fade, ambience summing), `AudioControls` UI (mute + per-bus sliders, `localStorage`). Tests: shared completeness (unit) + AudioManager (unit) + E2E (controls/mute + `window.__atgAudio` ambience/selection events). → GAME_BOOK §26; DESIGN_SYSTEM_APP §13; ASSET_PIPELINE §9; MANUAL_PLAN Codex Audio; AUDIO_PLAN §0–§7.
  Les sélections sonnent dans Garrison, FlightDeck et sur la carte. Les réponses enregistrées, la spatialisation et le mixage adaptatif suivent AUDIO_PLAN §§8–10, les voix O1.79 (AUDIO_PLAN §12). Les anciens scripts du thème ne font pas partie de la construction du jeu.

### P0.4 Remaining design opens (GAMEBOOK §27)
- [x] Tick-worker language: **TypeScript (Node 22)** → DAT §2
- [x] Planet view renderer: three.js → DAT §2, OVERHAUL §O1
- [x] Climate ↔ ship shields rule → DESIGN_GUIDE §8.8 (deterministic wear without the shield, temperate always safe, buildings exempt)
- [x] Full landing-permission option list → DIPLOMACY §4, implemented and tested
- [x] Fuel-type travel effects table → DESIGN_GUIDE §8.3, BALANCE_LOG Round 25. Built in O2.29
- [x] Black-hole mechanics detail → pure sink, GAME_BOOK §22
- [x] Supernova vs owned/purchased planets → no mitigation, GAME_BOOK §22, FLIGHT §16
- [x] Anti-stagnation beyond depletion → the frontier that grows with each new pilot, alone. GAME_BOOK §27, BALANCE_LOG Round 25
- [x] Route/stargate decay → none by time, use or neglect, GAME_BOOK §6. Endpoint loss is unit O2.24
- [x] Artificial-planet open sub-items → ARTIFICIAL_WORLDS §§2–3. Values stay [TUNE]
- [x] **Balance Round 5 + 5b — build≠install** → BALANCE_LOG, DESIGN_GUIDE §§5.1, 6, 10.1
- [x] **Balance Round 4 — content breadth** → BALANCE_LOG
- [x] **Balance Round 6 — warehouse & planchers fongibles** → BALANCE_LOG, DESIGN_GUIDE §§3.3b, 6
- [x] **Balance Round 7 — topologie de marché & canal manuel** → BALANCE_LOG, DESIGN_GUIDE §§6, 11.2
- [x] Postgres schema (docs/SCHEMA.md), applied by the migrations and checked by the integration suite on a real database
- [x] MVP specification (docs/MVP.md) — the solo-planet vertical slice, acceptance criteria
- [x] Played proof of the solo slice. `soloWorld.play.ts` covers the ten checkpoints of docs/MVP.md in one career, `fullSky.play.ts` a newcomer who registers behind five probes. MVP §§1, 3, 6, 9, DESIGN_SYSTEM_APP §14.55, MANUAL_PLAN §§10.4/10.33.

## P1 — Fondations techniques (GO du responsable, 2026-07-12)

- [~] Monorepo/app scaffolding + containerized dev env (Compose: Postgres, API, worker, client; runDev/runStaging/runProd) → GB §1; DAT §2/§6 — le développement fonctionne ; **reste : Compose staging/prod** (avec le premier déploiement)
- [x] Migrations framework + baseline schema from docs/SCHEMA.md + docs/PROD_MIGRATIONS.md → GB §1; DAT §3 — transactional runner, tested on a real database.
- [x] Deterministic sim core: tick 60 s, event queue, lazy (value, rate, t0) evaluation, seeded-hash generation-RNG, offline catch-up → GB §15; DG §1 — proven by the shared, event and offline-catchup.spec tests.
- [x] Unified game clock. `TIME_SCALE` accelerates the whole simulation (dev/test) → GB §15; DG §1. Delivered under O6 (OVERHAUL §§O6.2–O6.5, O6.20) and proven at ×1, ×3600 and other scales.
- [x] Spatial index (grid hash) + segment-circle interception solver → GB §2/§6; DG §9.2. Migration 061, combat watch and `grid.test.ts` (O6.25).
- [x] Policy/instruction engine core (declarative rulesets + evaluator; manual-first override; stackable conditions; predefined strategy library) → GB §15; DG §9.2/§3.5
- [x] Auth + account lifecycle (starter spawn, account-bind 45 d, new-account combat shield + voids, receive-cap) → GB §19; DG §2.2/§18 — sessions by httpOnly cookie and token hash, politics explained on the Awaken screen (DG §4.1). Combat shield and receive cap in `shared/src/combat.ts` and `server/src/services/combatRules.ts`.
- [~] Seed contract: starter-system generator = reproducible dev seed demonstrating every P2 feature → GB §19; DG §2.2; CLAUDE.md §8 — le seed passe par `registerPlayer`, avec deux comptes de démonstration (voisin garanti à 150–240 pc) et un compte multi-starter, idempotent. **Reste** : couvrir chaque fonction de P2.
- [x] Observability baseline (structured logs, health/readiness, correlation ids; no secrets) → CLAUDE.md §20. Delivered by O6.25, DAT §14.28.
- [~] CI: unit + integration + Playwright E2E + visual-capture harness → CLAUDE.md §15/§16 — unité O6.28

## P2 — MVP « one planet, solo » (chaque unité = mécanique GAMEBOOK)

- [~] Universe gen: bodies, seeds-as-DNA, planet rolls (size/climate/quality/tiles), star rolls (type, hidden stock, R_nova) → GB §2/§3/§22; DG §2.1 — tirages déterministes en jeu et testés. **Restent** : ceintures denses hors poches (P3 carte), poids des étoiles S/M/L à équilibrer.
- [x] Starter spawn: Fermi pocket and its guarantees → GB §19/§22; DG §2.2 — anti-softlock : telescope, probe_pad, depot et mine connus au départ (pose payante), dotation de 280 T [TUNE] sous le frein de stockage, bandeau « First steps ». Preuves : spawn.test, spawn-grant.test, spawn-visual.spec. Isolement des coques, étoiles des mondes fondateurs et code 503 : O6.26.
- [x] **Pocket luck & frontière latente** → GB §19; DG §2.2b — multi-starters, mondes bonus lointains et invisibles, richesse, bâtiments abandonnés et étoile propre, toutes valeurs [TUNE]. Preuves : spawn-luck.test, latent-frontier.spec, compte `lucky-26@atg.local` du seed.
- [x] Isometric planet view → GB §17/§26 — scène 3D, ASSET_PIPELINE §10.
- [x] Card hand UI: construction cards, unlock/place phases, demolish 50 %, costs chips → GB §9/§18; DG §5/§6 — catalogue exhaustif, états avec raison, démolition en deux temps, effets par carte.

- [x] **Card hand v2** → GB §17; DESIGN_SYSTEM_APP §5 — main filtrée selon le monde. Une carte non déverrouillée et non actionnable reste dans « Technology DNA ». Une carte déverrouillée reste en main avec la raison du blocage. Repli sur une tranche nommée de 64 px. Preuve : card-hand-fold.spec.
- [x] **Télescope = bâtiment sur tuile** → GB §9; ASSET_PIPELINE — un seul par monde, la portée monte par niveau (migration 025). `probe_pad` reste sans tuile. Preuve : telescope-migration.test.
- [x] **Politique d'instances par bâtiment** (validée 2026-07-20) → GB §9; DG §5.1; Codex — `maxInstances` par bâtiment, appliqué par le service. MULTIPLE (plafonné par les tuiles et les gisements) : mine et crystal_extractor (1 par gisement), farm, waterworks, smelter, refinery, fuelcell_plant, depot, warehouse, spaceport, market, shipyard, military_district, weapon_foundry, probe_pad. SINGLE : telescope, clinic, terraformer, residential, workshop, lab, research_center, obs_station, diplomatic_district, commerce_district, casino, faction_hq, stargate_yard, artificial_planet_yard. Le chapitre « Buildings » explique chaque type disponible sur la planète ouverte. Preuve : codexBuildings.test.
- [x] **Stats planète : production nette par ressource et par jour** → GB §10; DG §3.4 — servie par les taux du serveur dans les statistiques de la planète.
- [x] **Recruitment : refus « compte de moins de 45 j » expliqué** → GB §19; DG §11.4 — le verrou, son seuil et sa date s'affichent avant le clic, et le serveur refuse la requête directe.
### P2.pop — Population, emploi et exode v2 (mécanique centrale)

- [x] <a id="O6-14"></a> O6.14 · Dernier habitant (POP_V2_PLAN BD.1, DESIGN_GUIDE §3.2-v2 k, BALANCE_LOG Round 14). Détecter le dernier habitant sur le total, contrôler le départ, l'héritage et les horloges. Conserver la courbe de rendement. Couvrir les deux échelles et le Codex. Premier recensement de la colonie relancée vérifié à ×1 et à ×3600 (extinction.test).

> Contrat : [`docs/POP_V2_PLAN.md`](POP_V2_PLAN.md) et DESIGN_GUIDE §3.2-v2.
> Les valeurs restent [TUNE] et changent après simulation.

- [x] Spec chiffrée → DESIGN_GUIDE §3.2-v2 (a–m), GB §10.
- [x] **Ancres d'équilibrage (validées 2026-07-19)** → DG §3.2-v2 m : postes saturés J+20 et exode rentable J+35 ; négligence 10 j réversible, 30 j fatale ; famine 10 j, soif 3 j, oxygène instantané ; pyramide stable ≈ 18/55/27.
- [x] Croissance ∝ efficience moyenne × flux de vie local (les imports ne font pas croître) → DG §3.2-v2.
- [x] Emploi universel → DG §3.2-v2, §3.4 : chaque type emploie. Le service d'un bâtiment non industriel est actif ou inactif, sans seuil de personnel.
- [x] Optimums selon la population et cloche entière, sans multiplicateur global de planète → DG §3.4.
- [x] Chômage au-delà de 7 % : morts après 3 j consécutifs, sauf pendant la grâce de colonie de 14 j → DG §3.2-v2 g. Preuve : colony-loop.test.
- [x] Horloges de mort planétaires → DG §3.2-v2 i : échéances fixes pour l'eau et les vivres, oxygène instantané, ambiant sur temperate. Dates et alarmes projetées servies par l'API.
- [x] Médicaments optionnels par âge → DG §3.2-v2 : ils réduisent la maladie, sans horloge ni effet sur la natalité, et le surplus se vend.
- [x] Démographie en trois catégories → DG §3.2-v2 : pyramide, rations pondérées, morts et exodés comptés.
- [x] Natalité → DG §3.2-v2 : residential L1 l'établit, L2/L3 l'augmentent. L'autre voie est l'arrivée de population par transport civil. Il n'existe aucun marché de population.
- [x] **Clinique** → DG §5.1 : réduit la maladie de 10/20/35 % selon le niveau.
- [x] Dépassement du cap autorisé, maladie et mortalité paraboliques → DG §3.2-v2.
- [x] Embarquement par catégorie (enfants, actifs, seniors), sans garde-fou moral → DG §3.2-v2 : manifeste exact, personnel réduit au prorata, morts de route réparties.
- [x] Intel : morts et exodés par catégorie visibles au télescope de palier 3 au moins, champ absent en dessous.
- [x] Extinction → DG §3.2-v2 k : perte de propriété à P = 0, bâtiments, techniques, stocks et gisements conservés, gouverneurs morts, recolonisation avec une grâce neuve. **À surveiller en simulation** : siège, extinction puis recolonisation comme conquête lente sans pillage.
- [x] Campagnes simulées d'équilibrage → BALANCE_LOG Round 9, simulateur `tools/balance/pop_v2_sim.py`.
- [x] Implémentation démographique → production, `pop_daily`, emploi, clinique, statistiques, alarmes, embarquement, extinction et intel. Preuves : popv2.test, population.test, colony-loop.test, extinction.test.
- [x] Départ de 350 habitants en pyramide stable → DG §2.2.
- [x] Tech tree runtime: global DAG, seed mask, never-gated set, unlock = permanent knowledge, production needs live infra → GB §18; DG §5 — 36 nœuds, masques de gouvernance compris.
- [x] Building catalog complet (**29**) avec effets par niveau, coûts, une tuile et adaptations de climat → GB §9/§25; DG §5.1 — montée de niveau avec production coupée pendant le chantier. Le logement règle les naissances, la capacité dépend de la taille et de la qualité du monde.
- [x] Industry: one-recipe queues, throughput ladder, retool 24 h, refinery→cells, fuelcell_plant line, max 1 extracteur/gisement → GB §9; DG §6/§3.3 — retool instantané une fois par 24 h pour un Industrialist [TUNE], durées réduites du monde-forge (DG §4.1). Preuve : retool.test.
- [x] Mining + trace mining, deposit depletion + projected-dry-date UI → GB §3; DG §3.3 — un gisement épuisé l'est définitivement.
- [x] Fungible storage: base allowance S/M/L, depot ladder + level costs, one-sided brake, halt at cap, overfill-on-delivery, fuel shares cap → GB §9; DG §3.3b — seule la production s'arrête au cap. Échéances et taux comptent les réserves des pools (O6.27).
- [x] Population sim v2 → GB §10; DG §3.2-v2 — matérialisée chaque jour de jeu, lisible dans les statistiques de la planète.
- [x] Efficiency engine: asymmetric bell E(u), per-domain/per-resource `u`, G, runPct; live dot + limiting factor + planet stats page → GB §10; DG §3.4 — courbe de stockage en direct. Preuves : storageReading.test, storage-curve.spec.
- [x] Governance v1: masks (intersection), preview screen (obligatoire), personal-ship temp governor, small/medium/large requirements, half-efficiency rule → GB §11/§21; DG §4.1 — l'installation d'un gouverneur est permanente et se confirme au clavier. Preuves : governance.test, governance.spec. Preuves jouées : O3.6.
- [x] Sol de terrain par climat et emplacements de tuiles révélés au survol et au placement → sols 3D, ASSET_PIPELINE §10.3.
- [~] Warehouse: balances S/M/L véhicules + items, zéro conso, tampon libre 2M/2S/10, blocage d'usine, public/privé, entrées/sorties manuelles du privé → GB §9; DG §6 — en jeu : balances séparées sans débordement, coque rangée à quai sur son monde (personnelle et sonde exclues) qui libère son équipage et ne consomme rien, sortie vers un dock libre en 1/3/6 h selon la taille [TUNE], balances d'objets, attente d'une usine sans place, public et privé, stationnement des alliés (DIPLOMACY §4). Preuves : warehouse.test, warehouse.spec. **Reste** : le choix par entrepôt et ses preuves, O3.5
- [x] Depot/warehouse/NFT states machine (installed/warehoused/cargo/escrow/NFT-locked/packing) → GB §9/§16; DG §7/§14
  - [~] **Fret de véhicules** : une unité au sol ou une coque Cargo, Civil ou Combat posable quitte l’entrepôt pour la soute d’un transporteur à quai, voyage inerte et rejoint une place privée de même taille à destination. S, M et L occupent 1, 2 et 4 conteneurs, partagés avec les marchandises, les objets et les colis scellés. Même numéro, mêmes dégâts, équipements et réserves. Refus sans effet pour siège, combat, travaux, vente, scellé, équipage, soute non vide, capacité ou droit de l’hôte. Le chargement suit le titre du transporteur et disparaît avec lui. Commandes dans l’entrepôt et la coque, manuel dans les deux langues. Migration 103. → VEHICLE_FREIGHT.md ; GB §9/14/16 ; DG §§6–7 ; SCHEMA §060/103 ; MANUAL_PLAN §5. Preuves : `vehicleFreight.test` (partagé, client, PostgreSQL), `vehicleFreight.spec`, `vehicleFreight.play` joué à ×1440, captures relues. Reste : campagne technique complète après intégration.
- [x] Offline catch-up correctness E2E (log off / return, zero drift) → GB §15; DG §1 — offline-catchup.spec.

### P2.codex — Player Codex (in-game manual)

> Spec: `docs/MANUAL_PLAN.md`. The rule that ties every visible change to its
> Codex section, without spoiler, is in MANUAL_PLAN §5.

- [x] Codex spec → MANUAL_PLAN.md, DAT, DESIGN_SYSTEM_APP
- [x] Codex delivery shell: rail entry on every screen, dialog overlay, chapter of the current screen, "Exact rule" disclosure → DESIGN_SYSTEM_APP §5; CLAUDE.md §7/§22
- [x] Single-source number binding: every documented value is read from `@atg/shared` → `facts.test.ts`
- [x] Section: Deposits & mining → GB §3/§8/§24; DG §3.3
- [x] Section: Population → GB §10; DG §3.2-v2
- [x] Section: Efficiency & employment → GB §10; DG §3.4
- [x] Codex E2E (opens from Galaxy/Planet/Market, contextual section, disclosure, live values, 1280×800 bounds) → `codex.spec.ts`
- [x] Doc-integrity: every document cites the canonical path `docs/GAME_BOOK.md`

## P3 — Galaxie & mouvement

- [~] Galaxy map three.js: star field 3D-style, 2D nav, fog-of-war, 3D bodies → GB §2/§17/§26 — en jeu, paliers d'observation compris. Les débris suivent O1.67. **Restent à vérifier** : ceintures denses, routes.
- [~] Telescopes: scope +200 per level, one telescope per world, intel tiers L1/L2/L3 (heading/destination/manifest + junk & harvest attribution) → GB §4/§20; DG §9.2 — en jeu : union des cercles, intel planétaire par paliers 0–4 (le meilleur télescope couvrant [TUNE], +1 scientifique plafonné DG §4.1, sonde à portée = deep sight), monde hors portée introuvable en requête directe, intel des vaisseaux (COMBAT §2), copies de relevés vendables. Preuves : intel.test, intel.spec. Copie payée jouée dans scanSale (O3.6). Attribution des débris et des récoltes : O2.27.
- [x] Probes: solar sail, crewless, scanning, build cap → GB §4/§14; DG §8.1-v3.
- [~] **Halo télescope à la sélection** → GB §4; DESIGN_SYSTEM_APP — un monde possédé au télescope actif montre un voile de 5 %, un liseré de 22 % et un secteur de balayage au rayon 60 + 200 × niveau, mouvement réduit respecté. Le brouillard réel ne change pas. Captures : O1.38.
- [x] **Cercles d'autonomie du vaisseau sélectionné** → GB §6; DG §8.4 — rouge à 0,95 de la distance de panne sèche, vert à 0,45 pour l'aller-retour, sauf vaisseau personnel et sonde.
- [x] **Sprites de stock HUD** → DESIGN_SYSTEM_APP §5.1 — spécimens 3D, O1.38.
- [x] **Sondes L3 & multi-carburant** → GB §4/§6/§14; DG §8.1–8.3 — réservoir multi-carburant, ancrage et transfert, moteurs figés au chantier. MASTER_PLAN W1 à W3, attaque nulle pendant un transfert prouvée par combat-anchor.test.
- [~] **Sondes v3 : le carburant** (W1–W4). Trois niveaux avec surcoûts cumulatifs et aire active de niveau au moins égal. L1 donne une vue de 60 pc à l’arrivée. L2 ajoute le télescope embarqué (260 pc, même en transit) et réduit le survol de moitié. L3 conserve les capacités de L2 et peut s’ancrer à un vaisseau arrêté pour le ravitailler à 20 u par heure de jeu. Le transfert interrompu se règle au prorata. Réservoir de 70 u et consommation de 0,05 u/pc (1 400 pc à plein). Dotation de 25 % puisée dans le stock du monde de départ. Survol à 0,06/0,03/0,03 u par jour. Coque de 50 points. Plein à une étoile située à 8 pc au plus contre 10 points, destruction au cinquième prélèvement sans réparation [TUNE]. Le quota partagé du monde compte les constructions des dernières 24 heures de jeu, y compris les sondes détruites ou parties, à raison de cinq par aire active. Exposition du couple ancré au combat et règlement au prorata après annulation ou destruction prouvés par combat-anchor.test → GB §4/§14, DG §8.1-v3, FLIGHT §2/§9/§12.
- [x] **Sondes v2** → GB §4/§14; DG §8.1–8.2 — construction et envoi séparés. La sonde neuve survole son monde, qui paie le survol. L'envoi prend la première disponible et refuse sans sonde. Aucune limite de flotte, seul le cap de production compte. Vitesse 120 pc/j. Preuve : ships.test.
- [~] Free flight: segments, speedEff/burnEff (weight), fuel×engine matrix, derived range UI, course changes → GB §6/§14; DG §8.2–8.4/§9.1 — en jeu : position interpolée, arrivée par événement, carburant payé au départ, effets du carburant (O2.29), poids, changement de cap (O2.25), cercles d’autonomie, horloges de mort.
- [~] Death clocks: fuel-out=stranded (recoverable), survival-out=ownership strip; salvage claims (claim rig 2 h) → GB §6; DG §8.8/§10.3 — en jeu : panne sèche en survol ou à l'arrêt (`stranded`, ravitaillement ou transfert possible), provisions épuisées (équipage mort, épave sans propriétaire), réclamation immobile à 1 pc au plus pendant 2 h de jeu, revérifiée à l'échéance. Preuves : survival.test, claim.test, survival.spec, claim.spec. **Restent** : remettre un équipage hors quai (remorquage ou transfert de proximité), butin des objets d'une épave.
- [~] Hovering: own-planet drain vs ship-stock drain, auto-trade policy bounds (3× census), survival alarm + auto-flee → GB §7; DG §3.5 — en jeu : le monde possédé paie carburant et vivres après sa population, tout ou rien par ressource, sinon la coque paie. Ravitaillement, transfert entre ses coques à 1 pc au plus, alarme à 25 % de capacité, retour automatique armé par défaut et désarmable, à portée du réservoir seulement. Trois règles d'achat automatique par coque au plus [TUNE], bornées à trois fois le recensement (O3.3). Preuves : hover.test, survival.test, auto-trade.test, provision.spec.
- [~] Stars: harvest gradient (d_safe/d_max), hidden stock, flare under a secret per-star share (O2.49), supernova event + annihilation radius, L-star→black hole → GB §22; DG §2.1/§8.8 — en jeu : récolte à l'arrêt à 8 pc au plus, type de carburant apparié, réservoir plein qui replie le gréement, éruption visible sans révéler le stock, annihilation strictement sous R_nova, étoile L en trou noir. Preuves : harvest.test, harvest.spec.
- [x] Black holes: junk sink zéro conséquence → GB §22 — largage à 5 pc au plus consommé sans créer de champ. Preuve : junk.test.
- [~] Space junk: creation (kills/dumps), hazard fields, decay 10 %/day, dump limits, attribution L3, no-dump zone starters, collection 30 T/day → GB §22; DG §10.4 — en jeu : champs par cellule, largage, dégâts, collecteur, épaves de supernova et de combat. Attribution au niveau 3 : O2.27. Traversée en vol : O2.26. Preuves : junk.test, junk.spec. **Reste** : la boucle jouée du recyclage, O4.20.
- [~] Climate shields: hull wear 5 %/day sans bouclier (hot/cold/poison-harvest/black-hole/flare zones), temperate exempt, bâtiments exempts → GB §27(settled); DG §8.8 — en jeu : sources additives, plancher à 1 HP, coque métamorphe avec une adaptation active, sonde exclue, usure affichée par jour. Réparation d'atelier : DG §8.7. Voir O2.21 pour l’usure du treuil de Nox et COMBAT §9 pour les pertes au combat. Preuves : wear.test, repair.test, shields.spec, repair.spec.
- [~] Ship fitting: 9 hulls + personal + probe, slots par coque, upgrades ×2 niveaux, accessoires, overlays visuels composités → GB §14; DG §8.1–8.2; ASSET_PIPELINE §2 — en jeu : chantier L1 = coques S et M, L2 = M à −25 %, L3 = coques L, coût payé au lancement, 12/24/72 h pour S/M/L [TUNE], coque livrée au propriétaire du monde à l'achèvement, file visible, emplacements, améliorations, accessoires, équipage minimal, atterrissage des Combat S et poids. Preuves : shipyard.test, gear.test.
- [x] Personal ship: invulnérable, owned/ally moves only, temp-governor, gouvernance preview instrument → GB §21 — gouverneur temporaire à quai, sans bonus de rareté.
- [~] Stargates: build/split-cost consent, tolls hard-gate + whitelist, traversal, exit scatter seeded U(0–15), death-with-endpoint, moving endpoints (artificial planets) → GB §6; DG §9.3–9.4 — en jeu : chantier de 48 h [TUNE], une porte par paire, consentement à parts égales avec refus atomique, proposition valable 48 h réelles [TUNE], péage exempté pour les deux propriétaires d'extrémité, une traversée par tick et par direction, vaisseau personnel vers ses mondes seulement, laissez-passer privés (DIPLOMACY §4), extrémités mobiles (ARTIFICIAL_WORLDS §6). Preuves : stargates.test, stargate-consent.test, stargates.spec. Sortie dans le vide après la perte d’une extrémité : O2.24, O2.36 et O6.36

## P4 — Multijoueur, social & économie

- [x] Ping/ping-back (quota 20/day + diplo bonus), chat channels, multi-party channels (diplo worlds) → GB §5/§11; DG §15/§4.1; DIPLOMACY — un appel en attente par couple, la réponse ouvre le seul canal de la paire. Preuves : comms.test, diplomacy.test.
- [~] Shares: planets/telescopes, revocable; scientific deep-sight scans shareable/sellable → GB §5/§11; DG §4.1 — En jeu. Copie de relevé payée jouée dans scanSale (O3.6).
- [x] Markets: slots = level (1/2/3), fixed-rate L1, AMM pools L2 (seeding=pricing, 25 bp LP/25 bp house, L3 LP 20 bp), daily/absolute limits, whitelists → GB §9/§13; DG §11.1–11.2 — échange à quai, soute contre stock. Un changement de taux par minute au plus. Les réserves des pools comptent dans le cap et le census, et le prix d'un pool ne sert jamais d'oracle. LP visiteurs et enchères : EXCHANGE. Preuves : market.test, amm.test, amm.spec.
- [x] Cells-star routing + double-fee cross trades + hospitality triad nudge → GB §13; DG §11.2 — meilleure exécution entre pools directs et deux jambes, règlement atomique, conseil de triade selon la portée du télescope. Preuves : route.test, route.spec. Aucun badge sur la carte pour les mondes voisins.
- [x] Merchant-planet innate trading (survie+fuel, keep-floor, fixed rate) → GB §9; DG §11.2 — gouvernance toute mercantile revérifiée à chaque achat, plancher jamais entamé, achat possible en survol sans droit d'atterrir. Preuve : innate-trading.test.
- [x] Manual channel: public-warehouse browse (docked; orbital pour alliés avec grant), offers (limits 1/couple, 20/day, 48 h), résolution manuelle → GB §9; DG §6 — un entrepôt est privé par défaut [TUNE], montants seuls montrés, règlement physique, contre-offre. Preuves : manual.test, manual.spec.
- [x] Auctions/buy-now: system escrow (movable only), second-price+reserve, bond 1 % cells, relist cooldown, mask disclosure, escrow-return-before-plunder, listed-planets-attackable → GB §13; DG §11.3
- [x] Recruitment pods: census-driven pricing (impact immédiat, floor, cap 10/day), rarity table, roles, peoples, stat rolls U(0.5,1.5), account locks 45/60 d → GB §12/§13; DG §11.4 — paiement physique depuis un monde possédé, compte de moins de 45 j refusé, PNJ lié 60 j. Preuves : pods.test, pods.spec. Chaque statistique tirée agit et sa fiche dit ce qu’elle fait : O2.40
- [x] Global census job 4×/day: global totals only, jamais de ventilation → GB §13; DG §11.5 — cadence `CENSUS_PER_DAY` [TUNE], gisements exclus, pools et dépôts compris. Preuves : census.test, census.spec.
- [~] Docks: counts par niveau (2S/+2M/+2L), hull ≤ size, réservations, dwell 24 h + éviction, deployment times (sol direct, espace = dock libre) → GB §9; DG §5.1/§6 — en jeu : atterrir est un acte explicite depuis le survol, la politique la plus permissive des ports prévaut, la capacité vaut pour tous dès qu'un port est actif, un monde possédé sans port actif accueille son propriétaire, personnel, sonde et Combat S exemptés, docks réservés pour soi 0–2 [TUNE], séjour de 1 à 720 h (24 h par défaut [TUNE]), usure d’atterrissage, politiques amis et voisins (DIPLOMACY §4), disponibilité lue dans la revue de route. Preuves : docks.test, docks.spec. **Restent** : les places des nouvelles coques (O2.37), l'arbitrage sanctuaire/siège du Combat-S (à vérifier).
- [~] Settlers & colonization: fractional accumulator, civil-pilot effects, colony fitting, establishment 72 h, 14 d grace (no conquest, no a2g), spaceport-upgrade nudge → GB §12/§19; DG §3.2/§12 — en jeu : colonisateur en soute, embarquement par catégorie, caps de 200/800/3 000 passagers, péage déterministe par route et réduit par le pilote, colonie d'au moins 200 sur un monde sauvage non toxique, établissement en 72 h qui livre le manifeste, le dépôt, le port et la soute, consomme le vaisseau et lie les PNJ, grâce de 14 j. Preuves : colonization.test, colonization.spec. **Restent** : le conseil d’agrandir le port (O2.37), l'échelle pilote par rareté [TUNE], les effets du pilote civil au-delà du péage
- [x] **Réforme colonisation anti-soft-lock** → GB §18/§19.3/§12 ; DG §5/§6/§12 ; SCHEMA 041 ; MANUAL_PLAN §6 — le spaceport L1 et `colony_program` ne sont jamais masqués (L2/L3 suivent le seed). Le port fabrique le colonisateur, payé en basiques seulement [TUNE]. Le premier est gratuit une fois par monde (`bodies.free_colonizer_granted`), et ce don suit la propriété. Le colonisateur voyage en soute. Preuve : colonization.test.
- [~] Planet trading inter-joueurs (governors transfer with world; mask disclosure) → GB §19; DG §12 — En jeu. Vente jouée entre deux comptes dans worldSale (O3.6).
- [~] **Verrou anti-blanchiment du monde de départ (Balance Round 10, 10-M1)** : l'origine et l'échéance de 45 jours survivent à l'extinction et à la supernova (migration 042). La vente, l'occupation, la garde et la frappe les contrôlent côté serveur. Sans ce verrou, des inscriptions en série permettraient de rassembler des mondes gratuits. Refus de vente et d'occupation prouvés, aussi après recolonisation, dans foundingBond (O3.6) → GB §19; DG §2.2b/§12; BALANCE_LOG Round 10
- [~] Factions: charter mint (3+, 500 cells), moderators invite/ban, banners visibles, faction ping, rules-as-lore (jamais enforced) → GB §23; DG §15 — En jeu. Signal adressé à une faction et bannière retirée joués dans factionHail (O3.6).
- [~] Allied systems: warehouse parking (config/planète+warehouse, owner-only retrieval), allied install (host slots + host resources, guest control), impound 72 h on status loss → GB §9; DG §6 — En jeu, sauf l'accord propre à chaque entrepôt : O3.5.
- [x] NPC lifecycle: binding permanent + warehouse crew release (seul point de sortie), governor permanence, host-fate, strictest-bind inheritance → GB §12; DG §4.2/§11.4 Founding expeditions release their crew, GB §12.

## P5 — Combat & conquête

- [x] Deterministic combat: simultaneous rounds, ATK/DEF/mit, resolution at arrival state, no live RNG → GB §20; DG §10.1–10.2
- [~] Initiator/disengage rules: engagement groups, initiator lock 20 rds, escape = ceil(3×spd ratio) cap 8, structures never disengage → DG §9.2 — En jeu, retrait compris (`combatRules.test.ts`).
- [~] Interception: attack postures, r_engage, policy targeting (focus-fire), OBS umbrellas + small-fighter external-OBS ×0.6 → GB §6/§14; DG §9.2/§10.1 — En jeu, appui d'une escorte en mouvement compris (O4.18).
- [~] Ground defense: unit catalog complet, garrison slots pondérés (L1/2/3=1/2/3), atmospheric targeting matrix, buildings untargetable si garnison>0, building HP ×10, cannon hover-band range → GB §25; DG §10.1 — En jeu, positions au sol sur la vue de la colonie comprises (O4.19).
- [~] Unit production: military_district queues (rate stack), unit cards unlocks, per-unit costs, build≠install (transport 1/2/4 conteneurs, install/uninstall 6 h, siege lock, concurrency 3, upkeep installed-only + offline≠garrison) → GB §9; DG §5.1/§6/§10.1 — En jeu, prix remisé en Défense compris (O4.18).
- [~] Hijack: defenselessness, 2 h adjacency, crewed-fueled immunity → GB §6/§14(hist.); DG §10.3 — En jeu. Abordage joué sur les deux comptes : O4.20.
- [~] Conquest: defenses destroyed → forced landing → 24 h hold → plunder 25 % (warehouses = THE spoil, items census-value, escrow exclus), governor transfer, protections (starter/colony/new-account/sanctuary) → GB §9/§11/§12; DG §10.3 — En jeu. Occupation jouée des deux côtés : O4.20.
- [~] Sanctuary runtime: full-diplo + diplomatic_district L3, ground+docked-with-rights truce, hover=espace normal, unconquerable, Combat-dock sur grant explicite → GB §11; DG §4.1 — En jeu. Trêve à quai et combat en orbite joués dans landingClearance (O3.6).
- [~] Governance privileges & stacking runtime: 6 privilèges innés, stacking base×{1,1.6,2.0}, caps (intel +1), constants-not-rolls → GB §11; DG §4.1 — En jeu. Plafond de trois voix mesuré sur une vraie commande : O4.20.
- [~] Junk from combat + salvage economy loop (recyclers) → GB §22; DG §10.4 — En jeu. Boucle jouée épave, collecte, recyclage : O4.20.

## P6 — Monétisation & pont NFT

- [~] Stripe: €2.99/€9.99×5, premium floors clamp (A/B jamais), spawn-near-buyer, webhook→generator → GB §19; DG §16/§2.2
- [~] NFT bridge: warehouse-only freeze, packing 48 h (damage-only cancel), custodial mode (attackable, deed rewrite), burn-to-minter 60 d, account locks, relayer Polygon (contrats .blockchain moins GameEngine) → GB §16; DG §14
- [x] Mintable set complet (planets/ships/NPCs/derived/cards/units) + starter never-mintable → GB §16; DG §14
- [~] Supply monitor fiat→deposits vs cells-inflation target → DG §16/§19; BALANCE_LOG M1 and Round 44. The regulator that reads it is O5.20.

## P7 — Endgame & préparation lancement

- [~] Artificial planets: yard T5, coûts, mobilité 0.5 pc/day + 200 cells/day, integral moving Stargate, no deposits, planet-like combat → GB §3/§6/§25; DG §13
- [x] Terraformer (+1 qualité, une fois) ; shipyard L3 / heavy tiers → GB §25; DG §5.1
- [~] Balance monitors M1–M12 instrumentés en métriques live → BALANCE_LOG
- [~] User manual + onboarding « first hour » → GB §19; DG §17; CLAUDE.md §7 — the in-app manual is P2.codex, the first hour is O1.30, the `?` key opens the chapter of the current screen. Remains: the full campaign of O1.53
- [~] Accessibility pass + i18n foundation (EN/FR) → DESIGN_SYSTEM_APP §8, §14.47 and CLAUDE.md §22/§23. O1.33 delivered the shared preferences, motion policy, focus, command search and bilingual bridge. Continue the station-by-station check.
- [ ] Staging + PROD_MIGRATIONS baseline + deployment rehearsal → CLAUDE.md §12. The production value of `TIME_SCALE` is 4 (O6.54).

---

*Chaque unité ci-dessus n'est `[x]` qu'après : tests propres (unit/E2E/API),
vérification visuelle, ET revue de conformité contre les sections GB/DG
citées — la réf de fonctionnement fait partie de la Definition of Done.*
