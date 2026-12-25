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

### O1.1 Owner direction · consolidated brief of 23 December 2026

This is a full overhaul of the original game. The brief covers the mechanics,
balance, interface, models, props, animation, lighting and sound throughout
ordinary play. Retain the universe and the economic consequences of player
actions. Restore missing paths with an intelligible way in and out. Treat
the cinematic, high-budget 2027 quality target as an art direction subject
to player review. This document records requests, not a completion claim.

* Start from the old OSTG sketches, ships, architectural language and modular
  accessories in `assets/old_artworks`. The archive contains original designs,
  inspirational images and obsolete studies. Interpret the shapes in a common
  industrial style. Verify rights before redistributing any source. Keep
  equipment visible on the actual 3D models. See ASSET_PIPELINE §§10.1–10.3.
* Use detailed, lit three-dimensional geometry and believable scale, colours,
  exposure and materials. Image generation supplies original colour, normal
  and height maps. Register and apply them to the geometry. Show real
  highlights and relief as the camera moves. Avoid a cartoon or low-detail
  handheld look.
* Stage a space opera with the photographic lighting of a live galactic war
  broadcast on a 1990s CRT. Use chromatic fringing, raster, interference,
  bloom and intermittent transmission glitches sparingly. Preserve type
  legibility, a switch to a clean feed and reduced motion.
* Keep the semi-isometric 2.75D play plane. Let the player pan, approach,
  orbit, raise and lower the angle and regain a useful heading. Perspective
  in the inspection bay must not change distances, orders or targeting.
* Keep compact, textured bridge instruments in the game palette. Animate
  phosphor displays, indicator lamps, physical rotary controls, guarded
  aircraft switches, levers and precision hi-fi faders. Model controls in
  3D where useful. Support direct numeric values for fine work. Include
  dialogs, error states, help, focus, selection, high traffic and return
  paths in this treatment. Follow DESIGN_SYSTEM_APP §14.
* Design and verify sound throughout the game. Cover switch actions, fader
  travel, confirmations and refusals as well as inhabited environments,
  machines, spaceflight and combat. Respect stored levels, mute and player
  control. Each building and unit has an ongoing sound identity and
  an order response. Bring nearby machines forward with zoom and let
  distant ones recede, including turning the camera. Vary every element
  by situation to avoid an overloaded mix. Arrange music procedurally
  for construction, trade, war and recovery. Let console lighting follow
  the action with an opt-out. See AUDIO_PLAN §§8–10.
* Give every scene continuous, credible life according to O1.2. Feedback
  must be tied to the simulation. Apply the same standard to old screens
  and new mechanics.
* Work unattended using the repository method. The owner authorizes concurrent
  independent contributions with explicit coordination. How each assistant is
  launched, monitored and given its fair share of both plans is defined once,
  in CLAUDE_PROJECT "Deux agents, deux forfaits". Report both remaining
  percentages to the owner regularly.
  Assign complete production modules, their tests and documentation. Give
  each author an explicit contract, a private working directory and
  exclusive files, and send no credentials. Verify the actual writes,
  review the delivered files, run the checks and promote accepted work.
  Count written contributions when reviewed and incorporated, separately
  from submitted material. Preserve local permissions and any other
  author's files. Keep enough integration time for real play, code review
  and corrections.
  Persist every new owner instruction in this reference or in the linked
  chapter as it arrives, before implementation. Preserve the running
  context through handovers and interruptions. The integrating session
  owns versioned edits, verifies contracts and publishes the designated branch.
  Keep external design exercises independent of private files and credentials.
* Use development profiles only. Test economic balance and accelerated journeys
  with the global dev clock. Exercise every player path from home with mouse
  and keyboard. Keep service history, simulations, fixtures and technical
  tests distinct. Share actual in-game screenshots and motion clips at
  milestones so the owner can steer. Report limitations and unfinished cases.

### O1.2 Life on the surface and in orbit

Waves run over water, break at the coast and change reflected light. Wind
passes through trees in spatially coherent gusts. Trunks stay rooted while
the upper branches flex. Where climate or terrain rules out forest or sea,
use that place's own environmental cues. Keep weather moving in orbit.

