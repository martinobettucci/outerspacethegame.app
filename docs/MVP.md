<!-- @spec docs/BACKLOG.md#O5-51 | docs/DAT.md §14.229 | docs/SCHEMA.md §175 | docs/DESIGN_SYSTEM_APP.md §14.240 | docs/MANUAL_PLAN.md §10.215 -->
<!-- @spec docs/BACKLOG.md#O5-38 | docs/DESIGN_GUIDE.md §3.4.1 | docs/GAME_BOOK.md §10 | docs/DAT.md §14.173 | docs/DESIGN_SYSTEM_APP.md §14.174 | docs/MANUAL_PLAN.md §10.152 -->
<!-- @spec docs/BACKLOG.md §P0.4 | docs/MASTER_PLAN.md §Programme D | docs/GAME_BOOK.md §§3–4, 9–11, 18–19 | docs/DESIGN_GUIDE.md §§2.2, 3.2-v2, 3.3–3.4, 5–6, 17 | docs/MANUAL_PLAN.md §§6, 10.4, 10.8 -->
# One planet, solo

This is the current slice for [BACKLOG §P0.4 and P2](BACKLOG.md) and
[MASTER_PLAN, programme D](MASTER_PLAN.md). It follows the controls in
[PlanetView](../game/packages/client/src/scenes/PlanetView.tsx) and the
[planet commands](../game/packages/server/src/services/planets.ts).

**The player can tell whether the colony will eat and drink, see what went
wrong and put it right on the same world.** Start at the welcome screen
with a new Sovereign. Use the primary temperate starter, its people, stores
and equipment. Leave any additional holdings alone. A probe can visit a visible
wild planet. No trade partner, reply, second settlement, purchase or test
grant is needed for the actions below.

The finish is a fresh reading of that same inhabited world after a supply
problem and a correction. The game has no victory screen for this. A working
farm, a completed lesson and a colony with enough food are different things.
Check the output, the lesson record and the food balance separately.

## How to read the checks

- These are checkpoints in an open game. Start the ore Mine while the
  Telescope is building and keep working during the survey flight. Watch
  supplies from the first visit. The simulation also advances while away.
  `GAME_DAY_SECONDS` defines a game day before time scaling
  ([Design Guide](DESIGN_GUIDE.md), hereafter DG, §1).
- Use the English controls. On the keyboard, use `Tab` or `Shift+Tab` to
  reach controls and `Enter` or `Space` on buttons. Bridge shortcuts assume
  they are enabled and focus is outside an editor or modal. The same
  destinations are available in navigation. See [bridge key tests](../game/packages/client/src/access/bridgeKeys.test.ts)
  and [world selection tests](../game/packages/client/src/directory/WorldFinder.test.tsx).
- GB means the [Game Book](GAME_BOOK.md). Use DG §3.2-v2 and the
  [population plan](POP_V2_PLAN.md) for survival. Rule names refer to
  [shared source](../game/packages/shared/src/index.ts) unless a local
  definition is linked. Read current prices and times in the game.
- **Evidence** identifies assertions in the repository. A *played* script
  uses player controls. A *technical* browser test (`.spec.ts`) may use
  fixtures or the API. Unit and integration tests check individual rules.
  The run record is separate from this coverage map. See
  [OVERHAUL §O6](OVERHAUL.md) and [MANUAL_PLAN §§2–3, 5–7](MANUAL_PLAN.md).

## 1. Register and identify home

- **Mouse** — Choose *No account? Awaken a new Sovereign*. Fill in the
  e-mail, password and Sovereign name. Hover over the Politics choices to
  compare them, select a role and click *Awaken*. Industrialist is the
  default for this route. On the galaxy chart, find the owned label and
  open the named world under *Planets*. Check *Fleet* for the home berth.
- **Keyboard** — Tab through the form, use the arrows in the radio group,
  check the selected role and submit. Use `F` for Fleet, `P` for the first
  listed world or `W` for *World index*. Type the name, highlight the
  match with the arrows and press `Enter`.
