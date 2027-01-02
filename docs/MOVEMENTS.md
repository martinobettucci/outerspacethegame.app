<!-- @spec docs/BACKLOG.md#O1-92 | docs/MOVEMENTS.md §§H01–H13 | docs/ANIMATION.md §32 | docs/DAT.md §14.221 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.143, 14.144, 14.190, 14.232 | docs/MANUAL_PLAN.md §10.210 | docs/AUDIO_PLAN.md §21 -->
<!-- @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§16–18, 28–29, 32 | docs/ANIMATION.md §31 | docs/DAT.md §14.215 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.226 | docs/MANUAL_PLAN.md §10.204 | docs/AUDIO_PLAN.md §20 -->
<!-- @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§24–27 | docs/ANIMATION.md §30 | docs/DAT.md §14.210 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.221 | docs/MANUAL_PLAN.md §10.199 | docs/AUDIO_PLAN.md §19 -->
<!-- @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§11, 19–21 | docs/ANIMATION.md §28 | docs/DAT.md §14.208 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.219 | docs/MANUAL_PLAN.md §10.197 -->
<!-- @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§08, 13–15, 22 | docs/ANIMATION.md §29 | docs/DAT.md §14.209 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.220 | docs/MANUAL_PLAN.md §10.198 -->
<!-- @spec docs/BACKLOG.md#O1-90 | docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-59 | docs/AUDIO_PLAN.md §16 | docs/ASSET_PIPELINE.md §10.19 | docs/DAT.md §14.188 -->
<!-- @spec docs/BACKLOG.md#O5-51 | docs/DAT.md §14.229 | docs/SCHEMA.md §175 | docs/DESIGN_SYSTEM_APP.md §14.240 | docs/MANUAL_PLAN.md §10.215 -->
<!-- @spec docs/BACKLOG.md#O5-40 | docs/DESIGN_GUIDE.md §6.4 | docs/MOVEMENTS.md §32 | docs/DAT.md §14.183 -->
<!-- @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§04–07, 23 | docs/ANIMATION.md §27 | docs/DAT.md §14.184 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.184 | docs/MANUAL_PLAN.md §10.161 -->
<!-- @spec docs/BACKLOG.md#O5-38 | docs/DESIGN_GUIDE.md §3.4.1 | docs/GAME_BOOK.md §10 | docs/DAT.md §14.173 | docs/DESIGN_SYSTEM_APP.md §14.174 | docs/MANUAL_PLAN.md §10.152 -->
<!-- @spec docs/BACKLOG.md#O1-105 | docs/MOVEMENTS.md §§01–03, 30–31 | docs/ANIMATION.md §25 | docs/DAT.md §14.175 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.176 | docs/MANUAL_PLAN.md §10.153 -->
<!-- @spec docs/BACKLOG.md#O1-90 | docs/BACKLOG.md#O1-91 | docs/AUDIO_PLAN.md §15 | docs/ASSET_PIPELINE.md §10.18 | docs/MOVEMENTS.md §§01–03 | docs/DAT.md §14.170 -->
<!-- @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§09, 10, 12 | docs/ANIMATION.md §24 | docs/DAT.md §14.172 | docs/DESIGN_SYSTEM_APP.md §14.173 | docs/MANUAL_PLAN.md §10.151 -->
<!-- @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§02, 03 | docs/ANIMATION.md §23 | docs/DAT.md §14.168 | docs/DESIGN_SYSTEM_APP.md §14.169 | docs/MANUAL_PLAN.md §10.148 -->
<!-- @spec docs/BACKLOG.md#O1-91 | docs/DESIGN_SYSTEM_APP.md §§14.143, 14.144, 14.167 | docs/DAT.md §14.165 -->
# What moves when a building or a hull works