Connect developed parcels with visible roads and service spurs. Handle
isolated sites, empty plots, edges and redevelopment. Small civilian
vehicles, only a few pixels at settlement scale, follow those routes.
Local machinery has a distinct working cycle. Show delivery, construction,
extraction and industrial movement where the corresponding activity is
actually present. Give equipment plausible motion, turns, pauses,
running lights, and contact with the ground. Traffic reflects population,
staffing, throughput and jobs. An inactive plant stops working. A dead
world generates no civilian trips. A loaded world must remain readable.

A ship awaiting orders keeps station with slight motion. On departure,
hot metal and a white core precede thrust. Thrust produces a directed
plume and the ship accelerates. Bank into a course, hold cruise, brake
as the ship approaches, leave a hot engine visible on shutdown, then
settle with residual inertia as it cools. Preserve this across polls and
scene changes, including a flight already in progress. Do not copy
thrust onto a docked passenger or parked exhibit. Spare the player
engine flashes caused by UI refresh. Adapt short flights to the time
actually available. Preserve server flight times and physical positions.
Camera tracking, destination, intercepts and payment use the same actual
course. Limit visual motion to the miniature and its display footprint.
The experience of life applies to combat, recovery, production, changes
of watch and moving control surfaces too.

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
before migration, starting local careers, API and worker. Show the factor
only to a development operator. Translate simulated durations to wall time
on player instruments (§O6.34). Use an isolated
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
startup in development only. In play the bridge can offer a table of
durations for an hour, a day and a week and explain human time limits.
The table and its controls never identify a multiplier. Accessibility
and focus return apply equally to this panel.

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

### O6.9 Motion evidence

Under the same camera and zoom, inspect real-time clips from the playable
client. Include a quiet world and a staffed colony, a shoreline, occupied
roads, moving equipment, atmospheric gusts, a building switching off or a
job finishing, and departure through arrival including cooling. Exercise
fresh load, a reconnect in flight and reduced motion. Verify origins
stay attached, drifts remain bounded, hot phases occur in order, and
inactive objects stop. Compare coverage, relative traffic, stable memory,
frames and visibility at both supported desktop sizes. Keep visual
sampling and synthetic time-unit checks separate from the played journey.
The global clock governs decisions and durations. Presentation uses local
seconds for small continuous gestures to prevent a test multiplier from
turning a rotor, light or crowd into a strobe.

### O6.10 Multi-player surface incidents

An isolated local history may advance multiple ordinary careers on the
same clock. Admit new players by normal registration, consume inputs
and time for all construction and travel. Advance past no decision due
for another career. Use a real engagement to produce surviving damage,
document the historical boundary, then sign in through the public entry
page to inspect a hit, price and confirm a repair with mouse and keyboard.
Confirm the condition after reloading the same career. If an attack has
not yet started at the boundary, issue that order on the bridge.
Keep direct SQL changes, including damage fixtures, out of this proof.

### O6.11 Acoustic evidence

Drive the real camera with keyboard and mouse from the public entry.
Capture only the development browser's stereo output. Compare the same
source left and right, centred, near and far, in service or stopped.
Include changes of hull, ground unit and building, accepted and refused
orders, transitions between stations, and a quiet microphone-free
recording of the final output. Review representative clips and quantify
relative channels, peak level, sustained energy and full mute. Keep
the catalogue checks and synthetic mix tests separate from play.

### O6.12 Dynamic music and headroom

Listen through the keyboard and mouse journey from an idle colony to
construction, negotiation, live conflict and resolution. Include an
archive, rapid tab changes and a burst of repeated selections. Check
alternative recordings or variations, uninterrupted playback across
polls, no clipping under load, music and speech switches, tint opt-out,
reduced motion, muted and absent devices. Measure the stereo browser
mix separately from controller, media and signal tests.

### O6.13 Local browser isolation

Reserve loopback ports 5183 and 8082 for the keyboard and mouse career
suite. Use a fresh browser, no server reuse, a dedicated development
database, one worker and no test endpoints. The separate instrumented
browser suite keeps ports 5173 and 8081, one worker and its own output
directory. Its local accounts and fixture commands cannot enter a
career capture. No profile outside development is permitted.