- **Rule** — GB §§11, 19, 21 and DG §§2.2–2.2b, 3.2-v2 l, 4.1.
  Politics is permanent. The pocket can contain additional starters. The
  primary gets *Sovereign anchor* and *First hauler* with a pilot aboard
  the hauler. Each starter has a population from `STARTER_POP` and
  `STABLE_PYRAMID`, deposits, and local stores from
  [`STARTER_STOCK` and `STARTER_FUEL_U`](../game/packages/server/src/gen/spawn.ts).
  `STARTER_PRE_UNLOCKED` grants knowledge of the Telescope, Probe pad,
  Depot and Mine. Construction still costs resources.
- **Accept when** — The form gives way to the chart and owned world. The
  surface shows its name, free tiles, population, colony grace, stocks,
  deposits and construction cards. The fresh starter suggests a Mine.
  Both starter vessels are docked at the primary. Logging back in with
  *Enter the Silence* returns the same holding. If no region can host a
  founding world, the form explains that nothing was created and asks
  the player to try again later.
- **Evidence** — [game-flow.spec.ts](../game/packages/e2e/tests/game-flow.spec.ts)
  covers registration and the chart. [spawn-visual.spec.ts](../game/packages/e2e/tests/spawn-visual.spec.ts)
  checks the surface and reads the fleet via the API. [spawn.test.ts](../game/packages/server/test/integration/spawn.test.ts)
  checks ownership, grants, berths and pilot. [spawn-grant.test.ts](../game/packages/server/test/unit/spawn-grant.test.ts)
  compares opening bills with starter stores. The played
  [firstwatch.play.ts](../game/packages/e2e/proof/firstwatch.play.ts) returns
  to a previous account. [spawn-saturation.test.ts](../game/packages/server/test/integration/spawn-saturation.test.ts)
  forces saturation and checks the refusal and rollback.
  [spawn-full-sky.test.ts](../game/packages/server/test/integration/spawn-full-sky.test.ts)
  closes every place with stars, compares the tables around the real refusal,
  then opens a founding world where only hulls stand in the way.
  [spawn-pocket.test.ts](../game/packages/server/test/unit/spawn-pocket.test.ts)
  checks the choice of a place without a database. The played
  [soloWorld.play.ts](../game/packages/e2e/proof/soloWorld.play.ts)
  registers from `/` and returns to the same holding. The played
  [fullSky.play.ts](../game/packages/e2e/proof/fullSky.play.ts) registers
  a second Sovereign while five probes crowd every place around the first.
  For the refusal's
  [form message](../game/packages/client/src/screens/LoginScreen.tsx)
  there is **no proof** by play. Ordinary orders can no longer cause it.

## 2. First watch

- **Mouse** — Open *First watch* from the bridge or *First watch · Flight
  school* in the Codex. On the Training receiver, choose *Home ground*,
  read the observation and use *Go to surface*. Try *Find the telescope*
  in the next lesson. Close the receiver and reopen it later.
- **Keyboard** — Press `H`, focus the lesson dial and use `Home` and the
  arrow keys. Activate the suggested action or dismiss with `Esc`. The
  receiver also offers to resume a pending placement or targeting action.
- **Rule** — [FIRST_HOUR §§1–2](FIRST_HOUR.md), [MANUAL_PLAN §10.8](MANUAL_PLAN.md)
  and [DESIGN_SYSTEM_APP §14.30](DESIGN_SYSTEM_APP.md). Lessons are optional
  and can be earned in any order, even while the receiver is closed. Home
  requires a surface observation and a pilot aboard. The journal keeps
  earned observations per account on this device and server when browser
  storage is available.
- **Accept when** — *Home ground* is complete after both observations.
  *Find the telescope* focuses its card without starting work. A pending
  order survives dismissal. Reopening or reconnecting preserves earned
  lessons. Another account on the same device has its own record.
- **Evidence** — The played [firstwatch.play.ts](../game/packages/e2e/proof/firstwatch.play.ts)
  checks focus, language switching, pending work and separate accounts.
  [TrainingReceiver.test.tsx](../game/packages/client/src/school/TrainingReceiver.test.tsx)
  checks keyboard controls.
  [firstWatch.test.ts](../game/packages/client/src/school/firstWatch.test.ts)
  and [watchJournal.test.ts](../game/packages/client/src/school/watchJournal.test.ts)
  check the lesson states and saved record.

## 3. Survey the pocket