O1.91 · [O1.92 hull sheets](#hull-sheets) · Study for review · [Rule](DESIGN_SYSTEM_APP.md#14143--what-works-moves-and-is-heard-o190-to-o193) · [Levels](VARIANTS.md) · [Rooms](INTERIORS.md)

**Scope.** All 32 building sheets have working drives and open sections at the three levels. The fitted motions describe the equipment in the code. Proposed timings, journeys and further work marked [TUNE] await review. [BACKLOG O1.91](BACKLOG.md#O1-91) records the remaining service checks, played visits, picture and sound review, device measurements and full campaign. Inspection means the large model with a machine in front. A visit inside a room is a separate view.

[Sheet index and counts](#coverage) · [Inspection equipment](#the-front-machines) · [Cost for 40 sites](#forty-buildings-in-view) · [Clearance checks](#acceptance-evidence-to-collect)

## How to read a sheet

- Paths start in `game/packages/client/src/scenes/three/`. A short building file means `architecture/`, a machine file means `machinery/`. A file heading applies to every line number below it until the next file. Each range names the builder and its calls. Repeated pieces with one job share a row. The three columns say what exists at each level. A dot or “none” means absent. **Fixed** keeps its joints locked. **Pivot** already turns as one piece. A lamp on any part uses the light rule even on a fixed frame.
- Shared sources start in `game/packages/shared/src/`. Crew figures give optimal posts at population factor one, in level order. Multiply by `popScale` (1 to 2). The level factors are 1, 2.4 and 5 (`popv2.ts:297–352`). Draw only the staff actually present. Daily recipe figures are nominal before efficiency (`buildings.ts:80–86`). A cycle on screen shows the sequence of work. It never counts out a day's goods.
- Each sheet includes the common parts below, its placed table, and the named inspection rows in **The front machines**. The ground plan also appears behind the front machine. The three changes in **Inspection proposal** are cumulative, in L1, L2, L3 order. An inspection shows the hidden process on its own supports. Each additional tool takes its stroke from the appropriate bearing. A repeated tool works only on a live line. A new lane represents capacity, never an extra order.
- In the placed frame X crosses the plot, Y rises from the slab and Z runs toward the front edge. Dimensions are local units. A point given by a part name is the centre of that part at the cited call, including each loop's offset. A shaft passes through the centre of its hub along the named axis. For a hinge use the named edge or pin. For travel use the authored centre as zero unless two stops are named. Transform children with the carrier. A rail never follows its car.
- The six short entries at the foot of a sheet refine the common stop rules. Every part follows its listed drive and stops. Sheets 01–08, 11, 13–29 and 32 give close sounds by bearing. A fixed part makes no separate sound.

## One drive for both views

**Production, services, instruments and assembly.** `architecture/buildingDrive.ts` holds the activity rule, clock and brake. It shares the visible clock with `architecture/skyDrive.ts`. The latter follows the sky for the solar table and for the yaw, pitch and rotation of the turbine. A process supplies its reading to the common drive. `surfaceRuntime.ts` and `worksite/workStage.ts` use the same world and building id. One frame can be read by both cameras without two advances. The current light level and `audio/locations.ts` read the same motor as the bearings. A manual hold or Reduce leaves both live. A hidden tab owes no turns when it comes back.

**Activity.** `siteActivity.ts` rejects a sealed world. Works use a running order or completion time and population. Homes use the square root of occupancy. Stores need present hands and a confirmed change of stock (DAT §14.172). The workshop needs present hands and an order (DAT §14.184). Industry uses the square root of effective batches divided by nominal batches, capped at one. Use the settled output and the run setting. Each of these drives also stops for repair, abandonment, zero integrity, no population or no inputs. Multiply by remaining integrity once. The construction crew and an order at the same host have their own activity. An order can raise activity on other lines only while the recipe has a team (DAT §14.173). The generators read their fraction of peak output directly. The port, probe pad, telescope and OBS station use the service reading only with a real team at the post. Their interlock cuts motion, light and tool sound on the first stopped reading. Other services use staffing times planet efficiency. Street traffic rounds live load to eighths.

**Phase.** For the served drives use `seedOf` on world, process and building id. Assign the nearest free twelfth of a turn in id order, excluding all eight neighbours. Keep each surviving motor through polls, a new angle, a change of recipe or a new level. Integrate visible seconds times the eased activity A. Start from the speed already reached and follow [ANIMATION §21](ANIMATION.md#21-the-water-plant-o191). The spring returns the probe and coupling on a stop. A lower production rate takes longer to make the stroke and reaches the same end stops.

**Local duty.** `civicWork.ts` gates the district on served duty, the casino and headquarters on actual staffing, the chamber on the matching climate interval, the orbital berth on earned work and confirmed modules, and the automatic pumps on deck power. `civicAt` supplies the exact state at a boundary on the game clock. The visible shaft is independent of the dates. Project, crew, damage, supplies and the site clock reach both pads together (DAT §14.215).

**Events.** Resolve one activity in [0,1] per process before drawing either view or requesting sound. A staffed service can keep watch with no order. A delivery, launch, patient trip, stock change or contact needs evidence visible to this player. Without it show only the authorised service. A planet total cannot identify the contents of a local tank. Linked hands, hook, rope and cargo share one clock. Real events start at their real time.

### What the selected recipe changes

**Today.** The dispatch in `colonyModels.ts` and `worksite/site.ts` gives both views the mineral cut, the gas neck, the rotary separator or the ordered beds of a farm. Each food has its own bearing. The fitted list determines the geometry, the delivered rate of each food determines its motion, light and voice. Water fits the extra return bend only for heavy water, on the plot and in the cutaway. The survey includes that same pipe.

**Proposal for all levels.** Pass the visible recipe and level through both builds. Keep the tool socket and change the working end. Use a deeper casting bed for heavy steel. Give Ignis, Glace, Virid and Nox visibly different crystal cuts in extraction and in both cell plants, with four outlet seats for Nox. Give the three medicines a field pack, clinical vial or sealed cartridge at the dose lock. Withdraw unfinished loads from view behind a closed guard during a change of recipe. Keep the old product off the new line. These shapes illustrate the recipe without changing its cost or output.

### Motion families and stops [TUNE]

These values complete every table entry. A stated cycle time includes the return. A stated time for opening, lifting, docking or another single action gives that leg alone. A swing or an oscillation gives the full period. Ease both ends, stop before reversing. Travel divided by leg time gives the mean speed. A turn is continuous through 360°. A swing is either side of the drawn angle. A shorter explicit stroke wins.

| Family | Path and full speed | Start and stop |
|---|---|---|
| Turn | Fan 72 rpm, pump 24 rpm, heavy drum 6 rpm. Use the axle named in the row. | Light blades rise in 0.45 s and coast for 0.8 s. Heavy shafts rise in 1.4 s and coast for 1.5 s. Hold the last angle. |
| Swing or needle | Watch head ±12° in 18 s, valve from shut to 60° in 1 s, needle from −50° to +50° in 0.6 s across its dial about the face normal at the centre. | Track only a live watch, demand or pressure. Ease in 0.5 s, brake in 0.8 s. A needle reads zero at rest. |
| Slide or lift | Door retracts one leaf width along its lintel into a pocket in 1.2 s, waits until the sill clears, shuts in 1.6 s. Other strokes use the row's rail and time. | Prove a clear path, accelerate over the first fifth, brake over the last fifth. On loss of drive brake within 1 s and latch at the current position. Never close on a load. |
| Hook | From the trolley centre pay out along −Y by the clear gap to the load at 0.035 units/s, grip in 0.5 s, raise to the upper stop, travel, lower, release, rise and return. | No sideways travel below clearance. Keep rope taut and match spool angular speed to cable speed divided by radius. Brake in 1.2 s and lock even in mid lift. |
| Belt | Follow rail centre from tail to head at 0.08 units/s. Return slats underneath and unload behind a guard. Rollers turn about their pins at belt speed divided by radius in radians/s. | Start downstream first at 0.3 s intervals, stop feed first. Brake together in 0.8 s with the load still attached. |
| Flow or fill | Follow each cited pipe from inlet to outlet at 0.18 units/s, wrapping a soft band over its full length. Fill from the vessel floor along +Y through the usable height to the known fraction at up to 25% of height/s. | Open after intake, fade a trace in 0.4 s and out in 0.7 s. Hold actual contents. With no reading use a flow window only. |
| Steam or heat | From outlet centre rise 0.06 along Y in 1.2 s, bend at most 0.012 downwind, fade before the rim. Heat varies smoothly by 10% over 3 s at the hot face. | Start after pressure or heat builds for 0.8 s. Stop emission first and fade within 1.2 s. |
| Light | No displacement. On each lens, window, panel or arc, intensity runs from zero to A times the hour gain. A chase travels once along the stated row in 2 s. | Fade in 0.4 s and out with the drive. No strobe. An arc needs tool contact. Keep only ground safety marks at zero. |
| People and vehicles | From the named post along a clear aisle to the named stop, then back. Walk at 1.2 m/s, carts at 2 m/s at room scale, slow over 0.5 m. Wheel speed is road speed divided by radius. | Reserve the crossing, turn before leaving, yield to loads. Plant feet and brake at the last safe point. Use ANIMATION §18 for grips, steps and handover. |

At rest the table gives the cold pose. A sudden stop holds the last safe pose instead of jumping home. A staffed site has no work or extra passers-by without its crew. Automatic sites follow their own readings. Occupants can remain visible at home. No goods stops only the affected process. Damage slows the affected drive with the served loss, blanks its lamps and weakens its loop. Do not count a loss twice. Where only condition is known, gate the affected drive for the damaged fraction of each 6 s cycle with eased edges. Stop a destroyed, abandoned or repairing line. Keep real emergency response separate. Under Reduce, freeze all time-driven poses, workers, particles and camera drift, update discrete facts at once and retain steady working lights and live sound. Use the single motion signal of DESIGN_SYSTEM_APP §14.137. Never let a held picture restart a job.

### Common parts on sheets 01–31

| Today, file and builder | L1 | L2 | L3 | Proposal and reason |
|---|---|---|---|---|
| `colonyModels.ts:43–64` pad, steps, corner blocks and lamps | 1 mark | 2 marks | 3 marks | Fixed foundation and level count. Separate low safety marks from working lights. |
| `colonyModels.ts:66–127` shelter, plates, service pipe and rings, hot shields, cold caps and ice, poison filters or temperate posts | fitted | fitted | fitted | Fixed protection. Light the service heads with A. Do not spin a filter casing. |
| `surfaceSignals.ts` utilitySignals, process lights and welding | present | present | present | Light one marker on the foundation of a mine, farm, home or store and two on the water station. Tie welding to the last joint. Remove idle process glow. Powered equipment turns off its working lamps at a stop, including the rim, beacons, high project rig and automatic deck. Separate emergency and construction readings keep their own lights. |
| `dressCondition.ts:22–94` dressCondition, scorched shell, debris, fire, crew, emergency rig and steam leak | on damage | on damage | on damage | Keep the shell fixed. Follow actual incident heat and repair progress at the hatch. Keep the nozzle aligned with the fire. |
| `workYards.ts:81–134,242–310` workYards, buildGantry and poseGantry | industry | industry | industry | Water, mines, farms, homes and stores reserve the strip for their own traffic. Elsewhere a separate front rack at Z 0.425 carries a trolley along X, sprung jaws, lamp and two cases. Keep its existing grip and 0.05 lift only for matching freight. Reserve the strip or replace this pass with the sheet's handler. |
| `parcelLayout.ts:8–46,49–67` boardPlan and placeParcel | lot or pier | same | same | Fixed ground. A null tile goes on a pier at Y 0.22 and scale 0.78 with pilings or a collar. Apply that transform once. |

The support under an orbital site stays separate. Today `orbitalPlatform.ts:105–157,200–214` builds the spur and collar and ticks the quays, collector, radiator, drive and deck. The inspection passes local load and zero drive demand (`worksite/workStage.ts:311–318,370`). Keep these on the platform clock. O1.93 covers the artificial world itself.

### Shared activity outside the shell

**Today.** Keep these owners when adding joints. In particular the service strip, response lane and first stair can compete for the same ground.

| Builders and levels | Existing path and driver | Proposal |
|---|---|---|
| `workYards.ts:40–115,117–135,257–291` step, choreograph and poseGantry, L1–L3 | Stations X −0.2, 0, 0.2. Lower in 0.9 s, grip in 0.5 s, lift in 1.4 s, haul in 1.5 s per interval, set in 1.3 s, release in 0.4 s, rise in 0.8 s and return in 0.95 s per interval. Speed varies with load and seed. | Reuse the carriage clock and tie the two jaws to the crate width. Give an arriving cart the clear bay only. Stop with the line. |
| `workingPorts.ts:15–51` outletPositions and portService, `stacks.ts:36–72,131–178` stacks | The smelter uses one outlet per level. Gas wells on reserved strips carry their own relief. Refinery has a hot outlet at L3 only. Smoke rises 0.18–0.46 in about 4.5–6 s, steam in 6.5–9 s. Hot throats throw embers over 1.7–2.6 s. Wind bends the plume. | Use these mouths once, including in inspection. Clip any local plume before the boundary. Keep the shorter steam rule for small new bleeds. |
| `emergencyRig.ts:345–397,438–534,578–589,718–783,822–864` buildTrucks, buildWorker, buildArms, buildBoom, buildHook, buildRobot, buildTurret, poseCrew, poseHoist and poseRobot, L1–L3 | Trucks stay at the incident. Workers turn and lift tools at 0.5 and 1.1 rad/s phase. Boom swings ±0.07 rad around local Z at the truck pin at 0.45 rad/s phase. Hook sways ±0.05 at 0.9. Robot patrols ±0.07 on local X at 0.35. Turret yaws on Y and pitches on Z at its socket to aim foam at a target moving ±0.05 in X and Y. | Reserve the lane before deploying. Keep the response clock through a process shutdown. Fade the stream with actual heat and park the truck arm after the crew clears. |
| `pitCrew.ts:4,25–35,177–260` pitCrew, `aftermath.ts:95,388–399` aftermath, `dereliction.ts:126` dereliction, `steamRupture.ts:288,405,510,870,992` sampleVapour, sampleDroplet, sampleSpark, buildPipes and createSteamRupture, L1–L3 | Two repair workers alternate over 36 s, rising on Y toward 0.16 + 0.58 times repair fraction with up to 0.05 variation, swapping sides after welding. Flame, debris and the broken pipe at (−0.25,0.062,0.265) before heading rotation follow heat or repair (`dressCondition.ts:66–94`). | Keep broken pipe and wreck fixed. Follow the existing particle paths while hot. Give each repair tool a contact point on the actual damaged face. Freeze the response too under Reduce. |

### Construction, all three levels and both views

**Today.** `works/progress.ts:18–31` reads one clock. Shared `works.ts:9–26,49–67` caps progress at the next stop, reverses demolition from its starting share and gives unknown progress the semi-finished view. `colonyModels.ts:155–173` surveys the building and its rotor together. The separate production drive is absent on this path. `works/stages.ts:15–19,54–110` compares the kept and target pieces. `works/sorting.ts:14–44` reads explicit roles before shape. These stages apply to every **Works** cell.

| Stage and source | Fixed parts today | Moving parts today and proposal |
|---|---|---|
| Grounds below 25% · `works/stages.ts:144–219,255–306` earthworks, footings, siteWorks | Trenches, stakes, lines, spoil, tracks, cabin and stores where space permits. Upgrade uses barriers and fresh footings. | `works/plant.ts:78–110` tracks and digger, `works/motion.ts:11–20,43–52` digPose. Body slews on Y at the chosen track centre from yaw to dump. Boom −0.10 to 0.40 and stick −0.28 to 0.49 rad on local Z at ARM and ELBOW. Earth rides at WRIST. Scoop, lift, turn, tip and return in 10 s. Keep the tracks planted. |
| Structure from 25% · `works/frame.ts:35–123` skeleton and core, `works/stages.ts:73–85,255–264,310–334` berths | Footings, members, floors and shaped frames. Mast on the chosen corner. | `works/plant.ts:34–77` mast, jib and hook, `works/motion.ts:7–10,23–41` cranePose. Swing on Y at mast head from pick to place, trolley along local X between their reaches, twin ropes down Y to the measured tops. Raise steel to 0.052 drop. Carry in 6.2 s, return empty in 5 s, 27 s total. Reach 0.72. |
| Semi from 60% · `works/frame.ts:124–179` cladding, `works/stages.ts:86–110,255–264,336–359` scaffolds | Partial skins, plant, staging and scaffold. Fresh detail and service lamps stay out. | Same crane, reach 0.62, panel pack in place of steel. The moving trolley, lines, block, loads and digger use `works/machinery.ts:68–117` pose. The pick and landing each retain a load. Use one visible owner per lifted bundle and check for overlap at handoff. |
| Finished · `colonyModels.ts:191–251` buildStructure | Full architecture with climate fittings. | Release the works kit and enable only the drives on the sheet. Retooling keeps the full shell. Demolition reads the stages backwards. |

**Today.** Live works use `siteMachinery` on both views (`surfaceRuntime.ts:426–431,480–484,544`, `worksite/workStage.ts:239–254,365`). A still build can bake `parkedMachines` (`works/stages.ts:363–371`). Per-site clocks seed once, advance only while running and hold under Reduce (`works/machinery.ts:120–158`). A stage change can raise dust (`works/dust.ts:6–58` dustBurst, `surfaceRuntime.ts:292–314,422–424`, `worksite/workStage.ts:283–301`). The front yard uses `siteStores` with steel, pipes, pallets and two crates until equipment appears at semi, or throughout an upgrade it keeps the machine (`works/stores.ts:8–30`, `worksite/site.ts:146–151`, `worksite/workStage.ts:256–276`). The crew takes its cue from the crane (`deckCrew.ts:742–840,951–1103,1132–1150` advance, poseWorker and deckCrew, `worksite/workStage.ts:366–367`).

**Proposal.** Keep these curves, with no phase reset. Hold machine, hook, worker and welding light together at a supply stop, including a reached stop before the next poll. No dust on a held frame. Resume from that exact support. Retain the old level behind barriers during an upgrade. Only the served running state releases work. Tag new blades as plant and actual fluid, cargo, crops and hulls as last-stage detail in the survey before splitting a finished kit. Give the worker both feet on the deck at rest. In inspection keep the lens, selected part and sound owner across a change of stage.

### Project overlays on the colony

| Today, at L1, L2 and L3 when the project exists | Drive to keep and clearance to check |
|---|---|
| `civicEffects.ts`, `weatherTower.ts`, `scrubCloud.ts` | A local climate cycle controls tower, deck, vane, mist and wisps. The vane turns around Y eight times in 320 s with a 0.05 rad ripple. The cloud is offset back to the world centre and its front advances 1.3 rad over the cycle. Test weather separately from solid tools. |
| `civicEffects.ts`, `lattice.ts`, `civicBatch.ts` | The project cradle sits at Y 1 at scale 0.4. Truss sections follow progress. Arms index in 0.08 bays along each local rail, welding for 45% of a step. Tips swing about local X through ±1.63 rad plus a small tremor. Sparks and seams follow the grip. |
| `reactorHoist.ts` | From two thirds to completion the hoist takes nacelles from local X 0.38 to 0.80 with a 0.135 Y lift. Jaws, spreader, trolley, slings and seated hull follow the same arm clock. |

A torch reaches X 1.134 before rotation. Even with the travel and girth of a spark, the outer radius stays below 1.25 in rig units. Scale the entire rig to leave a radius below 0.5 in plot units and its bottom above 0.9. Compare the transformed vertices and normals with the original assemblies on forward and backward seeks. A suspended hull holds position with tips and sparks dark. A still picture keeps the current pose while the next fitting or the end of the project still takes effect.

### Sound for every row

**Today.** The two figures on each sheet are the recording's integrated loudness and peak from `LOOP_LOUDNESS` (`audio.ts`), before mixing. `game/packages/client/src/audio/locations.ts` siteVoices and localIndustry place the building by id and each food by its own suffix, follow the brake of the drive where fitted, reduce power with damage and add fire, repair or building work separately. `worksite/microphone.ts` monitorMix places process and emergency at the machine and house respectively. See [AUDIO_PLAN §§9 and 14](AUDIO_PLAN.md#14-a-working-place-is-heard-o190).

**Working parts.** At a distance leave the building or its fitted foods. Close up, `audio/machineParts.ts` reads the bearing at its drawn position on the active pad. A common stroke can have different origins and travel in the two views. The microphone follows the exposed instrument or passing load in the open view. A moving shaft keeps its own pitch, load and brake. A contact sounds on a crossing between two frames. A gap or a held picture owes no contact. [AUDIO_PLAN §15](AUDIO_PLAN.md#15-the-sound-of-each-working-part-o190-o191) gives the common order. AUDIO_PLAN §16 covers sheets 04–07 and 23 and the three tools inside the water hall. `machineCoverage.test.ts` checks the moving names on sheets 01–03 in both views. Gauges move with their fluid, leaves with the vault air and passive vanes with the sky. None has a motor of its own.

**Listening check.** Use one site loop per independent chain. Start with the first authorised drive, follow A and fall to silence with the last brake within about 1.5 s. Preserve the sample offset on polls. Project each id separately, favour focus among at most eight local voices and let the city dominate at distance. Keep Machines independent of Ambience, respect mute and background suspension. A stopped line has no residual motor. Fire, repair and construction follow their own readings. Compare near and far against score and nature at default settings in both views. Keep the distance and pan rules of [AUDIO_PLAN §9.1](AUDIO_PLAN.md#91-listening-model) and the near gain of §14.1. Use distinct starts for duplicate loops. The existing trim aims at −21.5 LUFS with a +1 dBFS peak bound before final limiting (`audio.ts:264–272`). The clip figures alone do not prove audibility.


## Building sheets

### 01 · `waterworks`

Two hydrogen and one oxygen give one water. One water and one deuterium give one heavy water (`recipes.ts:70–81`, `buildings.ts:219–226`).<br>
Crew targets 50/120/250 (`popv2.ts:304`). 10/20/40 batches a day. Follow the chosen line from feed through cooling to dispatch.

**Today · the plot.** `architecture/waterworks.ts` supplies the building and `waterDrive.ts` times both views. The table gives the plot bearings. Use separate radial blades, seat the shoes on top of the rails and retract the probe. Trim each vane at both ends to clear the mast stays and the rear of the moving bridge. Keep the corner fittings out of the walk and the fan sweep.

| Parts | L1 | L2 | L3 | Working path or fixed support |
|---|---|---|---|---|
| Piers, arches, trough, rails, ladder | yes | yes | yes | Fixed. The rails carry the two shoes at Y 0.529. Light the arches with pressure. |
| Channel | yes | yes | yes | Water runs along +X from the riser. The surface at Y 0.495 holds the sample. |
| Shoes, braces, cab, lamp, sampler | yes | yes | yes | Cross between X ±0.25 in a 24 s round. Each stop allows 1 s to dip from Y 0.52 to 0.49, 1 s to sample and 1 s to rise. The rod moves sideways only when fully raised. |
| Manifold, expansion bends, riser | yes | yes | yes | Fixed pipes. Trace feed toward −X then +Y. Heavy water alone has the extra return bend. |
| Rear cisterns and taps | 2 | 3 | 3 | At X 0, 0.28 then −0.28, open the valve about Y and lift water in an external sight tube. The tanks, rings, feet and covers stay fixed. |
| Well covers | 2 caps | 1 cap | none | Seal the unused sockets. |
| Front tanks and branches | · | 1 | 2 | Connect X −0.33 then −0.10. Transfer through the branch and sight tube. Fixed guards protect the fittings. No relief event is reported. |
| Condenser | yes | yes | yes | Turn blades at 72 and 69 rpm about Y at (0.225,0.229,0.26) and (0.355,0.229,0.26). Leave lips, bosses, backing, grilles and housing fixed. Both indicators follow demand. |
| Kiosk, dial, draw-off and operator | yes | yes | yes | Pressure moves the needle around +Z over 100°. It follows the pump beat and dips on draw. Lower the nozzle before drawing, shut it before lifting. The operator checks the controls, walks to the ladder foot and returns in 48 s. Keep the aerial, casing and receiver fixed. |
| Twin sails | yes | yes | yes | Fixed stays and rails. Wind bows the middle by at most 0.004 in Z in 5 s. Trace the drain toward the cistern. |
| Spire and outlet | 1 tier | 2 tiers | 3 tiers | Fixed braced mast and discs. Each tier has three vanes hinged on the top spar. Swing up to 3° in 6 s with the wind, trace the outlet toward +Z and light the crown. |

**Inspection · `machinery/waterStation.ts`.** Cut through the settling layers so the visitor can follow the water below the trough. One feed has a double neck for hydrogen beside a single oxygen neck. The other has a wide inlet for water, a deuterium vessel and a return bend. The sample bridge crosses from X −0.32 to 0 around the filter centre (−0.16, 0.495, −0.176). Its probe reaches 0.005 below the water with the same stops as the plot. On the near edge a beam rocks ±16° about Z every 2.5 s. The two forks follow its arcs inside open guides. An operator stands by the controls. The condenser on the right exposes two fans turning in opposite directions at 72 and 69 rpm. L2 adds an opposed beam and a pressure vessel on the left. L3 adds the high meter and a third sample at the centre. A tap on a visible triangle or the Parts list identifies each fitted machine. A stopped motor holds its bearings. Pressure and the working lamps fall with the drive.

**People and traffic.** A captive tanker takes the draw on the front strip in place of the generic crate rack. There is no local tank reading or road order. Show the flow in a sight tube and keep the vehicle at the coupling. Never empty a tank to suggest a delivery. **Existing loop** · `ambience/waterworks` (−22.0 LUFS, −12.7 dBFS peak). Close up hear the channel, the two condenser fans, the taps and the moving bridge. The probe splashes only as it enters the water. Each foot lands on a steel tread. The sleeve slides and seats before the draw. The meter carries the draw when fitted on the front stand. Hear the open pump cases on that stand and the return only on the heavy line. The water room belongs to O1.59.

| Rest | No crew | No goods | Damaged | Works | Reduce |
|---|---|---|---|---|---|
| Probe up, valves shut, dark and silent | No operator, fans coast | Stop feed, hold water | Slow and dim with integrity, stop for repair | Dry arches, locked fans | Hold all joints, keep live light and loop |

### 02 · `mine`

**Served · O1.91 and O1.94.** Read `BASIC_RESOURCES`, including aluminium. Nine solid loads and three gases each have three levels. A missing deposit can still give trace output. An exhausted deposit gives none. Use the actual rate, including any storage brake. Nominal capacity is 10/20/40 tonnes per day and crew targets are 50/120/250 (`production.ts`, `buildings.ts`, `popv2.ts`). The special separator below has its own rule.

**Layout decision.** A diagonal conveyor from the shaft crosses the pit rim and the proposed second incline. A cage raised through rear cross-braces cannot reach it. Put the winding gear overhead, brace the sides outside the lift and put the second run on a lower gallery. Give the service strip to a captive hauler. It receives a sample, without inventing a shipment. The operator's station is a fixed cabin. There is no separate reading for a pedestrian shift. A short drill at every level makes the source of the charge visible. Keep the extra bore and suction plant for the final level. The well vents locally on the process clock so a held view cannot emit a second street plume.

**Today · pit.** `mine.ts` and `handoff.ts` place the pit and loading strip. Open the seam below ground in `pitSection.ts` to show the cutting face and the load suspended from the drum. The operator stands on the upper edge of the cut. The raised skip meets the high belt at Y 0.57. The cut across the crusher exposes two opposed rolls, their teeth and the screen. A ribbon of chips passes through the gap as the high feeder unloads. The lower belt at Y 0.329 serves the truck in `mineRail.ts`. L2 adds a second belt, screen and outlet. L3 adds a second drill under the paired suction heads. Each charge has its own cut and grain for ore, carbon, lithium, sulfur, gold, uranium, aluminium, phosphor or silicon.

| Group | L1 | L2 | L3 | Anchor, motion and cause |
|---|---|---|---|---|
| Benches, access and headframe | yes | yes | yes | Fixed around the shaft. Keep the opening and the front loading lane free. |
| Bore and dust | 1 | 1 | 2 | Turn around the upright spindle and feed to the exposed seam. Dust rises only on contact. |
| Cage, drum, rope and sheave | yes | yes | yes | Raise on Y. Shorten the fall by the same distance. Turn both X axles by travel divided by working radius. Brake the suspended skip in place. |
| High belt and lower delivery | yes | yes | yes | Bring the high belt flush with the raised skip. Cross on X over the first bed, then run towards the hoppers on Z. The return is below each working strand. Drive the end rollers at belt speed. |
| Crusher and first hopper | yes | yes | yes | Roll at the throat, direct crushed material into the receiving cone. The hopper, its stays and its guards never turn. |
| Slide and truck | yes | yes | yes | Roll along X to the outlet, wait for the discharge, seal before returning under the shelter. Seat each tyre on the rail and connect its hub to the chassis. Turn tyres by distance over radius. Shut the falling stream when the drive stops and keep the load on its bed. |
| Second delivery and hopper | · | yes | yes | Split the stream into two lower runs. The truck serves one outlet at a time. |
| Second drill, extraction and shelter | · | · | yes | Separate bearing at the second face. Draw the dust to fixed collectors while cutting. |

**Today · gas well.** `gasworks.ts` and `handoff.ts` place the traps and bottle carrier. Cut down the pressure vessels in `coldColumn.ts` to expose the selected intake, the piston at Y 0.389 and its cooling blades. Show the truck taking gas through its own sealed head in `mineRail.ts`. L2 exposes the plates and descending pipe inside the high cold column. L3 adds the finned return and the opposed piston at Y 0.593. Each level keeps the earlier stages and adds a visible relief outlet.

| Group | L1 | L2 | L3 | Anchor, motion and cause |
|---|---|---|---|---|
| Trap, necks and transfer pipes | yes | yes | yes | Fixed hydrogen neck, forked oxygen head or deuterium return. Trace the flow in a narrow sight window. No local gauge of stock is available. |
| Compressor and stack | 1 | 1 | 2 | Drive a piston along its guides and turn a cooling rotor on its own axle. Pulse the relief above the actual stack mouth with compression. Leave the housing still. |
| Bottle carrier | yes | yes | yes | Brake under the outlet. Lower the coupling onto its seat, light the flow window only while seated. Raise before departure. |
| High cold leg and extra stack | · | yes | yes | Flow rises to the head of the fixed column, above its access gallery. |
| Exchanger and last stack | · | · | yes | Feed the finned return and second compressor. Only a short flare and vapour move above the fixed mouth. |

**Timing at full demand.** All three levels use the same stops. The drill makes 36 turns a minute, feeds 0.036 and cuts during seconds 1–2 and 9–10 of the 16 s cycle. The skip lifts 0.22 in seconds 2–5. It holds until 6.8 and returns by 9.8. The stone and the high belt advance 0.368 together from 5 to 7.5. The crusher turns once in 2.5 s. The lower belt carries the fines 0.15 from 8 to 9.4. The next 16 s use the other outlet where fitted.

The compressor strokes 0.062 on X in 2.5 s, the second in opposition. Cooling turns at 72 rpm. The pressure needle, flame and exhaust follow the stroke. The carrier runs from X −0.245 to 0.145 or 0.325 in seconds 3–8. While the wheels stand, the slide moves 0.039, or the gas coupling descends 0.032. Full opening or contact lasts from 9.3 to 11. The mouth is clear by 11.8. The truck returns in seconds 12–15.5. Stop a transfer by fading the flow with the brake, keeping the charge on its support.

**Autonomous Generic Mine, L3 only (O5.34, O5.51).** On the plot the distributor, downpipe, vanes, lamps and counterweight in `genericMine.ts` turn about Y above twelve fixed mouths. Light the flow at radius 0.322 across the gap from Y 0.3435 to 0.38, only within 0.045 radian of the matching mouth. In `traceSeparator.ts` cut along the shaft behind the outlets. A horizontal drum at Y 0.557 and Z −0.092 turns about X. Each successive port in its helix comes to the bottom as the outside arm reaches the same receiver. A short stream bridges Y 0.245 to 0.328. Put a sample of each solid in its bin and each gas in a bottle. The 7.5 s turn at 24 T/day illustrates the simultaneous flows. It never debits a deposit. Use the square root of the delivered fraction and the common brake. The arm, drum, working lights and sound follow the delivered output without hands. All stop together at zero. In the room the drills, belts and gas lines move without a worker. The conversion shows the separator in place of the old concession and the front machine arrives locked at semi.

**Inspection** · `extractionStation.ts` and `traceSeparator.ts`. The plot and the machine read the same phase. **Existing loops** · `ambience/mine` (−21.2 LUFS, −5.6 dBFS peak) on pits and wells. The Autonomous Generic Mine pairs a lower pitch with `machine/separator` at the lip over the twelve mouths. Hear the bit at the face, the cable at the winding gear, each jaw under its load and the running belts. Follow the slide and the stone fall at the chosen outlet. A well has its own compressor, fans and relief. The hose slides down, the coupling seats and the gas flows into the bottle. Tyres follow the truck in either direction and stop while parked.

| Rest | No crew | No goods | Damaged | Works | Reduce |
|---|---|---|---|---|---|
| Brake the cargo and outlet together | Stop ordinary mines only | A dry deposit stops its own mine. A full store stops both | Slow once with integrity, lock during repair | No powered tool | Hold the pose and keep live lamps and sound |

### 03 · `farm`

**Served · O1.91 and O1.94.** Each batch uses carbon and water with phosphor for staples, sulfur for preserved food or silicon for cultured meals (`recipes.ts`). Crew targets are 50/120/250. The farm shares 10/20/40 nominal batches per day between up to 1/2/3 lines. Follow each fitted food's own rate, including when a different food lacks an input.

**Layout decision.** A single wet cascade would cross a stopped bed. Give each food a branch and a visible route of its own. The high edge of a flap needs a free bay between ribs. Place shutters in front of their rails and keep both below the terrace. Time them from the same stroke so a brake cannot lower a shutter onto a tray. Keep the growing handoff on its rail. A single operator at the controls shows the height of the equipment. No road delivery is inferred.

**Today · `farm.ts`.** The plot allocates four open rows in order. With one food it takes all four, with two they take two each, with three the first takes two. A refit leaves its neighbours running.

| Group | L1 | L2 | L3 | Anchor, motion and cause |
|---|---|---|---|---|
| Grain, fruit and culture | yes | yes | yes | Rock the ears and the fruit around their roots in the circulating air. Trace the wet window of a stationary vat. |
| Vault and frame | yes | yes | yes | Glazing, end walls, ribs and pipes stay fixed above the crop. |
| Ridge vent | yes | yes | yes | Turn about the ridge on its hinges, clear of the end ribs. Follow the food under it. |
| Ducts, lights and open rows | 4 | 4 | 4 | Feed each active row along X. Each food owns its light and wet band. Leave stopped plants visible. |
| Shutters and trays | up to 1 | up to 2 | up to 3 | Raise the shutter on Y, deliver the matching tray along Z, withdraw it and shut the bay. No passage through a closed hatch. |
| Nursery return | · | yes | yes | Fixed wing, wet return to the second food or the first when alone. |
| High dosing plant | · | · | yes | Two fixed vessels, bridge and narrow flow windows. No fictitious tank fill. |

**Timing at full demand.** The vent swings from zero to 0.48 radian and back in 8 s. The stems swing by 0.083 radian in either direction over 4 s. The shutter rises 0.092 in seconds 1–3. The tray travels 0.196 in seconds 3.5–7, rests until 9 and returns by 12.5. The shutter descends in seconds 13–15. Each fitted food reads its own 16 s cycle. Its speed is the site speed times the square root of that food’s share of delivered batches. Zero share brakes the line even if site output holds steady.

**Inspection · `rootBeds.ts` through `extractionStation.ts`.** Cut through three benches so the branch roots reach the water in view. Grain and fruit grow above them. In a culture bay sealed vessels replace the stems. A single food fills all three benches and delivers through the centre. With two foods the first takes the left and centre, the second the right. Their trays use the outside paths. With three each takes its own bay in fitting order. Spare tray positions carry supply cartridges. Show the carbon, water and mineral for the recipe beside the sacks, preserves or pots. L2 adds an upper shelf of seedlings or starter cultures with its own vent. L3 adds two raised dosing tanks and their wet windows. Each fitted food has a touch target, light and brake.

**Existing loop** · `ambience/farm` (−21.2 LUFS, −10.4 dBFS peak) at the output of each fitted line. The pitch identifies the food. See [AUDIO_PLAN §14.2](AUDIO_PLAN.md#142-what-sounds-and-where). Each line has its own wet feed, shutter and tray. Use the bearing of the plant that owns each roof flap and the two dosing tubes. The rails fall silent at either end of travel. The feed continues while that food has water.

| Rest | No crew | No goods | Damaged | Works | Reduce |
|---|---|---|---|---|---|
| Tray braked on its rail | All lines off | Dark, quiet affected row only | Common loss once | Front braked, dry survey | Hold plants and trays, keep live lights and sound |

### 04 · `smelter`

**Served · O1.91 and O1.94.** Two ore plus carbon give light steel. Three ore plus uranium give heavy steel (`recipes.ts`). Crew targets are 50/120/250 and nominal output is 10/20/40 batches a day (`popv2.ts`, `buildings.ts`). Use the actual rate. The two views repeat one heat over 16 s of the drive.

**Layout decision.** The metal moves from left to right in the open. The charge climbs behind it. The taphole looks at the front, so the spout, the mould and the table follow one line that no post crosses.

**Today · plot.** `architecture/smelter.ts`.

| Group | L1 | L2 | L3 | Anchor, motion and cause |
|---|---|---|---|---|
| Furnace, stoves and stack | yes | yes | yes | Fixed. The melt glows at the hearth between the tap and the next charge. |
| Skip, rails and load | yes | yes | yes | The bucket climbs its rails in seconds 1–6, tips at the throat from 6.2 to 7.6 and returns empty by 14. The load has the two colours of the recipe. |
| Charging cap | yes | yes | yes | The cone lifts once the charge lies in the throat, from 11 to 14.4. |
| Taphole gate and runners | 1 | 2 | 2 | The gate rises at 1 and shuts by 7.4. The metal follows its channel into the ladle. |
| Ladle and moulds | yes | yes | yes | The ladle crosses on its bridge once full, tips at its lip, then returns. The mould bed moves on when the pour has ended. |
| Blast fan and stove valves | 1 | 2 | 3 | The fan turns with the drive. The valves open one after another, never together. |
| Relief at the throat | · | · | yes | A short plume while the cap is open. |

**Today · section.** `machinery/hearthSection.ts`. The furnace is cut from throat to hearth.

| Level | Working parts |
|---|---|
| L1 | Four layers of burden sink as the lowest melts. The skip feeds a bell that drops the charge. The plug opens the taphole and the metal fills a cooled mould. Nine rollers draw the hot length out and carry it to the end of the table. |
| L2 | Two rolls squeeze the length on the same table. It leaves thinner and faster. |
| L3 | A hood over the table feeds a filter tower. Its fan turns, a pulse shakes one bag after another and the cap lifts. |

**Recipe.** Light steel has dark carbon in a share of one third, a mould with three grooves and three bars. Heavy steel has green uranium ore in a share of one quarter, one wide groove and a plate. On the plot five narrow moulds hold bars or slabs.

**Sound.** Hear the blast at the hearth over `ambience/smelter`, the skip cable, stone at the throat, the bell and gate on their guides. Follow the steel down the wet runners, into and out of the ladle or from the tap into the mould. Hear the rollers and the loaded pass, the fan and the filter pulses.

| Rest | No crew | No goods | Damaged | Works | Reduce |
|---|---|---|---|---|---|
| Ladle level, gate shut | All parked, dark | Skip empty, no pour | Common loss once | Cold hearth and rails | Hold the pose, keep live lamps and sound |

### 05 · `crystal_extractor`

**Served · O1.91 and O1.94.** A deposit yields its climate crystal without a consumed ingredient (`recipes.ts`). Crew targets are 50/120/250 and nominal output is 8/16/32 tonnes a day (`popv2.ts`, `buildings.ts`). Use the actual rate. An exhausted deposit stops the line.

**Layout decision.** A cutting beam on the plot aims at the bed. The section shows how a crystal is held and cut close up. The crystal rises on a lift inside the shaking bed, because a jaw cannot take it from a tray through the discs.

**Today · plot.** `architecture/crystalExtractor.ts`.

| Group | L1 | L2 | L3 | Anchor, motion and cause |
|---|---|---|---|---|
| Crystals, cabin and mast | yes | yes | yes | Fixed to the bed or to the ground. |
| Bed on isolators | yes | yes | yes | Shakes on its springs and carries the roots of the crystals. |
| Cutting arms | 1 | 2 | 3 | Each arm swings to its mark, lights its beam for the cut only and turns away. They work in turn. |
| Chute, pieces and rollers | yes | yes | yes | A piece slides down after its cut. The rollers carry it to the front. |
| Coolant and fans | 1 | 2 | 2 | A dose of coolant travels the outside of each pipe. The fan turns with the drive. |
| Dish | · | · | yes | Sweeps on its stalk. |

**Today · section.** `machinery/gemSection.ts`.

| Level | Working parts |
|---|---|
| L1 | Uneven weights turn under an open bed and shake it on coil springs. A lift raises one crystal, two padded jaws close and a disc cuts its flank. The tongue catches the piece and eleven rollers take it away. The jaws open and the lift goes down for the next one. |
| L2 | A second disc cuts the other flank, with its own chute and rollers. |
| L3 | A saw comes down from a bridge to trim the top. A comb sorts the pieces. Small ones fall between the teeth and large ones roll to the end. |

**Recipe.** The facets, the proportions and the two colours of the crystal come from one table for the two views (`cuts`). Ignis has five sides and a tall cap, Glace six and a low cap, Virid eight, Nox four with a twist.

**Sound.** Hear the bed shake over `ambience/crystal_extractor`, the lift, jaws, guides, slide and rollers. The saw sounds only in the cut marked by the beam or sparks. The L3 comb shakes independently.

| Rest | No crew | No goods | Damaged | Works | Reduce |
|---|---|---|---|---|---|
| Jaws open, discs clear | Bed still, dark | Dry deposit or full store stops the line | Common loss once | Empty bed, no crystal | Hold the pose, keep live lamps and sound |

### 06 · `refinery`

**Served · O1.91 and O1.94.** One silicon and one Ignis, Glace or Virid crystal give two cells. Nox gives four (`recipes.ts`). Crew targets are 50/120/250 and nominal output is 20/40/80 batches a day (`popv2.ts`, `buildings.ts`). Use the actual rate.

**Layout decision.** The liquid falls towards the front. The columns stand at the back with their plates in view, the cells pass in the foreground.

**Today · plot.** `architecture/refinery.ts`.

| Group | L1 | L2 | L3 | Anchor, motion and cause |
|---|---|---|---|---|
| Columns, headers, stairs and house | yes | yes | yes | Fixed. |
| Feed cup and crystal | yes | yes | yes | The hoist lowers the crystal of the recipe into the vessel and lifts the empty cup. |
| Vapour marks | yes | yes | yes | Climb each column and come back through its header. |
| Receivers and their valves | 1 | 2 | 3 | The level falls while cells are filled and rises after. The valve wheels turn one after another. |
| Pump and hall fan | yes | yes | yes | Turn with the drive. |
| Cell tray and conveyor | yes | yes | yes | Leaves with the filled cells and brings empty ones back. |
| Exchanger | · | yes | yes | Its fan cools the return. |
| Flare | · | · | yes | Burns for a moment on relief. |

**Today · section.** `machinery/stillSection.ts`.

| Level | Working parts |
|---|---|
| L1 | A basket dips the crystal into a stirred vessel, where it dissolves around the paddles. Vapour rises through the open plates of two columns. The receiver fills, then heads come down and charge the cells on their tray. The heads lift before the tray leaves. |
| L2 | A condenser with a fan joins the tops of the columns. Drops fall into a second receiver. |
| L3 | A third receiver keeps the leftover gas. A blower feeds the flare that burns it. |

**Recipe.** The feed has the facets and colour of the crystal, the liquid has its tint. The tray has two seats, or four with Nox.

**Sound.** Hear the stirrer, cup, returns, heads, filling, tray and fans over `ambience/refinery`. The flare follows the flame above the stack. On the plot a pilot stays lit between surges. In section the flame dies between burns.

| Rest | No crew | No goods | Damaged | Works | Reduce |
|---|---|---|---|---|---|
| Heads up, tray seated | Stirrer and pump still | No crystal in the cup, no flare | Common loss once | Dry columns | Hold the pose, keep live lamps and sound |

### 07 · `fuelcell_plant`

**Served · O1.91 and O1.94.** One silicon and one Ignis, Glace or Virid crystal give two cells, or four with Nox (`recipes.ts`). Crew targets are 50/120/250 and nominal output is 40/80/160 batches a day (`popv2.ts`, `buildings.ts`). Use the actual rate.

**Layout decision.** The refinery separates a liquid. This plant presses dry plates and charges them. Three leaning cores and a turntable keep the two processes apart at a glance.

**Today · plot.** `architecture/fuelcellPlant.ts`.

| Group | L1 | L2 | L3 | Anchor, motion and cause |
|---|---|---|---|---|
| Three jackets, hall, tank and house | yes | yes | yes | Fixed. |
| Light in the cores | yes | yes | yes | Three plates light from foot to head, one core after another. |
| Contacts | yes | yes | yes | Each head closes before its core lights and opens after. |
| Trays of cells | yes | yes | yes | Leave each core towards the common conveyor once its contact is open. |
| Hall fans | yes | yes | yes | Turn with the drive. |
| Isolator | · | yes | yes | The blade closes the circuit before the first core and opens after the last. |
| High coil and tips | · | · | yes | Seven turns light upwards, then four tips discharge. |

**Today · section.** `machinery/coreSection.ts`.

| Level | Working parts |
|---|---|
| L1 | Crystal powder and silicon reach the foot of each core. A head presses the stack of plates and the charge climbs through it. A turntable brings empty cells under the contacts and carries charged ones to the tray. Two rows of rollers bring and take the cells. |
| L2 | A transformer bridge closes the circuit with a visible blade before the cores fire. |
| L3 | A high coil charges four points in turn. |

**Recipe.** The plates and the charge have the colour of the crystal. The tray and the table have two seats, or four with Nox.

**Sound.** Hear the feed, closing blade, table, rollers and fans over `ambience/fuelcell_plant`. Each press strikes once at the bottom. The transformer hum follows the live bridge. The high coil discharges at the flash of the bank on the plot or each successive point in section.

<!-- @spec docs/BACKLOG.md#O1-122 | docs/DAT.md §§14.202, 14.239 | docs/ANIMATION.md §42 -->

**Inside** (O1.59, O1.122, DAT §14.239). Follow a stack from the press. It takes a third of its charge at the foot of each leaning cell. Once the contact closes, light climbs the three lengths of the core. At level three the four tips glow together once a lap, never in a still picture. The line follows the pace on the panel. A broken insulator leaves that pace unchanged. An accessory on order has its own bench and its own clock.

| Rest | No crew | No goods | Damaged | Works | Reduce |
|---|---|---|---|---|---|
| Heads up, blade open | Cores dark | Empty seats, no charge | Common loss once | Closed jackets, no charge | Hold the pose, keep live lamps and sound |

### 08 · `lab`

**Today · O1.91 and O1.94.** One batch takes water and lithium, sulfur or phosphor for field, clinical or advanced medicine respectively. The three levels have 40/96/200 posts and capacity for 10/20/40 batches a day. The settled output sets the pace, including a partial feed. A bare seat has no recipe and the drive stays off.

| Placed group in `lab.ts` | L1 | L2 | L3 | Anchor and motion at full duty |
|---|---|---|---|---|
| Utility shaft, mineral inlet, slots and spiral | yes | yes | yes | The shaft holds the water line. A low hatch, two bins or a tall sleeve feed lithium, sulfur or phosphor into the service deck. The lights follow duty. |
| Three growing decks, glass, metering shoes and seats | yes | yes | yes | Each shoe descends on Y by 0.047, 0.041 or 0.037 to meet a flat pack, two small bottles or one cartridge. The shoes arrive at second 2, stay until 4 and lift clear by 5. |
| Bridges and returns | yes | yes | yes | Braced between the core and the decks. |
| Roof extractors and overhead lines | · | yes | yes | Four blades turn once a second on each vertical shaft. The lines stay clear of the tips. |
| Sample in a lattice | · | yes | yes | The sample rises 0.018 on Y in seconds 2–5, holds until 9.5 and returns by 13. The field holds it clear of the frame. |
| Crown and emitters | · | · | yes | Three points of light circle the specimen in 4 s. The facets shield the frame. |

**Inspection.** In `doseBench.ts` a shallow bin, twin chutes or high sleeve feeds the mixing vessel. The paddles turn once in 4 s. The head descends 0.073, 0.056 or 0.045 to the chosen pack. Only after it rises does the tray advance 0.283 in seconds 6.25–9.25. It returns between 11.25 and 14.25. The next level raises a sample 0.296 in step with the plot. The final level ventilates the exit at one turn in 2 s and raises the guard 0.14 in seconds 5–6. It closes in seconds 14.5–15.5 after the tray clears.

**Sound.** The mixer, slide, dose, tray, sample lift, hood and guard have their own positions. Packs ride the tray. On the plot hear each shoe and extractor. The light sweep and suspended sample have no mechanical contact. Listen over `ambience/lab`.

| Rest | No crew | No goods | Damaged | Works | Reduce |
|---|---|---|---|---|---|
| Hold the tray and head | Dark bench | Stop at zero output | Apply actual output once | Stop and isolate | Hold all joints |

### 09 · `depot`

**Served · O1.91 and O1.94.** Bulk storage adds 200/400/600 tonnes. Crew targets are 10/24/50. The common reserve has no local manifest. The fixed rack of six cases, loaded vehicles and box hanging from diagonal stays would imply goods even at zero. Use a metered line in their place. One supported sample stands for a confirmed change of ready solids. Water and heavy water use the blue circuit with the hot and cold fuels. Oxygen, hydrogen, deuterium and gas fuel use the gas circuit. Neither fluid puts a box on the rollers.

| Parts on the plot | L1 | L2 | L3 | Owner, constraint and rest |
|---|---|---|---|---|
| Receiving hopper and dry gauge | yes | yes | yes | The taper and frame stay fixed. A shutter meters dry goods. The scale of the glass belongs to the world. |
| Liquid tank and level | yes | yes | yes | Fixed vessel. A valve turns on a change of ready liquid. |
| Gas receiver and contents | yes | yes | yes | Fixed pressure shell with a separate valve and gauge for gases. |
| Rollers and scale | yes | yes | yes | Turn the rollers by distance. Weigh the stopped sample before lifting it. The needle returns to its pin. |
| Gantry and dispatch | yes | yes | yes | The frame carries the travelling head. Pay out both lines to the spreader. Release only on a bed. The weigh house looks onto the line. |
| Second hopper | · | yes | yes | A second metering gate opens with the first. Both read the same reserve. |
| High station | · | yes | yes | The higher hoist clears the receiving deck. The control tower overlooks both ends through fixed glass. |
| Covered third feed | · | · | yes | A third gate works below the high rim. A fixed roof keeps the line dry. |

**Inspection** · The exterior gives no view into a tank or the gallery below the slab. Open the vessels down their length on the second pad. The screw feeds dry solids. The stirrer and pump work the liquid side. A piston serves the gas receiver. Keep the three fills apart and read them even at rest. The second level adds a shaking screen before the screw. The third adds the high return pump and the finned gas cooler. A change runs only the affected line, including on withdrawal. At empty, full, a crew stop or a closed site no further load starts. A survey casts no cargo. **Existing loop** · `ambience/depot` (−23.2 LUFS, −6.4 dBFS peak).

**Timing at full demand.** In `depot.ts` and `handling.ts` one trip lasts 10 s. The sample advances three roller turns to the scale by 2.2 s. The spreader seats at 3.3 s, lifts at 3.4 s and reaches the bed at 7.1 s. The head returns without the load. A liquid or gas change turns only its own valve and moves the mark up for receipt and down for withdrawal. The glasses show each ready amount against the same available volume, including any overfill in the denominator.

**People and traffic.** A checker walks from the office to the bay after the fork stops. The driver leaves only after the load locks. **Existing loop** · `ambience/depot` (−23.2 LUFS, −6.4 dBFS peak). In the side room the moving lot carries `room/rollers` on both journeys (1–8 and 23–30 s). The scale strikes at the dial when the lift reaches the top at 14.5 s.

On the same stroke `vaultSection.ts` turns the screw six times and shakes the screen through 17 cycles for solids. Liquid turns the stirrer three times, the lower pump six times and the return pump eight times. The gas ram has five strokes of 0.106 and the high cooler makes eleven turns. The column and the gauge on each cut edge read the same share. Their full heights are 0.21, 0.18 and 0.20. The moving mark beside a valve shows direction independently of that share.

| Rest | No crew | No goods | Damaged | Works | Reduce |
|---|---|---|---|---|---|
| Head and rollers locked | No handling | Empty glass, no sample | Slower travel | Empty line | Hold the rig, update glasses |

### 10 · `warehouse`

**Served · O1.91 and O1.94.** L1 takes 2 large, 4 medium or 6 small vehicles and 50 items, with twice and three times that capacity above. Crew targets are 20/48/100. The vault has a real opening. Two leaves centred 0.20 from its axis with half-width 0.075 leave a permanent gap. Fit meeting edges on guides. Three, five or six fixed cases and an anonymous parked shuttle would give the wrong reading. Use the actual count of available articles. Vehicle balances include promised places and cannot identify a stored craft.

| Parts on the plot | L1 | L2 | L3 | Owner, constraint and rest |
|---|---|---|---|---|
| Vault, bay, door leaves and markings | yes | yes | yes | Fixed sill and lintel. Both leaves clear the carriage before entry and close after it clears the sill. |
| Item racks | 1 tier | 2 tiers | 3 tiers | Steel stays. Occupied shelves show a share of the common stock. Empty shelves have no cases. |
| Lift truck | yes | yes | yes | Tyres roll by distance. Raise the forks while stopped, then hand over on contact. |
| Crane, line and spreader | yes | yes | yes | The travelling head takes the case through the clear opening and sets it on a bed. Reverse the handoff for a withdrawal. |
| Fan and power bank | 2 cells | 3 cells | 4 cells | Turn the blades on the roof bearing while handling. Keep the rim, pressure cells and links fixed. |
| Mezzanine | · | yes | yes | The upper rack and its working stop share the mast. The occupied share extends to the new shelf. |
| Tower and sensor | · | · | yes | Sweep the head above its stem during handling. Keep the aerial and stacks fixed. |

**Inspection** · The vault hides how a sorted article reaches a shelf. Open a rack aisle from end to end. An optical gate spans the conveyor. The stopped case transfers to the stacker platform which runs on a moving mast to the delivery bay. Seat it on the shelf before the empty return. At the second level add a packing press and the extra shelf. At the third level add a high cold room with an opening shutter and cooler. Use the same signed call as the truck outside. A waiting order, a vehicle reservation and a change of capacity cannot call the stacker. A survey contains no goods or working light. **Existing loop** · `ambience/warehouse` (−21.4 LUFS, −3.2 dBFS peak).

**Timing at full demand.** In `warehouseParts.ts` the truck stops at 2 s and raises its forks from 2.2 to 3 s. The crane takes the load at 3.2 s. Both leaves clear the way by 3.9 s. The case travels in from 4.1 to 6.3 s, lands at 7 s and leaves the head free to return. The doors meet at 10 s. The reverse stroke brings an article out. The shelves reflect only the available balance.

In `pickAisle.ts`, nine driven rollers bring a case under the packing seat. Between 1.3 and 2.1 s the case stops so that the fitted press can reach the lid. The case rests on the platform by 3.1 s. The lift climbs one, two or three pitches of 0.152 in 3.3–4.55 s. Then the mast crosses 0.405 along its rail by 5.8 s. The shutter clears the opening at 5.85 s. Side rollers pull the case onto the receiving shelf by 7 s. Both representations of the case are out of view by 7.55 s. The rack has 11, 17 or 23 stock positions and one clear transfer position. Fill the occupied fraction from the bottom. One pictured case represents a share of the available articles.

| Rest | No crew | No goods | Damaged | Works | Reduce |
|---|---|---|---|---|---|
| Doors together | Brake on guides | Empty racks | Slower truck and crane | Empty receiver | Hold the truck, update shelves |

### 11 · `spaceport`

The port gives two small berths, then two medium and then two large (`spaceportDocks`). Smaller ships can take larger places. It also makes colony equipment. Crew targets before population scaling are 30/72/150. The berth plan in `berthPlan.ts` assigns both the visible ship and the service gear to a particular port and index. Ground craft, empty reservations and overflow have no such head.

**On the plot** · `architecture/spaceport.ts`, `berths.ts` and `groundCraft.ts`. Local f points from the terminal to the ships.

| Parts | L1 | L2 | L3 | Movement and cause |
|---|---|---|---|---|
| Terminal, rotundas, struts and vaulted canopy | yes | yes | yes | Fixed concourse. The outside order strip reports a running accessory made here. |
| Control tower, windows, mast and radar bar | yes | yes | yes | The bar turns on the tower axis through the top pin at 5 rpm while on watch. The tower and mast stay still. |
| Lookout dishes | 1 | 1 | 2 | Each dish trims ±0.12 rad around its neck over 14 s below the radar. |
| Pads, rings, lights and taxi marks | 2 | 4 | 6 | Seats and docked ships stay still. A covered visitor is anonymous. A small ship keeps its size even on a large pad. |
| Enclosed jetways | · | 2 | 4 | Each occupied bridge slides 0.033 along f and back in 6 s. The large pair has a higher sill. |
| Small service arms | 2 | 2 | 2 | Each occupied place swings its own arm ±0.143 rad around the vertical pin in 6 s. |
| Skybridges and terminal links | 1 | 2 | 2 | The crossing and its windows are attached to the concourse. |

**Inside the terminal** · `terminalSection.ts` (`groundHandler`). The radar drive turns above the column. Two guides on the low bed check the small berths. A raised pair fits the medium berths and a wider pair the large ones. Each head travels 0.079 on its own two rails and holds where it stops. An empty berth cannot borrow the motion or light of another.

**People and sound.** The quay operator faces the desk. A parked ship has no exhaust. The `ambience/spaceport` bed (-20.9 LUFS, -9.1 dBFS peak) accompanies the watch. The wheel, hinges and working slides take their levels from their own bearings ([AUDIO_PLAN §18](AUDIO_PLAN.md#18-port-pad-and-instruments-o191-o194)).

| Rest | No crew | No goods | Damaged | Works | Reduce |
|---|---|---|---|---|---|
| Empty berths hold while radar turns | Empty desk, dark and still | No invented cargo or order | One integrity factor, lock on repair | Service stops, keep the old level on a refit | Hold each pose, keep the live circuits |

### 12 · `residential`

**Served · O1.91 and O1.94.** The birth service has its own team with targets of 15/36/75. The visible rhythm is the square root of the inhabited share of the world. There is no assignment of residents by building. The gable is solid glass with crossing bars. A lift behind it would be invisible and would cut the wall. Put the car, counterweight and paying lines on the outside, above the porch. Reserve a straight kerb for a wheeled shuttle clear of the winding walk.

| Parts on the plot | L1 | L2 | L3 | Owner, constraint and rest |
|---|---|---|---|---|
| Gable, car, weight and lift ropes | yes | yes | yes | The roof and shaft stay fixed. The car and weight travel opposite ways and dwell at the landings. Brake on the guides. |
| Entrance, windows and blinds | yes | yes | yes | Split the leaf at the centre. Move the shades within their frames. Warm occupied windows follow the evening of the world. |
| Annex and washing | yes | yes | yes | Turn the blades over the round pod. Keep the housing fixed. Washing swings from the line. |
| Walk, court and shuttle | yes | yes | yes | The seats and paving stay. Roll the shuttle tyres by distance, wait at both stops. |
| Glazed wing | · | yes | yes | Add the wing and its own working fittings. Fixed rafters protect the glass. |
| Terrace and garden | · | · | yes | Open the shade over the garden. Keep the posts, pots, trees and rail fixed. |

**Inspection** · A street view cannot show how residents reach their rooms or how water and air get there. Expose a full-height shaft beside a stair and furnished floors. Feed the kitchen from the plant room below. Carry a resident in the lift. The second level keeps that route and adds a sleeping floor and a washing machine. The third adds a common room and heat recovery. Occupancy alone calls the service, even with no birth service team. At zero occupancy brake, extinguish the lights and silence the loop. A hold keeps the pose with live lighting and sound. **Existing loop** · `ambience/residential` (−22.7 LUFS, −10.5 dBFS peak).

**Timing at full occupancy.** In `homeParts.ts` the car rises 0.222 on Y in seconds 2–6 of 14. It waits until second 9 and returns by 13. The weight travels the same distance the other way. The shuttle rolls 0.36 along X in seconds 2–6, stops until second 8 and returns by 12. The two fans turn at 3.2 and −2.7 rad/s. Blinds turn on their own frames and the four cloths rock from their clips. The window light reads this world's sun height.

The lift in `roomSection.ts` has the same stops on the same clock. Its travel is 0.19 per storey. Two drums wind in the two falls at the speed of the cabin. Each landing bridges the pipe chase. Fifteen treads span each rise. The uppermost room is open to the camera. Turn to follow the return pipes and extraction grilles at the back.

| Rest | No crew | No goods | Damaged | Works | Reduce |
|---|---|---|---|---|---|
| Lift and shuttle braked | Occupancy still counts | No freight gate | Slower bearings | Empty shell | Still court, live lights and loop |

### 13 · `clinic`

**Today · O1.91 and O1.94.** The 30/72/150 posts support care. At full service the illness index falls by 0.10/0.20/0.35 down to zero. Population use of medicine is separate. Neither an arriving patient nor a rescue call is available to this view.

| Placed group in `clinic.ts` | L1 | L2 | L3 | Anchor and motion at full duty |
|---|---|---|---|---|
| Crescent, main wards and air handlers | yes | yes | yes | Two fans turn on Y once in 2 s above the ward. The panes light on duty. |
| Entrance and emblem | yes | yes | yes | The canopy shelters the glass doors. They stay shut. |
| Garden, approach, canisters and manifold | yes | yes | yes | Steps, vessels and feed stay anchored to the ward. |
| Rescue deck and craft | yes | yes | yes | The landing feet stay down. The pad lights follow service. |
| Upper ward and recovery dome | · | yes | yes | Two more fans turn on their vertical spindles once in 2 s. The link stays fixed. |
| Tower, mast and watch aerial | · | · | yes | The aerial turns on Y about the mast once in 16 s. |
| Road bay and rover | · | · | yes | The roof fan turns once a second on Y. The rover stays parked. |

**Inspection.** In `careBay.ts` a fresh air fan turns once in 2 s. The arch travels 0.188 along the two rails over a padded couch in seconds 0.5–6.5 and returns in 8.5–14.5. A separate recovery bed rises 0.048 in seconds 2.5–6.5 and lowers in 10.5–14.5. At the top level air passes through a high filter with a fan turning once a second. Only the clothed operator is visible.

**Sound.** The ward, recovery and bay fans, aerial, air inlet, sliding arch, bed lift and high filter have separate positions. The parked vehicles stay silent. Hear these bearings over `ambience/clinic`.

| Rest | No crew | No goods | Damaged | Works | Reduce |
|---|---|---|---|---|---|
| Hold the arch | Lights out | Keep care without medicine | Use effective service once | Empty equipment, no duty | Hold arch, bed and rotors |

### 14 · `market`

**Today · O1.91 and O1.94.** The 30/72/150 posts serve one, two or three trading slots. The second level allows pools and sealed bidding. The third lowers the pool fee. A staffed comparison can run without a sale.

| Placed group in `market.ts` | L1 | L2 | L3 | Anchor and motion at full duty |
|---|---|---|---|---|
| Arcades, awnings, counters and stock | yes | yes | yes | The posts hold the roof. Each fitted slot has one mark at X −0.029 for a fixed price, +0.029 for a pool or centre when neither is reported. |
| Exchange portal | yes | yes | yes | Fixed entry and glazing. The jambs light with service. |
| Lectern, globe, patches and hoop | yes | yes | yes | The globe and patches turn once in 16 s on Y about the lectern. The hoop frames the reading. |
| Clerk and square | yes | yes | yes | One clerk stands at the first desk while it works. No dispatch follows a price reading. |
| Upper stalls and hall | · | yes | yes | Fixed canopy and service lights above the second counter. |
| Penthouses, crown and spire | · | · | yes | A fixed landmark with occupied windows on duty. |

**Inspection.** In `priceHall.ts` the beam tilts 0.16 radian each way on a horizontal pin. The pans hang level on arms 0.209 long. Each desk repeats its slot mark at offsets of ±0.044. Centre is inconclusive because a listing can use the slot. The second desk adds two reserve vessels and a bid box. Its cover slides back 0.048 in seconds 6–7.5 and returns in 8.5–10. Contents stay hidden. The third desk adds a fixed dial set by the ratio of the two pool fees.

**Sound.** The pivot carries both pans. Hear it, the cover and the globe at their bearings. The slot marks are light only. The dial has no stroke. Listen over `ambience/market`.

| Rest | No crew | No goods | Damaged | Works | Reduce |
|---|---|---|---|---|---|
| Hold the beam | Dark counters | Quotes need no sale | Use effective service once | Counters closed | Hold the mechanism |

### 15 · `commerce_district`

**Today · O1.91 and O1.94.** At full service each level adds 50% to the daily limit on market trades. The 50/120/250 posts check those limits. The market keeps the offers. An office train carries no claim about goods in transit.

| Placed group in `commerceDistrict.ts` | L1 | L2 | L3 | Anchor and motion at full duty |
|---|---|---|---|---|
| Podium, square and globe | yes | yes | yes | The globe turns once in 16 s on Y at (0.2,0.198,0.17) inside its ring. |
| Trade house and vault | yes | yes | yes | Steps and columns stay fixed. Lit openings follow duty. |
| Guideway, train, noses and couplings | yes | yes | yes | Three cars share a single stroke. Move −0.33 on X in seconds 0–6, wait until 8, return by 14 and wait until 16. The windows travel with the cars. |
| Offices, arcades and exchange spire | yes | yes | yes | Fixed fins around the occupied windows. |
| Platform, skybridge and lift | · | yes | yes | The car rises 0.129 on Y at X 0.295, Z 0.07 in seconds 2–6. It returns between 10 and 14. |
| Courier deck and shuttle | · | · | yes | Keep the shuttle down. Only the lights follow duty. |

**Inspection.** In `limitOffice.ts` a head crosses the daily register by 0.442 on X during the train stroke. Three drums make three, two and one turns per cycle. Level two adds a second reader moving the other way on its own register, 1.5 s later. At the third level the totaliser takes a half turn in seconds 6.25–7.75 and again in 14.25–15.75. Its marks illustrate the check without labelling an amount.

**Sound.** Hear the globe, train, lift, individual readers, drums and totaliser. The train uses one voice for its coupled cars. The parked shuttle stays silent. The bearings play over `ambience/commerce_district`.

| Rest | No crew | No goods | Damaged | Works | Reduce |
|---|---|---|---|---|---|
| Hold train and lift | Dark offices | Check limits even with no stock | Use effective service once | Empty offices | Hold train, drums and readers |

### 16 · `casino`

**Served · O1.91 and O1.94.** In a pool exchange the casino raises the base house share by 5% relative per level (`exchangeHouseFeeBp`, `CASINO_HOUSE_BONUS`). The dial isolates this factor from the governor and the visiting trader. The casino consumes no recipe. Crew targets are 50/120/250. Its desk shows an attended watch, with no wager, guest count, sale or win.

| Placed · `casino.ts` | L1 | L2 | L3 | Working parts |
|---|---|---|---|---|
| Hotel fan, glass, cornices and suites | yes | yes | yes | The windows follow service on the fixed slab. |
| Portico and hall | yes | yes | yes | The canopy and columns hold the sign. |
| Roundel, hub, spokes, rim and props | yes | yes | yes | The inset turns once in 15 s about the inclined normal to the sign at W(0,0,0). The rim holds still. |
| Stairs, lanterns and landing pad | yes | yes | yes | The raised carpet lies on the service deck. The lights mark the approach. |
| Upper bays and winter garden | · | yes | yes | Fixed behind glass. |
| Shuttle | · | yes | yes | Parked on its legs. A staffed desk implies no take-off. |
| Penthouse, sunburst and roof plant | · | · | yes | Two opposing roof fans turn around Y at 54 rpm. The crown stays fixed. |

**Inspection · `feeEngine.ts`.** The drum turns on X between two supports once per sign turn. A fixed needle marks the installed share. L2 adds a toothed wheel turning backwards on Z once in 10 s. At L3 the reader traverses 0.45 along the high scale on X and returns in the same 10 s.

**People and sound.** A single operator stands beside the fee desk. `ambience/casino` (−22.9 LUFS, −4.6 dBFS peak) carries the room. Wheels, fans, rolls and reader follow AUDIO_PLAN §20.

| Rest | No crew | No goods | Damaged | Works | Reduce |
|---|---|---|---|---|---|
| Dial keeps its mark | Dark desk, stopped drum | No goods feed | Slower drum and wheel | House drive off | Hold sign, drum and reader |

### 17 · `diplomatic_district`

**Served · O1.91 and O1.94.** The exchange has ten daily hails and two extra sharing slots for each fully served level (`signalBudget`). Capacity on the desk counts built levels. The account budget reads service across worlds. L3 is only one requirement for sanctuary. The governor seats must exist and all be filled by diplomats (`earnsSanctuary`). Crew targets are 40/96/200. No indicator reports a private message, an agreement or a remaining allowance.

| Placed · `diplomaticDistrict.ts` | L1 | L2 | L3 | Working parts |
|---|---|---|---|---|
| Hall, portals, arcade and steps | yes | yes | yes | The arches and columns support the galleries. The glass lights on watch. |
| Flags | 12 | 12 | 12 | The wind swings the free edges around the vertical mast by up to 0.105 rad in 4 s. |
| Senate tiers | 1 | 2 | 3 | Fixed cantilevers, lit during service. |
| Fan roof, ribs, eaves, core and cap | yes | yes | yes | Glass stays in the ribs. The lit panels follow the watch. |
| Consulates, domes and rods | · | yes | yes | Two shutters rise 0.012 and return in 4 s beneath the fixed domes. |
| Halo, beacon towers and spire | · | · | yes | The two lenses turn in opposite directions around Y once in 6 s. The halo stays fixed. |

**Inspection · `hailDesk.ts`.** Two signal horns sweep on vertical bearings over 6 s, each with a 0.29 rad excursion about its own bias. A test contact crosses the bank of sockets through 0.369 along X and returns in 10 s. One row and one pair of sharing keys per level. Two shutters travel 0.145 each in opposite directions over the L2 cabinet in 4 s. The L3 relay turns around Y in 6 s above the cabinet.

**People and sound.** The operator stands clear of both horns. `ambience/diplomatic_district` (−24.3 LUFS, −1.4 dBFS peak) carries the watch. The horn bearings, shutters, tester and relays use AUDIO_PLAN §20. Cloth follows wind silently.

| Rest | No crew | No goods | Damaged | Works | Reduce |
|---|---|---|---|---|---|
| Contacts at rest | Watch dark, cloth held | No local recipe | Slower scan | Desks off | Hold cloth, lenses and shutters |

### 18 · `faction_hq`

**Served · O1.91 and O1.94.** Founding a faction and ratifying a charter require an active headquarters (`diplomacyFactions`). Crew targets are 40/96/200. A staffed desk checks the document supports without showing the contents, a signature, a member or a broadcast. Later levels add capacity at the desk without granting any new right.

| Placed · `factionHq.ts` | L1 | L2 | L3 | Working parts |
|---|---|---|---|---|
| Terraces, stair, portal, bridge and jewel | yes | yes | yes | Fixed entrance and crest. |
| Front bays, shutters, shuttles, lights and pools | yes | yes | yes | The shuttles remain parked. No arrival follows from staffing. |
| Buttresses, tower blades, core and window bands by height | 0.64 | 0.73 | 0.815 | Fixed ribs. The windows follow the desk. |
| Boom, cloth, trim and badge | yes | yes | yes | The wind swings the banner and badge about X beneath the boom through ±0.07 rad in 5 s. |
| Gardens, side bays and heat exchangers | · | yes | yes | Four fans turn about Y at 60 rpm above the bays. The surrounding steel stays fixed. |
| Point defence, pylons and finials | · | · | yes | The heads scan about Y at (±0.385,0.226,0.12) through ±0.44 rad in 10 s without firing. |
| Upper bridge | · | · | yes | Fixed crossing lit with the building. |

**Inspection · `charterTable.ts`.** The reader crosses the two columns of the glass table on X through 0.486 and returns in 12 s. The L2 seals turn once about Y in 12 s. The L3 lift travels 0.48 on Y between the drawers and back in 12 s. The blocks and guides stay fixed.

**People and sound.** The operator faces the desk. `ambience/faction_hq` (−23.9 LUFS, −10.5 dBFS peak) carries the room. Fans, heads, reader, seals and lift have the sources in AUDIO_PLAN §20. Neither the banner nor the mark on a seal has a voice.

| Rest | No crew | No goods | Damaged | Works | Reduce |
|---|---|---|---|---|---|
| Seals held | Unlit watch, empty desk | No local recipe | Slower bearings | Archive and heads held | Hold banner, lift and heads |

### 19 · `telescope`

One telescope uses one plot. Each level adds up to 200 pc to the base view. The post and its service affect the reading (`telescopeRangePc`). L2 brings weather forecasts and L3 a closer reading of scans. The crew targets before population scaling are 10/24/50. The direction is an instrument sweep. It gives away no target.

**On the plot** · `architecture/telescope.ts`. The two angles of the main head have one mounting. Elevation is measured in the frame that turns in azimuth.

| Parts | L1 | L2 | L3 | Movement and cause |
|---|---|---|---|---|
| Pedestal, drive core, stairs, landing and shed | yes | yes | yes | The fixed base takes the turning load. The order indicator sits on the shed. |
| Cupola and separate bowls | · | 1 | 2 | The weather bowl turns ±0.48 rad on its neck in 14 s. The second follows the scan reader over 12 s. |
| Cooling vessels and uplink mast | · | · | yes | Keep the tanks and mast fixed. The tip lamp uses the working supply. |
| Turntable, fork and journals | yes | yes | yes | The fork turns on Y at 0.17 rad/s. The transverse pins carry the elevation axis. |
| Reflector, rings, truss, tripod and receiver | yes | yes | yes | The dish pitches ±0.065 rad in 20 s. The receiver slides 0.004 along its tilted optical axis and back in 6 s between two guides. |
| Side plates, feed rods and extra hoop | · | yes | yes | The fork carries the side plates. The rods and hoop follow elevation with the dish. |
| Rim lights | · | · | yes | Turn with the reflector. No pulse stands for an unknown observation. |

**Inside the receiver** · `receiverSection.ts` (`sweepArray`). The azimuth wheel shows the direction drive. A focusing head moves 0.216 along its measuring bed. The weather filter wheel turns in 14 s. The L3 reader travels 0.468 across the upper scale and back in 12 s.

**People and sound.** The observer works at the sky desk clear of the receiver. The `ambience/telescope` bed (-23.4 LUFS, -8.9 dBFS peak) follows the post. Hear the drives, tilting bearings and slides at the instrument in view.

| Rest | No crew | No goods | Damaged | Works | Reduce |
|---|---|---|---|---|---|
| Hold the last bearing | Empty desk, dark and still | Observation has no recipe | Reduce the drive once, lock on repair | Stop both axes, keep the existing equipment on upgrade | Hold aim, keep the live circuits |

### 20 · `obs_station`

The OBS station helps friendly fighters aim within a radius of 5/8/12 pc at full service (`COMBAT.stationRadiiPc`). The crew targets before population scaling are 30/72/150. The sight and bearing table show how a correction travels. Neither supplies a ship position or a battle report.

**On the plot** · `architecture/obsStation.ts`. The two wings and rising spires stand outside the turntable. During construction lay the bearing rings with the structural deck before fitting any part of the rotating dome.

| Parts | L1 | L2 | L3 | Movement and cause |
|---|---|---|---|---|
| Rotunda, track, turntable and entrance | yes | yes | yes | Only the upper ring swings ±0.55 rad in 12 s on watch. The order indicator stays over the entrance. |
| Side offices, windows and covers | 2 tiers | 3 tiers | 3 tiers | The side offices are fixed. L3 adds the glass covers. |
| Dome petals, ribs, upper panels and shutters | yes | yes | yes | The dome follows the ring. Roll the two leaves on its brass lip in opposite directions through 0.067 rad and back in 6 s. |
| Fork, tube and trunnions | yes | yes | yes | The mounted tube pitches ±0.05 rad about its journals in 16 s. The fork follows the ring. |
| Gantries and guide scope | · | yes | yes | The gangways ride with the dome. The guide tips with the tube. |
| Aerials | 1 | 2 | 3 | Each rod travels 0.024 along Y inside a hollow sleeve. The cycles last 6, 10 and 8 s. The tips share the supply. |

**Inside the station** · `guidanceSection.ts` (`aimTable`). The rule turns with the sight above the graduated table. The transmitter passes the bearing to friendly fighters. L2 measures a longer baseline with a carriage that covers 0.421 and returns in 10 s. The last stage turns a feed over the transmitter once in 8 s.

**People and sound.** The operator stands at the guidance desk. The `ambience/obs_station` bed (-27.7 LUFS, -13.4 dBFS peak) follows the watch. The ring, tilt, shutters, aerials, gauge and relay have their own bearings in the mix. A stationary transmitter does not speak for a battle.

| Rest | No crew | No goods | Damaged | Works | Reduce |
|---|---|---|---|---|---|
| Hold the sight and rule together | Empty desk, dark and still | Guidance has no recipe | Reduce the drive once, lock on repair | Service stops, existing stage stays during a refit | Hold each bearing, keep the live circuits |

### 21 · `probe_pad`

One pier builds uncrewed probes and consumes no plot. The crew targets before population scaling are 15/36/75. At full crew the rolling day admits 5/10/15 starts. A basic probe costs 15 ore and 10 silicon, a scout 35 and 20, a tanker 75 and 45 before the post discount. Use the actual allowance, the levels on offer and `probeBuildCost`. The test shows what can be ordered here. No launch, handoff, fuel charge or cargo is inferred from this reading.

**On the plot** · `architecture/probePad.ts`. The stand stays closed during a test. During construction fit the spars, skin and two panels of each wing together after the tower frame.

| Parts | L1 | L2 | L3 | Movement and cause |
|---|---|---|---|---|
| Frame, booster, table, clamps and core | yes | yes | yes | Fixed seat and clamps retain the body. |
| Ramps, approach lamps and assembly tower | yes | yes | yes | Fixed approaches. The lamps follow the working supply. |
| Umbilicals | yes | yes | yes | Both guides travel 0.029 on X and back in 8 s with the trolley. |
| Crane, braces, cab, trolley and spreader | yes | yes | yes | The trolley carries the tackle 0.054 along the fixed beam and back in 8 s. |
| Probe, trackers and segmented wings | yes | yes | yes | The three panels fold 6° around the root pins and return in 5 s while the basic test is possible. |
| Bunker, mast, cooler and feed | yes | yes | yes | Fixed service equipment. The outside strip follows a running accessory order on this site. |
| Second booster and optical test | · | yes | yes | The lens slides 0.084 and returns in 6 s when the crew can equip a scout. |
| Coupling post and jaws | · | · | yes | The crosshead stays on its post. Each jaw travels 0.021 inwards and back in 4 s when a tanker can be equipped. |

**Inside the test stand** · `probeSection.ts` (`probeDispatch`). The installed body remains in its cradle while the two exposed hinges swing 29° on the wing cycle. The optical bench tests the scout telescope over a 0.16 stroke. The upper jaws run 0.025 along their guides to test the grip of the tanker coupling. A higher test that waits holds its own position.

**People and sound.** The fitter stands at the test console clear of the wings. The `ambience/probe_pad` bed (-22.8 LUFS, -7.2 dBFS peak) accompanies the active fixture. Hear the wing hinges, travelling tackle and permitted tests. There is no engine start.

**Inside** (O1.59, O1.122, DAT §14.219). The visitor stands on the pad itself, in the open. The probe stands bow up on its booster and keeps the same strokes and periods. The cradle holds the highest kind that can be ordered now, and is empty as soon as none can.

| Rest | No crew | No goods | Damaged | Works | Reduce |
|---|---|---|---|---|---|
| Hold on exhausted allowance | Empty desk, dark and still | Stop at the first missing ore or silicon, keep affordable tests running | Reduce the drive once, lock on repair | Stop the stand, keep earlier fittings on upgrade | Hold the clamped pose, keep the live circuits |

### 22 · `research_center`

**Today · O1.91 and O1.94.** The 50/120/250 posts support a 10% reduction per level in local study costs at full service before the combined cap. The reference samples stand for repeated measurements. They reveal no study in progress and create no stock.

| Placed group in `researchCenter.ts` | L1 | L2 | L3 | Anchor and motion at full duty |
|---|---|---|---|---|
| Cloister, crescent and pylons | yes | yes | yes | Fixed walls. Occupied bays light with service. |
| Podium and central beam | yes | yes | yes | The fixed stem aligns the field with the tip. |
| Pyramid, panes and stairs | yes | yes | yes | Two bands rise 0.275 on Y along the slopes, moving 0.11 on X or Z in seconds 0–7. They return between 8 and 16. |
| Archive, walkway and cold stores | · | yes | yes | The file travels 0.051 towards the centre in seconds 1–4, holds until 9 and returns by 12. The passage and cold stores stay fixed. |
| Monoliths, mast, lantern and arc | · | · | yes | A spot covers 3.8 radians along the braced arc as the bands rise and retraces its path on their descent. |

**Inspection.** In `studyTable.ts` the carousel takes a quarter turn in seconds 0.15–1.65 of each 4 s interval. The lens descends 0.076 between 1.8 and 2.45 while the sample rests, then rises in seconds 3.15–3.85. Level two adds an archive drawer with a travel of 0.128 in step with the archive on the plot. A third level carries three comparison heads round the table once in 16 s.

**Sound.** Hear the carousel, lens, drawer and three heads in section. Only the file has moving contact on the plot. The scan bands and spot are light. These sounds play over `ambience/research_center`.

| Rest | No crew | No goods | Damaged | Works | Reduce |
|---|---|---|---|---|---|
| Hold the lens | Dark campus | Studies need no stock here | Use effective service once | Reader isolated | Hold the sample and scan |

### 23 · `workshop`

**Served · O1.91 and O1.94.** The workshop repairs hulls and makes accessories from L2 (`items.ts`). Crew targets are 40/96/200 (`popv2.ts`). It has no batches. Its demand is the square root of its crew share while an order is in hand.

**Order in hand.** `architecture/workshopJob.ts` reads the first running order of the host. A ship order puts a hull section on the fixture. An accessory order puts the accessory there and a vehicle order a chassis. Without one, the standing work on the Forged puts a body frame there. With nothing to do the fixture is empty, the plot is dark and the inspection says what it waits for.

**Layout decision.** Two tools work on opposite sides of a part that turns, so both sides of a seam pass in front of the camera. The press and its hoist stand behind the part.

**Today · plot.** `architecture/workshop.ts`.

| Group | L1 | L2 | L3 | Anchor, motion and cause |
|---|---|---|---|---|
| Bay, ribs and towers | yes | yes | yes | Fixed. |
| Part of the order | yes | yes | yes | A hull section, an accessory, a chassis or a frame. Only the one in hand is drawn. |
| Welding arms | 2 | 2 | 3 | Swing down to the seam one after another. Light only on contact. |
| Canopy fan and tool case | yes | yes | yes | The fan turns with the drive. The case opens while tools are taken. |
| Roof fans and crane | · | yes | yes | The trolley takes a plate, the hook lifts it clear and brings it over the bay. |
| Gas tanks | · | 1 | 2 | The level falls with the welding and rises between two passes. |
| Dish | · | · | yes | Sweeps on its post. |

**Today · section.** `machinery/repairSection.ts` and `repairPieces.ts`.

| Level | Working parts |
|---|---|
| L1 | Two heads turn the part by half a turn while both tools are clear. The tools then follow the two seams from opposite sides. |
| L2 | A press bends flat metal into a plate. The magnet of a rail hoist takes it from the die, carries it along the rail and lays it in a bin. |
| L3 | A third welder follows the top seam from a beam. Its reel turns as the wire is drawn. |

**Sound.** Hear the heads, guides, cable, hook, reel and fans over `ambience/workshop`. Each arc travels on the seam while lit. The ram strikes at the end of the fold. A fixture without an order is silent.

| Rest | No crew | No goods | Damaged | Works | Reduce |
|---|---|---|---|---|---|
| Tools clear, magnet up | All parked, dark | Empty fixture, dark, reason spoken | Common loss once | Open ribs, no part | Hold the pose, keep live lamps and sound |

### 24 · `shipyard`

Crew targets 60/144/300. `ships.ts` selects an active host with the right engine tooling and enough room for the hull. S and M fit at L1. L2 saves 25% of the materials of M. L3 also takes L. All three families use their actual lengths of 13.5, 19 and 26 m on a 33 m floor. Use the category and size in the order. The tool shows the yard setting, including the natal engine on an unset yard. The captain's name for a hull says nothing about either.

| Placed parts in `shipyard.ts` | L1 | L2 | L3 | Action on the plot |
|---|---|---|---|---|
| Twin towers, jibs and slings | yes | yes | yes | The jibs stand clear. Each trolley carries its hook diagonally by 0.096 in X and Z in a 12 s cycle. The two trolleys start six seconds apart. |
| Dock rails and travelling bridge | yes | yes | yes | The portal runs along X from −0.283 to 0.283 and back in 12 s, clear of the keel. |
| Cradle and keel | yes | yes | yes | Hold the ordered hull on the blocks. Combat wings, civil windows and cargo ribs surround the engine and weapon sockets of the design. |
| Engine stand | yes | yes | yes | Fins, a flared heat shield or paired gas receivers stay fixed to the feed. A change of tooling locks the works. |
| Watch booth and fitting bench | yes | yes | yes | The small spindle turns about Z in 3 s only for an assigned equipment order. |
| Plate feed | · | yes | yes | The rolls counter-rotate about Z in 4 s on an M hull. |
| High gauge | · | · | yes | The reader travels 0.257 along X in 12 s on an L hull. |

**Inspection** · `keelLine.ts`. On the paired stocks the gauge travels 0.592 in 12 s beside the keel. The cutaway exposes the engine mount and current tool. L2 brings the two forming rolls and L3 a high bridge with 0.49 of travel over the hull. Repair of a hull at a berth belongs to the workshop. Installation and removal of gear belong to the stored ship or carrier. Repair of this building uses its own maintenance crew.

**People and sound.** The medium rolls and the high gauge have separate clutches. Each keeps its last position when the ship leaves, including through work on another size. The rigger stands on the raised step, outside the gauge path. The lamp on the small bench follows its spindle. Existing loop `ambience/shipyard` (−20.8 LUFS, −5.2 dBFS peak).

| Rest | No crew | No goods | Damaged | Works | Reduce |
|---|---|---|---|---|---|
| Bare stocks and bench | Both drives dark | Hold the affected seat | Slow with integrity, lock on repair | Tools locked | Hold both gauges |

### 25 · `military_district`

Crew targets 60/144/300. `combatIndustry.ts` serves one unit at a time per district. The base intervals are 48/24/12 game hours. A military government and the unit card are required. The grade cannot exceed the district level or the unit catalogue. Light and heavy turrets and the orbital cannon reach grade two, all three tanks reach grade three. The large units need a warehouse. The price follows the order as it advances.

| Placed parts in `militaryDistrict.ts` | L1 | L2 | L3 | Action on the plot |
|---|---|---|---|---|
| Command block, garage and service cart | yes | yes | yes | The cart stays in the garage and the barracks stay fixed. Lit windows follow the running line. |
| Inspection platform | yes | yes | yes | Hold a turret, cannon or tracked chassis on its supports. Count the side plates for its grade. |
| Inspection rail | yes | yes | yes | The reader travels 0.389 along X in 8 s. The barrel and launch rails remain still. |
| Equipment tester | yes | yes | yes | The spindle turns about Z in 3 s for ballast shielding or escape thrusters. |
| Sight | · | yes | yes | The scanner turns about Y in 8 s on a unit order. |
| Command crown and cooling | · | · | yes | The radar turns about Y in 8 s. The two roof fans turn in 1.6 s. |
| Height frame | · | · | yes | The head descends 0.031 and rises again in 4 s. |

**Inspection** · `provingLine.ts`. The ramp leads to the pit. A side probe travels 0.408 along X in 8 s. A turret has a round foot, the orbital gun has a braced barrel and a tank rests on its tracks. The ground tank has a gun, the anti-air tank has paired rails and the combined tank carries both. The sight checker turns in 8 s from L2. From L3 the overhead frame checks clearance with 0.076 of vertical travel in 4 s.

**People and sound.** The inspector watches from the foot of the ramp. No parade, target or shot accompanies a production order. Existing loop `ambience/military_district` (−23.6 LUFS, −10.4 dBFS peak).

| Rest | No crew | No goods | Damaged | Works | Reduce |
|---|---|---|---|---|---|
| Empty platform | Probe, sight and bench dark | Hold that order | Slow with integrity, lock on repair | Only construction moves | Hold heads and fans |

### 26 · `weapon_foundry`

Crew targets 60/144/300. `gear.ts` takes the foundry orders from `GEAR` and uses the district clock. One job at a time takes 168/84/42 game hours before adjustments. Both weapon upgrades and the salvo router can be made from L1. The collars distinguish the two grades. The connector banks distinguish the router. No separate recipe or permanent gun occupies this line.

| Placed parts in `weaponFoundry.ts` | L1 | L2 | L3 | Action on the plot |
|---|---|---|---|---|
| Casting hall and roof glazing | yes | yes | yes | Fixed shell. The lights mark activity. |
| Three louvred bays | yes | yes | yes | Each pair of leaves swings together about X from 0 to −0.9 rad and back in 4 s. |
| Furnace, chimney and channel | yes | yes | yes | The furnace light follows the order. No open pour. |
| Table and stops | yes | yes | yes | A single sleeve or circuit board rests on the skid. |
| Portal and caliper | yes | yes | yes | The caliper follows the rail over 0.51 along X in 8 s. |
| Alignment station | · | yes | yes | The twin sight turns about Y in 6 s. |
| Extraction and stack | · | · | yes | The roof fan turns about Z in 1.6 s. |

**Inspection** · `gaugeLine.ts`. The fixed coils feed the measuring stand. A reader travels 0.454 along X in 8 s above the ordered part. Its lower lens clears the largest collar. The twin alignment light turns in 6 s from L2. From L3 the fan behind the stand draws heat from the coils in a 1.6 s turn.

**People and sound.** The operator stands at the front corner, outside the measuring stroke. Existing loop `ambience/weapon_foundry` (−22.2 LUFS, −3.0 dBFS peak).

| Rest | No crew | No goods | Damaged | Works | Reduce |
|---|---|---|---|---|---|
| Bare test table | Furnace dark, fan still | Hold the last paid step | Slow with integrity, lock on repair | Only construction moves | Hold the caliper and louvres |

### 27 · `stargate_yard`

Crew targets 80/192/400. Each active yard adds its level to the world's simultaneous order limit. `stargates.ts` assigns the local work to one host. The full price is 400 heavy steel, 250 fuel cells and 100 crystals for a base 48 game hours. Different owners share the cost. Take the crystal from the local bill. A share at the far end without a local host has no seat. A finished share waits for its partner.

| Placed parts in `stargateYard.ts` | L1 | L2 | L3 | Action on the plot |
|---|---|---|---|---|
| Front saddle | yes | yes | yes | The ordered steel and crystal sector stays clamped above the ribs. |
| Dry former | yes | yes | yes | It turns about Z at (0, 0.5, 0) in 12 s. Keep the centre open at every level. |
| Cheeks and four rollers | yes | yes | yes | The rollers turn the other way at 0.348/0.020 times rim speed. The cheeks stay fixed. |
| Stator shoes and gantry | yes | yes | yes | The linear drive and bracing clear the rim. |
| Cables, capacitors and control room | yes | yes | yes | The upper cables stay fixed. Power follows the local order. |
| Radio tester | yes | yes | yes | The spindle turns about Z in 3 s for an order for a gate caller. |
| Locking dogs and reservoir | · | yes | yes | Five dogs ride the rim. The reservoir stays on its base. |
| Crown feed | · | yes | yes | A head travels 0.136 along X in 8 s between the uprights. |
| Sight and its tower | · | · | yes | The head turns about Y in 8 s on a fixed mast. |

**Inspection** · `arcLine.ts`. The curved saddle presents one sector. The bending wheel turns about Z in 6 s. The setting head moves down 0.076 and up in 4 s. From L2 the tower lifts a guide 0.27 in 8 s. From L3 the rim sight turns in 8 s to read the arc. Together the open tools repeat in 24 s. On the plot the marks on the four small rollers need 120 s to return with all the other tools.

**People and sound.** The controller stands beside the curve. There is no crossing, membrane or sound of a working gate here. Existing loop `ambience/stargate_yard` (−25.6 LUFS, −8.7 dBFS peak).

| Rest | No crew | No goods | Damaged | Works | Reduce |
|---|---|---|---|---|---|
| Empty saddle | Former and tester dark | Hold the stopped share | Slow with integrity, lock on repair | Only construction moves | Hold sector and sight |

### 28 · `terraformer`

**Served · O1.91 and O1.94.** Research takes heavy steel, cells, crystal and five stored colonizers. The separate cycle takes 24 game hours divided by the service rate at commissioning. Once per natural world it raises quality by one grade up to A, leaving deposits unchanged (`civil.ts`, `civilEngineering.ts`). Crew targets are 60/144/300. Only the matching host between the start and due dates can show treatment. At the end both chambers empty even before a new reading arrives.

| Placed · `terraformer.ts` | L1 | L2 | L3 | Working parts |
|---|---|---|---|---|
| Foundation, bearing race and injector | yes | yes | yes | The fixed injector lights with the field at (0,0.5,0). |
| Pincers, pins and arcs | 5 links | 6 links | 7 links | Three rigid jaws contain the plasma. Its three traces appear with it and clear the nozzle. |
| Radial fins, plates and pipes | yes | yes | yes | Fixed heat sinks. |
| Ducts, blades, hubs and cables | · | yes | yes | Four fans turn on their local shafts at 72 rpm. The duct stays fixed. |
| Compressors, tanks and flanges | 2 | 3 | 3 | Each pump turns on the radial axis through at(g,0.434,0.145,0.045) at 24 rpm. |
| Cabin, bollards and aerial | yes | yes | yes | Fixed protection. The window follows the service light. |
| Ring, upper injector, mast and prongs | · | · | yes | Fixed around and over the field. The transmission head lights during treatment. |
| Cycle overlay | yes | yes | yes | `weatherTower` turns its vane on four bearing seats above the ducts. Mist, wisps and `scrubCloud` follow the same cycle. |

**Inspection · `airChamber.ts`.** The jacket opens over a crown of vanes turning around Y at 24 rpm. Two intake fans turn in opposite directions around Z at 72 rpm. Inside, a luminous field indicates a running cycle. The L2 light traverses 0.145 up the return gauge and back in 5 s. The L3 nozzle descends 0.022 and returns in 4 s above the field. The pipes and vessels stay fixed.

**People and sound.** A guard at the controls stays clear of the intakes. `ambience/terraformer` (−25.2 LUFS, −9.5 dBFS peak) carries the treatment. Pumps, air and slide use AUDIO_PLAN §20. Light, mist and wind vane have no drive of their own.

| Rest | No crew | No goods | Damaged | Works | Reduce |
|---|---|---|---|---|---|
| Empty chamber | Field out, intake still | Research alone cannot run it | Bearings slow, due date unchanged | Cold injector | Vane and slides held, cycle still ends |

### 29 · `artificial_planet_yard`

**Served · O1.91 and O1.94.** Research takes heavy steel, cells and crystal. A separate habitat needs 15,000 steel, 8,000 cells, 2,000 crystal and ten colonizers. Nominal assembly is 60 game days at full service (`orbitals.ts`, `orbitalWorlds.ts`). Crew targets are 100/240/500. Neither the research nor a payment puts a hull on the supports. Read the local world order, its earned work and its next physical limit. A timed hull without an order uses the two project dates. Completion or departure empties the bed.

| Placed · `artificialPlanetYard.ts` | L1 | L2 | L3 | Working parts |
|---|---|---|---|---|
| Pedestal, cup, legs, nodes and cradle | yes | yes | yes | Magnetic supports stay fixed around the working volume. |
| Sleeves and lower lights | · | yes | yes | Fixed reinforcement, with lamps at the base at L3. |
| Meridian and equator | 1 ring | 2 rings | 2 rings | Fixed references around the turning shell. |
| Conduits and couplings | 1 | 2 | 3 | Fixed supplies between cup and ground stations. |
| Gantry, mast, cabin, braces and probe | 1 | 2 | 2 | The tip travels from radius 0.39 to 0.38 and back in 6 s at Y 0.64 above the meridian. The supports stay still. |
| Corner control house | yes | yes | yes | The fixed lookout lights with the host. |
| Core, ribs, discs, caps, open bays and skin | 17 gaps | 9 gaps | 3 gaps | The assembly turns through (0,0.53,0) on Y at 0.26 rad/s. These gaps show building level. The project controls presence and rotation. |
| Equatorial lights | · | yes | yes | Turn with the ribs when the host runs. |
| Four fittings and polar rod | · | · | yes | Turn with the shell in one rigid group. |
| High truss, welding arms and lift | yes | yes | yes | `lattice` and `reactorHoist` follow the order. The lift opens in the last third. An unfinished load stays on its supports on a stop. |

**Inspection · `habitatBerth.ts`.** The seam gauge travels 0.624 on X and returns in 12 s. The L2 height reader rises 0.305 and returns in 10 s. The L3 trolley traverses 0.54 on X over the plates and returns in 12 s. Rails stay fixed. A real assembly fits the frame with two rows of five seats. Each confirmed colonizer occupies its own seat. Keep the centre clear for the reactor in the last third. The end of a supply interval never adds a module by itself.

**People and sound.** A controller watches from outside the gauge stroke. `ambience/artificial_planet_yard` (−24.5 LUFS, −10.3 dBFS peak) carries the yard. The rotating hull, probes, readers and trolley use AUDIO_PLAN §20. No module makes a sound on a poll.

| Rest | No crew | No goods | Damaged | Works | Reduce |
|---|---|---|---|---|---|
| Empty cage without a hull | Brake, darken and keep the load | Stop at the order limit | Slower shell and probes | Host off | Hold the pose, respect changes of stage |

### 30 · `solar_field`

The field averages daylight over the game day. Power can continue at night while the table rests. Crew targets 0/0/0. `architecture/solarField.ts` supplies the plot in the table.

| Part | L1 | L2 | L3 | Movement, cause, rhythm, sound and rest |
|---|---|---|---|---|
| Plinth, lead and clamp | short | longer | long | Fixed to the pad. The lead carries the output. A steady converter hum when live. Silent at zero. |
| Inverter banks and telltales | 1 | 2 | 3 | Fixed beside the lead. Lights follow delivered power and the local darkness, off if stopped. |
| Mast and braces | plain | doubled | crossed | Fixed under compression, clear of the backs. No independent sound. |
| Ball, neck and receiver | Y 0.564 | 0.666 | 0.714 | The normal of the receiver follows the local sun above the horizon. One traverse per day. Ease to horizontal as the sun's height falls below 0.1 and in a storm. A stop holds the last angle until power returns. The actuator shares the converter loop. |
| Copper rails, glazing, wafers and rim | 2 leaves | 4 leaves | 4 leaves | Each rigid leaf turns with the receiver. Cold and dust show on the supports. The moving glass stays clear. Its back stays above the ball along the moving normal. No spin around the normal. Park flat below the horizon. |
| Fore and aft petals | · | · | 2 | Locked to the same table in the clear central lane. No extra drive. Fold flat with the other leaves. |

**Inspection · `inverterHall.ts`.** Open the hall below the tilted leaves. Two marked wheels show the two components of the table normal. Turn one about Z by asin(−X) and the other about X by asin(Z). Both return to zero when the table lies flat. If night falls during a hold, park both on the first frame back, before the clock advances. Show the inverter windings with a fan above the contacts. The switchboard needle reads the delivered fraction, the rack holds the outgoing cells. The converter keeps running at night while there is output. L2 adds a second bank with its own fan. L3 connects the high distribution bars on insulators. No permanent crew or moving service vehicle. One loop, `ambience/solar_field` (−23.1 LUFS, −5.7 dBFS peak).

| Rest | No crew | No goods | Damaged | Works | Reduce |
|---|---|---|---|---|---|
| Horizontal, no sweep at night | Automatic | No inputs, full store stops | Dark during repair | Folded, only construction moves | Hold the pose |

### 31 · `wind_turbine`

The wind of the world turns the head and drives the blades. Crew targets 0/0/0. `architecture/windTurbine.ts` supplies the plot in the table.

| Part | L1 | L2 | L3 | Movement, cause, rhythm, sound and rest |
|---|---|---|---|---|
| Anchor, feed and switchgear | 1 bank | 2 | 3 | Fixed to the slab. Lights follow power and local darkness. They go out at zero. |
| Taper mast and yaw bearing | Y 0.59 | 0.723 | 0.868 | The fixed mast takes thrust. The bearing carries the head clear of the tower. |
| Braced frame | · | two stays | lattice | Fixed diagonals take the bending load. The frame ends below the lowest tip path. No separate sound. |
| Nacelle, cowl and tail | short | medium | long | Yaw about Y on the shortest arc. The rotor faces into the wind. The tail follows downwind. The gearbox hums under load. |
| Shaft, spinner and rim | radius 0.247 | 0.324 | 0.402 | Rotate around the head's Z axis at 4.4 rad/s times wind speed. Integrate the turn across readings. A stop holds the last angle and a restart skips the idle time. The bearing whirr follows the working site. Holding the picture keeps the live sound. Stopping production silences it. |
| Swept blades and tip bands | 3 | 4 | 5 | Each blade turns on its radial spar from 9° towards 72° in a storm. Feathering changes pitch without cancelling the wheel's momentum. Blade noise shares the bearing loop. |

**Inspection · `windTransmission.ts`.** Cut along the shafts of the nacelle so the visitor can follow the power from the brake to the generator. The yaw ring under the case and the lever on the scale follow the head and blade angle. The brake disc spins on the input shaft. A wheel with twenty pins drives ten in the opposite direction. Their carrying plates face each other. The small shaft turns the magnets inside the copper windings twice per input turn. Show the leads to the cell cradle. L2 adds the finned cooling circuit and a driven fan. L3 adds the upper power converter. At a stop hold all shafts together, including the disc. No staff on the moving rig. One loop, `ambience/wind_turbine` (−23.2 LUFS, −4.9 dBFS peak).

| Rest | No crew | No goods | Damaged | Works | Reduce |
|---|---|---|---|---|---|
| Braked and unlit at zero output | Automatic | No inputs, full store stops | Dark during repair | Wheel locked, only construction moves | Hold head, wheel and pitch |

### 32 · `artificial_land`

**Served · O1.91 and O1.94.** Crew targets are 0/0/0. Each installed plot costs four fuel cells per day. Restart needs one hour of upkeep. Read the world’s power state and cut time, even with no stock reading. The retained plots work during an extension or removal. `quayDeck.ts` draws them at full size and `architecture/artificialLand.ts` fits the same equipment to the rear pad.

| Placed | L1 | L2 | L3 | Working parts |
|---|---|---|---|---|
| Piles, beams and collars | 6 piles | 12 | 18 | Fixed in the sea bed. |
| Plates, edge beam and fenders | 1 plot | 2 | 3 | Fixed. The lights follow power and local darkness. |
| Bridge | yes | yes | yes | Fixed between bank and first plot. The reduced model shows the length that fits. |
| Pump and rising main | 1 | 2 | 3 | Each exposed wheel turns about Z at −2.1 rad/s on the site clock, 0.9 rad apart. The shaft holds its angle in a cut. |
| Cell cabinet | 1 | 2 | 3 | Fixed. Three blue lamps with power. |
| Control cabin and handrail | yes | yes | yes | Fixed. The rail stands on the sea side. |
| Navigation lights | 2 | 2 | 2 | A 0.45 s flash every 3 s, red and green at opposite ends. Steady under reduced motion, out in a cut. |
| Buoys | 2 | 2 | 2 | Waves set height and slope even in a cut. The floats keep their own red and green lights on deck power. |

**Inspection · `jackHouse.ts`.** A jack for each plot grips its pile. The hollow yoke lifts 0.112 on two rods, holds and settles in a cycle of 15.4 s. The next jack follows 2.2 s later. Its pump makes one turn about Z in 3.7 s, neighbours in opposite directions. A moving trace shows flow across the trough. The fixed bank gains two cabinets per level. Its needle falls to zero in a cut. Pick each jack, each pump, the bank or the deck frame separately.

**People and sound.** The deck is automatic. `machine/platform` (−26.0 LUFS, −16.6 dBFS peak) carries it. Pumps and yokes use AUDIO_PLAN §20. The needle, flow mark, lamps and buoys are silent.

| Rest | No crew | No goods | Damaged | Works | Reduce |
|---|---|---|---|---|---|
| Even empty plots take power | Automatic | Cut at the power deadline | Dark during repair | Open plots retain their own drive | Hold wheels and jacks, steady lights |

## The front machines

**Today.** The key on each sheet selects the equipment. The factory takes the seed, crops, level, climate, recipe and any fitted order (`worksite/site.ts`, `worksite/equipment.ts`). Every building has separate equipment by level. The recipe fits a water bend, a mineral cut, a gas neck, a separator, the installed crops, a mould, a crystal, a medicine pack or an engine tool. The house stands at (−0.48,0.061,0). The front mount uses **Z up**. Sections built in Y up turn once into that mount. Keep the local pivots below. After each tool's own transform, `dockMachine` maps (x,y,z) to (0.56 + 0.88x, 0.078 + 0.88z, −0.88y) once. Preserve the metal masks and the original joints (`worksite/mount.ts:13–83`, `worksite/workStage.ts:239–276,303–318,350–370`). The pads, rubber isolators, rails, posts, crossings, power bus and coolant runs in `worksite/serviceYard.ts:9–96` stay fixed to support and connect the machine. Each served process lights the berth with its motor. A two-second chase along the bus and an indication on the common coolant pipe await the work on the shared yard.

**Proposal for all levels.** Keep the following full-load paths and speeds where the process fits. Apply the sheet's cause and six stops. Launch and brake the whole linkage together on its retained clock. A crane carrying a load locks in place within 1.2 s. A light mechanism brakes within 0.8 s. Quench spray and process light with the motor. Never let a whole cycle run on after loss of power. Check these transitions explicitly. On the four assembly floors and the civic mechanisms a stop holds the affected joint at its last position. Reduced motion holds every joint.

In a section, a level adds real working parts and keeps the lower stages. Use the same joint at the matching bearing for a repeated mechanism. For a new tool without a counterpart use these limits at full demand. A feed shoe, probe or press travels down its guide from the tip seat by at most 0.04 in 2 s and returns in 2 s. A diverter swings 30° on Z at its pin in 1 s. A new watch head uses Z at its foot and a local Y tilt at the trunnions. A new carriage crosses between its rail stops at 0.05 units/s. Use the common flow, needle, fan, gate and hook rules with up mapped to Z. Outer tanks, guards, docks and empty supports stay fixed. Cut the stroke to fit verified clearance. If a level has no safe mounting point, redesign the support before accepting the variant.

In these tables the file in the first column covers both cells. Numbers next to a function name give its first line. The ranges cover settings, assembly and pose. The last column describes existing motion at full demand. Keep a stationary casing around each moving insert.

### Assembly floors

`architecture/yardOrders.ts` reads local subjects by building id. A machining entry fills a gap only when the work list lacks that id. The material factory does not own its product. A running job takes precedence over a suspended one. A job that has already started remains on its seat when stopped. Empty fixtures keep their guards and tools. Picking a piece gives its catalogue name and a visible feature. Picking its support explains the support. A ship's own name stays out of the key.

| Floor and fixed parts | Driven tools at the front |
|---|---|
| `keelLine.ts` · [Shipyard](#24--shipyard). Stocks, mount and cold fins, hot hood or gas fork. | Keel reader, spindle, medium rolls and high gauge for large hulls. |
| `provingLine.ts` · [Military district](#25--military_district). Ramp, pit and base for all six units. | Side probe, equipment spindle, sight and clearance frame. |
| `gaugeLine.ts` · [Weapon foundry](#26--weapon_foundry). Test table between stops in front of three coils. | Reader, alignment light and extractor. |
| `arcLine.ts` · [Gate yard](#27--stargate_yard). Ribs, crystal seats and radio tester. | Bending wheel, setting head, independent spindle, feed tower and sight. |

`yardTravel.ts` gives the bearing, stroke and period of each sliding tool at full load. Each stroke has zero velocity at the ends. Main tools and the three possible article benches have independent elapsed seconds. The delivered service, local attendance, run setting and integrity determine which circuit can turn. At a supply or completion deadline cut just that circuit, even if a picture holds the pose. If both stop, keep one reason. A stopped shaft cannot coast or owe turns. The meter, the two plots and the listeners use the same interlock. Fire, construction and repairs keep their distinct signals.

`yardClearance.test.ts` checks both meshes and stationary supports, includes a real workpiece and bounds the swept vertices at every relative phase. On both pads the volume enclosing every main product clears the volume enclosing all bench articles. The test deliberately pushes the measuring tool into its guard, shortens a declared stroke, detaches a fitting, lifts a load and sinks it into its seat. The extra sample every tenth of a second returns to the first vertices after 24 s, or 120 s for the gate rollers. `yardScale.test.ts` checks two planted boots and a 1.74 m worker on the 33 m shipyard or 15 m service floor. `yardPick.test.ts` uses legal camera angles and the nearest marked face. `yardVoices.test.ts` checks both bearings and the separate deadlines. See AUDIO_PLAN §18.

### Berths, readiness and aiming

Sheets 11 and 19–21 use the following paths. Time is in visible seconds at full duty [TUNE]. The hidden instruments in front turn or slide on their own bearings. Housing, steps, cables fixed to the frame, stops and consoles stay still and quiet. Every occupied desk has a standing operator. The operator stays at the desk and has no separate motor. The lights on the working heads follow their individual locks. On the console and outer panel a segmented strip lights from left to right with the first running accessory order at that host. It follows only the progress actually read and stays dark with no such order. These indicators have no moving contact and make no strike. The drive, fittings and holds follow DAT §14.208. At zero, hold the last bearing, empty the post and cut the working lights and the motor together. No new trip follows a change of view.

| Sheet and level | Part, cause and path | Sound during movement |
|---|---|---|
| 11 all | On watch the tower bar sweeps a turn in twelve seconds. In the cut terminal the radar drive turns under the bearing indicator. | Port loop and drive |
| 11 all | Each small berth has its own service head. The head and the outside arm follow the berth on the actual plan. | Guide at the service head |
| 11 from L2 | A pair of medium sleeves on guides serves the medium berths. | Slide at each moving guide |
| 11 L3 | A second raised pair of bridges serves the large berths. Keep the same head when a smaller hull uses a larger place. | Slide at the occupied bridge |
| 21 all | A test holds the core in a cradle. Wing panels swing on their root shafts. The test carriage runs over the seated fixture and returns clear of it. | Hinges and trolley on rails |
| 21 from L2 | A separate optical test slides the receiver along its guide. | Slide on the optical rail |
| 21 L3 | The coupling check brings the jaws towards the test seat and separates them. No fuel flows during a dry test. | Moving jaw guides |
| 19 all | The turntable sweeps the dish and the exposed drive. The focus runs along the receiver bed and returns. | Telescope loop, bearing and slide |
| 19 from L2 | The first side bowl trims the weather reading. A filter wheel turns in its open frame. | Drive of the filter |
| 19 L3 | The second side bowl and the upper reader compare successive scans. | Reader on rails |
| 20 all | The rotating ring carries the sight. Inside, a bearing arm sweeps the azimuth table to pass a direction to the transmitter. | OBS loop and turntable |
| 20 from L2 | A guide beside the main sight feeds a longer baseline. Its carriage travels out and back. | Guide slide |
| 20 L3 | A third antenna serves an upper relay with a turning feed. | Drive of the feed |

### Medicine, study, care and trade

**Medicine, study, care and trade.** The five supports use the same local Y-up frame as the plot at fifteen metres to the unit. The mount turns them once into the yard's Z-up frame before docking. One clothed operator and one raised floor give the scale of each section. The operator stays at the desk while the site is staffed. The floor, desk and supports have no stroke or separate sound.

The five plot and section pairs use the same sixteen seconds of process time at full duty. The lab follows the square root of the share of nominal output. Services follow the effective rate. A team actually at the post is required in both cases. Loss of duty brakes the whole assembly together in at most 0.8 s. The last pose holds, the operator leaves, the lights and sound die. Reduce holds the pose with the live duty available to the lights and the ear. An upgrade or change of medicine keeps the clock and refits the equipment.

| Machine and fixed support today | Working parts today |
|---|---|
| `doseBench.ts` · [Lab](#08--lab). Vessel, guides and outlet. | Paddles, head, sliding pack, lift, filter fan and guard. |
| `studyTable.ts` · [Research center](#22--research_center). Reference table and bridge. | Carousel, lens, file and three comparison heads. |
| `careBay.ts` · [Clinic](#13--clinic). Couch, rails and air ducts. | Intake, arch, bed lift and exhaust. |
| `priceHall.ts` · [Market](#14--market). Desks, pool vessels and fee dial. | Globe on the plot, beam, suspended pans, slot lights and cover in section. |
| `limitOffice.ts` · [Commerce district](#15--commerce_district). Registers and drum bearings. | Travelling readers, counting drums and totaliser. |

### Sun and wind

| Machine and fixed support today | Working parts today |
|---|---|
| `skyMachines.ts` · `createTracker` opens the inverter hall. | `inverterHall.ts` reads the table through `skyAxes`. The two tracking wheels, converter fans, needle and cell feed work under the solar rule of [sheet 30](#30--solar_field). |
| `skyMachines.ts` · `createRotor` opens the nacelle. | `windTransmission.ts` reads yaw, pitch and shaft through `skyAxes`. The brake, gearbox and generator explain what the mast carries on [sheet 31](#31--wind_turbine). |

### The shore

| Machine and fixed support today | Working parts today |
|---|---|
| `jackHouse.ts` · `createJackHouse` opens the room under the deck. | One jack, pump and trough for each plot, the cabinets and their dial. See [sheet 32](#32--artificial_land). |

### Extraction, water and heat

| Machine and fixed support today | Working parts today |
|---|---|
| `waterStation.ts` · Open jackets, beds of the filter, guides and inlet vessels. | Sample and cool on the plot clock. Add a second reciprocating pump and pressure vessel, then a meter and a central sample. See [sheet 01](#01--waterworks). |
| `vaultSection.ts` · [Depot](#09--depot). Cut vessels above an open service gallery. | The screw and screen, stirrer and circulation pump, and gas piston use separate calls. The three levels stay readable. |
| `pitSection.ts` · Cut face, upper gallery and open screen. | The drill, skip, opposed rolls, lower runs and loading truck in [sheet 02](#02--mine). |
| `gemSection.ts` · [Crystal extractor](#05--crystal_extractor). Open bed, plinths, bridge and rails. | The shaker, lift, jaws, discs, saw, rollers and comb. |
| `traceSeparator.ts` · Twelve receiving stations in one row. | The horizontal drum brings a helical row of ports to the outlets in 7.5 s at full flow. The exterior arm and each dose share a phase. |
| `coldColumn.ts` · Open traps, plates, exchanger and bottle rails. | The compressor, cooling, release and coupled truck in [sheet 02](#02--mine). |
| `rootBeds.ts` · Root beds, culture vessels and dosing pipes. | Each food, wet strip, vent, shutter and delivery tray in [sheet 03](#03--farm). |
| `hearthSection.ts` · [Smelter](#04--smelter). Cut furnace, casting line and filter tower. | The skip, bell, plug, rollers, rolls, fan and filter pulses. |
| `stillSection.ts` · [Refinery](#06--refinery). Open vessel, cut columns, receivers and flare. | The cup, paddles, levels, filling heads, tray, fan and flame. |
| `coreSection.ts` · [Fuel cell plant](#07--fuelcell_plant). Three open cores, bridge and coil. | The feed, pressing heads, charge, turntable, rollers, blade and discharge points. |

### Handling and dispatch

| Machine and fixed support today | Working parts today |
|---|---|
| `roomSection.ts` · [Homes](#12--residential). Floors, stairs, kitchens and risers above a plant room. | A lift carries a resident. Water and fresh air rise from the plant room. The higher floors add a wash drum and heat recovery. |
| `pickAisle.ts` · [Warehouse](#10--warehouse). Sorting table, aisle and open racks. | A case moves through the gate and packing station to a stacker. The last shelf has an insulated shutter and cooler. |
| `repairSection.ts` · [Workshop](#23--workshop). Fixture, tool rack, press frame and beam. | The turning part, two or three welders, the press, the hoist and the wire reel. |

### Civic services and projects

| Machine and fixed support today | Working parts today |
|---|---|
| `feeEngine.ts` · [Casino](#16--casino). Bearings and level dial. | Fee drum, side wheel and checking scale. |
| `hailDesk.ts` · [Diplomatic district](#17--diplomatic_district). Pairs of sharing keys, socket bank, cabinet and arch. | Two horns, test contact, two shutters and relay head. |
| `charterTable.ts` · [Faction HQ](#18--faction_hq). Glass table, seal stand and drawer banks. | Reader, dies and archive lift. |
| `airChamber.ts` · [Terraformer](#28--terraformer). Open chamber, two ducts, return tanks and upper housing. | Vanes, intake fans, live field, rising mark and sliding nozzle. |
| `habitatBerth.ts` · [Artificial planet yard](#29--artificial_planet_yard). Stocks, vertical scale and overhead rails. | Seam head, height gauge and trolley. The frame, fitted colonizers and reactor cradle occupy their seats only at the corresponding stage. |

`civicTools.ts` supplies the part names and one sentence per fitting to both languages. These five desks share the deck and a 1.74 m operator at fifteen metres per local unit. The open [ballast room](#32--artificial_land) has neither a desk nor a worker. The lists follow the visible machine, including the pressure bank, each separate jack and each separate pump.

`civicClearance.test.ts` sweeps both views in four climates. `civicEnvelope.ts` bounds every transformed vertex over its full travel or turn, including intermediate extrema. It separates individual solids, cuts out real bearing bores and follows the coupled rods and yokes together. Check the packed positions from 0 to 32 s at 0.1 s intervals. Insert a foreign solid in each moving group and require the detector to find it. `civicPick.test.ts` tests the real nearest visible face and the fingers used in the visit. `civicTransitions.test.ts` checks the drive, working lights, sounds and stops against the game clock at both speeds.

## Assembly and cost [TUNE]

**Water, mines, farms, homes, stores, open generators, port and instruments.** `Atelier.mark` labels each solid and `jointSkin` keeps the moving vertices at the end of each finish. On the plot, index coincident corners of a rigid moving solid only if all their attributes agree. Keep the two sides of each material seam, every fold of cloth and each bend of a sleeve. Preserve triangle order and exact attributes in the depth and colour passes. The bench uses loose corners for the final metal projection and part selection. A bearing poses the original positions and normals, without accumulating round-off. A position or normal upload trims stationary ends and skips the largest internal gap over 4 KiB, with at most two ranges. A second update before a draw includes every pending change. The colour of the interleaved farm bulbs updates in one range when the share of a food changes. The shadow pass and picking read the same positions. A change of load keeps the rig, and a change of level or recipe replaces the geometry while keeping its motor. The survey for an upgrade includes the dry pipework and omits the operator, working lights and moving product.

**Homes and stores.** The front assemblies share the mounting, part selection and motor. Each has a different plan from the outside. At fifteen metres per local unit an adult stands about 1.74 m tall. A storey spans 2.85 m and the sealed article measures 1.17 m across by 0.93 m high. The section builders use Y up inside the mounting group, which turns once to the Z-up tool convention. Occupants and working staff give scale without implying an exact census. A folded figure occupies no visible area. The service gallery, floor structure and open aisle take the place of the ordinary slab in the front assembly. Keep the feet on the service deck.

`servicePose.test.ts` checks the swept solids of 36 plots (four climates at three levels for each of the three buildings) and nine open machines. `serviceContacts.ts` also follows the rope over the sheave, each cable to its suspension, the weight opposite its car, fan hubs on their seats, wheels on the road and each load on its rollers, forks, head or bed. `productionCheck.ts` bounds each turn by vertex arc extrema and cuts the common stroke at every change of leg. Compare the faces on the same blend directly and subdivide other uncertain intervals. The two directions have the same envelope. A full gauge encloses all smaller readings. Each occupied shelf has a fixed support. Independently check the actual draw buffers at the stops and between them. The checks reject a longer fan blade, a shuttle beyond its stop, a shortened hoist line, an unsupported load, a late door, a gap in the rope over the wheel, a displaced hub and a vertex outside the declared path. In section they also reject an open lift cable, a blade through its annular guard, a short screw shaft, too much piston travel, a slipping lift, a late cold shutter, a broken mast chain and a detached press stem. The check of a circular guard separates every fixed triangle from the cylinder swept by the blade.

The two languages name 35 distinct fittings and 86 part and level combinations per language. The homes have 8, 10 and 12 entries, the depot 8, 9 and 11 and the warehouse 7, 9 and 12. Verify selection of every fitted part on the nearest visible triangle, working and at rest, on two small canvases. Test the first touch of each of the nine visits at 25 moving poses and two parked readings on four sizes with nine finger offsets, 8,748 rays in all. The camera check bounds the entire sweep in four close views and keeps the exterior out of the sight line. `serviceFrames.test.ts` checks the occupied shelves, separate gauges, signed loads, local sunset, held poses and release of the geometry and materials across 18 visits. `serviceDrive.test.ts` checks the shared site loop and the handover between views. The missing individual recordings are listed in [AUDIO_PLAN §14.2](AUDIO_PLAN.md#142-what-sounds-and-where). The two service runs and the six filmed visits in `storeMoves.play.ts` await the local proof worlds and review.

**Rejecting a copy.** Call `compareShapes(plot, dockMachine(actor))` in `frontDifference.ts` with the placed building and its mounted front assembly at the same level. Use the actual Y-up triangles in a common reading. The sorted edge lengths of each solid are independent of labels, colour and placement. Match at one scale, once per solid, against the smaller population so that stripping away the rest of the building cannot hide a copy. Untagged geometry uses individual triangles. Separately centre and scale each projection uniformly. Use the area-weighted normals to start the turn, then test one common shift of 24 bearings at both 0° and 30° elevation. A match of at least 72% of parts or 88% intersection over union of 48 silhouettes fails. Recutting the triangles or changing the finish cannot by itself pass both tests. This screen complements review by eye.

Also reject a copied assembly inside a changed outline. Align two uncommon solids at one scale, yaw and translation. At least six different shapes must supply matching centres and sizes, counted once each. Require at least 24 matches, at least 20% of the smaller set and a span of at least 35% of the smaller diagonal. This catches a set of working parts surrounded by a new casing. Reusing the stock in a different layout has its own control.

`frontDifference.test.ts` covers all 199 building, level and recipe pairs, including the three engine fittings at each shipyard level, the 27 ordered farm arrangements and only the permitted L3 conversion. The 76 pairs in sheets 01–03 and 30–31 reach at most 5.81% common parts and 72.53% silhouette overlap. The 45 pairs of sheets 04–07 and 23 reach at most 1.90% and 66.57%. `civicShapes.test.ts` checks sheets 16–18, 28–29 and 32 at rest and in service. Compare the eighteen fronts across buildings and every pair of levels in both views. Reject a transformed copy, a borrowed front and two stages with identical geometry. The twelve pairs on sheets 11 and 19–21 include both sighting instruments. `flightShapes.test.ts` checks that all four use different machines, compares them with one another and the diplomatic exchange, and rejects a repeated level in either view. No other pair fails. `factoryShapes.test.ts` also refuses two levels of a factory with the same shape and a machine shared by two of them. Check the seven machinery factories against the full catalogue and compare representative front machines against each other and the three services at every level. Controls include a transformed copy, a reshuffled subset, two changes of triangulation and a bank moved into a new casing.

**Section checks.** `sectionScale.test.ts` follows a 1.74 m operator at the controls and the goods at both ends of a tray stroke. Test contact with the deck, wet roots, vessels on feet, receivers on the floor and 1.83 m cells on their supports. Each of the 52 upgrades with the same recipe keeps the previous solids at rest and adds a driven part. `sectionViews.test.ts` checks both pads, the open machine and a turned view. Use the nearest visible triangle including the casing. Reach each installed name with a pointer and in the list. At the opening angle check sight of the inverter blades over the cell contacts.

Bound each stroke and turn as for the services. `skyContacts.ts` also follows the two rows of pins together over a full turn. Where their independent sweeps meet, bound their relative travel by the sum of their arc lengths and halve uncertain intervals. `productionContacts.ts` checks the drum slot and outlet through the complete release angle. Reject faults including a slipped pin, a loose brake, an extended blade, a bent tracker, an off-centre drum port, a parted cable, a late shutter, a displaced bottle seal and a guide that loses its probe. Verify positions again on the vertices sent to the display.

**Cost of the front pad.** Count all people, lamps, machines, cases and hidden positions in the batches. Budget per front machine, ten draws and 20,000 triangles for colour. Each cell gives the three levels in order. The last column gives the highest request in the sampled working strokes of `serviceFrames.test.ts`, including both positions and normals. A steady hold writes nothing. These are geometry and buffer counts. Device rendering, memory and actual transfers await measurement.

| Front machine | Colour draws | Shadow draws | Colour triangles | Shadow triangles | Peak bytes per step |
|---|---|---|---|---|---:|
| Inside the homes | 6 / 6 / 6 | 5 / 5 / 5 | 7,712 / 10,336 / 13,460 | 7,364 / 9,844 / 12,836 | 89,712 |
| Bulk storage gallery | 6 / 6 / 6 | 5 / 5 / 5 | 14,484 / 14,892 / 16,748 | 14,340 / 14,748 / 16,604 | 132,624 |
| Automated aisle | 6 / 6 / 7 | 5 / 5 / 6 | 7,424 / 9,212 / 12,428 | 7,232 / 8,996 / 12,128 | 141,120 |

**Cost of the five open buildings.** `frontCost.test.ts` measures each of the 76 front machines separately. Each cell gives the maximum across the recipes at that level for reference `606bc3f9` → the section. Colour and shadow include the entire mounted front. The last two columns give the highest median and 95th percentile of the CPU time per update in microseconds on the development host. Prepare the same sky, seed and full demand, warm up for 240 ticks at 30 Hz and time 960 further ticks. Exclude loading, the rear building, painting and the device. Host timing varies with load. The gearbox and separator now move many vertices per step. The farm has less moving geometry.

| Section | Colour triangles | Shadow triangles | Colour draws | Shadow draws | Median µs | P95 µs |
|---|---:|---:|---:|---:|---:|---:|
| Water L1 | 5,472 → 12,960 | 5,240 → 12,736 | 5 → 6 | 4 → 5 | 9.5 → 8.2 | 17.7 → 15.3 |
| Water L2 | 7,564 → 16,684 | 7,300 → 16,412 | 5 → 6 | 4 → 5 | 11.7 → 10.8 | 19.7 → 19.6 |
| Water L3 | 8,452 → 18,168 | 8,172 → 17,880 | 5 → 6 | 4 → 5 | 18.9 → 10.7 | 23.0 → 19.6 |
| Pit L1 | 11,084 → 15,868 | 10,892 → 15,664 | 5 → 6 | 4 → 5 | 42.7 → 63.2 | 88.0 → 99.0 |
| Pit L2 | 12,948 → 17,856 | 12,732 → 17,628 | 5 → 6 | 4 → 5 | 46.0 → 61.7 | 89.6 → 99.8 |
| Pit L3 | 13,984 → 19,404 | 13,700 → 19,120 | 5 → 6 | 4 → 5 | 50.2 → 72.8 | 90.0 → 115.4 |
| Well L1 | 8,256 → 9,444 | 7,976 → 9,124 | 5 → 5 | 4 → 4 | 16.6 → 15.1 | 39.3 → 35.7 |
| Well L2 | 10,876 → 13,760 | 10,492 → 13,344 | 5 → 5 | 4 → 4 | 15.5 → 16.7 | 24.4 → 32.8 |
| Well L3 | 15,516 → 16,400 | 15,016 → 15,880 | 5 → 5 | 4 → 4 | 21.6 → 20.9 | 38.0 → 37.5 |
| Separator L3 | 8,868 → 9,616 | 8,400 → 8,968 | 8 → 4 | 6 → 3 | 4.5 → 52.8 | 6.6 → 64.8 |
| Farm L1 | 12,560 → 13,468 | 10,948 → 13,264 | 5 → 6 | 4 → 5 | 86.1 → 54.4 | 134.8 → 75.0 |
| Farm L2 | 14,960 → 14,912 | 13,620 → 14,500 | 5 → 6 | 4 → 5 | 101.6 → 63.1 | 176.7 → 92.2 |
| Farm L3 | 17,068 → 15,944 | 15,888 → 15,476 | 5 → 6 | 4 → 5 | 99.1 → 91.4 | 171.2 → 114.4 |
| Solar L1 | 2,488 → 9,344 | 2,476 → 8,732 | 3 → 5 | 2 → 4 | 1.4 → 16.8 | 3.2 → 32.7 |
| Solar L2 | 3,220 → 11,680 | 3,196 → 11,012 | 3 → 5 | 2 → 4 | 2.2 → 16.3 | 5.3 → 22.0 |
| Solar L3 | 3,796 → 13,560 | 3,760 → 12,828 | 3 → 5 | 2 → 4 | 1.0 → 17.5 | 1.5 → 29.1 |
| Wind L1 | 2,260 → 11,740 | 2,248 → 11,184 | 7 → 5 | 6 → 4 | 0.8 → 68.4 | 2.9 → 85.0 |
| Wind L2 | 2,700 → 12,500 | 2,676 → 11,928 | 8 → 5 | 7 → 4 | 1.7 → 53.0 | 2.6 → 79.0 |
| Wind L3 | 3,148 → 13,584 | 3,112 → 12,960 | 9 → 5 | 8 → 4 | 1.5 → 48.1 | 1.9 → 86.0 |

**Flight services.** `flightCost.test.ts` measures one front at a time against the same case at `5e3975ae`. Each arrow runs from the reference to the fitted machine. Calls give colour + sun shadow and triangles give colour / shadow for the front. Timings are median / 95th percentile in microseconds on the processor, first for the front alone, then including the plot and yard. The port drives its fitted mechanisms with every seat taken. Draw the hulls separately for the loaded reading. Each series has 80 warm steps and 360 measured steps.

| Open section | Calls | Triangles | Front µs | Whole yard µs |
|---|---:|---:|---:|---:|
| Spaceport L1 | 10 + 10 → 5 + 4 | 11,976 / 11,976 → 2,936 / 2,696 | 7.5 / 20.6 → 11.1 / 20.4 | 6.0 / 15.7 → 16.0 / 25.3 |
| Pad L1 | 6 + 5 → 5 + 4 | 15,834 / 15,714 → 2,852 / 2,696 | 4.3 / 5.7 → 7.9 / 13.0 | 3.3 / 5.1 → 14.4 / 15.3 |
| Telescope L1 | 10 + 10 → 5 + 4 | 18,242 / 18,242 → 3,924 / 3,792 | 2.7 / 6.0 → 22.5 / 29.0 | 3.6 / 6.5 → 42.5 / 50.1 |
| OBS L1 | 8 + 6 → 5 + 4 | 17,024 / 15,748 → 4,108 / 3,832 | 8.7 / 19.8 → 5.7 / 6.3 | 9.4 / 13.4 → 22.8 / 24.3 |
| Spaceport L2 | 10 + 10 → 5 + 4 | 11,976 / 11,976 → 3,872 / 3,536 | 5.9 / 8.2 → 12.1 / 12.8 | 5.0 / 6.7 → 18.7 / 19.7 |
| Pad L2 | 6 + 5 → 5 + 4 | 15,834 / 15,714 → 4,200 / 4,032 | 2.3 / 3.5 → 13.2 / 15.8 | 2.5 / 3.6 → 24.8 / 28.9 |
| Telescope L2 | 10 + 10 → 5 + 4 | 18,242 / 18,242 → 5,384 / 5,252 | 2.6 / 14.0 → 46.3 / 53.0 | 3.0 / 3.9 → 62.6 / 82.3 |
| OBS L2 | 8 + 6 → 5 + 4 | 17,024 / 15,748 → 4,880 / 4,568 | 4.9 / 5.8 → 5.9 / 7.4 | 4.8 / 6.0 → 15.3 / 26.3 |
| Spaceport L3 | 10 + 10 → 5 + 4 | 11,976 / 11,976 → 5,048 / 4,616 | 3.0 / 6.6 → 15.5 / 26.5 | 2.9 / 3.5 → 24.3 / 41.1 |
| Pad L3 | 6 + 5 → 5 + 4 | 15,834 / 15,714 → 4,804 / 4,612 | 2.3 / 3.3 → 13.8 / 16.0 | 2.7 / 3.4 → 16.9 / 29.9 |
| Telescope L3 | 10 + 10 → 5 + 4 | 18,242 / 18,242 → 6,156 / 6,012 | 2.3 / 2.7 → 30.6 / 46.3 | 2.7 / 3.1 → 69.8 / 109.6 |
| OBS L3 | 8 + 6 → 5 + 4 | 17,024 / 15,748 → 5,372 / 5,036 | 4.6 / 5.3 → 6.7 / 9.5 | 4.6 / 5.1 → 20.0 / 31.6 |

The L3 spaceport with six detailed hulls, rear building, section and yard has 59 + 48 calls and 301,154 / 254,112 triangles. It takes 38.1 / 43.7 µs for an update. For the map with all berths taken see [DAT §14.208](DAT.md#14208-flight-equipment-in-both-views-o191-o194).

**For the remaining sheets.** Give each moving set a name before the builder welds it. Record the parent, rest transform, limits, drive, allowed contacts, attachment points, finish and construction role. A group can carry a second joint, as with the water bridge and rod. Keep the existing survey of the whole in the rest pose. Reuse the same descriptions for construction, the plot, the back of inspection and the larger tools where they match. Keep selection on the building. A changed load updates numbers in place. A new level or different recipe can change the shape. Release the old geometry and listener once.

Put rigid parts with one finish and one motion together. Pack near mechanisms into one joint-driven mesh per building with material zones and a matching shadow pose. At distance group small visible actions into four shared batches across the colony for shafts, carriages, links and loads. Carry the remaining motion in the existing surfaces with local phase, direction and limits. Keep light, flow and heat in the same pass. Hide detail below a pixel only when its effect is no longer visible. Keep full joint paths on the selected model. Preserve the close finishes and stage transitions of [ASSET_PIPELINE §10](ASSET_PIPELINE.md) and [ANIMATION §§8 and 19](ANIMATION.md).

### Forty buildings in view

**Repeatable checks.** Compare with `972198b4` using the same fixtures, hour and camera. Each scene has forty temperate plots at full supply. Cycle the levels in each family, keeping the rotary separator at L3.

- **Water** in `waterCost.test.ts` has 40 ordinary water plants, 14 at L1 and 13 at each higher level.
- **Three families** in `mixedCost.test.ts` has 14 water plants alternating recipes, 13 mines (one of each resource plus the sorter) and 13 farms with one, two or three lines.
- **Six families** keeps the first 19 plots of that mix (7 water, 6 farms and 6 mines) and adds 7 homes, 7 depots and 7 warehouses. For this load test only, give every receiver an independent confirmed load every six seconds. This exercises all fourteen lines together. In play one common change calls a single line.

Count visible batches in a colour pass and casters in one sun shadow, including utility signals, the handling strip and stacks. Count the triangles of every visible instance. Exclude terrain, street traffic, plot markings, selection, incidents, other picture passes and the separate inspection. Wide and phone sizes use the same batches. A hold keeps the working picture.

| Forty sites | Colour calls | Shadow calls | Combined | Colour triangles | Shadow triangles |
|---|---:|---:|---:|---:|---:|
| Water, working or held, both builds | 280 | 160 | 440 | 559,472 | 541,120 |
| Water, stopped, both builds | 200 | 160 | 360 | 559,312 | 541,120 |
| Three families, working or held, both builds | 255 | 160 | 415 | 569,372 | 544,716 |
| Three families, stopped, both builds | 201 | 160 | 361 | 569,264 | 544,716 |
| Six families, reference working or held | 291 | 183 | 474 | 431,556 | 407,852 |
| Six families, working or held | 249 | 162 | 411 | 459,594 | 435,656 |
| Six families, reference stopped | 265 | 183 | 448 | 431,504 | 407,852 |
| Six families, stopped | 202 | 162 | 364 | 459,500 | 435,656 |
| Wide ceiling with shared racks | 295 | 174 | 469 | — | — |
| Phone ceiling with shared racks | 290 | 169 | 459 | — | — |
| Wide ceiling without racks | 292 | 172 | 464 | — | — |
| Phone ceiling without racks | 287 | 167 | 454 | — | — |

The processes reserve their own loading strips. Subtract the three common crate draws, two shadow draws and 760 instance placements from the full budgets of 920 placements on wide screens and 821 on phones. That leaves 160 on wide screens and 61 on phones. Count changed object matrices and instance placements separately from timing. Moving the head of the rotary separator changes three world matrices. The other bearings move the vertices inside existing batches.

**Data requested by the poses.** Count matrix changes at 12.75 s and position and normal ranges at 12.8 s, after clearing the previous draw. The last two columns include both handoffs and the empty return, over the 360 timed steps. Values are bytes, rounded to the nearest byte for the mean.

| Working sites | Matrix changes | Ranges at 12.8 s | Bytes at 12.8 s | Mean bytes | Peak bytes |
|---|---:|---:|---:|---:|---:|
| Water reference | 0 | 280 | 1,803,000 | 1,803,000 | 1,803,000 |
| Water | 0 | 280 | 1,698,960 | 1,728,875 | 1,762,608 |
| Three families reference | 3 | 278 | 4,934,184 | 4,934,184 | 4,934,184 |
| Three families | 3 | 290 | 4,203,072 | 4,195,450 | 4,339,872 |
| Six families reference | 0 | 135 | 2,320,668 | 2,320,668 | 2,320,668 |
| Six families | 0 | 253 | 2,316,576 | 2,403,242 | 2,671,824 |

The three-family scene requests 14.8% fewer bytes at the comparison step with unchanged geometry. The six-family scene saves 63 draws with the extra moving equipment. Its mean upload rises 3.6% and the peak comes during travel. Peak range counts are 280, 295 and 283 respectively. A steady hold or stop requests zero pose updates. Water retains its 623 moving sets and 744 surface ranges. `jointSkin.test.ts` compares the complete attributes in triangle order over eight poses on water, pit, well, farm, home, depot and warehouse. It also checks coverage when two updates precede a draw.

**Local CPU sample [TUNE].** Feed 35 visible steps per second, discard 80 warm-up steps and time 360 updates of drives, geometry, lamps, glows and handling. Time the reference and the current build in the same process, reversing their order on every step. Clear the ranges and read the counts outside the timed interval. The table gives the median of each percentile over seven runs in milliseconds. Busy hosts vary. The middle working step ranges from 2.056 to 2.276 ms for the three-family reference and 1.929 to 2.141 ms for the current build. It falls in all seven pairs. The six-family ranges are 0.804–0.907 and 1.128–1.363 ms.

| Sites | Reference p50 | Reference p95 | Current p50 | Current p95 |
|---|---:|---:|---:|---:|
| Water working | 1.354 | 1.573 | 1.270 | 1.556 |
| Water held | 0.0062 | 0.0068 | 0.0082 | 0.0123 |
| Water stopped | 0.0082 | 0.0089 | 0.0083 | 0.0091 |
| Three families working | 2.103 | 2.503 | 1.994 | 2.402 |
| Three families held | 0.0231 | 0.0304 | 0.0238 | 0.0285 |
| Three families stopped | 0.0290 | 0.0344 | 0.0259 | 0.0307 |
| Six families working | 0.854 | 1.021 | 1.232 | 1.524 |
| Six families held | 0.0121 | 0.0144 | 0.0173 | 0.0216 |
| Six families stopped | 0.0132 | 0.0144 | 0.0167 | 0.0185 |

**Still to measure.** These counts come from assembled meshes, requested updates and processor timings. Measure the rendered frame time, graphics memory across visits, actual transfers and draw passes at the same camera and hour, then at normal zoom, on both screens. Include full output, zero output, construction and Reduce. For colonies with other buildings count their pivots, any shared racks, the construction machines and exhaust once per non-empty batch. Repeat after changing a batch, a separate glass pass or a joint.

**Five factories.** `factoryCost.test.ts` places forty of them, eight of each, at the three levels in turn. Its counts, compared with the same yard before their joints, stand in [DAT §14.184](DAT.md#14184-five-factories-opened-o191-o194).

**Flight services.** Forty buildings include ten of each type, ten pier foundations and the working yard. The separate test with all sixty berths occupied adds the hulls and their lights to the same map. Read the [measurements and phone ceilings](DAT.md#14208-flight-equipment-in-both-views-o191-o194) with the costs of the twelve front sections above.

**Laboratory, research center, clinic, market and commerce district [TUNE].** `tradeCost.test.ts` uses forty level-three plots, eight of each kind with all three medicines represented. The separate inspection opens one fitted station at a time across 21 cases, including the rear building and the yard. Compare with `8fd248f3` on the same fixtures, 80 warm-up steps then 360 timed updates at 35 steps per second. Each column gives its own maximum for the open cases. Times cover the processor work of the update and exclude drawing.

| View | Colour triangles | Shadow triangles | Colour calls | Shadow calls | Median, ms | 95th percentile, ms |
|---|---:|---:|---:|---:|---:|---:|
| Forty plots | 448,096 → 459,128 | 416,640 → 429,120 | 283 → 240 | 162 → 160 | 0.0243 → 0.2676 | 0.0384 → 0.4481 |
| Lab | 35,438 → 25,202 | 34,006 → 24,244 | 22 → 16 | 16 → 12 | 0.0088 → 0.0191 | 0.0212 → 0.0253 |
| Research center | 36,602 → 22,602 | 34,534 → 20,804 | 22 → 16 | 16 → 12 | 0.0049 → 0.0127 | 0.0062 → 0.0222 |
| Clinic | 34,732 → 27,562 | 31,952 → 26,132 | 21 → 16 | 14 → 12 | 0.0072 → 0.0129 | 0.0130 → 0.0237 |
| Market | 34,400 → 20,886 | 32,672 → 19,752 | 22 → 16 | 17 → 12 | 0.0103 → 0.0183 | 0.0166 → 0.0337 |
| Commerce district | 34,116 → 21,278 | 32,064 → 19,980 | 22 → 16 | 17 → 12 | 0.0041 → 0.0126 | 0.0057 → 0.0321 |

The fronts alone use at most 6,972 triangles and five colour calls. The plot step requests at most 628,848 bytes across 202 ranges, with no placement writes. The held and stopped plots request zero bytes. Confirm timing and image quality on a phone in the game.

**Shipyard, stargate yard, weapon foundry and military district [TUNE].** `yardCost.test.ts` measures the two views separately. The map contains ten level-three sites of each kind with their yards, traffic and lights. Each opening contains one building, its yard and its front machine. Ships in the table use cold tooling. The reference uses the same plots and levels with the previous machines. The new machines carry real order shapes on both seats where fitted. The update covers the drives, geometry and lighting. Each run takes 360 processor timings after 80 warm-up steps at 35 steps per second.

| View | Colour triangles | Shadow triangles | Colour calls | Shadow calls | Median, ms | 95th percentile, ms |
|---|---:|---:|---:|---:|---:|---:|
| Forty plots | 465,320 → 393,200 | 426,760 → 370,360 | 363 → 230 | 232 → 110 | 0.0242 → 0.3435 | 0.0320 → 0.7338 |
| Shipyard L1 | 32,376 → 18,606 | 31,824 → 17,744 | 22 → 15 | 17 → 10 | 0.0095 → 0.0075 | 0.0159 → 0.0128 |
| Shipyard L2 | 33,028 → 20,374 | 32,440 → 19,500 | 22 → 15 | 17 → 10 | 0.0077 → 0.0275 | 0.0102 → 0.0347 |
| Shipyard L3 | 33,260 → 22,194 | 32,648 → 21,452 | 22 → 15 | 17 → 10 | 0.0053 → 0.0085 | 0.0060 → 0.0100 |
| Stargate yard L1 | 33,660 → 21,578 | 32,892 → 20,856 | 26 → 15 | 20 → 10 | 0.0038 → 0.0147 | 0.0060 → 0.0227 |
| Stargate yard L2 | 35,036 → 23,386 | 34,184 → 22,528 | 26 → 15 | 20 → 10 | 0.0036 → 0.0173 | 0.0061 → 0.0330 |
| Stargate yard L3 | 35,792 → 25,058 | 34,688 → 24,092 | 27 → 15 | 21 → 10 | 0.0036 → 0.0207 | 0.0069 → 0.0389 |
| Weapon foundry L1 | 33,504 → 17,886 | 32,840 → 17,320 | 23 → 16 | 18 → 11 | 0.0017 → 0.0032 | 0.0025 → 0.0065 |
| Weapon foundry L2 | 36,336 → 18,922 | 35,648 → 18,224 | 23 → 16 | 18 → 11 | 0.0007 → 0.0061 | 0.0026 → 0.0078 |
| Weapon foundry L3 | 36,708 → 20,062 | 35,948 → 19,340 | 24 → 17 | 19 → 12 | 0.0007 → 0.0091 | 0.0016 → 0.0122 |
| Military district L1 | 31,092 → 16,982 | 29,976 → 16,448 | 23 → 16 | 17 → 11 | 0.0041 → 0.0051 | 0.0073 → 0.0090 |
| Military district L2 | 33,652 → 19,718 | 32,428 → 18,980 | 23 → 16 | 17 → 11 | 0.0018 → 0.0081 | 0.0021 → 0.0088 |
| Military district L3 | 35,196 → 22,122 | 33,888 → 21,140 | 23 → 16 | 17 → 11 | 0.0017 → 0.0107 | 0.0020 → 0.0204 |

The six openings with hot and gas tooling also run separately. Across 1,373 combinations of the two seats, including empty seats, the front alone stays within 6,808 colour and 6,760 shadow triangles, 5 colour calls and 4 shadow calls. The mixed map replaces 820 placement writes with 1,624,800 bytes in 210 ranges per active step. The four additional maps repeat one type forty times. The all-shipyard case engages the medium rolls.

| Forty sites of one type | Colour triangles | Shadow triangles | Colour calls | Shadow calls | Median, ms | 95th percentile, ms | Peak bytes | Ranges |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| Shipyard | 393,200 | 375,040 | 200 | 80 | 0.2996 | 0.5341 | 1,752,960 | 200 |
| Stargate yard | 493,520 | 466,400 | 200 | 80 | 0.9513 | 1.6037 | 3,319,680 | 240 |
| Weapon foundry | 304,240 | 286,400 | 280 | 160 | 0.2330 | 0.3635 | 904,320 | 200 |
| Military district | 399,440 | 371,680 | 240 | 120 | 0.2626 | 0.3315 | 1,246,080 | 200 |

All five maps have zero placement writes. Held and stopped plots request zero bytes after the change of state. These local measurements cover submitted geometry and processor work. Rendered frame time, graphics memory and legibility on a phone still need an in-game check.

**Civic desks, projects and ballast [TUNE].** `civicCost.test.ts` measures each view at `81253b3a` and with the working equipment. An arrow leads from the first measurement to the second. A single number holds for both. Count the colour pass and one sun shadow. Time 360 updates after 80 warm-up steps at 35 steps per second. These are processor times on the test host. The earlier plots have few moving parts. More work now drives the joints and their lights.

Each inspection includes the floor, rear model and one open machine. The active rear pad now carries the high climate vane (2 point clouds, 1,454 points, included in colour calls) or the orbital rig. The new habitat assembly has eight fitted modules and its lift. The counts exclude terrain and the frame around the picture. The times exclude drawing on the device.

| Inspection | Colour triangles | Shadow triangles | Colour calls | Shadow calls | Median, ms | 95th percentile, ms |
|---|---:|---:|---:|---:|---:|---:|
| District L1 | 30,468 → 17,414 | 28,696 → 16,368 | 20 → 15 | 14 → 10 | 0.0090 → 0.0302 | 0.0131 → 0.0528 |
| District L2 | 33,952 → 21,746 | 32,024 → 19,508 | 20 → 15 | 14 → 10 | 0.0038 → 0.0295 | 0.0084 → 0.0539 |
| District L3 | 37,660 → 26,234 | 35,648 → 23,008 | 20 → 15 | 14 → 10 | 0.0039 → 0.0496 | 0.0068 → 0.0672 |
| Casino L1 | 31,088 → 16,766 | 29,668 → 15,516 | 22 → 15 | 17 → 10 | 0.0049 → 0.0263 | 0.0078 → 0.0459 |
| Casino L2 | 34,224 → 20,750 | 32,612 → 18,544 | 22 → 15 | 17 → 10 | 0.0022 → 0.0573 | 0.0039 → 0.0708 |
| Casino L3 | 35,052 → 22,034 | 33,368 → 19,480 | 22 → 15 | 17 → 10 | 0.0033 → 0.0571 | 0.0062 → 0.0694 |
| Faction HQ L1 | 30,964 → 14,966 | 28,832 → 13,364 | 20 → 15 | 14 → 10 | 0.0057 → 0.0108 | 0.0084 → 0.0146 |
| Faction HQ L2 | 33,288 → 17,986 | 31,024 → 16,240 | 20 → 15 | 14 → 10 | 0.0045 → 0.0146 | 0.0058 → 0.0286 |
| Faction HQ L3 | 34,212 → 19,546 | 31,804 → 17,464 | 20 → 15 | 14 → 10 | 0.0036 → 0.0118 | 0.0050 → 0.0157 |
| Terraformer L1 | 30,804 → 21,046 | 28,052 → 16,728 | 22 → 20 | 16 → 10 | 0.0865 → 0.0151 | 0.1184 → 0.0338 |
| Terraformer L2 | 32,324 → 23,654 | 29,548 → 19,300 | 22 → 20 | 16 → 10 | 0.1012 → 0.0155 | 0.1151 → 0.0271 |
| Terraformer L3 | 33,280 → 25,354 | 30,480 → 20,952 | 22 → 20 | 16 → 10 | 0.0601 → 0.0146 | 0.1069 → 0.0269 |
| Planet yard L1 | 35,324 → 124,562 | 34,780 → 20,664 | 27 → 36 | 22 → 10 | 0.0050 → 0.5385 | 0.0068 → 0.7121 |
| Planet yard L2 | 36,608 → 126,074 | 35,968 → 22,068 | 27 → 36 | 22 → 10 | 0.0024 → 0.5717 | 0.0064 → 0.6664 |
| Planet yard L3 | 36,788 → 126,710 | 36,112 → 22,656 | 27 → 36 | 22 → 10 | 0.0034 → 0.4784 | 0.0067 → 0.6552 |
| Land L1 | 15,132 → 14,794 | 14,380 → 14,020 | 18 → 16 | 13 → 11 | 0.0139 → 0.0194 | 0.0404 → 0.0410 |
| Land L2 | 17,960 → 17,826 | 16,952 → 16,796 | 18 → 16 | 13 → 11 | 0.0227 → 0.0165 | 0.0356 → 0.0284 |
| Land L3 | 21,544 → 21,614 | 20,304 → 20,352 | 18 → 16 | 13 → 11 | 0.0295 → 0.0228 | 0.0373 → 0.0376 |

The front alone stays within 7,092 colour and 6,540 shadow triangles, 5 colour and 4 shadow calls. The map stress cases repeat L3 equipment with independent drives, work strips, ports and lights. The mix cycles through the six sheets in table order, with seven of each of the first four and six each of the last two. The land here uses the small plot model. A separate scene below adds the high projects and a full quay. Repeated sites load the renderer beyond the number of these buildings permitted on a world.

| Forty sites | Colour triangles | Shadow triangles | Colour calls | Shadow calls | Median, ms | 95th percentile, ms |
|---|---:|---:|---:|---:|---:|---:|
| Mix | 431,808 → 423,072 | 406,424 → 369,584 | 316 → 206 | 190 → 86 | 0.0066 → 1.3523 | 0.0150 → 1.9509 |
| District | 561,440 → 551,280 | 541,120 → 440,480 | 280 → 200 | 160 → 80 | 0.0047 → 1.8399 | 0.0121 → 2.8103 |
| Casino | 442,080 → 427,440 | 403,040 → 347,360 | 280 → 200 | 160 → 80 | 0.0043 → 0.7848 | 0.0122 → 1.0990 |
| Faction HQ | 423,520 → 410,800 | 387,360 → 349,120 | 280 → 200 | 160 → 80 | 0.0035 → 1.3228 | 0.0093 → 2.1393 |
| Terraformer | 382,560 → 380,720 | 364,160 → 359,040 | 280 → 200 | 160 → 80 | 0.0061 → 1.1647 | 0.0115 → 1.8083 |
| Planet yard | 483,680 → 438,320 | 465,760 → 420,960 | 480 → 200 | 320 → 80 | 0.0090 → 1.3631 | 0.0216 → 2.0170 |
| Land | 283,840 → 316,880 | 265,440 → 297,600 | 320 → 240 | 200 → 120 | 0.0043 → 0.5936 | 0.0114 → 1.0085 |

The mixed step requests up to 1,432,320 bytes in 186 ranges. Across these seven maps the maxima are 3,861,120 bytes, 240 ranges and zero placement writes. Held and stopped plots request zero bytes after the transition.

With 37 staffed desks, one working climate tower, one orbiting assembly in its last third and one full three-plot quay, count 240 colour calls plus 2 point clouds (1,454 points), 93 shadow calls and 569,030 / 377,688 triangles. The median and 95th percentile are 2.2241 / 3.1807 ms, held 0.0283 / 0.0408 ms. The moving buffers peak at 1,625,880 bytes in 205 ranges. The separate instance sample adds 3,072 bytes in 2 arrays and the placement check counts 56 writes. A held step transfers nothing. Check actual frame time, heat and readability on a phone.

## Order for review and animation

**Order.** Water is first at the owner’s request. The mine and farm open the second group. The remaining order estimates repeated early needs and visible traffic. No visit counts are available in this study. Compare against actual use before fixing the later groups. Review each remaining sheet against its finished O1.81 model and take the inspection changes with O1.94. For each group review the three levels side by side from front, back, both sides, above and underneath, in motion and held.

1. **01 · served** · Water establishes flow, two real fan axes, the travelling sample, draw-off, crew, lights and the same stop in both views.
2. **02 and 03 · served and played, full campaign pending** · The mine and farm show the material reaching its receiver. **12, 09 and 10 · served and played, full campaign pending** · Homes follow occupancy, stores follow confirmed movements. **11 and 19–21 · served, played review pending** · Port, telescope, OBS station and probe stand.
3. **04–07 and 23 · served, played review pending** · Smelting, crystal, both cell lines and repairs reuse those transfers with heat, pressure and an order in hand. **08, 13–15 and 22 · served, played review pending** · Medicine, care, markets, daily allowances and study.
4. **24–27 · service and played review pending** · Hulls, units, weapons and gate sectors follow assigned work and the separate small benches.
5. **16–18, 28–29 and 32 · service and played review pending** · The three civic desks, two project stages and automatic quay complete the Parts key. Review the empty, stopped and fitted poses together.

### Acceptance evidence to collect

1. **Completeness.** Join the catalogue to every level and recipe in [VARIANTS](VARIANTS.md). Include the three gas wells, all dry resources, all food combinations and a stopped line beside a live one. Require a recorded part owner, anchor, motion or reason to stay fixed, and a rest pose. Reject a missing key, a moving insert still present in the welded body or identical geometry for two variants required to differ. Check the actual shapes after assembly, independent of names, colour and seed.
2. **Bounds.** Record the solid mesh of each rigid part in its own frame, including covers, tips, cable thickness, held loads and feet. For deforming parts bound the full surface displacement. Apply parent transforms in order. In plot space require both X and Z in [−0.47, 0.47], the rim from `works/sorting.ts:5–9`. Check the actual floor against slab height 0.084 except in named wells, trenches or embedded guides. Check the transformed pier or collar and neighbour lots separately. In inspection check the rear plot and the machine's own berth after mounting, including the gap and deck, using `worksite/serviceYard.ts:9–30` and `worksite/mount.ts:85–118`. Do not treat the whole two-pad yard as one plot.
3. **Continuous motion.** Split each cycle at changes of grip, direction, visibility or speed. Bound translations at endpoints and internal extrema. Bound turns with the swept arc of each point, including intermediate quadrant extrema. Enclose linked transforms in intervals, with the maximum wind, flex, sway and stopping distance. Check pairs whose swept boxes overlap against the actual solids with continuous collision checks or conservative subdivision. For independent drives use every relative phase, or prove that their complete swept volumes are disjoint. A positive separation bound for the whole interval passes. Refine uncertain intervals and reject any that remain unresolved. Record the pair, time interval, seed, minimum gap, pose and offending vertex. Frame samples alone miss crossings.
4. **Contact.** Permit only named surfaces at the right phase, such as a wheel on its rail, a pin in its bush, a jaw against a handle or a probe in water. Bound the depth and direction of that contact. No exemption for the whole assembly. A load has exactly one support through transfer. Test the clearance guard by lengthening a blade, delaying a shutter and moving an end stop beyond the plot. Each fault must be caught.
5. **Water first.** At X ±0.25 the 0.09 shoes reach at most |X| 0.295. The bridge's 0.25 span about Z −0.06 reaches −0.185 to 0.065. The fluid top is 0.4785 + 0.033 / 2 = 0.495. The raised tip at 0.52 clears it by 0.025 and the lowered tip at 0.49 enters by 0.005 (`waterParts.ts`, `channel`). Check both shoes on their rails, the fixed riser, ladder and spire outlet, the fan blades against the lip and each other, and the sails in a gust. These few dimensions alone cannot certify clearance.
6. **Transitions.** Cover all levels, extreme seeds, climates, day and night, piers, damaged lots and adjacent copies. Exercise every works boundary on both sides, supply stops, resumed upgrades, demolition, repair, seal, abandonment and camera changes mid-lift. Compare identical elapsed time at different frame rates, long gaps and game speeds 1 and 3600. Check real landing times, asynchronous neighbours and steady frames with Reduce. Confirm a muted or hidden view cannot double a voice. Compare near and far levels under [AUDIO_PLAN §14.3](AUDIO_PLAN.md#143-evidence). Record desktop and phone journeys, pictures, motion and sound before accepting a row.

## What the next studies reuse

- **O1.92.** For the nine hulls including the Crusader, the personal ship and the three probe levels, keep one reading from chart through dock and inspection. Take the clinic's landing struts, the port's interlocked hatches, the yard's supported cargo, the probe's hinges, the watch axes and the heat curve. Study each thruster, radiator, turret, antenna, fitted part, cargo upgrade and crew window at its actual mount. Separate thrust, braking, powered rest and dark storage. The Crusader has the `combat_l` recording. The last civil liner has `civil_l`. See [the hull sheets](#hull-sheets).
- **O1.93.** For each of six ground units take wheel distance, track return, suspension contact, patrol aim, loading, recoil limits and the no-fire watch. Give the gate separate assembly, charge and crossing clocks. Take the yard's handoff for the artificial world and the farm's sealed air and occupied light for the dome. Each has its own recording, `machine/gate`, `machine/orbital` and `machine/dome` ([AUDIO_PLAN §14.2](AUDIO_PLAN.md#142-what-sounds-and-where)). A yard loop belongs to its yard.
- **Rooms.** Carry the same order, crew, visible stock and handoff time inside. Keep people at human scale and show only what the visitor can already know. Match the warehouse and spaceport thresholds first, then the water sampler. See [INTERIORS](INTERIORS.md#buildings-32-three-levels-each). Room completion and the two later studies remain separate.

## Coverage

Count one row for each named part or group in a placed table, once per level where present. “None” and dots contribute zero. A numbered set counts as one row even when it contains many members. Mine includes both alternatives. Conditional project rows count as available. Shared parts, front machines and construction are recorded once above and excluded here. The links lead to the corresponding sheets.

| Sheet | Building | Rows | L1 | L2 | L3 |
|---|---|---:|---:|---:|---:|
| 01 | [`waterworks`](#01--waterworks) | 11 | 10 | 11 | 10 |
| 02 | [`mine`](#02--mine) | 13 | 9 | 11 | 13 |
| 03 | [`farm`](#03--farm) | 7 | 5 | 6 | 7 |
| 04 | [`smelter`](#04--smelter) | 7 | 6 | 6 | 7 |
| 05 | [`crystal_extractor`](#05--crystal_extractor) | 6 | 5 | 5 | 6 |
| 06 | [`refinery`](#06--refinery) | 8 | 6 | 7 | 8 |
| 07 | [`fuelcell_plant`](#07--fuelcell_plant) | 7 | 5 | 6 | 7 |
| 08 | [`lab`](#08--lab) | 6 | 3 | 5 | 6 |
| 09 | [`depot`](#09--depot) | 8 | 5 | 7 | 8 |
| 10 | [`warehouse`](#10--warehouse) | 7 | 5 | 6 | 7 |
| 11 | [`spaceport`](#11--spaceport) | 7 | 6 | 7 | 7 |
| 12 | [`residential`](#12--residential) | 6 | 4 | 5 | 6 |
| 13 | [`clinic`](#13--clinic) | 7 | 4 | 5 | 7 |
| 14 | [`market`](#14--market) | 6 | 4 | 5 | 6 |
| 15 | [`commerce_district`](#15--commerce_district) | 6 | 4 | 5 | 6 |
| 16 | [`casino`](#16--casino) | 7 | 4 | 6 | 7 |
| 17 | [`diplomatic_district`](#17--diplomatic_district) | 6 | 4 | 5 | 6 |
| 18 | [`faction_hq`](#18--faction_hq) | 7 | 4 | 5 | 7 |
| 19 | [`telescope`](#19--telescope) | 7 | 3 | 5 | 7 |
| 20 | [`obs_station`](#20--obs_station) | 6 | 5 | 6 | 6 |
| 21 | [`probe_pad`](#21--probe_pad) | 8 | 6 | 7 | 8 |
| 22 | [`research_center`](#22--research_center) | 5 | 3 | 4 | 5 |
| 23 | [`workshop`](#23--workshop) | 7 | 4 | 6 | 7 |
| 24 | [`shipyard`](#24--shipyard) | 7 | 5 | 6 | 7 |
| 25 | [`military_district`](#25--military_district) | 7 | 4 | 5 | 7 |
| 26 | [`weapon_foundry`](#26--weapon_foundry) | 7 | 5 | 6 | 7 |
| 27 | [`stargate_yard`](#27--stargate_yard) | 9 | 6 | 8 | 9 |
| 28 | [`terraformer`](#28--terraformer) | 8 | 6 | 7 | 8 |
| 29 | [`artificial_planet_yard`](#29--artificial_planet_yard) | 10 | 7 | 9 | 10 |
| 30 | [`solar_field`](#30--solar_field) | 6 | 5 | 5 | 6 |
| 31 | [`wind_turbine`](#31--wind_turbine) | 6 | 5 | 6 | 6 |
| 32 | [`artificial_land`](#32--artificial_land) | 8 | 8 | 8 | 8 |
| **32** | **Total** | **233** | **165** | **201** | **232** |

**598 populated part-by-level cells.** The 32 keys give 96 building levels. Including the gas alternative gives 33 placed tables and 99 plan readings. The sheets contain 32 crew triples, 32 loop references, 32 inspection descriptions and 192 state entries.

**Today.** The 32 buildings use 34 distinct front mechanisms, including the gas rig and the Autonomous Generic Mine. All have a Parts key and three fitted levels. The [register](VARIANTS.md#buildings-32-types-three-levels-96-variants) counts building levels and comparisons with recipes separately. These counts alone certify no motion, clearance, sound balance or device limit. AUDIO_PLAN §§15–20 cover the working parts and their sources.

## Hull sheets

[O1.92](BACKLOG.md#O1-92) · [Animation §32](ANIMATION.md) · [Data §14.221](DAT.md) · [Sound §21](AUDIO_PLAN.md)

`ships.ts` supplies nine entries in `HULLS`. `isCrusader` in `crusader.ts` identifies
`combat_l`. The colonist ship is a civil ship with settlers. A prize, an
escort, a visitor and a stored hull retain their original class. There is
no tenth sized entry. `personal` and the three `probeLevel` designs complete
the thirteen sheets. Check the fine hulls from the bow above, the stern
below, abeam and overhead. Keep both sides of the working and resting
machines for review. A window is a light, never a count of people.

**Reading the sheets.** Sources below are in `scenes/three` unless a path
is given. X runs forward, Y up. Both signs of Z mean two real mounts.
Values are local lengths, radians and visible seconds [TUNE]. In each
sheet read the common rows too. A fixed row has no joint, no free travel
and no sound. On it a lamp may change with its own circuit. For a numbered
series, i starts at zero. The controls describe the machine without
assigning a new order, pilot, cargo, target or statistic to it.

### The readings common to H01–H13

| What reaches the scene | Permission for the mechanism |
|---|---|
| `ShipView` from `services/ships.ts`, `status`, `dockedBodyId`, `withoutPort`, `hoverBodyId`, `followShipId` | A docked world ship rests on its shoes. `occupiesDock` and an active port distinguish a berth from the field. A founding hull rests on the field. A flying guest locked inside a host, a packed ship, a hull in a warehouse or in custody, a stranded hull, an abandoned hull and a wreck are still and dark. The chart owns the tumble and rescue beacon of a wreck. A personal rendezvous hides commands and sight. Its actual journeys still take the flight stroke. |
| `mission.departedAt` through `flightEndsAt` or `arrivesAt` | The paid leg drives heat, thrust, braking and the wake. Use the leading ship's leg only for the flying escort. A closed leg can leave its last heat for five seconds. Never use a later visit or a compulsory stop to restart it. |
| `idle`, `hovering`, `fuel`, `fuelType`, `fuelRatePerDay` | At anchor or over a world there is station keeping, with no exhaust. An empty paying tank stops the machinery. Hover served from the ground can use zero from the tank. The personal ship needs no fuel. The confirmed paid leg remains in flight at an empty balance. There is no ship electricity gauge. Never borrow a planet's power percentage as the hull's charge. |
| `crewCount`, `crewPeople.forged`, `survival.standby`, stasis, hull points | Only a waking watch lights crew spaces. The personal pilot and the automatic probe have their own service, without fictitious crew. A flight can continue while its watch sleeps. An empty ordinary ship at rest has no watch. A working shift with active citizens or a manned Defence station can keep the Crusader's systems running with the bridge dark. Forged on standby do not staff them. Intact fraction limits speed and light. Loss of the last point cuts all powered parts. A missing or inapplicable maximum carries no diagnosis. |
| Consecutive manifests, same id at the same world, quay available | An observed change of freight or people permits one hatch stroke. Ignore the first sample, a changed identity or berth, a rearrangement, a local conversion or equipment work that could explain the change, fuel use, stores for life and a bare `quayOpensAt`. The direction is that of the change. Never show a moving container, person or weight on that evidence. |
| `transfer.targetId` and its deadline, `anchoredProbeId`, `crusader.docks` | Couple the donor only for its transfer. The receiver can show the connection. Fly the three sizes of clamp independently, in the same order as the existing indicators. No id per socket or pressure inside the chamber is served. |
| `noxWork` and its dates, `transponderOn`, fitted equipment and levels | Use the existing extraction stroke and the actual switch. No installed item alone orders a harvest, a transfer or a shot. The five upgrade rails and the accessory seats keep the mounts of `outfitting.ts`. |
| Encounter or report, confirmed recoil and loss | Use only the condition and motion given with that actor. An undated transit shows steady flight at heat 0.9 and thrust 0.68. Actual condition, watch and empty tank flags apply when reported. A confirmed hovering service can run with no claim about crew. There is no live machine bed on a past report. The firing pulse is the existing recorded event. No live ship lookup by name. An unknown visitor under a cover, a sale drawing, a silhouette and a catalogue view disclose no imaginary activity. |
| Shipyard order, material being worked | The jig supports the unpowered workpiece in sheet 24. No building state arrives for an independent fleet hull. No flight, lights or crew until there is a real ship. |

**Unavailable.** There is no measured strut compression, throttle, bearing,
temperature, gear or shutter angle, target line for a scanning head, seat
map, cabin occupancy, hatch pressure, independent battery, door timer,
continuous lading rate, identified package or bay, individual firing
barrel, service per thruster or detailed damage location. Give these no
independent sequence. The curves below illustrate the known action. A
stopped near view, a deadline and a lost signal apply in the same frame
to the mechanism, lamps and sound. Keep the last bearing on a loss of
drive. A new picture starts in the observed pose.

### Common bearings, lights and sounds

| Part and construction | Anchor, motion and stop | Near sound |
|---|---|---|
| Each outlet in `vessels.ts`, `burn.ts`, `nozzle.ts` | At each (x,y,z,r) below, lip at x−0.346r. The shell, throat, lip, 18 ribs and refractory tiles, two stays, five hoops and ten aft tiles are fixed. Six seams, second hoop and core follow heat. Disk pattern 2.5 rad/s, jet along −X up to 9r in thrust. No flame at rest. In a berth the 4.36r glow keeps its extent as it fades with the last heat, dark at zero. The single probe bell has its own origin. | One machine bed per working hull, `hot` under thrust and `coast` in braking and cooling. No voices per rib. |
| Attitude and heat | For leg length D use preheat min(1.2,0.12D), launch min(2.4,0.22D), then ease min(3,0.20D). Brake over the last min(3.2,0.28D). Cut the main jet by 55% of braking. The counter burn peaks between 50 and 70%. The five second return ends at rest. No thrust while circling. | As above. Attitude adds no sound. |
| Keel gear on the nine designs that can land | Measure the bottom B before the pads. Both aft feet and the forward support travel along Y in one second. A 0.038 exposed rod extends from the socket to the head of the shoe at B−0.335, B−0.425 on the large carrier. The three soles are another 0.09 down, on one plane. Take the socket 0.045 below B, below −0.467 for the civil range or below −0.299 for the Sovereign. Front X 1.31, aft X −0.29 for freight, −1.42 civil, −1.15 personal or −1.02 combat. The pair spans ±0.32 about Z 0, ±0.34 about Z 0.28 for Tug or ±0.58 for Carrier. On a liner and on the personal ship the gear retracts to the cabin, clear of the induction rings. Support the ship there, also with power cut. At a berth the two horizontal locks at X 0.49 and Z ±0.36 from the centre of the hatch run ±0.13 along X in 0.5 s. A change to flight withdraws them. The apron and berth are fixed. | `slide` for a changing jack or latch, silent at either stop. |
| Ventral airlock | At X 0.49 and Z 0, or 0.28 for the Tug, the guides bear on the 0.443 edges. Two leaves withdraw along ±Z by 0.156 from centres ±0.078 in the first second, wait through handling and meet again by 4 s. The guard keeps them behind the shoes. Use people or cargo as specified in each sheet. | `shutter` on the sliding strokes. The witness lights and inner panel are silent. |
| Cooling surfaces | Pivot each radiator vane about its own long Z pin, up to 0.65 rad across the working range. Thrust opens the bank further than the slow exchange at powered rest. Use 0.14 + 0.31 × heat + 0.1 × (1 + sin(πt/4)). The ends of the axis stay on the two cheeks. Keep clear of the grate and the next blade. On a combat plate of length L the pitch is 0.92L/12. Centre the row of pins 0.034 plus 0.45 pitch above the plate centre. | `vent`, once per moving bank. Passive intake strips stay fixed. |
| Lookout | Turn the transverse head around its vertical shaft on a working watch. One sweep each way in 12 s, limit 0.65 rad either side. The stays, isolated whips and safety posts stay fixed. A fixed antenna transmits without swivelling. | `wheel` at the lookout. No voice for lamps or aerial wire. |
| Articulated weapon | The drum supports the hood, breeches, jackets, brakes, sight lamps and complete bank. A free armed watch traverses about Y within ±0.15 rad around forward in 10 s. Return fire only in the recorded firing gesture. Lock alongside. A fixed axial rail follows the ship. | `room/servo` for moving mounts. Only an encounter supplies firing sounds. |
| Lamps and ports | Service feeds navigation lights, pump and deck indicators. Engine heat feeds the fire circuit. Cabin banks and bridge strips only have the actual watch, with stable dark gaps. A beacon lamp uses the switch. Dim and lose lights with damage. All working light dies with the drive. The ground markings are a separate site circuit. | No sound for a light. The hull bed remains in powered rest. |

**Installed parts on H01–H09.** A stable ray from above places each foot
on the bare hull at its own X and Z. Upgrade armour cheeks, extra fuel
cylinders and straps, engine jackets and glow rings keep their seats.
The paired weapon bank at X 0.162, Z ±0.541 and observation dish at
(−0.188,−0.152) in plan use the gun and lookout bearings. Keep the muzzle,
brass rim, receiver and lamp on their moving carriers. Check the assembled
sweep against the fixed neighbours. A narrow or obstructed bearing stays
within its stop. Never hide a turret or move an installed foot aside.

Accessory number i in the catalogue takes X −1.519 + 0.299(i mod 10).
For lane j = floor(i/10) use Z magnitude 0.253(0.5 + floor(j/2)), negative
on even lanes. The ray can close toward the spine by factor 0.62 on a
miss. The paired metamorphic collars have their own seats. Bases, side
bars, sail supports and fixed collectors, cradle hoops, signalling post,
engine and fuel bottles, casing, armour and net slats, canisters and
caps hold still. A dish uses the lookout. The gyro wheel spins on its
inclined hub at 2.8 rad/s in powered flight. Reflectors on the narrow
foredeck have fixed elbows reaching Z ±0.934 and ±1.226. Their axes start
at least 0.345 above the socket, with a minimum height of 1.403 on freight,
1.159 on liners or 1.082 on combat ships. The Crusader's extra weapons
stand on risers up to Y 1.003. The underside of each weapon bank
bears 0.058 above its seat. The dish turns on the post at 0.1565.
The gyro shaft meets its rotor 0.025 below the hub along its own
axis inclined 0.4 about X. A fitted rig has a drum above the black pivot at (−0.022,0.335,0)
relative to its socket, X −0.113 for the outer grapnel. The claim
rig clears the small tug's armour at Y 0.652. A live stellar order (`harvestRig`,
`harvestingStarId`, idle) turns it about Y at 2.4 rad/s with the
`pump` sound. The cable and head of a deployed extractor follow
`noxWork` at its mount. Its drum feeds the same line while hovering
between start and due, with the extractor sound. A live claim
(`claimRig`, `claimingTargetId`, before `claimsAt`, idle or hovering)
reels on the claim rig and any attached salvage grapnel at 1.8 rad/s.
One `cable` voice serves both. Stop each drum at the angle reached.
The fixed arm holds the fairlead. An installation or an empty hook
supplies no movement. The chart keeps its existing successful scoop
and rescue line. An idle hopper or winch with no matching stroke
stays latched. Use the beacon switch
and heat only on their own circuits. Feet, bands and rigid lines make no
separate noise. The distinct replacement sculptures and Parts key belong
to O1.94 and the cabins inside to O1.82.

### H01 · `combat_s` · Bee

`aerospace.ts`, `buildFighter` with the wide wings, and `vessels.ts`.
At the field the gear bears the keel. In flight the vanes and lamps show
the change of load even viewed directly from above.

| Part | Mount and work | Ear |
|---|---|---|
| Armour | The two skins, oxide prow, keel, pressure wing, iron and oxide sweep, armour caps, carbon nacelles, bevel belts, twin fins and lower plating are fixed. The triple conduit, grilles and seven plates per side along X −1.48 to −0.778 are fixed heat paths. | Silent structure |
| Cockpit and rails | Braced canopy and side cabin recesses at the bridge, crew light. Two outer drivers at Z ±1.757 and the two nose rails are axial. The housings, tips and jackets follow aim with the hull. No external steering dish in this fit. | Light and locked rails are silent |
| Dorsal cooler | The 0.49 × 0.43 plate at (−0.86,0.435,0) carries a grate, brass rails and twelve tilting vanes on the common cooling stroke. | `vent` |
| Underside | Three jacks on the field. The airlock responds to a change of people or hold. No world dock latch on a Bee. | `slide` and `shutter` during travel |
| Drive and marks | (−2.154,0.017,±0.558,0.247) and (−2.017,−0.057,0,0.314). Tip and position lights use service. | `combat_s` and burn |

### H02 · `combat_m` · Bird

`aerospace.ts`, `buildFighter` with the second pair of armoured rails.

| Part | Mount and work | Ear |
|---|---|---|
| Central body | The carbon pressure body, prow, oxide spine, wing, lower plates, ducts, conduits, fixed tail and braced glass use H01. The longer armoured side spines at Z ±1.13 have fixed slotted belts and occupied cabin lights. | Silent structure |
| Weapons | Two axial drivers stay in line. The twins on drums (−0.55,0.238,±0.99), radius 0.129, sweep with their complete hoods on the common gun stroke. | `room/servo` on traverse |
| Mast pair and cooler | At (−1,0.474,±0.84) the 0.221 masts carry three swept bars and red points. The centre plate, rails and twelve leaves use H01. | `wheel` and `vent` |
| Underside | Gear, berth dogs and airlock on the common contact and manifest strokes. | `slide` and `shutter` |
| Drive and marks | (−2.154,0.017,±0.86,0.247) and (−2.017,−0.057,0,0.314). Service lights on both rails and the tail. | `combat_m` and burn |

### H03 · `combat_l` · Crusader

`aerospace.ts`, `buildBattleship`, `commandTower` and `collars.ts`.
The large ship's upper deck keeps its actual guests, workers and local
equipment. A passenger ship locked inside cannot borrow the carrier's jet.

| Part | Mount and work | Ear |
|---|---|---|
| Citadel | Fixed carbon backbone, split prow and lower keel, upper armour, oxide ridge, buttresses, braces, pipe banks, side belts, ribs, rivets, fins, four axial drivers and braced landing cavity. Service lights on the gantry to −Z and along the spines. | Silent frame |
| Tower | At (−0.681,0.387,0) the brow, three decks, bridge glass, domes, braces and whip aerials are fixed. Cabin and bridge banks take the watch. The high 0.305 mast at (−0.855,0.885,0.01) carries its swept crossbars. | `wheel` for the search head |
| Aft batteries | Four twins per side at (−1.52+0.424i,0.353,±0.609), radii 0.123−0.003i. Keep all eight mounts distinct. | Common gun servo |
| Forward batteries | Four twins per side at (0.29+0.338i,0.236−0.016i,±0.623), radius 0.078. The eight 0.104 aerials sit 0.08 aft at Y 0.254−0.016i, Z ±0.79. | Gun servo and watch wheel |
| Axial turrets | Triples at (0.717,0.298,0) and (1.23,0.213,0), radii 0.147 and 0.116, twin at (1.777,0.117,0), radius 0.092. Nineteen turning hoods in all. | Gun servo |
| Heat | Banks of twelve at (−1.647,0.395,0) and (0.264,0.347,0), lengths 0.694 and 0.323, widths 0.61 and 0.499. | `vent` |
| Flying berths | S, M and L at (1.04,−0.089,0.967), (−0.021,−0.068,1.077), (−1.239,−0.046,1.291), scale 0.653, 0.786 and 0.895. Each back, flange, strut, octagon, rim bolts, pressure glass, internal dogs, guides, pair of triple intake rows on each flank, posts, stripes, floods, rail and aerial stay bolted. Six sites fill from −X. At X 0.15(i−2.5), the row has a guide from Y 0.216 to 0.320 with working face Z 0.040. Each jaw rises 0.056 in 0.5 s in occupancy order, then stays set. The light is the reported occupancy. The pressure door stays shut. | `slide` during engagement, silent in the lock |
| Keel | The shipyard launches this hull in orbit and it never lands. No landing feet or world locks. Keep the two keel covers fixed as a seat for a winch. No world-side passage is reported. | Silent, except for a served extraction |
| Drive | (−2.405,0.005,±0.788,0.297), (−2.226,−0.229,±1.031,0.127), (−2.335,0.153,±0.238,0.214), (−2.36,−0.229,0,0.262). | `combat_l` and burn |

**Upper deck of H03.** In metres, the two full-size banks in
`crusader/upperBearings.ts` have fourteen leaves each on X at
(−100,8.86,±(9+2i)). Each 14 × 3.48 leaf inclines outward by
0.15 × the common opening divided by 0.65. The crossbar at
(−52,32.4,0) turns with its three whips on the lookout stroke.
At every berth the four jaws lift from 0.96, over a stroke of
1.86. Each jaw carries its 0.15 cap on a 0.18 plate. Use the same
counts, order, time and voices as the outside. Loose probes and
escorts have their own reading. Secured guests and carried probes
stay shut down. The local watch lights the bridge. Lamps of working
shops use the served order. The hoist crosses ±9.2 at 0.74 rad/s,
the press drops 1.51 on a 2.74 rad/s cycle. A battery with a live
engagement and ready crew trains within ±0.31 at 0.71 rad/s.
A confirmed volley alone supplies its flash and recoil. The station
and shop sounds use the existing deck channels.

### Freight common to H04–H06

`freighters.ts`. Each of the three ranks has its own body. On each, the
registry plate, locker cavity, lid, catch, warning bars, cable bridges,
seams, buckles and lifting handles are fixed. A tank has its own stepped
stern shell, one more reinforcing band than its grade, lift pipes, cap,
side guards at the last grade and a service light. An intake is fixed
with six angled strips. The roof vent has seven driven vanes on a pitch of 0.137 times its length, 0.045 above the centre. A through
bank has fixed top and bottom rails, columns and bracing, reinforced feet,
cheek plates, ribbed boxes, labels and matched small doors with handles.
There is no command for an individual box. Hold changes reach the
ship's own hatch and handling gear. Box marks, locks and the registry
are silent. All drive tuples use the common bell rule. `e` is the
engine grade, `c` the cargo extension and `r` the fitted racks.

### H04 · `cargo_s` · Tug

`tug` offsets the freight vault to Z 0.387 and the pilot to −0.666.

| Part | Mount and work | Ear |
|---|---|---|
| Cage | Fixed double crash frame, four posts, three top braces, side panels with eight ribs each, stripes, graded armour and name plate. Under the hold two three-bay banks at X 0.78, Y −0.615 and Z 0.387±0.288 follow the extension. Without it a fitted rack holds four boxes. | Silent restraints |
| Forward doors | Paired shutters around X 2.18, Y 0, Z 0.387±0.242, each 0.46 wide and 0.938 high. Move each with all six ribs, two rods and three catches on each rod. Keep the four frame lights put. Swing out by 1.14 about Y at X 2.165, Z 0.387±0.465 on the freight stroke, then latch. The pin ends touch both cheeks at Y ±0.469. | `shutter` while moving |
| Bridge | Offset housing, glazing, brow, drawbar, lockers and braces are fixed. Light the pilot strip with crew. The ice marks, beacon and fixed wire tips are service lights. | No moving antenna |
| Stern | Tank (−1.147,0.403,−0.666), fixed cast shroud, side jet openings, pipes, graded fins and chamber lights. Vent at (−1.264,0.704,0.387), width 0.364, length 0.481. | `vent` |
| Keel and engines | The jacks bear below the last rack. Berth locks and crew hatch follow contact and people. Bells (−2.223,±0.266,0.387,0.245) and (−1.999,0.034,−0.666,0.293). | `slide`, `shutter`, `cargo_s` and burn |

### H05 · `cargo_m` · Runner

`runner` suspends two five-bay banks below a long spine.

| Part | Mount and work | Ear |
|---|---|---|
| Bridge and beam | Braced backbone, nose armour, brow, posts, framed glazing, fixed twin aerials and six marks. Light the glass with crew. | Silent supports |
| Hold and keel | Banks at (0.262,−0.416,±0.224) carry 1+min(2,r)+c rows. Mount the gear below both bottom rails. The two leaves expose the common hatch on a change of people or freight. Engage the locks in port. | `slide` and `shutter` |
| Machinery | Tank at X −1.774 and Y 0.242. Fixed shoulders, intakes, stripes, graded finned cowls, three body plates, lockers, pipes, roof armour and side lights. Working roof vent at (0.236,0.648,0), raised to Y 0.688 on grade three armour, width 0.402, length 0.589. | `vent` |
| Outlet pair | (−2.082,0.131,±1.189,0.234+0.023e). | `cargo_m` and burn |

### H06 · `cargo_l` · Carrier

`carrier` has a high command deck, four drives and six handling arms.

| Part | Mount and work | Ear |
|---|---|---|
| Beam | Aft manifold, girder, flange, eight pairs of top plates, side rails and posts are fixed. Two six-bay banks at (0.321,0.254,±0.493) have 4+min(2,ceil(r/2))+2c rows. | Silent restraints |
| Jibs | Bearings at X −0.682+0.872i, Y 0.548, 0.165 out from the two upper side rails. Each pedestal stays. The whole inclined arm, elbow, jib, tip, brace, ram, lamp and hanging wire traverse outwards by up to 0.7 rad about Y during the middle of the four second handling stroke. Reverse the traverse when the observed quantity falls. No cargo moves without a receiver. | `wheel` while swinging |
| Bridge | Fixed cantilever, curved glazing, brows, cheeks and fin edges. The cabin banks of seven and six to either side and ten ahead follow crew. Vent at (1.968,0.65,0), width 0.269, length 0.352. | `vent` |
| Keel | Landing plane follows the deepest fitted bank. Common locks and freight or people hatch. | `slide` and `shutter` |
| Engine cross | Tank at X −1.482 and Y 0.686. Four fixed struts and nacelles with intake, partitions, covers, feeds and lamps. Two diagonal whip aerials carry position lights. Bells (−2.282,0.126±0.716,±1.022,0.171+0.027e). | `cargo_l` and burn |

### Civil parts common to H07–H09

`aerospace.ts`, `buildLiner`. The fixed carbon pod has titanium, brass,
teal and iron bands, a glazed canopy, dorsal fin, swept flukes, streamlined
nacelles, pipework and glass fairings. The sides carry cabin groups at
Y 0.23, 0.066 and −0.193 across four divisions of each straight run.
Light those and the bridge from the waking crew. Leave the amber strips
and navigation marks on service. The mast at (0.395,0.457,0) has height
0.214. Its three bars use the lookout and `wheel`. The heat exchangers
on the two side nacelles have seven vanes each, X −1.88+0.063i,
Y 0.403. They breathe over the common cooling stroke with `vent`. The remaining fairings and glazing have no moving contact.

Each ring consists of the graphite core, two titanium faces, two brass
rims, 28 blocks with individual position marks and seven spokes. They
are fixed around the nacelles. Turning a complete ring would drive a
spoke through a nacelle. The feet clear the underside of the last ring.
Both ground and berth use the same feet. Only a berth uses the dogs.
Opening the passenger or hold hatch requires the corresponding change.
Hear `slide` during contact, `shutter` during passage. A founding ship
does not repeat a passenger stroke for the length of settlement.

### H07 · `civil_s`

| Part | Mount and work | Ear |
|---|---|---|
| Pod and watch | One fixed ring at X −1.071. The shared glazed pod, wing roots, mast and cabin banks use the civil rules. | Lookout wheel |
| Pair of fins and heat banks | The nacelles sit at Z ±0.915, coolers over the fixed flukes. | `vent` |
| Keel | Common jacks, dogs and companionway below the single rim. | Slide and shutter |
| Engines | (−2.249,0.063,±0.915,0.209) and (−2.316,−0.072,0,0.311). | `civil_s` and burn |

### H08 · `civil_m`

| Part | Mount and work | Ear |
|---|---|---|
| Pod and watch | Fixed rings at X −1.071 and −0.497. The shared glazed pod, pipes, cabin banks and mast run as above. | Lookout wheel |
| Fins and heat banks | The paired flukes carry the nacelles at Z ±0.967. Cool each at its own mount. | `vent` |
| Keel | Common gear and passenger or cargo hatch under both rings. A deployment berth uses the same service as a first berth. | Slide and shutter |
| Engines | (−2.249,0.063,±0.967,0.209) and (−2.316,−0.072,0,0.311). | `civil_m` and burn |

### H09 · `civil_l`

| Part | Mount and work | Ear |
|---|---|---|
| Pod and watch | Fixed rings at X −1.071, −0.497 and 0.077. Keep the third rim clear of the mast. Same shared screens, glazing, inhabited lights and swept bars. | Lookout wheel |
| Fins and heat banks | The nacelles sit at Z ±1.019. The two coolers use engine load and the service stroke. | `vent` |
| Keel | Gear below all three rings. World locks and hatch, no flying berths. | Slide and shutter |
| Engines | (−2.249,0.063,±1.019,0.209) and (−2.316,−0.072,0,0.311). | `civil_l` and burn |

### H10 · `personal` · Sovereign

`aerospace.ts`, `buildCourier`. This ship has a pilot and no crew list to
turn into passengers. It has no tank drain and no gun.

| Part | Mount and work | Ear |
|---|---|---|
| Cockpit and flanks | Fixed slate shell, titanium spine, brass caps, swept strakes, glass hood, two nacelles, two conduits, five ridge plates each side, nose and underside rails. The side marks, luminous tips and field strips follow service. | Silent structure and glass |
| Induction | Hoops on X −0.743, −0.783 and −0.69 with 24 shoes are fixed through the strakes. The inner trace follows the drive. | In the hull bed |
| Heat | Eight blades each side at X −1.674+0.106i, Y 0.38+0.007i, Z ±0.617, on transverse pins turned ∓0.286 about Y. Expose both banks as heat rises. | `vent` |
| Field | Common gear and hatch. The personal ship occupies no public dock. No invented embarkation on opening the cabin view. | `slide` or `shutter` only during travel |
| Drive | (−1.912,0.073,±0.55,0.233) and (−1.73,−0.148,0,0.189). | `personal` and burn |

### Probe parts common to H11–H13

`tracker.ts`. With length L, tube radius R, bus half-width B, bus
length W, root offset Z and chord C, both solar wings have panel
span (1.8−Z−0.16)/n. The bus, foil quilts, edge rods and two yoke
sockets stay fixed. Both navigation lamps follow service. Seven heat
strips on the upper face sit between the instruments. The yoke, gold
backing, cell grid, edge ties, busbars and cables move together per
panel. A probe has no crew glass, landing jack, public berth, freight
door or weapon. In the cradle it is carried on the bus.

The telescope works free of its support. Deploy or fold on a change
between carried and free service, never on a camera turn. Use a stroke of four
seconds, normalized to u from 0 to 1. Each root turns from π/2 to 0
about X through u 0–0.3. Successive panels turn from alternating ±π
about X to flat over 0.3–0.6 and 0.6–0.9. Offset each knuckle by
0.026 on alternate faces. Start tracking at 0.93. In free service the
two drives track about Z within ±0.16 rad, one turn of phase in
8π seconds. Keep the wing edges away from the tube, antenna and boom.
Hear `room/servo` at the moving hinge or tracker. Light, fixed panels,
glass and mirrors are silent. All three grades use the `probe` bed
and burn at the actual bell, including on the distant chart.

### H11 · `probe` level 1

| Part | Mount and work | Ear |
|---|---|---|
| Bus | L 1.2, R 0.1, B 0.14, W 0.28. Fixed photometer barrel, lens, retaining rings and light trap. No aperture door, dish or pump. | Optical train silent |
| Wings | Z ±0.20, C 0.34, n 2. Two panels of 5 × 10 cells each side. The two roots and first hinge deploy and track. | Hinge and tracking servo |
| Stern | Bell at X −0.60, radius 0.036. Fixed outer casing and refractory lining. | Probe drive |

### H12 · `probe` level 2

| Part | Mount and work | Ear |
|---|---|---|
| Bus | L 1.45, R 0.23, B 0.27, W 0.42. Fixed guide photometer, braces, collars, five stops, glare baffles, primary, tube struts and spider with secondary. | Optical train silent |
| Wings | Z ±0.33, C 0.60, n 3. Three panels of 10 × 8 cells each side. Offset both outer folds. | Hinge and tracking servo |
| Optical door | Hinge supports on the lower lip at (0.721,−0.273,0). The disk, lining and latch turn together about Z to −1.08π during u 0.65–1. | `shutter` on the moving portion |
| Antenna | Braced stem at X −0.435. Dish, rim, receiver and three supports at R+0.21, radius 0.15. Rise from rest through u 0.4–0.8. Track in yaw −0.5±0.35 and elevation 0.5±0.08 at phase rates 0.4 and 0.7 rad/s. | `wheel` on the gimbal |
| Stern | Bell at X −0.725, radius 0.083. No reservoir pair or refuelling arm. | Probe drive |

### H13 · `probe` level 3

| Part | Mount and work | Ear |
|---|---|---|
| Bus | L 1.65, R 0.25, B 0.29, W 0.50. Fixed guide, primary and secondary with the full optical frame of H12. Fixed twin gold reservoirs, straps, feed pipes, bracket, vents and pump body. | Silent structure |
| Wings | Z ±0.40, C 0.78, n 3. Three panels of 12 × 8 cells each side on the common hinges. | Hinge and tracking servo |
| Door and dish | Lip (0.821,−0.293,0). Dish radius 0.17 at X −0.495. Same door, cradle, yaw and elevation strokes as H12. | Shutter and watch wheel |
| Tanker | Above the pump at (0.06,0.56,0) the shoulder carries the first 0.42 truss. The second folds beside it. Each hose stays on its own link. The gold socket follows the second link. In 1.5 s raise the shoulder to 1.15 over the first half, then open the elbow at Z 0.078 from −π to −1.3. Reverse after transfer. Let the deployed joints take up at most 0.03 and 0.045 rad at 0.8 rad/s. No repeating approach while unconnected. | `room/servo` during coupling and `bottle` for a live transfer |
| Stern | Bell at X −0.825, radius 0.09. | Probe drive |

### Acceptance of the hull sheets

Join the sheets to the shared catalogue. Check the same ship as a flyer,
landed craft, guest, derelict, tender and recorded actor where applicable.
Check clocks, supply loss, crew, damage, handling, a held frame and
silence. Check the actual moving solids against the fixed skins and each
other, including fitted items, with the continuous bounds and deliberate
faults of the building method. Keep the contact of a shaft within its
own bearing. For blades and front doors intersect both invariant pin ends
with the actual moving and stationary faces. Check the thrust face
of each other rotating part on the same axis. Check the lid rails, lock
supports, shoe stroke and pads. Inspect the work and rest views from both sides. Count
primary and shadow geometry separately for many chart ships, one fully
occupied large port and a crowded colony. Report processor timings apart
from phone frame times. Follow the service checks at both time scales
with the six filmed, audible visits from login.