A missing control fails a step in 18 seconds. Explicit waits for a
specific simulation event or receipt keep the longer stated budget.
Exercise registration, crew placement and release, proof of flight,
cargo, anchoring and every affected transaction with the controls in
the current Player Codex. Preserve the economy and authority assertions
when bringing historical tests forward. A diagnostic pass during edits
is not the final campaign on the synchronized tree.

### O6.15 Close neighbours and aftermath

The Kepler Reach return showed the neighbouring planet in front of the
habitat. Reproduce the close pair and its gate with the ordinary chart.
Select both by name and by pointer, try rotation, tilt, zoom and reset,
then follow a berthed ship and inspect the underlying positions. Check
that a destination can still be reviewed and cancelled. Include a small
viewport and reduced motion. Verify the projection and collision rules
over clustered and sparse fields, including off-screen, coincident,
invisible and long-name cases. Verify the appearance of debris and a
derelict after a real engagement, access and disappearance where possible.
Record actual play separately from test fixtures.

### O6.16 Recovery drill

Play the approach to a real derelict and to debris from an ordinary cargo
dump. Track both by name without the test endpoints. Confirm arrival,
the need to remain on station, the fate of the equipment, ownership and
the cargo after reconnection. Repeat through the backup chart where
possible. Verify the starting hauler's unmodified supplies, alarm and
crew loss against the effective clock at ×1 and accelerated speed.
The equipment used by the local histories must have been paid,
manufactured, installed from storage and retrieved through ordinary
commands. No power to erase a crew or write a ship position is needed.

### O6.18 Crew diets and mixed watches · study, principle decided on 2026-12-25 (BACKLOG O2.38)

On 23 December the owner asked which supplies humans, Forged and Vess
should consume aboard ship, both for immersion and for strategy. The
setting in GAME_BIBLE §3 says the Forged never eat. At the time, the rules
(GAME_BOOK §12, DESIGN_GUIDE §4.2) made people cosmetic. This experiment
measures a proposal. It leaves access to every role, rarity, policy,
career and hull intact. No change to a live crew, public rule, settlement
or save follows from running the experiment.

For the first comparison, use the per-person game-day costs below.
These are hypotheses for comparison, in tonnes, before fittings.

| Watch | Water | Oxygen | Food | Other |
|---|---:|---:|---|---|
| Human | 0.010 | 0.0006 | 0.010, any | — |
| Forged | 0.003 coolant | — | — | 0.0025 fuel cells |
| Vess | 0.008 | 0.0003 | 0.008 cultured | — |
| Vess emergency adapter | 0.008 | 0.0003 | 0.010 ordinary | 0.001 silicon |

A Vess normally eats the existing farm culture made with silicon.
Preserve those meals for Vess ahead of human consumption. Compare with
an emergency adapter using ordinary food and silicon. Forged draw from a
dedicated cell reserve, distinct from the drive tank, paid tolls, cargo
and commercial receipts. Consider shore charging and recoverable standby
when empty. A sleeping specialist would cease to confer bonuses. A flight
still needs its minimum active complement. Losing a specialist alone
should not strand a staffed vessel. Test before deciding whether spare
cells can be moved manually between a commercial hold and this reserve.

Show why an all-Forged launch on a fresh world can fail before the first
refinery. Compare nominal, short and long journeys, mixed crews,
one-person hulls, shortages, interactions with trade budgets and the age
of the home industry. Include the first limiting supply per group,
cost in goods and any stranded start. Compare equal reserve mass and
equal days of provisions separately. Do not equate different tonnes to
economic parity. In the proposed bridge, report the first lost function
and the next habitable port before boarding or signing an itinerary.
The owner decided the canon change on 25 December: needs follow the
people, aboard as on a world. BACKLOG O2.38 and O2.39 put it into the
game. Current behavior stays until they ship. Record evidence in
BALANCE_LOG round 17 and keep this calculation off all serving paths.

### O6.19 Mixed colonies · study, principle decided on 2026-12-25 (BACKLOG O2.39)

