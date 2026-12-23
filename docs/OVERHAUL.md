# Across The Galaxies · execution and acceptance

Owner directive of 2026-12-23. Preserve the existing persistent universe,
the Silence, scarcity, physical goods and real-time clocks. The new mandate
changes the presentation to full 3D. A parsec remains the same distance and
neither depth nor a camera move grants intel. The game has no turn button,
cash balance, scripted win or sandbox override in the player interface.

## O1. Universe

1. Establish a visual baseline from the home screen. Retain the single
   server-authoritative game. Render planets with relief, atmospheric limb,
   rotation and climate identity, stars with photosphere and corona, wrecks,
   ships, flight paths and hazards with correct selection. Keep the range and
   telescope information legible. Preserve camera context across polls.
2. Replace the colony sprite board with an orthographic three.js diorama.
   The initial projection maps a square to a 148 × 74 diamond with its
   original centre and row order. Orbit, zoom and reset keep tile controls
   and timers on the projected centres. Clicking, tabbing and pressing Enter
   select the same tile. Construction, upgrades and removal remain real orders.
3. Use a catalogue of original multipart models. Cover each building and
   tier, climate, hull, unit and fitted module family. Reuse models for
   inventory and card illustrations. Include useful industrial motions,
   clear status lighting, contact shadows, atmospheric depth, terrain
   detail, emissive sources and an explicit reduced-motion path. The
   opened hull must reflect its actual equipment.
4. Give the Sovereign an identifiable entry screen, consistent cockpit,
   accessible fleet navigation, chart and colony controls, contextual
   guidance, clear refusals, empty states and readable inventory. Surfaces
   share palette and iconography. Existing resource, outfit, research and
   management actions remain reachable.

## O2–O5. Mechanics

Work in dependency order, one coherent slice at a time. Reconcile P0–P7
with actual code and the owner's later W/R decisions. Persist numerical
choices and schema changes before implementation. Retain the backlog entries
for every residual. Starter provenance and ownership restrictions precede
trade and conquest. Resolve ally access before allied operations. Resolve
engagements and ground defense before occupation. Develop optional integrations
only against local/test boundaries. Real account, financial and externally
settled effects are outside the development proof.

## O6. Proof

* Dedicated component or rule tests and real development database tests
  including direct refusals for every new authority boundary.
* Run the game from the home screen in Playwright. Log in or awaken, navigate
  with mouse and keyboard only, use visible controls, and check visible
  results. No injected state, API calls, test grants, DOM events or deep
  links in this proof. Technical test fixtures exercise separate invariants.
* Inspect real JPEGs and motion recordings from the game at desktop and the
  supported 1280 × 800 floor. Include failed input, long names, reduced motion,
  keyboard focus, motion, persistence across refresh and modal access.
* Track gaps, tuning, and proof results as work advances. Reconcile the
  inconsistency register, sync the designated branch and rerun hooks, unit,
  type, build, integration and browser campaigns before declaring completion.

### O6.1 Local career demonstrations

Keep the three documented home accounts available as before. In a separate
fresh localhost development database per career, run normal registrations
and ordinary player commands and settle elapsed events to prepare longer
histories. No account data carries over between these databases. Require a
loopback development URL and the dedicated `atg_dev_proof_` prefix for the
history builder. Use fictional addresses ending in `@atg.local`. Include
the career, roster and elapsed time with each proof. Distinguish the
preparation from what the player demonstrated on screen.

Use a separate Playwright project in game/packages/e2e/proof, with its own
config, **test endpoints disabled**, and one worker. Start at the root and
use only visible interactions. Preserve video and diagnostic frames. Do
not populate hidden data in the browser, replay requests, inject script,
advance clocks, jump screens, or use shortcuts intended only for testing.
The original suite with development fixtures remains a separate regression
suite. Cover the normal career, refusal cases, recovery and advanced
situations, plus reduced motion and keyboard access. Always describe any
gap between the two kinds of evidence.

### O6.2 Global development clock and balance

The owner requests accelerated local testing and balance checks. Preserve
DG §1 and DAT §2.7. Use TIME_SCALE once for the whole deployment. Set it
before migration, starting local careers, API and worker. Show the speed
and translate simulated durations to wall time on screen. Use an isolated
development database per speed to keep old events and continuous stocks
on the same scale. The development launcher should accept an explicit
positive factor from the shell and report the active scale. Do not expose
clock overrides or test grants as player commands.

Scale all simulation time, including probe quotas (a rolling game day),
travel, mortal risks, supplies, manufacturing, markets, diplomacy effects,
combat and deadlines. Keep personal sessions, human communications,
account protections and anti-abuse limits measured in real time per DG §1.
For age-gated play in isolated development use service-driven historical
registration (§O6.1), never a client age override.

Reproduce the existing balance anchors and compare economic progression
at 1× and accelerated speed. Check that the same scheduled decisions give
equivalent times and balances under scaling. Measure early bottlenecks
across a range of ordinary worlds. Exercise the free expedition, sustainable
staffing, trace mining, vacancies, food and water, full holds, shortages,
neglected colonies, shipping and combat with weak and strong loadouts.
Record seed, time base, preparation, result and tuning rationale. Include
actual played evidence from the accelerated server. Keep regression
simulations and played evidence distinct.

### O6.3 Reproducible local labs