- **Mouse** — Compare *Stock* with *Deposits* on the surface. Place the
  Telescope on a free tile. Click *Place* on the Probe pad to order it
  directly. When active, inspect its service pier and open the orbital
  chart. Select home, find *Survey rack*, check the rolling allowance and
  price, select the basic probe and click *Build probe*. Choose *Send
  probe*, click a visible wild planet and read *Review course*. Check fuel
  and arrival time before *Launch*. Open that same planet's report on arrival.
- **Keyboard** — Use the card and tile controls in step 4, then `G` and
  *Galaxy contact index* to select home. Tab through the rack controls.
  In *Choose destination*, select the visible name with the keyboard and
  confirm. `Esc` backs out of the review. Activate *Launch* to commit.
  Re-select the destination in the contact index once the probe is on station.
- **Rule** — GB §§4, 6–7, DG §§5.1, 8.1 and [FLIGHT §§2, 8, 13](FLIGHT.md).
  An active Telescope extends `BASE_SKY_PC` by
  `TELESCOPE_SCOPE_PC_PER_LEVEL` per level. The pad takes no tile.
  `probeBuildCost` and `PROBE.startsPerDay` govern orders. Each new
  probe draws fuel from local stores up to `PROBE.tankU × BUILD_FUEL_FRACTION`.
  First survey requires a hovering probe and a matching
  `INTEL_TIER_DEEP_SIGHT` reading on a live, locally visible planet outside
  the player's holdings.
- **Accept when** — *The telescope* completes on activation. The rack shows
  the new probe hovering and a spent slot. *First survey* remains open
  while the probe waits at home or flies. It completes on reading the
  matching *Deep sight* report, which shows quality, remaining deposits
  and technology DNA. The target stays unclaimed. If no target is visible,
  the receiver suggests local work and keeps the lesson open. *Sector watch*
  becomes *Foreign signal* only on seeing a different owner locally.
  Shared sightings and unclaimed worlds leave that lesson open. No reply is required.
- **Evidence** — The played [graduate.play.ts](../game/packages/e2e/proof/graduate.play.ts)
  checks launch, report and lessons using two accounts. The played
  [survey.play.ts](../game/packages/e2e/proof/survey.play.ts) checks the
  rack's remaining slots and probe selection.
  [Server intel tests](../game/packages/server/test/integration/intel.test.ts)
  check visibility and [shared intel tests](../game/packages/shared/src/intel.test.ts)
  check the report fields. [shipLog.test.ts](../game/packages/client/src/school/shipLog.test.ts)
  explicitly accepts a wild target without a foreign signal. The played
  [soloWorld.play.ts](../game/packages/e2e/proof/soloWorld.play.ts)
  makes this whole flight in an otherwise empty sector.

## 4. Build a Mine and Depot

- **Mouse** — Hover over the Mine card in *Construction cards*, click
  *Place*, choose *Extract ore* and click a free surface tile. The recipe
  selects the deposit. The tile selects where the Mine stands. Follow
  *Active works* and inspect the occupied tile. Place a Depot on another
  tile and compare storage capacity before and after completion.
- **Keyboard** — Focus a card, move with `Left`, `Right`, `Home` or `End`
  and activate *Place*. Choose the recipe, then tab to a *Tile … — build
  mine* button and press `Enter`. `Esc` or *Cancel placement* abandons an
  uncommitted choice. Activate an occupied tile to inspect the site.
- **Rule** — GB §§3, 9, 19 and DG §§3.3–3.3b, 5.1, 6. On this early world,
  [`placeBuilding`](../game/packages/server/src/services/planets.ts) checks
  control, knowledge, governance, recipe, tile and instance limits, then
  charges `BUILDINGS[key].placementCost` and reserves available workers.
  `usesTile`, `maxInstances`, `BUILD_HOURS_BY_LEVEL` and
  `governancePrivileges(...).industrialDuration` govern placement and time.
  An active Depot [adds capacity](../game/packages/server/src/sim/rebase.ts)
  above `BASE_STORAGE_ALLOWANCE_T`.
- **Accept when** — Cancelling leaves the tile free. Committing gives
  *Construction started.* and an occupied tile. The first-steps hint clears.
  The work finishes and the inspector reads *active*. Capacity rises when
  the Depot comes online. At its instance limit the Telescope card explains
  why another cannot be placed.