On 23 December the owner extended the question to the whole population,
including the way different communities work and what they produce.
Track origins over time. A colony inherits the actual passengers sent.
Do not reroll at founding, arrival, conquest or reload. Compare a world
with the same number of workers, but a different migration history.

Retain the age pyramid and weighted rations for biological communities,
ambient oxygen on temperate worlds, all work open to everyone and the
existing optimum staffing requirement per building. Study a longer Vess
maturation period and longer working life together. Test a faster human
reassignment, sustained production by maintained Forged teams and less
waste by experienced Vess teams after steady service. A modifier applies
to members actually employed at a station. Never grant a blanket planet
bonus or make a specialist irreplaceable. The automatic roster should
function without micromanagement. A future staffing panel could expose
three priorities with an estimate of yield and demand before confirmation.

Consider commissioning Forged at an equipped workshop for steel, silicon
and energy, then wear, standby and overhaul. Do not feed a metal chassis
or let an offline unit displace a worker. Charge actual maintenance for
service. Keep idled residents in the census and in transport mass.
Never convert a hull passenger into another people or duplicate a
resident by splitting an age class.

Compare equal population and equal active crews separately. Model a
silicon blockade where production competes for maintenance parts, Vess
meal culture and the fleet's fuel cells. Compare explicit priorities,
the next lost service, output foregone and recovery when imports return.
No direct access to shipped economics. Publish hypotheses separately
from observations in BALANCE_LOG round 18. Do not infer a production
rule from the experiment. The owner decided on 25 December that mixed
populations enter the game with the table of DESIGN_GUIDE §4.2: BACKLOG O2.39.
The work differences and the silicon priorities remain proposals of this study.

### O6.20 Repeatable journeys and clock fixtures

Keep earlier projections and clocks reproducible as the campaign
grows. An unowned world used to prove an actual landing must be a
landable world. Include a separate toxic atmosphere refusal. Compare
two jump durations with an identical departure instant and route
length. Test the prescribed speed multiplier. At very high speed
exercise work steps against the next queued effective timestamp
instead of trying to empty an intentionally repeating shortage
queue on each wall-clock sleep. Prove several retries with the bill
unpaid and one delivery after funding. Preserve tests of ordinary
elapsed time, threshold rounding, stock balances and inventory
identity. Re-run the affected groups at normal and accelerated speed.

Identify worlds by their visible planet group in player journeys
after adding the world index key. Preserve the shortcut, the first
home and the survey destination independently. On a small desktop
make the label fit beside its key, with a matching accessible name.
Recheck at least one landing, the directory in both languages and
the original account-switch path with ordinary controls.

### O6.21 · Nearest non-owned planet

The active deep scanner chooses the closest visible non-owned
planet at the time of activation. A generated neighbour can be
closer to a probe ten parsecs off the intended target. Exercise
the rule on a reproducible pair within the scan radius. Put the
scanner close enough for a strict distance order and check that
the ship's persisted target agrees. Move the ship before the
conversion event. Verify persistence of the tier on the original
body, no incidental grant to the other, and the same floor back
outside local range. Include the matched setup in both development
clock checks and rerun full integration.

### O6.22 · The planet rail

An index, a help page or a new station may appear next to
owned worlds on the bridge. Target the actual group of named
planet buttons in the technical browser suite. Do not identify
a world by discarding a list of translated names of other
stations. Preserve the selected world ordinal, subsequent
navigation, deadlines, inventory checks and requested result
of each scenario. Run in an isolated development universe.
Keep these instrumented fixtures separate from front-door
keyboard and mouse trials.

### O1.33 · Accessible flight instruments

P7. Deliver the common bridge settings and locale foundation.
Keep access settings local to the device and resilient to denied
storage. Retain the existing per-pilot language choice and avoid
an unrelated second preference. Centralize motion policy so the
user can ask for less motion at any time. Use native accessible
inputs, a deliberate tab order, visible focus, announcements for
important changes, appropriate text alternatives and an exit to
the launching control.