The launcher exports a validated, finite, positive TIME_SCALE and a
positive integer TICK_MS before any game process starts. Reuse an isolated
development database per distinct speed by default. Keep the legacy atg
database available by explicitly selecting its local URL. Never delete
the Docker volume to switch speeds. Stop only the launcher’s children.
Use a separate fresh database for experiments. Keep the worker cadence,
game-second multiplier and physical meaning of a game day legible on
startup. In play, a multiplier in the command ribbon opens the conversion
for an hour, day and week, with a reminder about human time limits.
Accessibility and focus return apply equally to this panel.

Distinguish two tests of the first voyage.

* A fresh account faces the original age gate even at high speed. Measure
  the exact time to each milestone, including a refusal when a pilot
  cannot be recruited.
* Separately, prepare a returning player's account registered before the
  opening of the sector. The fictional account has already waited the
  ordinary pod minimum when its world spawns. The creation of its world,
  crew, grants, stocks and local gameplay clocks all occur at the
  beginning of observation. This is separate history, never an age
  parameter accepted from a player or a change to the pod service.
  Use only this named local case on an empty loopback proof database,
  with the server test endpoints disabled. Verify that accelerated
  campaigns can buy recruits through the real shop at the real price.

For each voyage reserve enough travellers for the maximum ordinary
accident risk rounded up. The minimum refers to survivors. Estimate a
margin on screen and let the commander change it. Include a technical
test where exactly the minimum departs and the ship needs relief when
it arrives short. Record any replenishment or further choices separately.

### O6.4 Opening strategy comparison

Keep the original single freighter trip and the two account histories
as a control. Compare on matched seeds and speeds. Distinguish the share
of the cohort that traded before day eight from elapsed time among the
successful trips. Include the return range. For a second colony measure
the date of effective ownership, the dates of the workshop steps, vessel,
recruitment, refill and embarkation. Track the three fuels, oxygen and
hydrogen at least at each decision. Keep unpayable bills visible. Compare
refilling before recruitment and paying for recruits only out of surplus
against the original spending order. Test an early smelter, a second line
where staffing and tiles permit, and trace production if required. Respect
the existing prices, deadlines and workforce until evidence calls for
a tuning change. Record the measured limits in the balance log.

### O6.5 Clock boundaries

- Use simulation days for both the rate and divisor of a depletion
  deadline, including population losses at sea. Apply clock scale once
  to exponential junk decay everywhere, including merges, sensor contact,
  damage and recovery. Preserve the real anti-abuse limits of §O6.2.
- A continuous edge becomes due on the first whole millisecond that
  covers its duration. At stellar exhaustion the explosion has priority
  over an extractor becoming full or being stopped. A delayed worker
  must not let a vessel escape after the trigger, or cancel the nova.
  Commands before the edge can still change or cancel extraction.
  The same precision applies to completed refuelling and departure.
- Installation on birth and the population alarm of each factory ship
  refer to the identifier returned by its insertion. Concurrent and
  catch-up births may have identical names and timestamps.
- Exercise the same decisions at 1× and 3600×. Include a closed world,
  a travelling population, debris, pending transfers, simultaneous births,
  a delayed worker and a ship that crosses the star's depletion instant.

### O6.6 Trade and deep industry

Use two new Sovereigns on a migrated, otherwise empty local development
universe. Operate both from their home pages. Include politics selection,
a telescope, publication with a stock floor, payment in ore, a refused
cargo destination, direct delivery to tanks from both chart and market,
a cancelled review, reconnection, return and both parties' balances.
Follow the selected hull on the chart. A manual pan releases the camera
until the track key or a fresh command. Verify this during a real survey.

For an advanced yard use the isolation and historical commands of O6.1.
Choose a public development seed with the technologies on offer. Schedule
paid works, shift workers between actual recipes, respect capacity and
produce heavy steel from local mining, including traces. Account for
consumption and all colonization costs. Distinguish the elapsed industrial
history, any older account registration and all remaining on-screen
commands. Exercise yard commissioning, passage, destination selection,
tolls and admission with visible controls. Keep the preparation independent
of both the ordinary demo seed and the technical test API.

### O6.7 Machining and combat losses

An industrial L3, as defined in W7, enables twenty equal instalments.
An order paid on a planet uses that planet's climate crystal under DG §5.
Record real resource keys when scheduling a new order. Convert any older
generic crystal key on the next step. Combine duplicate requirements,
charge each instalment atomically and add only the actual payment to the
building investment. Keep the payer and committed colour stable. The
order timestamp is its command time. Use the same deterministic order
for the queue shown on screen and the worker. Any duration shown before
completion is conditional on queue position and resources.

Distinguish the required host from a machining line. If a separate L3
line is destroyed or demolished, retain the work and its payments.
Reassign to an eligible active line or suspend until one is available.
No further debits, ghost completions or lost building sites. An owner
can still dismantle a suspended site. If the actual shipyard, workbench
or target is lost, cancel its own builds, including any pending delivery.
A production order placed after this change remembers the original yard.
While upgrading or retooling it still exists. Do not infer a specific
yard for legacy orders. Use actual paid mass, including partial work,
for building debris. Retain the documented fallback for legacy buildings
without an investment record. Exercise the missing component, payment
resumption, interruption, recovery and idempotent final delivery in the
development database and the W7 controls in a played career.

### O6.8 · Flying stores

Use the same earned industrial career as the gate test or stop at the
earlier point where the first Combat L bill is funded. Preserve the local
age contract and play through construction in the browser. Account for
the original allocation of a quarter of the population and actual starter
oxygen, water and food. At the end of the tour compare the holds,
store, guests and workshop. For changes in reserves observed in flight,
allow for actual elapsed game time and at most one public polling interval
of uncertainty. Record the observed cost and delivery separately.