- **Evidence** — [onboarding.spec.ts](../game/packages/e2e/tests/onboarding.spec.ts)
  checks the hint. [card-hand-fold.spec.ts](../game/packages/e2e/tests/card-hand-fold.spec.ts)
  and [card-hand-regression.spec.ts](../game/packages/e2e/tests/card-hand-regression.spec.ts)
  check the folded hand and Telescope limit. The played
  [surface.play.ts](../game/packages/e2e/proof/surface.play.ts) places sites
  and reopens an occupied tile by keyboard. The played
  [soloWorld.play.ts](../game/packages/e2e/proof/soloWorld.play.ts)
  measures the Depot's capacity before and after activation and places
  later sites with the keyboard alone.

## 5. Research the survival chain

- **Mouse** — Open *Technology DNA*. Select Waterworks and compare *Unlock
  Cost* with *After Unlock* → *Placement cost*. Read any blocking reason.
  Use *Unlock Protocol* there or *Unlock* on the available card. Repeat
  for Farm. Place each separately, choosing water and the food recipe
  that uses silicon.
- **Keyboard** — Tab to *Technology DNA*, activate the node button and read
  its prerequisites and costs. Activate the enabled unlock button. Close
  the graph and use the cards, recipe buttons and free tiles from step 4.
- **Rule** — GB §§11, 18–19, DG §§4.1, 5–6 and [FLIGHT §5](FLIGHT.md).
  `STARTER_INDUSTRY` restores missing starter lines at their base grade.
  [`settleResearch`](../game/packages/server/src/services/planets.ts)
  checks the world's available nodes, `TECH_NODES` prerequisites and
  `effectiveMask`. It applies `discountedUnlockCost` to the node's
  unlock bill. The unlock belongs to this world. Each physical site
  has a separate bill. `RECIPES.water` uses hydrogen and oxygen.
  `RECIPES.food_3` uses carbon, water and silicon.
- **Accept when** — Blocked research can be inspected in the graph even
  when the card is absent from the hand. Unlocking records *Protocol
  Unlocked* and creates no site or flow. The learned card offers *Place*
  when affordable and legal, or shows a placement constraint. Paying for
  placement starts a separate job. The completed sites show the chosen recipes.
- **Evidence** — [starter-industry.test.ts](../game/packages/shared/src/starter-industry.test.ts)
  checks availability. [CardHand.test.tsx](../game/packages/client/src/components/CardHand.test.tsx)
  checks card states. [api.test.ts](../game/packages/server/test/integration/api.test.ts)
  checks separate charges and rejected commands using the Workshop. The
  played [surface.play.ts](../game/packages/e2e/proof/surface.play.ts)
  unlocks and places both survival sites through the hand. The played
  [soloWorld.play.ts](../game/packages/e2e/proof/soloWorld.play.ts)
  buys the Waterworks from the hand and the Farm from the DNA graph.

## 6. Staff a shift

- **Mouse** — Inspect the active Mine. Under *Building settings* →
  *Production tuning*, try a *Workforce* above the available count. Then
  enter a legal whole count different from the saved one. Hover over the
  efficiency curve. Move *Run at* and compare the preview. Keep the line
  running, click *Apply* and reopen the same site.
- **Keyboard** — Activate its tile, edit the number field and focus the
  curve. Use the slider's arrows to change the run setting. Tab to *Apply*
  and press `Enter`. *Learn the curve* in First watch also focuses the graph.
- **Rule** — GB §10, DG §§3.2-v2 e–g, 3.4 and [POP_V2_PLAN BB](POP_V2_PLAN.md).
  Only whole actives can be assigned. Other sites' reservations count
  against a new shift, even during construction. The employment figure
  counts staffed active sites. [`setBuildingSettings`](../game/packages/server/src/services/planets.ts)
  allows a reduction even when assignments already exceed the current
  workforce. The initial allocation aims near the peak when people are
  available. `jobsOptimal` uses `BASE_JOBS`,
  `JOBS_LEVEL_MULT` and `popScale`. Efficiency peaks at `EFFICIENCY_MU`
  times that job count and falls on either side. A staffed industry stops with
  nobody at work. Set the run rate to zero to pause it and keep the team.
  The Autonomous Generic Mine and both sky generators run by themselves.
  No worker can be assigned to them. The conversion releases the original
  mine's crew at delivery. Free adults can shorten the works.