Confirm normal and reduced inputs from the opening screen,
switch language while signed in, return to the same destination,
reload and recheck. Verify adjustment without a graphics context,
prevent an accidental order while operating a text field or
dialog, and verify both full and compact target sizes. Use visible
control geometry and pixel comparisons to complement manual
inspection. Keep the local fallback if an optical test cannot be
drawn. Check the existing player journeys which change language.

### O1.35 · Fleet watch

Make the fleet roster useful for a colony with many berths, repeated hull names,
short callsigns, pending work and ships away from home. Search only records
already returned to the signed-in commander. Give exact callsign matches
precedence. Support field queries in English and French and keyboard selection.
Keep visible search results and the active vessel synchronized through
controller updates, including a disappearing vessel. Preserve the command,
crew and inspection links.

Show the current load of food, water and oxygen aboard. Convert the supplies to
a conservative equivalent in game days at the current complement's basic
consumption, labelled as an onboard reserve. Display a separate indication of
whether the stores are being drawn down. A supply from shore does not amount
to a guarantee of safe passage. Do not project one oxygen value for an old
manifest that did not record oxygen. Continue to show that manifest's known
reserves. Use the existing official crew rules, including their exceptions.
The mixed-population balance experiment does not change any save.

For an active leg retain the authoritative arrival and current progress. Show
remaining time on both clocks. Stop extrapolating at the due date. A fitted
accessory or changing shield can have a maintenance pass while the order is
active. Do not add a repair or energy bonus. Use real moving tools in the 3D
viewer. Keep the playing field, hover, depth, camera and inspection marks
readable with normal and reduced motion.

### O1.36 · Handbook finder

Keep the printed manual reachable from the flying bridge. Load its full
chapter bodies only on demand. Provide local bilingual search and a
reading trail. Reuse existing disclosure checks and preserve the route
into first watch. Verify keyboard and mouse on a new account, in French,
at compact size, without 3D and with the private carrier chapter available.
Check no article content, hints, excerpt or history leaks restricted names.
Measure changes to the initial payload and report remaining size warnings.

The index is a separate module of titles, summaries and synonyms in both
languages. The shell loads only the names it needs to open the manual. The
overlay and the chapter bodies arrive in their own chunks when the manual is
first opened. A test ties every index entry to its chapter, so neither can be
added alone. Show the same chapter position on the SVG dial when the
animated mechanical dial cannot acquire a WebGL context. A keyboard
change must move the indicated section in either mode.

### O6.23 · Development suites on a shared workstation

A workstation can already serve something else on ports 8080 and 8081, and
Chromium can live outside the two paths known to the configurations. The
technical suite and the played suite read their API and client ports, and the
browser binary, from the environment. Without these variables they behave as
before. A port must be a whole number from 1024 to 65535 and the API and the
client cannot share one. A browser path must exist. A bad value stops the run
with the name of the variable instead of silently testing another service.
Nothing here can select a database, a clock or a profile outside development.

### O6.24. Reconcile the engineering register

Work through IR-001 to IR-012 in order, applying CLAUDE.md §5 for
each finding separately. Check version, authority, data model, deployed
capabilities in development, reproducible starter data, launch recipes
and coverage claims against the actual tree. Preserve historical notes.
Describe the current W5/W9a adaptation, three probe levels and W8 flight
rules as implemented. Account for all SQL files in the schema guide
without rewriting applied statements. A report produced by a different
game version cannot qualify the current build.

Run the repository header checks on all tracked code. Supply missing
backlog links in code and tests. Keep migration statements and operation
order unchanged. A root unit invocation from game must select only shared,
server and client unit suites. Keep integration and technical Playwright
as explicit, separate commands. Confirm which command used PostgreSQL,
which exercised ordinary controls, and which used technical fixtures.
This pass authorizes neither a staging nor a production launch.

### O4.1. Read a damaged site from the board

IR-013. Two player raids in development (damage_8-1 and damage_9-1)
left the level-two telescope marked Active despite visible flames and
2,250/3,000 integrity. Report physical condition independently of
operating status on the board, during inspection and when locating
a building without WebGL. Use the same authoritative facts on service
piers and land. The marker may describe a fire, a cold scar, abandonment,
repair or work awaiting confirmation. A timer ending locally does not
restore the asset. Retain the old armour until the world confirms
restoration. Base the fire on the incident clock even if local orders
are paused. A hire, work order or loss of population cannot fabricate
an impact. Never infer the contents of another owner's settlement.

Exercise ordinary pointer and keyboard focus in real raids, including
cooling, a paid repair across reconnection, completion, limited motion
and a fallback board. Keep the handheld layout readable. Test edge
times on the simulation clock separately from these played visits.

### O6.25. Reliable local simulation and bounded diagnostics

P1. Protect an ongoing transaction across a stop request. Verify the
consumer against real PostgreSQL and ordinary development signals.
Retain real clock goals and the order in DAT §14. Correct the worker,
backlog and schema wording on serial event processing. Make failures
observable to operators without recording player actions or request
contents. Include the spatial index contract in the regression suite.

Check normal and accelerated delivery, two consumers, an unknown event,
a failed handler, one or more stop requests while idle and while draining,
shutdown during startup and restart. Demonstrate correlation and content
filtering with synthetic markers. A new diagnostic must never alter a
player balance or require a debug route. Run the existing server tests
and browser infrastructure on local development only.

### O6.32. Resume incomplete journeys on the current tree

The lead owns integration, game direction and checkpoint decisions. Review
the separate contributions against the current tree before accepting them.
An isolated draft, a screenshot of a fixture, an automated browser test using
privileged setup or a previous report is not a played sign-off. Use the
home screen, development profiles only, and real keyboard and mouse controls
for each player. Keep SQL assertions and service tests separate. Record the
tested viewport, clock, account roles, handover through a second login and
any visible defects. Keep the existing saves. Checkpoint each independently
verified unit on the session branch and push it.

Prioritize O3.2d and O1.37. Show how an eligible Merchant opens a place,
a visitor discovers it and an unrelated account cannot find it. Trade both
sides, read the fee and the deadlines, resell from a title, book freight,
hire a pilot, collect the parcel and its reward, and reconnect. Record the
actual mix separately for selection, station identification and accepted
operations. Check keyboard focus, a narrow display and the reduced-motion
setting. Continue O3.4 and O3.2e against the actual conservation rules.

Track the other interrupted journeys, particularly O6.30 (hunger relief,
staffing after counts and editing a shift across a count), O2.24, O2.25–31,
O3.3, O1.38–39 and O4. Preserve their earlier specifications and extend
them before changing a rule. The current development qualification suite
covers O6.31. Do not start a hosted verification or change branches.

### O1.40. A consistent language on the bridge

Owner feedback, 24 December. A player looking at the Exchange could not
tell what the four numbered keys meant. The player also found a mixture of
English and French across stations and asked which language dominates the
project, including file names, classes, tables and columns. Check the
running interface and technical identifiers separately. State the scope of
any counts and preserve saved games. The project already uses English by
default. Keep stable technical names in English for new objects. Do not
treat the names of people, worlds or player messages as interface text.
Record unfinished translation work explicitly.

### O6.33. Identify the census taken by the test

The pool conservation scenario must compare two fresh observations
made by its own worker, even if a different suite recorded observations
in the future or at the same instant. Check the actual insertion, then
the movement between stock and the two pool reserves. Retain the
conservation and minimum reserve assertions. Reproduce with a newer
unrelated snapshot still present. No purge of that history and no
change to the public rule for the most recent census. Verify this scenario
and the entire development integration command in sequence.

A conservation probe in the Exchange integration suite may run under
a test clock set to the contractual expiry. It must not publish that
future observation for the benefit of the next suite. Use the actual
census implementation and discard just that probe's writes in the same
transaction. Test the order options, then recruitment, then liquidity.
Keep the last-price and current-time rules intact.

### O1.41. Read an unsuccessful order

Keep the reason for an unsuccessful order in the language of the
bridge, including a reason returned after a fresh stock or access check.
The captain needs the same information for correcting the order in both
languages. Cover orders on the ground, flight, technologies, the port,
diplomacy, equipment and combat. Reuse the dedicated handling of the
Galactic Exchange. Retain the English default and the language chosen by
each captain. No change to a transaction, saved data or public identity.