- **Accept when** — An excessive count shows the whole-worker limit and
  disables *Apply*. A legal change shows *Preview*, then *Settings applied.*
  The reopened controls show the saved values. *The crew* completes after
  a changed assignment is confirmed on a fresh surface reading and the
  curve has been read. Moving only the slider cannot earn it.
- **Evidence** — The played [graduate.play.ts](../game/packages/e2e/proof/graduate.play.ts)
  checks the crew lesson. [missionEvidence.test.ts](../game/packages/client/src/school/missionEvidence.test.ts)
  and [shipLog.test.ts](../game/packages/client/src/school/shipLog.test.ts)
  check confirmation. [colony-loop.test.ts](../game/packages/server/test/integration/colony-loop.test.ts)
  checks refusal and permitted reductions. [formulas.test.ts](../game/packages/shared/src/formulas.test.ts)
  covers the curve. The played
  [soloWorld.play.ts](../game/packages/e2e/proof/soloWorld.play.ts)
  reads the over-limit warning and corrects it in place.
  [shifts.test.ts](../game/packages/server/test/integration/shifts.test.ts)
  checks that a small daily loss costs the planet one worker, and not
  one in every building.
  [useSavedDraft.test.ts](../game/packages/client/src/components/useSavedDraft.test.ts)
  checks that an untouched setting follows such a loss while its panel is open.

## 7. Produce and read the balance

- **Mouse** — Close the inspector to compare the Ore stock rate with the
  deposit's *dry on* date. Lower the Mine's run setting, apply, compare
  and restore it. Inspect the Waterworks and Farm in *Planet stats*.
  Add mines for hydrogen, oxygen, carbon and silicon as ore becomes
  available. Throttle the Farm to leave drinking water for residents.
- **Keyboard** — Use `Esc` to leave the inspector. Activate *Planet stats*,
  press `Enter` on a row of *Resources each day* to read its sources and
  uses, read the row of each building under *Industry*, then return
  to the tile buttons and adjust the sliders with the arrows.
- **Rule** — GB §§3, 8–10 and DG §§1, 3.2-v2 f, 3.3–3.4, 6.
  [`computeRates`](../game/packages/shared/src/production.ts) scales
  `BUILDINGS[key].batchesPerDayByLevel` by efficiency, throttle, governance
  and `storageBrake`. Scarce inputs limit actual batches. Storage starts
  slowing work at `STORAGE_BRAKE_START` and stops it at capacity.
  `TRACE_MINING_T_PER_DAY` applies to an absent basic deposit. A depleted
  vein stays dry. The signed stock rate accounts for other uses, including
  what residents consume.
- **Accept when** — With storage room and no other ore spending, ore stock
  rises while the reserve falls. Reducing the run setting reduces the
  positive rate. A sound, running Mine and Farm with positive effective
  batches earn their respective lessons. Water and food must also be
  checked as family totals. A Farm can produce food while the colony
  still draws down its stores.
- **Evidence** — [game-flow.spec.ts](../game/packages/e2e/tests/game-flow.spec.ts)
  checks the ore rate, dry date and throttle response.
  [production.test.ts](../game/packages/server/test/unit/production.test.ts)
  covers limits and trace extraction. The played
  [graduate.play.ts](../game/packages/e2e/proof/graduate.play.ts) checks
  working sites and [surface.play.ts](../game/packages/e2e/proof/surface.play.ts)
  adds the feed mines. The played
  [soloWorld.play.ts](../game/packages/e2e/proof/soloWorld.play.ts)
  reads a positive flow for both families before and after a daily count.

## 8. Survive a population update

- **Mouse** — Open *Planet stats*. A line above the tabs names each supply
  that will run out, the time left and who is lost. In *Resources* compare
  the tonnes and the daily balance of water and of the foods. Under
  *Population* read the line of each people, the needs, then births and
  health, and in *Work* what the adults do. Use *Simulation clock* to
  allow a full game day between readings and compare the age groups.
- **Keyboard** — Tab to the stats button and open it. Read the
  lines above the tabs and what holds each building back in *Industry*. Press `Enter` on a
  row to open that building, close with `Esc`, inspect a
  constrained line and apply a correction before its inputs run out.