### O6.34. Player time and the development clock

Owner clarification of 24 December 2026 supersedes O6.2–3 and prior assumptions of parity at launch. The fixed production value is 4, one game day in six real hours (O6.54). No deployment decision follows from a development default or a test. Keep one server conversion for all simulation rates, deadlines and worker events. Only the local development launcher exposes and accepts a rate at startup with the corresponding isolated career. Never offer an in-game command to retime an existing universe.

For players, express each simulated wait as a game duration and its real equivalent. Keep both meanings explicit at parity. Do not display or discuss the rate, acceleration or its setting in any language, including captions, status lines, accessibility text and the manual. Keep human deadlines in real time only. Preserve unrelated ratios such as cargo, prices, zoom and replay controls. Test with keyboard and mouse at parity and accelerated settings on development careers, including the bridge, the terminal, the trading port and combat. Verify focus, translations, narrow windows and the absence of the control and factor in the player UI. Development-only diagnostics stay outside the player interface.

### O4.2. Two formations and a tactical stage

Use COMBAT §11 to compare the owner's fleet engagement proposal with the actual simultaneous solver and standing orders. Provide a development-only visual study operable by keyboard and mouse with explicit illustrative data, in both languages. Present each side, a readable local terrain, the selected unit and a sequence of real calculated shots. Demonstrate a present captain and the same encounter left to standing orders. Never issue an order to a live account from this preview. A visual replay stays separate from the server timeline. Report what is in play today, what has been demonstrated and what remains a design choice.

### O4.3. Accepted fleet command

On 24 December the owner approved the tactical action proposal with simultaneous opposing volleys and one firing hull per camp per round. Keep per-vessel doctrine, live orders and alternate objectives. Crew occupations matter. Add ship and subsystem choices including propulsion, armament, instruments and the hold, protection and interception, split fire, paid repairs in flight and new real fittings. See COMBAT §12 for decisions and tuning. Keep the two formation displays, the live miniature scene, causal playback and contact secrecy. Compare the study to actual development careers operated with keyboard and mouse.

### O4.4. Watching multiple fights

The owner requests watching all of their simultaneous battles, including a fleet against planet-based defenders. Extend the tactical field of O4.3 with a compact private switcher, a ground reading and keyboard access. Include out-of-view timers and direct return to the selected formation. The server continues independently of which screen is displayed. The fleet command requirement is recorded separately in FLEET_INSTRUCTIONS §9.

### O2.32. Command by fleet

The owner confirms permanent formations and the air-ground turn proposal of O4.4. Add signed group dispatch and the option to send reinforcements to a known ongoing battle. Both formations fight together on timely arrival. Implement the access and timing rules of FLIGHT §23 and COMBAT §14. Keep a direct single-unit route. Check alternatives for a late arrival, captain transfer, loss of a leader, split formations, contested orbit and a survivor with no fuel to return.

### O4.5. Vengeance

The owner requests a right of pursuit on a witnessed hostile fleet, especially after arriving too late to rescue one of the owner's fleets. Remember hostilities beyond detection without disclosing unseen vessels. Display the hostile marker again when spotted and let the captain send a fleet in pursuit. Include the small radar of mobile formations. Keep hostility memory distinct from current knowledge and pursuit from ordinary reinforcement.

### O1.42. See the work at a facility

Make inspection part of the existing planet journey. From an owned building's portrait open the location as a real-time rendered close view. Preserve selection and any unsaved settings on return. Keep the wide map economical. Use the same architecture as the colony, its current kind, recipe, grade, climate and condition. Show the purpose of the facility in motion. Include the small functional elements that make scale legible. Place a work area alongside the building or present a clearly named close view of the mechanism. The view is an observation of the working site and must never manufacture stock or maintenance progress.

Visual reference is the owner's archival work in assets/old_artworks, in particular 01_Jeu/05_Batiments. Preserve lit gables, off-centre pods, painted industrial hardware, walkways and inhabitation. Use realistic materials, dimensional moving parts and controlled lighting appropriate for the space-opera image. Retain the phosphor instruments and optional CRT presentation.