- **Rule** — GB §10, DG §§1, 3.2-v2 a–i and [POP_V2_PLAN BA–BC](POP_V2_PLAN.md).
  `weightedHeads`, `RATION_CS` and `POP_NEEDS_PER_1000_PER_DAY` govern
  demand. Meals draw from `FOOD_RESOURCES`. `breathesFromStock` excludes
  ambient air on the temperate starter, though industry uses oxygen.
  Medicine affects illness. It has no death clock. `COLONY_GRACE_DAYS`
  shields against unemployment deaths while rations still burn. Later,
  `UNEMP_TOLERANCE` and `UNEMP_GRACE_DAYS` govern that risk. Births depend
  on active housing through `NATALITY_BY_RESIDENTIAL`.
- **Accept when** — A falling reserve of water or food has its line above the
  tabs, and no line speaks of oxygen. With adequate inputs, adjust the
  crews and recipes until both reserves are positive, neither has a
  negative balance and no line is left. After a daily census the world remains inhabited
  and under the same name and owner, with no active death clock. This is
  a short survival check. Population and optimum staffing can change.
- **Evidence** — The technical [population-stats.spec.ts](../game/packages/e2e/tests/population-stats.spec.ts)
  uses a grant and checks the ledger and projection.
  [population.test.ts](../game/packages/server/test/unit/population.test.ts)
  checks forecast dates, [popv2.test.ts](../game/packages/shared/src/popv2.test.ts)
  the population rules and [colony-loop.test.ts](../game/packages/server/test/integration/colony-loop.test.ts)
  the daily effects, including fatal water loss. The played
  [soloWorld.play.ts](../game/packages/e2e/proof/soloWorld.play.ts)
  observes this stocked, unaided census through *Planet stats*.

## 9. Learn from failure

- **Mouse** — With storage room and enough ore, try to place another
  *Extract ore* Mine on a different free tile. Read the refusal. Once
  it fades, cancel the pending placement and check *Deposits & mining*
  in the Codex. Run the next check with positive reserves, a working Farm
  and a single Waterworks supplying the colony. Note the Waterworks
  setting. Move *Run at* to its minimum and apply.
  Check Water immediately. Continue to step 10 while water remains.
- **Keyboard** — Use the Mine card, recipe and a free tile button.
  Dismiss the pending choice with `Esc`. Open the Codex with `?`, choose
  *Deposits & mining* or *Population* and expand *Exact rule & formula*.
  Return to the Waterworks, press `Home` on its slider, apply and inspect
  the alarm text.
- **Rule** — GB §§3, 9–10, DG §§3.2-v2 i, 3.3, 6 and
  [MANUAL_PLAN §§6, 10.28](MANUAL_PLAN.md). [`validateRecipe`](../game/packages/server/src/services/planets.ts)
  refuses a second extractor on the same deposit before charging for
  placement. A throttle change is a valid order with real consequences.
  [`survivalForecasts`](../game/packages/server/src/sim/population.ts)
  projects depletion from stock and net rate. If the family is empty and
  need exceeds supply, [`popDaily`](../game/packages/server/src/sim/handlers.ts)
  arms a fixed deadline using `CLOCK_DAYS.water` or `CLOCK_DAYS.food`.
  Continued shortage on subsequent days costs lives.
- **Accept when** — The duplicate attempt explains that the deposit
  already has an extractor. The original Mine keeps working and the
  proposed tile stays free, with no placement charge. The stopped
  Waterworks remains on its tile with no output. The water balance turns
  negative and a projected date appears. *Death clock active* is a
  separate state with a recorded deadline. Restore supply while this
  deficit is still a projection.
- **Evidence** — [colony-loop.test.ts](../game/packages/server/test/integration/colony-loop.test.ts)
  checks `deposit_taken`, the untouched bill and the water clock. [codex.spec.ts](../game/packages/e2e/tests/codex.spec.ts)
  opens the relevant chapters. [population.test.ts](../game/packages/server/test/unit/population.test.ts)
  distinguishes a stored deadline from a projection. The played
  [soloWorld.play.ts](../game/packages/e2e/proof/soloWorld.play.ts)
  reads the refusal, finds the bill untouched, opens the chapter, then
  stops the Waterworks until *Death clock active*.

## 10. Recover on the same world

- **Mouse** — Use the free tile for an unworked input if needed. Restore
  the Waterworks setting and check its hydrogen and oxygen. If the panel
  says *Missing:* and the name of a good, restore that input. If storage is full, use stock
  or add capacity. Reduce Farm demand while keeping food supplied. Apply,
  then check both balances. Click *Reconnect to bridge*, open the same
  world and check again. For a wrong build, *Retool* changes a recipe.
  *Demolish* requires a second click to confirm removal.
- **Keyboard** — Activate the occupied tiles, adjust *Workforce* and
  *Run at* with the number field and arrows, then apply. Tab to the
  reconnect link and press `Enter`. Use `P` or `W` to reopen home and
  read *Planet stats*. If a recipe must change, use *Retool* and choose
  a legal recipe. A pending demolition confirmation can be dismissed
  with `Esc`.
- **Rule** — GB §§9–10, 19.3, DG §§1, 3.2-v2 i, k, 6, 12,
  [POP_V2_PLAN BD–BD.1](POP_V2_PLAN.md) and [MANUAL_PLAN §10.4](MANUAL_PLAN.md).
  A projection changes with flow.
  For an armed clock, `popDaily` clears the deadline when the shortage
  resolves. `popClock` rechecks the current alarm, need and supply at
  settlement. Retooling normally interrupts production for
  `RETOOL_HOURS` adjusted by governance. An eligible instant change uses
  `INSTANT_RETOOL_WINDOW_HOURS`. Confirmed demolition refunds
  `DEMOLISH_REFUND_RATIO` of paid investment and keeps the tile occupied
  for `DEMOLISH_HOURS`.
- **Accept when** — Water output resumes. With both stores positive and
  both balances non-negative, the projected deficit disappears. If an
  alarm was already armed, check that it clears at settlement. After
  reconnecting and waiting through the next census, check both amounts
  and balances again. The same player still controls the inhabited world,
  the settings persist and neither alarm is counting down. Previously
  earned First watch observations remain available.
- **Loss boundary** — Once `hasResidents` fails across the combined
  cohorts, [extinction](../game/packages/server/src/sim/extinction.ts)
  removes ownership, kills installed governors and leaves the sites
  unstaffed. Stocks, deposits, buildings and learned technology remain.
  On a refused surface read the player sees *This world does not answer
  to you.* A fresh list drops the holding. A new settlement requires
  its own expedition, colonizer, settlers and stores under
  [FLIGHT §§1–3](FLIGHT.md), `COLONY_MIN_SETTLERS` and `COLONY_SEED_STOCK`.
  Losing the last world is outside this recovery check.
- **Evidence** — The played [surface.play.ts](../game/packages/e2e/proof/surface.play.ts)
  checks saved settings after reconnect and separately retools, cancels
  a demolition, confirms it and reuses a vacated parcel.
  [retool.test.ts](../game/packages/server/test/integration/retool.test.ts)
  and [levelup-demolish.test.ts](../game/packages/server/test/integration/levelup-demolish.test.ts)
  check timing and refunds. [hungerAlarm.test.ts](../game/packages/server/test/unit/custody/hungerAlarm.test.ts)
  checks that stale alarms lose authority. [lastResident.test.ts](../game/packages/server/test/integration/lastResident.test.ts)
  and [extinction.test.ts](../game/packages/server/test/integration/extinction.test.ts)
  check ownership loss, inheritance and the first census after a prepared
  resettlement. The played
  [evacuation.play.ts](../game/packages/e2e/proof/evacuation.play.ts)
  shows a prepared colony becoming unclaimed after its last residents
  embark. The played
  [soloWorld.play.ts](../game/packages/e2e/proof/soloWorld.play.ts)
  restores supply with the same controls, sees the alarm lifted, signs in
  again and finds the colony alive after the old deadline.

## Gaps in the current slice

1. **Refused registration.** Only worlds and stars can refuse a newcomer
   (DG §2.2), so no ordinary order prepares this case. The database suite
   checks the refusal, the rollback and the 503 answer. The form message
   has no played check.
2. **Sector watch.** A completely quiet sector leaves this lesson open. The
   solo run checks that it stays open with nobody else in the universe.
3. **Controls.** The solo run plays registration, the first mines and the
   Depot with the mouse, then the launch, DNA unlock, recipes, tiles, shortage
   and rescue with the keyboard. No run covers registration and the first
   placements with the keyboard alone.
4. **Restart after a loss.** Inheritance after a prepared resettlement
   gives no evidence of an unaided restart after losing the only holding.