### O1.43. Industrial finishes at close range

Bring the service yard and surrounding terrain up to inspection distance. Keep the emissive windows, local material palettes and painted markings of machinery. Supply real surface relief to the larger walls as well. Smooth switching between the two optics and concentrate contrast on the current subject. Hot and toxic shores need local silhouettes, appropriate physical surfaces and restrained colours at close range, with a matching language at map scale. Preserve coordinates, selection and climate-specific placement. A close inspection must not create another resource or lore claim.

### O1.44. The camera must survive a change of shift

A stopped shift, an unpaid site, a new product or new damage may change the live appearance while the monitor remains open. Isolate the outgoing camera from its replacement. A frozen display must be steady from the time its controls become available. Provide a short development exercise for changing a demonstrator's load while watching it. The exercise only affects the demonstration.

### O6.37 · Keep the next construction spine under the pointer

Reproduce the second card after placing an installation on an overflowing rack. On a compact and a regular bridge, open a card from its visible 64 px edge by pointer, move by keyboard, return to another edge, then execute the intended action. Retain the actual filtering, order, overlap and placement controls. A script that has revealed an edge must verify the pointer still covers the intended face and press there without a second automatic horizontal centring or a synthetic click. Never click through an intervening card. Check the actual outcome and rerun the technical shipyard, first mine, hand and offline construction journeys. Keep separately the keyboard and pointer only run on a newly registered colony.

### O6.38 · Fresh decisions and the second login

Check the five paths submitted for O6.32 against the integrated game, using the public home page, isolated development worlds, real keyboard and mouse controls and no access to the application internals. Run small with reduced motion and regular. Record each failure against its actual point of interruption. Retain the trade and policy checks even when the current UI moves them. All database checks and browser regression scripts using setup endpoints remain separate.

1. Compare starting roles by keyboard, exercise registration and login errors, keep the same sovereign, government, home, picture choice and market channel after a return. A Scientist cannot open a trading place.
2. Follow the first watch with the keyboard. Cancel placement and then build a telescope. A lens alone does not confer an observation. Verify the lesson, placement and guidance on return.
3. Examine both supply alarms and a rejected workforce. Change the water assignment without hiding a continuing food drain. Compare the saved shift, reserve policy and balance after login.
4. Load ore, encounter the cargo, protection and flight limits, travel and jettison part of the hold. Confirm remaining cargo and a surviving declining debris field after another login.
5. Attempt to programme an unstaffed ship, staff the seat and keep the ship at home. Confirm the saved evasion policy through storage, restoration and a second login.

## O6.41 · Reproducible player input

Player journeys use ordinary keyboard and mouse actions in the visible application. Move the two destination selections in the change-of-course journey through the native contact picker, with a pointer and a keyboard. Cover a cancelled order, the return after launch and the second language. Add a development check over the proof scripts and their helper modules for direct browser shortcuts such as setting a select or input value, dispatching an event, opening an API, injecting a script or preparing application storage. Keep technical integration tests and their fixtures separate. Read-only inspection of visible geometry, focus and screenshots remains legitimate. A tap of the finger counts as a click on the phone view: both reach only a control that is visible and uncovered. A clean static check is supporting evidence and cannot substitute for playing a journey.

In a held image of a live planetary engagement keep the two screen captures, check the reported turn and require equality between captures within that turn. Distinguish an advancing battle from a visual fault in the evidence. Never freeze an opponent or a scheduled action by asking the display for a still picture.

## O6.42 · The whole colony and the last governor

The one remaining resident keeps a world. The development rehearsal of abandonment has to wait for a real census with fewer than one residual inhabitant after boarding whole age groups. Never round up a class or move the in-game threshold to fit the rehearsal. Use the existing Draxath industrial opening and publish its day and cohorts. In the played journey compare the visible cabin count with the detailed confirmation, keep the world with one passenger removed, cancel at the last seat, reconnect and verify the irreversible order, then inspect the released planet. For an appointment, try real recruitment under ordinary eligibility, keep unsuccessful draws and check the new office after reconnecting.
