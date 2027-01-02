<!-- @spec docs/BACKLOG.md#O1-70 | docs/GAME_BOOK.md §14 | docs/DAT.md §14.167 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.168 | docs/MANUAL_PLAN.md §10.147 -->
<!-- @spec docs/BACKLOG.md#O3-9 | docs/EXCHANGE.md §§11.4, 11.7, 12 | docs/DESIGN_GUIDE.md §3.5 | docs/DAT.md §14.162 | docs/MANUAL_PLAN.md §10.142 -->
<!-- @spec docs/BACKLOG.md#O2-47 | docs/FLIGHT.md §29 | docs/DAT.md §14.163 | docs/SCHEMA.md §153 | docs/DESIGN_SYSTEM_APP.md §14.165 | docs/MANUAL_PLAN.md §10.143 -->
<!-- @spec docs/BACKLOG.md#O5-29 | docs/DESIGN_GUIDE.md §6.0 | docs/DAT.md §14.164 -->
<!-- @spec docs/BACKLOG.md#O2-53 | docs/DAT.md §14.160 | docs/DESIGN_SYSTEM_APP.md §14.151 | docs/MANUAL_PLAN.md §10.141 -->
<!-- @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.96 -->
<!-- @spec docs/BACKLOG.md#O2-54 | docs/DESIGN_GUIDE.md §§4.2, 4.4, 6.0 | docs/DAT.md §14.159 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.146, 14.163 | docs/MANUAL_PLAN.md §10.140 -->
<!-- @spec docs/BACKLOG.md#O1-103 | docs/GAME_BOOK.md §4 | docs/DAT.md §14.156 | docs/MANUAL_PLAN.md §10.137 -->
<!-- @spec docs/BACKLOG.md#O3-13 | docs/EXCHANGE.md §§11.5, 12 | docs/DAT.md §14.158 | docs/MANUAL_PLAN.md §10.139 -->
<!-- @spec docs/BACKLOG.md#O2-51 | docs/GAME_BOOK.md §12 -->
# OWNER DIRECTIVES

Requests, rules, feedback and accepted proposals of the project owner, newest
last. Written before any action (CLAUDE_PROJECT.md, « Persister d’abord, agir
ensuite »). Each entry says what was asked, where it is specified and whether it
is in the game. Between two entries on one subject, the most recent one wins.

## 2026-12-31

### 11 h 05 — Resume development

Verbatim: « server is back up, resume development »

The pause of 2026-12-30, 10 h 45, is lifted. New missions may start again.

### 11 h 15 — Two answers: cargo that survives a battle, and buying people

Asked: an ambush never pays its fuel today; keep it so, or change it. Answer:
« Some cargo survives (Recommended) ». The accepted proposal: after every
battle, a share of the cargo of a destroyed ship floats in space for whoever
collects it first. Ambush and piracy become a real temptation, escorts matter
and battles leave something to fight over. A balance round comes first, because
piracy once earned 14 times what hauling did (Round 1). Specified: COMBAT §32,
BACKLOG O4.27.

Asked: build the purchase of people for a dead world. Answer: « Yes, build it
(Recommended) ». The accepted proposal: about 200 people, mostly adults, with a
few days of supplies, paid in any goods, dearer than keeping people alive. The
ship lands on the captain's world. Fewer people for less, never free. Any world
the captain owns, once per captain every 24 real hours. A balance round fixes
the price first. Specified: EXCHANGE §14, BACKLOG O3.18.

### 12 h 15 — Interiors that match their building, and construction sites to visit

Verbatim: « Some of the interiors do not exactly match what you would expecting
from the building, exemple: the télescope, the interiors are like a warehouse
with a small télescope inside which is absurde..make a visual review of all
built interiors for absurd interiors, pay attention to this requirement for the
missing one and... I would like to visit the chantiers while the building is
being constructed (think of it like the "interiors" during the three in
completes steps. »

- An interior is the inside of that building, not a hall that contains a small
  copy of it. Review every built interior by eye, redo the absurd ones and apply
  the rule to the missing ones. INTERIORS rule 9, BACKLOG O1.122. To do.
- A building under construction can be visited during its three unfinished
  stages: grounds, structure, semi-finished. BACKLOG O1.123. To do.

### 12 h 22 — Artwork first, then the interiors built from it

Verbatim: « I think the best way is to ask codex to create an artwork for each
building and step (save it, or will be used in the artwork menu we will work
later) then build it based in the artworks »

- Codex draws the inside of each of the 32 buildings, finished and at each of its
  three construction stages: 128 pictures. Each room and each site is then built
  from its picture. The masters are kept. BACKLOG O1.124. To do.
- A menu that shows the artwork comes later, to be worked out with the owner.
  BACKLOG O1.125. No code yet.

### 12 h 24 — The building options keep their place and their markers inside

Verbatim: « the building must have the emplacement for the building options like
they do now with markers like they do now (except during the constructions). »

Every redone or new interior has a real place for each option of its building
(crew, recipe, stock, accessories, slots, level and the others of its panel),
with the marker that opens it, as in the rooms of today. A construction site has
none. The artworks leave room for these places. DESIGN_SYSTEM_APP §§14.237 and
14.238, BACKLOG O1.122, O1.123, O1.124. To do.

### 12 h 28 — Artwork for the existing interiors too, and an inventory for every task

Verbatim: « And you can retrofit artworks on the existing building because some
will requires redesigns. Yes, keep them animated with machinery, stores, actual
content, workers, ... just like now but better overall. »

- The interiors already in the game get their artwork as well, the matching ones
  included, and are redesigned from it when it is better. They stay alive as
  today: machinery, stores, real content, workers. BACKLOG O1.122, O1.124. To do.

Verbatim: « As a general requirement and for every task from now on and for every
pending backlog you will also maintain an inventory done right after you wrote
the task and its specs. If you reprends one tasks, your first action is to
actualise its inventory. I am adding this because too many time you stopped on
changes which were only partially applied. »

- Rule in CLAUDE_PROJECT.md. One inventory for each open unit in `docs/inventory/`.
  Those of the units already open are written by BACKLOG O6.97.

### 14 h 45 — The desktop version on a phone

Verbatim: « My mobile browser is asking for the desktop version but it is still
served the mobile UI. »

Expected: a phone that asks for the desktop version gets the layout of a
computer. Measured in a simulated browser the same day: the game asks for a
width of 1280 px on a phone. In desktop mode the browser takes its own width,
about 980 px, and the narrow layouts take over: menu reduced to icons, screen
name gone. Unit O1.126, DAT §14.228, DESIGN_SYSTEM_APP §14.239.

## 2026-07-11

Recorded in the journal, "Settled" and brainstorm entries of the day. The
journal does not say who worded each point. They are kept as decisions taken
with the owner.

- **Authority.** The game never runs on a chain. One database is the only source of truth and the server decides. Specified: GAME_BOOK §1, DAT §1. In the game.
- **Chain as an optional export.** An asset is frozen in the game when it is exported and credited back when it returns. Specified: GAME_BOOK §16. A local registry stands in, no real chain is connected.
- **One persistent universe.** No rooms, no shards, no reset. Older visions (several universes, two tokens, entry by crypto) are dropped. Specified: GAME_BOOK §2. In the game.
- **Isolation by distance.** New players start in an empty pocket and meet others as their view and routes grow. No special starter zone. Specified: GAME_BOOK §19, DESIGN_GUIDE §2.2. In the game.
- **No invented currency.** Prices are in goods and the seller chooses which. Fuel is accepted everywhere (2026-12-25). Specified: GAME_BOOK §13. In the game for goods.
- **Planets are the only thing sold for real money.** 2.99 € for one, 9.99 € for five. The first planet is always kept. Specified: DESIGN_GUIDE §16, OPTIONAL_SERVICES §5. Simulated in development, no real payment.
- **Personal ship.** It carries the player's identity, can stand in for a governor and shows a government before it is chosen. It cannot be destroyed. Specified: GAME_BOOK §21. In the game.
- **Climate and fuel.** The climate decides which advanced resources exist. Basic materials can always be mined. Fuel comes from stars, never from a climate. Specified: GAME_BOOK §§3, 8, 22. In the game.
- **Remote management.** Every owned world is managed from anywhere. The personal ship helps when parked and is never required. Specified: GAME_BOOK §13. In the game.
- **Characters.** Human, robot or humanoid alien. He, she or androgynous. Specified: GAME_BOOK §12, GAME_BIBLE §3. Peoples and gender in the game, a picture for each face still to be made: BACKLOG O1.68.
- **Two careers for a pilot.** A pilot serves aboard or governs. Aboard, a civil pilot lowers the accidents of settlers. As a governor, landing and leaving are safer for everyone. Specified: GAME_BOOK §12. In the game.
- **Settlers are real people.** A colony needs residents moved from an owned world by a Civil transport, at a risk that a pilot lowers. Specified: GAME_BOOK §19, DESIGN_GUIDE §12. In the game.
- **Stars, black holes and junk.** Stars hold finite fuel and explode at the end, without a known stock. Debris in space damages hulls and can be recovered. Specified: GAME_BOOK §22, with the debris rule of 2026-12-28 (O4.26). In the game, with a flare before the end added by an agent.
- **Gates.** A gate is a paid shortcut, free flight always stays possible. Its price is shared when two owners hold the ends. Whoever cannot pay the toll does not pass. When the destination dies, the exit stays at a fixed point in the void. Specified: GAME_BOOK §6. In the game, proof: BACKLOG O2.24.
- **Two ways to be lost.** Without fuel a ship is stranded and still owned. Without provisions its crew dies and anyone can salvage it. Specified: GAME_BOOK §§6, 7. In the game.
- **Hovering.** Over an owned world a ship lives on its stock, elsewhere on its own. It can trade by itself to refill. Specified: GAME_BOOK §7. In the game.
- **Governors.** None, one or three by size of world. Permanent, shown in a preview before the choice. Together they may only do what all of them allow. Specified: GAME_BOOK §11. In the game.
- **Telescopes.** They give the scope, the reading of an incoming ship and part of the defence. Contact needs an answer from the other side. Specified: GAME_BOOK §§4, 5. In the game.
- **Efficiency.** A curve per activity and per resource, never at its best when overcrowded, always shown with the present position. Specified: GAME_BOOK §10. In the game.
- **Instructions.** Everything can be ordered by hand. Automation is optional and defensive conditions add up. Specified: GAME_BOOK §15. In the game.
- **Automatic interception.** A course that crosses the radius of an attack ship starts a battle. Combat is computed, without chance. Specified: GAME_BOOK §20. In the game.
- **Technology.** Each world draws a partial tree. Knowledge is permanent, production needs the live industry. Every building takes one plot. The means to look and leave are never masked, and every first world can pay for them. Specified: GAME_BOOK §§18, 19. In the game.
- **Deposits and derived goods.** Deposits are finite. Basic goods and refined goods are fungible, derived items are counted one by one. Specified: GAME_BOOK §§8, 24. In the game.
- **Exchange without money.** Pools for fungible goods, fixed price or sealed auction for the rest. Specified: GAME_BOOK §13. In the game.
- **Recruitment.** Characters come from pods, which contain characters only. They share the fate of their host. Specified: GAME_BOOK §12. In the game. An agent made governors pass to the winner of a conquest: answer awaited, see DESIGN_STATE.
- **Nine hulls.** Combat, cargo and civil in three sizes. Harvest is an accessory, not a kind of ship. Only combat hulls are armed. Specified: GAME_BOOK §14. In the game.
- **Artificial worlds.** Built anywhere in space at a very high cost, without deposits, moving slowly with their own gate. Specified: GAME_BOOK §25. In the game, full campaigns left: BACKLOG O5.21.

## 2026-07-12

- **Dark interface.** The project palette, darkened. Specified: DESIGN_SYSTEM_APP §1. In the game, with the picture and the bridge of 2026-12-23.
- **Format of the pictures.** Fixed sizes for each kind of picture, transparent layers, relief and light maps. Replaced by live 3D on 2026-12-23.
- **Desktop and tablets.** A phone shows the whole bridge, scaled (2026-12-25). Specified: DESIGN_SYSTEM_APP §7. In the game.
- **Any people, any role.** A governor can be of any people. Specified: GAME_BOOK §12. In the game.
- **Completeness.** A set that can be listed is delivered whole, or what is missing is named. An untested value stays `[TUNE]`. Specified: CLAUDE_PROJECT.md. In force.
- **Building is not installing.** Units, upgrades and accessories are made where government and knowledge allow, then carried, sold and installed anywhere. A world without arms industry imports its defence. Specified: GAME_BOOK §9. In the game.
- **Warehouse.** Separate room for small, medium and large vehicles and for items. What is stored consumes nothing. Upkeep starts at installation. A factory waits when nothing has room. Without a warehouse there is a small free floor, with no large place, so heavy production needs a warehouse from the first unit. Specified: GAME_BOOK §9, DESIGN_GUIDE §6. In the game. The exact free floor (2 medium, 2 small, 10 items) is a reading of a short owner figure.
- **Allies in a warehouse.** Parking for allies is chosen per planet and per warehouse. Only the owner of a unit takes it out. An ally may reinforce a world and alone commands that unit. Specified: DIPLOMACY §4. In the game: BACKLOG O3.5.
- **Warehouses are the loot of a conquest.** Their equipment passes to the winner, ready to use. A siege also locks them. Specified: GAME_BOOK §9, COMBAT §5. In the game, played proof: BACKLOG O4.20.
- **Limit on ready goods.** A depot caps what is ready to serve, with floors set by simulation. Specified: DESIGN_GUIDE §3.3b. In the game.
- **Docks.** A port limits landed visitors. Berths can be reserved. Taking a hull out takes time and a free berth. Ground units deploy directly. Specified: GAME_BOOK §9, DIPLOMACY §4. In the game.
- **Leaving a ship.** The warehouse is the only place where a hull can be frozen for export and where its crew can step off. A governor stays for ever. Specified: GAME_BOOK §§12, 16. In the game.
- **Market channels.** A market of level 1, 2 or 3 runs one, two or three automatic channels, each a pair or a listing. Specified: DESIGN_GUIDE §11, EXCHANGE §3. In the game.
- **Manual offers.** The limit concerns automation only. An offer at any price can always be made on the visible stock of a public warehouse and is answered by its owner. The stock is visible to a buyer landed there. A private warehouse is hidden. Specified: EXCHANGE §2. In the game.
- **Merchant world.** It trades water, food, oxygen and fuel without a market, above a reserve set by its owner. Specified: DESIGN_GUIDE §11.2. In the game.
- **Six privileges of government.** War production, innate trade, faster industry, deeper scans, safer life, neutral ground. Several governors of one type add up. Specified: GAME_BOOK §11, DESIGN_GUIDE §4.1. In the game.
- **Sanctuary.** A status to earn, with Diplomat governors only and a diplomatic district of level 3. Nothing hostile starts there and the world can only be traded. Specified: GAME_BOOK §11. In the game, played in BACKLOG O3.6.
- **Two characters differ.** Same type and rarity, different statistics, drawn at opening. Specified: DESIGN_GUIDE §11.4. Drawn, shown and applied: BACKLOG O2.40.
- **Backlog against the rules.** Every rule of the GAME_BOOK has a unit and every unit is checked against the chapters it cites. Specified: BACKLOG, introduction. In force.
- **Start of the build.** Build the full game, with pictures and video of the progress.

## 2026-07-13 to 2026-07-18

- **Continue without stopping.** Implement as much as possible. The agent's proposals are kept with their state in a file of suggestions. Specified: SUGGESTIONS. In force.
- **Ground of a planet.** Plots stay discreet until pointed at. The ground follows the climate. Specified: DESIGN_SYSTEM_APP §14. In the game.

## 2026-07-19

- **Textures.** Ground and interface panels receive textures. The interface keeps its game art. In the game, the grounds as 3D terrain.
- **Starter knowledge.** Telescope, probe pad, depot and mine are known from the start. Placing them is still paid. The colony programme is still bought. Specified: GAME_BOOK §19, DESIGN_GUIDE §2.2. In the game.
- **Starter grant.** Raised to 280 T of seven goods, `[TUNE]`. Specified: DESIGN_GUIDE §2.2. In the game.
- **First steps.** A notice for a new world, a description of the colony programme and the effect of every card. In the game. See FIRST_HOUR.
- **Hand of cards.** Only useful cards, folded, raised under the pointer. The rest stays in the technology tree. Specified: DESIGN_SYSTEM_APP §5. In the game.
- **Telescope on a plot.** It becomes a building. Specified: DESIGN_GUIDE §5.1. In the game.
- **Net production.** Planet statistics show gains and losses per resource and per day. In the game.
- **Recruitment refusal explained.** The screen says why a young account cannot recruit. In the game.
- **Population, second model.** Each point below is specified in DESIGN_GUIDE §3.2-v2 and in the game.
  - The starter population is smaller, so labour asks for choices.
  - Growth follows efficiency and local supplies. Imports do not feed births.
  - The efficiency curve of each building is kept. Its optimum grows with the population, so a neglected world erodes.
  - Every building employs. A level gives more jobs and better work.
  - Unemployment is tolerated up to 7 % for a time, then deaths touch everyone.
  - A new world starts on a survival clock, softened by its grace period.
  - Without water a world dies in 3 days, without food in 10, without oxygen at once on a hostile climate.
  - Three ages, smaller rations for the young and the old, only adults work.
  - Housing allows births. The alternative is to bring people by transport. No market of people.
  - A clinic lowers illness. Overcrowding makes people ill.
  - Settlers are chosen by age without a moral guard. Good telescopes see the deaths.
  - After extinction the owner loses the world, the buildings stay and the governors are dead.
  - Four balance anchors are accepted: when jobs fill, when neglect becomes fatal, how fast famine kills and the stable age pyramid.

## 2026-07-20

- **Medicine.** Weighted by age, never required to survive. It lowers illness while it covers the need. Specified: DESIGN_GUIDE §3.2-v2. In the game.
- **One telescope per world.** Its range grows with its level. Specified: DESIGN_GUIDE §5.1. In the game.
- **Buildings that stack.** Mines, extractors, farms, waterworks, smelters, refineries, cell plants, depots, warehouses, ports, markets, yards, military districts, foundries and probe pads can be repeated. The fourteen others are single. Specified: DESIGN_GUIDE §5.1. In the game.
- **Probes.** A probe is built, hovers at home and leaves on order. No limit on how many exist. At least three times faster than the fastest light hull. It burns fuel in flight and in hover, is lost when dry, can refuel at a star at the cost of its hull and can be destroyed. A full probe covers the return trip of the best telescope. Two levels, the second with a telescope aboard. Specified: DESIGN_GUIDE §8.1, FLIGHT §2. In the game, with a limit of five starts per pad and per day, planned since 2026-07-12 and strict since 2026-12-23.
- **Chart helpers.** A range halo with a sweep on a world that has a telescope. Two circles around a selected ship, red for the limit and green for the round trip. Specified: DESIGN_SYSTEM_APP §14.9. In the game.
- **Resource pictures.** In the statistics and, smaller, in the stock panel. In the game, as 3D specimens.
- **Codex by building.** Each type is explained as soon as it is available on the open world. Specified: MANUAL_PLAN §6. In the game.
- **Lucky starts.** One star always, rarely a second or third starter with the full grant, rarely more wild neighbours. Specified: DESIGN_GUIDE §2.2b. In the game.
- **Hidden frontier.** Each new player also creates a few distant rich worlds, out of everyone's sight, sometimes with ruins and their own star. If they cannot be hidden they are not created. Specified: DESIGN_GUIDE §2.2b. In the game.
- **Fuel at birth.** Every craft is born with a quarter tank. The rest comes from the world it is at. Specified: DESIGN_GUIDE §8.1. In the game.

## 2026-07-21

- **Frontier richness.** Measured from the centre of the inhabited worlds, with a floor. The chance of an own star follows it. Ruins exclude the highest buildings and give no refund. Specified: DESIGN_GUIDE §2.2b. In the game.
- **Probe of level 3.** It anchors to a stopped hull in open space and refuels it slowly, in an amount chosen by the player. Never another probe. Both are exposed meanwhile. All probes carry several fuels in a chosen order. Two probes at once need the advanced refuelling system. Specified: DESIGN_GUIDE §8.1. In the game.
- **Engines.** One type per hull, fixed at build. A yard changes type after a retooling. Specified: DESIGN_GUIDE §8.3. In the game.
- **Accessories.** Discovered in their own technology tree, made, stored as items, then installed on a laid-up hull for goods and time. Specified: GEAR_CATALOG §4.2. In the game, BACKLOG O2.41.
- **No random slots.** A hull keeps its own slots. Specified: DESIGN_GUIDE §8.1. In the game.
- **Upgrades are items.** A level 3 engine in stock installs directly, made here or bought elsewhere. Specified: DESIGN_GUIDE §8.8. In the game.
- **Climate shield.** Every hull adapts on site, for time only. A star spreads its climate around it, over half its supernova radius, shown when it is selected. Crossing it without the right shield wears the hull. Specified: DESIGN_GUIDE §8.8, FLIGHT §21. In the game, through the metamorphic hull.
- **Partial machining.** With any factory of level 3, a work dearer than the stock starts anyway and is paid in twenty steps, buildings included. It waits when a good runs short. The rule of 2026-12-27 applies to all worlds and replaces the steps. See DESIGN_GUIDE §6.0 and BACKLOG O5.29.
- **Crusader.** The flagship never lands. It works as a small planet: population of 2,000 at most, 800 T of stock brought by cargo, fixed infrastructure, complete technology, oxygen from its stock, no market. It is born in hover with a quarter of the people of its world. Specified: GAME_BOOK §14, FLIGHT §14. In the game.
- **What a Crusader makes.** Everything, aboard. Specified: GAME_BOOK §14. It makes neither another Crusader nor a colonizer (answer of 2026-12-25). In the code, not deployed: BACKLOG O2.46.
- **Ships around a Crusader.** They draw on its stock and burn less. When it moves, everything hovering with it moves too. Specified: GAME_BOOK §14. In the code, not deployed: BACKLOG O2.43.
- **Size of docks.** Level 1 takes small hulls, level 2 adds medium, level 3 adds large. Specified: DESIGN_GUIDE §5.1. In the game.
- **The whole programme is accepted.** Probes, accessories, partial machining and Crusader, listed in MASTER_PLAN.

## 2026-07-22

- **Working equipment takes a slot.** Harvest rig, junk collector and claim rig are accessories like the others, and every accessory occupies a slot shared with the upgrades of its family. Specified: GEAR_CATALOG §1. In the game.
- **Metamorphic hull.** Fitted free on every new hull. Removable. Without it, no climate shield. Specified: GEAR_CATALOG. In the game.
- **Remove or take apart.** Every accessory can be taken off and kept, or destroyed for a partial refund. Specified: GEAR_CATALOG. In the game.
- **What makes a good accessory.** It goes around a constraint with a small advantage. Making it needs its host building, whose level gives the better version. A bought accessory mounts anywhere, on any hull. Specified: GEAR_CATALOG. In the game.
- **Three classes.** Passive, continuous (works anywhere, by steps of 5 %, burns fuel) and batch (ship stopped, fixed time, no fuel, better yield). Many come in pairs. Specified: GEAR_CATALOG §§1–3. In the game.
- **The catalogue is accepted.** Nineteen passive, the continuous and the batch accessories, including electrolyser, vivarium, cell cracker, cryogenic sleep with automatic flight, jump primer, hull patch and kedge winch. Specified: GEAR_CATALOG §§1–3, balanced in BALANCE_LOG round 11. In the game. Four others are set aside: BACKLOG O2.45.
- **Final table.** A table of the gear is promised to the owner after the balance round. Not found: BACKLOG O2.44.
- **Deep scan.** Twelve hours give a picture of one body that ages and never reaches the fourth step. Specified: GEAR_CATALOG §3. Served: BACKLOG O2.42 (DAT §14.85).
- **Repairs.** A docked hull is repaired with light or heavy steel. The Crusader repairs itself with its own accessory. Specified: DESIGN_GUIDE §8.7. In the game.

## 2026-07-23 to 2026-07-25

- **Manage by objects.** Every resource and item has a picture and a quantity. Warehouses and hulls open and show what they hold. Actions appear on selection. Specified: DESIGN_SYSTEM_APP §5.1. In the game.
- **First sound catalogue.** One loop per building, one reply per unit, three music contexts at background level. Specified: AUDIO_PLAN. In the game, extended in December.
- **Colony reform.** Every world can place a port of level 1. The port makes the colonizer. The first is free once per world, with the port active and the programme known. The next ones cost basic goods only. The world keeps the memory of the gift through a conquest. Specified: GAME_BOOK §19.3, DESIGN_GUIDE §12. In the game.
- **The Codex explains every fundamental behaviour.** Specified: MANUAL_PLAN §1. In the game, completed by BACKLOG O1.53.
- **One clock.** One scale speeds up the whole simulation. In development, one game hour per second. Specified: DESIGN_GUIDE §1. In the game. The production value is not decided (2026-12-24).
- **Heavy steel for repairs.** 0.05 T per point, after the light steel. Specified: DESIGN_GUIDE §8.7. In the game.
- **Item market.** A published offer that the other side accepts or refuses, for 48 hours. No automatic price. Specified: EXCHANGE §4. In the game.
- **Accessory tree.** The owner thinks it needs an update. Its scope was accepted on 2026-12-25. Specified: GEAR_CATALOG §4.2. In the game, BACKLOG O2.41.

## 2026-12-23

- **Shared method.** The project imports the common engineering method for both assistants. Specified: CLAUDE.md, AGENTS.md. In force.
- **Finish the game.** All missing rules, a complete 3D overhaul and a first-class interface. Work goes on without asking. A unit is finished only after it was played with keyboard and mouse. Specified: OVERHAUL §O1.1. In progress.
- **Several writers.** Several writers may work when a channel coordinates them. Specified: nowhere consistently, see DESIGN_STATE, "Method". Missions write in their own folder and the main agent integrates.
- **The whole game in 3D.** Models, terrain and effects are live geometry. Specified: OVERHAUL §O1, ASSET_PIPELINE §10. In the game.
- **Picture.** A realistic space opera seen on a tube television of the nineties. Detailed models, generated colour and relief maps, dynamic light. The old artworks guide composition and equipment only. Specified: DESIGN_SYSTEM_APP §14.1, ASSET_PIPELINE §§10.1–10.3. In the game.
- **Camera.** Movement on a plane, partly free rotation and tilt. Specified: DESIGN_SYSTEM_APP §14.2. In the game.
- **Interface as a ship bridge.** Phosphor screens, compact and textured. Lamps, cranks, switches, levers and precise sliders. Nothing may break the illusion. Specified: DESIGN_SYSTEM_APP §§14.3–14.4. In the game, last windows: BACKLOG O1.61 and O1.66.
- **Sound.** Each building and unit has its own sound and replies, placed in space and following the zoom. Several variants. Music is procedural and follows building, trade and war. Specified: AUDIO_PLAN §§8–11. In the game.
- **Colour of the bridge.** Perhaps the whole interface follows the situation. Specified: DESIGN_SYSTEM_APP §14.20. In the game as the light of the console only.
- **Living worlds.** Waves, wind, roads, tiny traffic in proportion to activity, engines that heat, burn and cool. Specified: ANIMATION, OVERHAUL §O1.2. In the game.
- **Damage, wildlife and news.** Ruined structures burn, then look abandoned. Small animals. A retractable news set reports real events with one presenter per people. Specified: ANIMATION, COMBAT §10, BROADCAST. In the game. The people of a new colony are named since 2026-12-26: BACKLOG O1.69.
- **Supplies by people.** The other two peoples should not live on human supplies. A proposal is asked for. Confirmed on 2026-12-25. Specified: DESIGN_GUIDE §4.2, BACKLOG O2.38. In the game aboard ships.
- **Mixed worlds.** The population of a world is a mix of the three peoples. Each people may also have its own way of working and its own output. An opinion is asked for. Confirmed on 2026-12-25. Specified: OVERHAUL §O6.19, BACKLOG O2.39. Studied only.
- **Balance and speed.** The game is also played for balance, faster in development. Specified: BALANCE_LOG, OBSERVATORY. In force.
- **Reports and written trace.** Pictures from the game from time to time, the new interface shown regularly, every instruction written down when it comes. In force.
- **Both assistants.** Use both allowances at the same pace and report them. Give real writing work to both. Specified: CLAUDE_PROJECT.md. In force.

## 2026-12-24

- **Galactic Exchange, accepted with the proposals.** Specified: BOURSE, JOURNAL of the day. In the game.
  - Each planet with a merchant governor may open its own place. A player must have visited it. After that, orders travel by correspondence.
  - The receiver allows searching, comparing and ordering. It reveals no unknown world and no price of one. It is a station of the bridge (2026-12-25).
  - Offers are compared for the asked quantity, with the depth, the age of the last trade and the cost of the trip.
  - Local barter and the Exchange coexist on the same goods. Prices are in goods.
  - Each planet freely sets the share of its stock exposed. The minimum of provisions is protected. In the code, not deployed: BACKLOG O3.7.
  - Each place keeps its own book. Only an executed trade moves the last price.
  - Goods engaged on both sides are locked in their depots. What is not executed is released.
  - Gains and purchases stay titles until the circuit is honoured. A title can be resold before collection. Obligations on one good at one depot cancel out.
  - A manifest lists what remains to carry. The owner flies it or looks for a carrier, who sees the route and the pay and delivers a sealed cargo without buying it.
  - If a place loses its merchant, new orders stop. Withdrawals and obligations remain.
  - Forward contracts and covered options, each with an end date and an automatic settlement. Full cover from the start. No overdraft.
- **One language per screen.** Clear names on the Exchange, no mix of French and English. The owner also asks whether files, classes, tables and columns mix languages: the answer is in the journal of the day. Specified: DESIGN_SYSTEM_APP §14.54. In the game, last texts: BACKLOG O1.52, O1.62.
- **Hidden speed.** The speed factor exists to shorten tests in development. It is never shown or named in play. Game time and its real equivalent are shown. The production value is not decided. Specified: OVERHAUL §O6.34. In the game, value to be given by the owner.
- **Fleet battles, accepted with changes.** Specified: COMBAT §§11–14. In the game.
  - Two formations with a tactical field between them, live command when the captain is present, a standing plan otherwise, incomplete information and several objectives.
  - Both sides fire at the same time. One unit fires per side and per round. Numbers bring survival, not more shots.
  - One hull can shield the others. Fire can be split over five targets at 20 %. An engineer repairs under half fire with parts carried aboard. Engines and cargo can be aimed at. More tactics and equipment are welcome.
- **Fleets.** Every battle of the player can be watched. Fleets are organised, commanded and sent as such, even with one probe. Accepted proposals: named groups with a leader, joining, splitting and succession, the speed of the slowest, every range and reserve checked and no partial departure, one airborne shooter against one battery. Specified: FLIGHT §23, FLEET_INSTRUCTIONS §9, COMBAT §13. In the game.
- **Reinforcements.** A battle can be a destination. Fleets that arrive in time fight together. Specified: FLIGHT §23, COMBAT §14. In the game.
- **Vengeance and small radars.** A fleet that attacked is marked while visible. The mark returns with the contact and opens a pursuit. Each fleet carries a small radar. Specified: COMBAT §15, FLIGHT §24. In the game.
- **Attack on a planet explained.** The order of orbital defence, orbit, buildings and ground fire is to be shown. Specified: COMBAT §23. In the game.
- **Ground of the attacked world.** Both sides see it, with its buildings. No unit floats in space. Each range (orbit, hover, landing) has its own battlefield. Specified: COMBAT §§25–26. Built: BACKLOG O4.22.
- **Landing with soldiers.** An idea, not a decision. Studied: COMBAT §28. BACKLOG O4.21 asks for the answer.
- **Pace of missions.** Five to ten at once, twelve at most, none above 90 % of the short window. The number is replaced on 2026-12-26 by four at most. Specified: CLAUDE_PROJECT.md. In force for the short window.

## 2026-12-25, before 11:04

- **Play from a phone.** The development game opens on the local network. A phone shows the whole bridge. Specified: DAT §14.69, DESIGN_SYSTEM_APP §7. In the game.
- **One selector on the news set.** Two selectors were redundant, and reaching the Exchange only through the set seemed wrong. Specified: BROADCAST §7.4, BOURSE §9. In the game, the Exchange is a station of the bridge.
- **Never stuck in a course.** A selected Sovereign always has a target or a way to cancel. BACKLOG O1.56. In the game, proofs open.
- **Order of work.** Feedback goes to the bottom of a stack and the current item is finished first. Specified: BACKLOG, work stack. In force.
- **Where units are.** Landed, docked and stored units leave the chart and appear on their world. Berths, warehouses and every building can be visited. A panel in the galaxy lists what is at a world. BACKLOG O1.57, O1.58, O1.59. In the game on the chart and in the colony. The insides are not.
- **Before unlocking a technology.** The player confirms that paying gives the right to build only. Specified: DESIGN_SYSTEM_APP §14.94, BACKLOG O1.60. In the game.
- **Former interface.** Planet statistics, technology tree and every remaining window take the look of the bridge. BACKLOG O1.61, O1.66. Under way.
- **Ship panel.** Real tabs, one family of orders at a time. BACKLOG O1.63. In the game.
- **Trip selector and radar.** The selector shows its target and never reveals an unknown one. A selected ship shows its radar and radar ranges move. Specified: DESIGN_SYSTEM_APP §§14.96–14.97, BACKLOG O1.64, O1.65. In the game.
- **Space debris.** Visible and selectable within radar range, near a world as in deep space, with three to five models. BACKLOG O1.67. Not in the game.
- **Coordination.** The main agent works alone with its own missions. The other assistant is not used under 5 % of its week, nothing new starts under 8 %. Commit and push regularly. Specified: CLAUDE_PROJECT.md. In force.

## 2026-12-25

- **11:04 · Crew needs follow the people.** A crew consumes per people the same as when it belongs to the population of a world. Specified: DESIGN_GUIDE §4.2, BACKLOG O2.38. In the game aboard ships.
- **11:04 · Mixed population on each world.** The work of 23 December must not be forgotten. Specified: OVERHAUL §O6.19, BACKLOG O2.39. Studied only, not in the game.
- **11:11 · Coherence job.** Compare the Bible, the journal of decisions, the backlog and all documents. When in doubt, the most recent entry wins. Consolidate the global design state, then review the gaps. BACKLOG O6.47.
- **11:16 · Launcher.** A launcher that starts Remote Control in the current directory and restarts it after an out-of-memory stop. A link in the user’s local programs makes it callable anywhere. BACKLOG P0-runclaude, delivered.
- **11:22 · Persist first, act second.** Every instruction is written down before it is carried out. CLAUDE_PROJECT.md.
- **11:23 · Register of background missions.** The register first, the launch second, so that a crash can be recovered. Finished missions are removed. docs/MISSIONS.md, CLAUDE_PROJECT.md, BACKLOG O6.48.
- **Afternoon · Worlds met on the way.** When the straight line of a trip crosses a world, the trip plans a stop there, even when that world is unknown at departure. The world appears when the ship’s own sight reaches it. The hull then hovers there for one day at the very least. Meanwhile it can carry out its automatic trades and react to events, an attack for example. If a toll is due, the ship pays it when it can. Otherwise it stops its mission and waits for the player. FLIGHT §29, BACKLOG O2.47. Served, full campaign left.
- **Afternoon · Fuel buys everything.** Anything can be bought with pure fuel, which is always accepted, so that nobody is stuck. Every world sets its own rates between its resources and each type of fuel. Every ship and every automatic trade rule sets its prices in fuel and the fuel reserve it may spend as a last resort. Fuel is the universal money of the galaxy. There is still no invented currency. Specified: GAME_BOOK §13, EXCHANGE §11, BACKLOG O3.8, O3.9. The twenty payments of EXCHANGE §11.7 are available, with the limits per ship and per order of §11.4.
- **Afternoon · Fuel is not always for sale.** Fuel is only extracted or produced. It can be bought only where a market offers it in a pair, so spending it on a toll is a real choice. Specified: EXCHANGE §11.3, BACKLOG O3.8. In the game.
- **Afternoon · Fair value.** The fuel price of a resource, a service or an item belongs to the market maker. The game may compute and propose a fair value from the global shares of the galaxy. It never shows how it was computed, because the player would learn what they may not know. Specified: EXCHANGE §11.5, BACKLOG O3.8. In the game for the fuel rates of a world.
- **Afternoon · Two more helpers.** OpenCode CLI joins the tools of the main agent. One model, free with a limit, takes tasks of moderate difficulty: logic and bug fixes, never design nor 3D. A second model, on a small monthly credit, takes simple tasks: rereading, checking, reading screens. The main agent manages all these resources. Specified: CLAUDE_PROJECT.md. In force.
- **15:25 · OpenCode is allowed, in a sandbox.** OpenCode may run on the local repository, confined to it. Specified: CLAUDE_PROJECT.md, DAT §14.74, BACKLOG O6.51. In force.
- **15:25 · Documents are written once.** After the coherence pass, the documents state only what holds now. No former wording is kept beside the new one, since Git holds the history. BACKLOG O6.50.
- **After 15:45 · A third model in OpenCode, for the most basic tasks.** Qwen 3.6, on a private server of the owner, joins Claude and DeepSeek in OpenCode. It takes only very simple tasks: change a CSS class or a label, reread a document and summarise it, find a code dependency. Specified: CLAUDE_PROJECT.md, DAT §14.74, BACKLOG O6.52. In force.
- **Around 16:00 · Services are a trade.** A player may build a business on services, such as repairs. They are not a charity: the owner of the port must be able to charge for them. The main agent had decided on its own that these services stay free, which is withdrawn. Specified: EXCHANGE §12, BACKLOG O3.10. Not in the game: today the host even pays the steel used on a visitor.
- **Evening · Open questions as choices.** The questions that wait for the owner are asked as a form, with several options to pick or tick and the pros and cons of each. The answers go to DESIGN_STATE and to their units. In progress.
- **Evening · Accessories are discovered world by world.** Accepted proposal: each world draws the accessories it can learn, a study unlocks one, the host building then makes it. A bought item mounts anywhere without study. The colonizer, the metamorphic hull and the harvest rig are always available. Parts already made stay valid. Specified: GEAR_CATALOG §4.2. In the game, BACKLOG O2.41.
- **Evening · What a Crusader builds.** Nothing more than the probes, printed plans and ground vehicles already decided: no other Crusader, no colonizer. BACKLOG O2.46.
- **Evening · A Crusader is a mobile planet.** It is shown almost like a world on the ground, with its turrets and all the rest, in a view of its own and with its own specifications. BACKLOG O1.70, DESIGN_SYSTEM_APP §14.168. In the code, awaiting the played inspection.
- **Evening · Contested landing accepted, with preparation.** Soldiers may land under fire after preparation. A hero aboard gives a boost that depends on the class of the hero. BACKLOG O4.21. Not in the game.
- **Evening · Taking a world by the ground.** A container is loaded with inhabitants, among them soldiers. Engineers reduce the effect of the defences, medics reduce the human losses, soldiers occupy the buildings little by little. Above 51 % a building is taken. Holding 51 % of the buildings while the war between air and ground goes on takes the world. The defending population does the same, according to its trades. The survivors of the assault join the surviving population. A diplomat hero can negotiate a surrender: a battle leaflet opens a period of decision in which neither side can attack. The owner asked for an opinion. Specified as a proposal: COMBAT §29, BACKLOG O4.23, O4.24. Not in the game.
- **Evening · The population has trades.** Civilians, engineers, medics, officials and others, to be proposed, specified and tested. BACKLOG O2.48. Not in the game.
- **Evening · Clock of production.** One game day lasts six real hours, four times real time. Specified: DESIGN_GUIDE §1, BACKLOG O6.54. Never shown to the player as a factor. Enforced in development on the configuration of staging and production.
- **Evening · Absent defender.** Two protections during a ground assault: the population defends by standing instructions chosen in advance, and a world cannot fall in less than 36 game hours, nine real hours. Specified: COMBAT §29.3. Not in the game.
- **Evening · First recruitment.** A new account waits 45 days of game time, about eleven real days, instead of 45 real days. BACKLOG O6.54. In the game in development.
- **Evening · Medium world without a governor.** It loses 25 % of its production, not half. A large world without its governors still runs at half. BACKLOG O5.22. In the game in development.
- **Evening · Governors after a conquest.** They serve the winner. Confirmed, in the game.
- **Evening · The secret threshold of a star.** When a star is created, the engine draws a threshold between 20 % and 1 % of its fuel. Below it the star flares and a telescope can report it unstable. Nobody but the engine knows the threshold. Specified: GAME_BOOK §22, DESIGN_GUIDE §2.1, BACKLOG O2.49. In the game.
- **Evening · Grace of a new world.** Unemployment kills nobody during 14 game days. Confirmed, in the game.
- **Evening · Staff of the service buildings.** Port, market, warehouse, clinic and telescope work according to their staff: slower when people are missing, never stopped. BACKLOG O5.23. In the game, full campaigns to run.
- **Evening · Quality of a purchased world.** A supplement buys a minimum: +2 € for E, +5 € for D, +10 € for C. A and B are never for sale. Specified: DESIGN_GUIDE §16.
- **Evening · Probes.** Five starts per pad and per game day. Confirmed, in the game.
- **Evening · Room without a warehouse.** Two medium, two small and ten items stand free, no large one. Confirmed, in the game.
- **Evening · Export of an asset.** An asset may leave the game, come back and leave again. A small share of each resale goes to the player who made it. Specified: GAME_BOOK §16, DESIGN_GUIDE §14, OPTIONAL_SERVICES §7.7, BACKLOG O5.24. In the code, not deployed.
- **Evening · Licence.** The repository is proprietary, all rights reserved. This is reversible: the wish to open the source later stays recorded below. File `LICENSE`. In force.
- **Evening · Method files.** CLAUDE_PROJECT.md, AGENTS.md and docs/AUTOMATION.md may follow the present organisation: several missions, the former site retired, the realistic 3D style. In force.
- **After O6.52 · Test the OpenCode models and decide their uses.** Test Sonnet, Haiku, DeepSeek and Qwen through OpenCode, then the agent decides and writes the use of each for the main agent. They never write in the project: they report and the main agent integrates. DeepSeek is free, with a short window and a limit of use. Qwen is unlimited and not very bright. Sonnet and Haiku share about 100 $ of API credit a month at most. Claude has its limits of five hours and of a week. The goal of the main agent is to advance the game as much as possible while weighing cost against delay, without saturating the machine. Specified: CLAUDE_PROJECT.md, BACKLOG O6.53. In force.
- **After O6.53 · The Claude plan first, the API credit second.** Prefer sub-agents in Opus and Sonnet on the Claude plan, through Claude CLI. Sonnet and Haiku through OpenCode, paid by the API credit, are the second choice, when the weekly or the five-hour allowance starts to get tight: 85 % of the five hours used, or less than 15 % of the week left. Specified: CLAUDE_PROJECT.md. In force.
- **After O6.53 · Sharing the work between models, proposals accepted.** The game will be open source, so its code is not confidential. The arbitration is on the efficiency of costs first, then on the speed of production. Accepted: (1) follow the pace of the week, compare the share used with the share of the week gone and speed up when late. (2) Take the time of renewal into account: near it, wait; far from it, move to OpenCode. No long Opus mission above 75 % of the five hours. (3) Limit the deliveries waiting for integration to three or four, then integrate before launching. One heavy test campaign at a time. (4) Haiku on the Claude plan too, for small bounded tasks. (5) Qwen by batches only. (6) A script reads the plans, the budget and the load, and says what to launch and where. (7) Record for each mission its model, its cost and whether it was accepted or redone. Specified: CLAUDE_PROJECT.md, BACKLOG O6.55. In force.
- **Population in thousands.** Purely cosmetic, for the lore. 178 of 12300 is shown as 178k of 12300k, and 18 employed as 18k. Only the display changes, no rule and no value. Specified: GAME_BOOK §10, DESIGN_SYSTEM_APP §14.98, BACKLOG O1.71. In the game.
- **A dome for the people of a world.** Purely cosmetic. A populated world without buildings is hard to believe. A small dome shows where the colony lives, and selecting it opens the affairs of the world. An abandoned world shows it derelict, and it is as new after the reconquest. Specified: GAME_BOOK §10, BACKLOG O1.72. In the code, not deployed.
- **A web dashboard of the delegated agents.** Show in a web page every delegated agent, by type: Claude, Codex or OpenCode, and by way of payment, plan or API credit. The dashboard starts with each agent, unless it already runs. The register drops a mission once it is integrated, so a removed job stays only in the IndexedDB of the browser. Specified: DAT §14.87, BACKLOG O6.56. In force.
- **The dashboard opens on the local network.** It listens on `0.0.0.0` by default, so that the owner can monitor the agents from a phone on the same network. Specified: DAT §14.87, BACKLOG O6.56. In force.
- **How many agents at once.** Twelve at most for Claude, four for Codex and four for OpenCode. In good conditions (suitable work, memory available), twenty agents in all can work on the machine. This replaces the count of the OpenCode missions within the twelve. Specified: CLAUDE_PROJECT.md, DAT §14.75. In force. The twelve of Claude become four on 2026-12-26.
- **Free places and plans on the dashboard.** The dashboard also shows how many agents can still start for each tool, and what is left of each plan. Specified: DAT §14.87, BACKLOG O6.57. In force.
- **DeepSeek is underused.** It is free and passed every test, so it must work more. Specified: CLAUDE_PROJECT.md, DAT §14.75, BACKLOG O6.57. In force.
- **What the four places of OpenCode are for.** Qwen one at most, DeepSeek one at most (lowered from two by the owner the same evening, after the measure of its free limit). Haiku and Sonnet through OpenCode take places among the same four, by the rules that spare the plan. DeepSeek adds capacity to the plan. Haiku and Sonnet through OpenCode serve to escape the limit of five hours, except when waiting for the renewal is worth it. Specified: CLAUDE_PROJECT.md, DAT §14.75, BACKLOG O6.57. In force.
- **Gemini in OpenCode.** Test the Gemini key of the owner, list its models, text models of the last generations only, look up its free offer, configure it in OpenCode, then add one mission through OpenCode with Gemini once it is proved to work. Specified: CLAUDE_PROJECT.md, DAT §14.74, BACKLOG O6.58. In force.
- **NVIDIA NIM excluded.** The owner first asked to validate this provider, then decided to exclude it after the trial, code search included. Specified: BACKLOG O6.59. In force.
- **Dashboard: finished sub-agents.** Fix the defect that keeps a finished sub-agent among the running ones. Specified: BACKLOG O6.60. In force.
- **A closed plan does not stop the work.** When Claude and Codex are closed, the main agent keeps DeepSeek and Gemini busy with bounded tasks. At 20:48 both were open and idle. Specified: CLAUDE_PROJECT.md « Lancement d'OpenCode CLI », DAT §14.75. In force.

## 2026-12-26

- **Dashboard: wrong tool, silent missions.** At 00:03 a finished Sonnet mission stood under Codex and several missions stood without activity. Each mission must stand under the tool that runs it, a stopped mission must say why, and work must resume when the plan reopens. Specified: DAT §14.87, BACKLOG O6.61. In force.
- **Who does what.** The other session (`dev-frolicking-meerkat`) moves the game forward. This one (`dev-abstract-moth`) takes care of the tooling. A coordinator never develops anything: it delegates, follows and integrates. This replaces the hand-over of the dashboard to the other session on 2026-12-25. Specified: CLAUDE_PROJECT.md « Rôles », MISSIONS. In force.
- **End of the relaunched missions.** The six missions started from the tooling session run to their end without interruption. After that, the game session alone starts, resumes and integrates the missions of the game. Specified: MISSIONS. In force.
- **Automatic resumption of cut missions.** Accepted, provided that the coordinator knows about it. The proposal: a small program without AI finds a mission cut by a plan limit, waits for the renewal, checks that the plan is open again, then resumes the mission in its folder with the same model. It respects the register, the number of agents, the reserve of the week and the free memory of the machine. It never restarts a mission that finished, failed or was stopped on purpose, and never creates one. Choosing and integrating the work stays with the game session. Specified: DAT §14.94, BACKLOG O6.62. In force, not yet seen on a real cut.
- **DeepSeek and Gemini stay idle.** The owner sees no mission of either and finds that the coordinator avoids them, although they are close to Sonnet. A bounded task goes to them first, and the register says why when Sonnet takes it. Specified: CLAUDE_PROJECT.md « Les modèles gratuits d'abord ». In force.
- **Memory only, never the load.** The owner never set a rule on the load of the processor, only on the memory. An agent had added thresholds on the load under a title that credited the owner. They are removed: no start is refused because of the load. Specified: CLAUDE_PROJECT.md « Coût, délai et machine », DAT §14.75, BACKLOG O6.63. In force.
- **Nemotron through OpenRouter.** Test and configure OpenCode with Nemotron 3.5 Ultra, expected to be free, through OpenRouter with a key given by the owner. OpenRouter lists no 3.5 Ultra: the free models are Nemotron 3 Ultra and Nemotron 3.5 Super VL, and both were tried. 3 Ultra no longer answers. 3.5 Super VL works, but NVIDIA serves it and may train on what it receives, the reason why NIM was excluded on 2026-12-25. Its terms also forbid production use and confidential content, so the free model stays closed to the repository. The owner's answer: the settings of OpenRouter and NVIDIA in OpenCode are kept, never removed, and only forbidden for this project. Other free services are to be looked for. Specified: BACKLOG O6.66, DAT §14.74. In force. Search done: only GLM 5.3 fits, and it was saturated.
- **Gemini instead of Haiku.** Every call that would go to Haiku goes to Gemini Flash first, because it is free and Haiku uses the plan. Specified: CLAUDE_PROJECT.md « Deux agents, deux forfaits », BACKLOG O6.67. In force.
- **Qwen 3.8 instead of 3.6.** Proposed by the owner, whose server has `qwen3.8:27b`. Both are compared on the same tasks before the change. Specified: BACKLOG O6.68. Done: 3.6 stays, 3.8 is slower and finishes fewer tasks.
- **The interiors are bad.** At about 03:00 the owner saw the inside of the spaceport and of the warehouse (O1.58), found them very bad and asked who had made them. A Claude Opus mission built them in code, and the coordinator accepted them. Specified: BACKLOG O1.76. To do, before any other interior (O1.59).
- **Interiors are seen from the side, like the base of XCOM 2.** The owner had asked for a side view and got an isometric room that looks made in 1993, against the art direction of the whole project. The request: a room as in the ship of XCOM 2, with the stored objects at their real size in the background, so that a warehouse smells of a warehouse; people, workers, and machines that pass and operate. The register had kept « cutaway » and lost « from the side ». This replaces the isometric camera inside buildings. Specified: BACKLOG O1.76, O1.59, DESIGN_SYSTEM_APP §14.115. To do.
- **The API credit is not used although its conditions are met.** From 85 % of the five hours, or under 15 % of the week, bounded work must go to Haiku and Sonnet through OpenCode at once, without a new request. At 02:51 the plan stood at 99 %, renewed at 05:00, three OpenCode places were free and nothing had been launched. Specified: CLAUDE_PROJECT.md « Forfait d'abord, crédit API ensuite », DAT §14.75, BACKLOG O6.69. In force.
- **Gemini before Haiku, repeated.** Haiku had started because the only Gemini place was taken. A busy Gemini is no reason to pay: the task waits for it. Haiku only when the quota of the day is spent, or after two failures. Specified: CLAUDE_PROJECT.md, DAT §14.75, BACKLOG O6.70. In force.
- **The look of the interiors is accepted.** The owner finds the pictures great. Accepted proposal: the style of the two films of the study, warehouse and spaceport seen from the side, serves for all interiors. The weak points named by the coordinator are corrected: ceiling too high, small people in a level 3 port on a small screen, simple faces and hands, slow pictures, no light mode for phones, people and cart touching, nothing to select. Specified: BACKLOG O1.76. In progress.
- **Every building has its own interior.** Confirmed by the owner. Specified: BACKLOG O1.59. To do, right after O1.76.
- **The planet statistics lost the resources.** The resources and the detail of what is produced and consumed are no longer visible there. Specified: BACKLOG O1.77. In progress.
- **Explain the dome of the colony.** The owner asks what its screen is for. Answered in the conversation. What the player reads is in GAME_BOOK §10 and MANUAL_PLAN §10.81.
- **Characters assigned to buildings.** Idea of the owner: a character can be assigned to a building in exchange for a bonus. Each building accepts only some characters: a merchant cannot serve in a spaceport, an engineer or a pilot can. GAME_BOOK §12, DESIGN_GUIDE §4.3, BACKLOG O2.51. In the game.
- **The assignment to a building is permanent, as for governors.** Accepted proposal: the character cannot be taken back. They are lost if the building is destroyed or demolished, with a warning before a demolition, and pass to the winner of a conquest. GAME_BOOK §12, DESIGN_GUIDE §4.3, BACKLOG O2.51. In the game.
- **Codex for images and sounds on the API credit.** 20 $ at most (per week since 13:25, below), with an OpenAI key given by the owner, only for images, sounds and music, so as not to wait for the Codex plan. Everything else of Codex keeps waiting for the plan. Specified: CLAUDE_PROJECT.md, BACKLOG O6.75. In force.
- **Show the interiors once they are in the game.** The owner wants a video and pictures, taken inside the game, as soon as the rooms are wired. Specified: BACKLOG O1.76, O1.59. To do.
- **Show the first portraits as soon as they are ready.** The owner sees the six trial portraits before the series of 162 is made. Specified: BACKLOG O1.68. Done, accepted below.
- **Six Claude missions at most.** Down from twelve. Replaced the same day by four, below.
- **Read the whole conversation again after a crash.** When the machine has crashed or stopped, the coordinator reads its own conversation again from the beginning before anything else. Specified: CLAUDE_PROJECT.md « Après un plantage ou un arrêt de la machine », MISSIONS, BACKLOG O6.76. In force.
- **13:10 · Never stop a launched mission.** Stopped or not, it is paid. Found in the game session, left without an answer because the plan limit was reached. No stop by hand and no maximum duration that kills it. Specified: CLAUDE_PROJECT.md « Ne jamais arrêter une mission lancée ». In force.
- **13:10 · The portraits are accepted.** Accepted proposal: the 156 other portraits are made in the style of the six trials, for about 7 $ of the API credit. Specified: BACKLOG O1.68. To do.
- **13:12 · No quote that shows a planet before it is bought.** A captain who sees the world in advance buys only the best ones, which breaks the balance and the income. The world is a draw, not a choice made after seeing the result. This refuses the quote of the present purchase. Specified: GAME_BOOK §19, DESIGN_GUIDE §16, BACKLOG O5.20. The world was already drawn after the payment; the offer screen also listed the tonnes a world could hold, and that table is removed. To do, before any other work on purchases.
- **13:25 · Four of each.** Four Claude missions, four OpenCode, four Codex. Claude is used through the plan and the API. The images and voices of Codex on the API are limited to 20 $ a week, no longer 20 $ in all; read as any seven days in a row. The 100 $ a month of the Claude API is unchanged. Specified: CLAUDE_PROJECT.md, DAT §§14.75 and 14.105, BACKLOG O6.77. In force.
- **13:28 · Use everything that is available.** The constant goal of the coordinator is to use every open way within its rules of use. The load is estimated and planned at the launch of each job and at the integration of each job, explicitly in its conversation. Specified: CLAUDE_PROJECT.md « Employer tout ce qui est disponible », BACKLOG O6.77. In force.
- **15:29 · Take up the lost messages.** The five messages above had no answer between 13:10 and 15:29, because the five-hour limit was reached. Done here for the tooling, handed to the game session for the rest.
- **15:48 · More women than men in the portraits?** The files are even: 54 women, 54 men, 54 androgynous. The eye is right all the same: about twelve of the eighteen human androgynous faces read as women, and part of the Vess too. ASSET_PIPELINE §10.14 asks that they lean to neither side. Proposal made to the owner: draw again those that read as women. BACKLOG O1.68. Waiting for the answer.
- **15:50 · The androgynous faces are drawn again.** Accepted proposal: draw again the androgynous portraits that read as women, thirteen humans and twelve Vess, for about 1.20 $, the Forged stay. Added by the owner: the instruction says androgynous explicitly. Specified: ASSET_PIPELINE §10.14, BACKLOG O1.68. Drawn and sent, in the game at the next publication.
- **15:58 · The rooms are good but not finished cleanly.** The animations of the interiors show clipping and intersections: people, machines, goods and walls go through each other. Correct them. The rooms need sound, spatial like the rest of the game, that follows what happens on the screen. Specified: BACKLOG O1.78, before the other buildings (O1.59). To do.
- **All the voices, in every variant, with the sound of each people.** Generate every voice of the game. The words are adapted to each people, not only the timbre. Once the voices are made, effects are added in post-production for the voices of the peoples. Specified: BACKLOG O1.79. To do, before 6 January 2027, when the voice service closes.
- **16:12 · Integrate what is finished before starting more.** The owner asks whether finished missions are integrated before new ones start. Eleven deliveries had waited, some for five hours. Applied from now on: a finished delivery is reviewed, tested and published first, then its place is used again. Specified: MISSIONS. In force.
- **18:38 · Use the API instead of waiting for a place.** The owner asks, angrily, why the waiting jobs were not started on the API. Two bounded jobs waited for a Claude place or for DeepSeek while three OpenCode places and 90 $ of credit were free. When the four Claude places are taken or DeepSeek is at its limit, a bounded job starts at once through the API. Specified: CLAUDE_PROJECT.md « Forfait d'abord, crédit API ensuite ». In force.
- **18:42 · The full series of voices is accepted, the Forged more robotic.** Accepted proposal, after listening to the 28 trial voices: make the whole series, 1,986 lines, for 6.74 $ at most. Added by the owner: the voices of the Forged sound more like robots. This is done in post-production, on the recordings, without paying again. Specified: AUDIO_PLAN §12, BACKLOG O1.79. To do.
- **18:46 · Codex reviews how the models are chosen, and repairs it.** The owner judges that the tooling session sabotages the work and refuses to follow instructions. Codex CLI is launched on the OpenAI API with Astra 6.3, medium effort. It reviews the rules that choose the models and repairs what the tooling session broke or applied wrongly. For this mission, the OpenAI API also serves code and review. Its report is shown to the owner in the conversation, whole, without filter or summary. Specified: BACKLOG O6.80. In progress.
- **18:53 · The dashboard follows the API credit of Codex too.** Specified: DAT §14.87, BACKLOG O6.82. In progress.
- **18:55 · The Forged take level B.** After listening to three levels of robot on eight lines, the owner chooses B: the intonation is almost flat, with a resonance of metal, and one pitch for each gender. Sable Nine follows, one step lighter. Specified: AUDIO_PLAN §12.5, BACKLOG O1.79. To do, on the recordings, once the filter is allowed by the tool (O6.81).
- **20:20 · Show the film of the interiors with the sound.** Specified: BACKLOG O1.78. The two films of the warehouse and the spaceport are sent at once, before the integration.
- **21:31 · Credit left for Codex on the API.** 35 $ are left on the OpenAI API, for the images and for the agents together. From the 6th of the month, 100 $ for everything. Read as follows by the tooling session: one purse for images, voices and Codex agents, 35 $ from this message until 6 January 2027, then 100 $ from each 6th to the next. Codex agents are therefore allowed on this credit, no longer for O6.80 only. The 20 $ over seven days for images and voices stay, inside the purse. Specified: CLAUDE_PROJECT.md « Limites et lancement », DAT §14.75, BACKLOG O6.84. In progress.
- **21:40 · Codex through OpenCode above 85 %.** When the Codex plan is used at more than 85 %, its agents go through the OpenCode CLI, on the OpenAI API credit. Same purse as at 21:31. Specified: CLAUDE_PROJECT.md « Ordre de choix », DAT §§14.74, 14.75, BACKLOG O6.84. In progress.
- **21:45 · The dashboard shows this purse and explains the rules.** The page shows the OpenAI purse and the Codex agents that go through OpenCode. A help button opens a full summary of the rules. The message says « brûlés », read as « règles ». Specified: DAT §14.87, BACKLOG O6.85. In progress.
- **21:39 · The Claude API credit starts again on the 7th, and 20 $ a week apply to it too.** The 100 $ run from the 7th of each month to the next. The limit of 20 $ a week also applies to the Claude API, counted over seven rolling days like the images and voices. Specified: CLAUDE_PROJECT.md « Limites et lancement », DAT §14.75, BACKLOG O6.86. In force at once by hand, in the tools: in progress.
- **21:50 · A version to play on the local network, always up to date.** The owner wants to play and send feedback. One version runs on this machine in development mode, open to the local network, and follows each publication of the branch. The message says « click exposé », read as « client exposé ». Specified: BACKLOG O6.87, README. In progress.
- **23:34 · The buildings stand still and the screen says « Reduced motion ».** The owner never asked for reduced motion. In the program, only two things stop the movement: the request of the device or the browser, and the option Reduce of the game, which is not the default. The game gave no way to refuse the request of the device, and the key that starts the picture was dead. Decided: the player has the last word. Specified: BACKLOG O1.80, DESIGN_SYSTEM_APP §14.137. To do, first.
- **23:34 · The way inside a building is not found, for example the water plant.** The owner looks for the water plant. Its panel now explains why it cannot be entered. The water plant follows the depot in BACKLOG O1.59.
- **23:35 · A building is seen being built.** Four stages of its model: the grounds, the structure, semi-finished, then finished, which is the full model. Both for the small model on the planet and for the full-scale model of the inspection. Specified: BACKLOG O1.81, DESIGN_SYSTEM_APP §14.138. To do.
- **23:43 · Everything has an interior that can be visited.** Every building, hull, dome, gate, garrison. The interiors are in scale and fully animated, with the people working inside. All pending interiors are tracked. Specified: docs/INTERIORS.md, the register of the 53 interiors, BACKLOG O1.59, O1.82, O1.83, O1.84. In progress with 3 served.
- **23:53 · Nothing says what an item is for before it is paid.** An item, an upgrade or an accessory does not tell its purpose. The owner had to place a mine to see what a mine does, and to pay for the bilge purifier only to guess its use. Decided: the purpose, in plain words and with its figures, stands beside every choice, before any payment. Specified: BACKLOG O1.85, DESIGN_SYSTEM_APP §14.139. To do, before the next interiors.
- **23:53 · The efficiency setting shows no output.** The panel says « preview » when the staff or the rate is changed, but no quantity follows. The owner wants the output that the previewed settings would give. Specified: BACKLOG O1.86, DESIGN_SYSTEM_APP §14.140. To do, with O1.85.
- **23:56 · The technology constellation does not show the accessories.** Observed: the chart leaves them out on purpose, and they only appear in the file of the building that makes them. Decided: they are drawn in the chart, attached to that building. Specified: BACKLOG O1.87, DESIGN_SYSTEM_APP §14.141. To do, with O1.85.

## 2026-12-27

- **00:05 · A level up starts on the first click.** No confirmation was asked, which punishes every unwanted click, and nothing says what the new level brings. Decided: no action that spends goods leaves on the first click, and the confirmation shows what the player gains. Specified: BACKLOG O1.88, DESIGN_SYSTEM_APP §14.142. To do, first part of the mission of O1.85.
- **00:40 · What works must move and be heard.** Buildings have no looped sound when the player comes close, and their animations are partial: fans do not turn, turbines stand still. When the production is zero, everything stops and the lights go out: this is required. When it runs, it runs, and it makes its own noise when approached. The owner judges that the fault touches almost everything, hulls and garrisons included. Specified: BACKLOG O1.90 (sound), O1.91 (buildings), O1.92 (hulls), O1.93 (garrison, gates, domes), DESIGN_SYSTEM_APP §14.143. Served for the solar field, the wind turbine and the water plant (2026-12-28). The 28 other buildings, the hulls and the garrison are to do.
- **00:55 · Nature covers the machines.** The owner found it: the sounds of the buildings leave with the ambience, and the sounds of the planet (birds, water) are too present and mask them. The ambience and the sound of the things must be set separately. Specified: BACKLOG O1.90, DESIGN_SYSTEM_APP §14.143. To do.
- **01:00 · Not only fans and turbines.** Look at each structure and imagine what should move, and how, if it were running. Specified: DESIGN_SYSTEM_APP §14.143, BACKLOG O1.91 to O1.93. To do.
- **01:08 · Every level and every fitted part is seen in the large models.** The level shows on the models placed on the planet, but the large models that can be explored all look the same: no difference for the upgrades, the accessories and so on. Each fitted element and each level must be seen in the models and in the animations. Keep a register of every possibility. Specified: BACKLOG O1.94, DESIGN_SYSTEM_APP §14.144, docs/VARIANTS.md. To do.
- **00:42 · Each accessory is modelled individually.** The owner learns that 81 of the 90 accessories share a shape on the hull and asks whether nobody took the trouble to model them one by one. Requirement: every accessory has its own model, on the hull as in the store. Specified: BACKLOG O1.94, DESIGN_SYSTEM_APP §14.144, docs/VARIANTS.md. To do.
- **00:56 · One probe pad per planet.** The owner accepts the proposal: one probe pad per planet, whose level raises the quota to 5, 10 then 15 probes a day. Unlike the proposal, the extra pads that exist are not kept: they are removed and reimbursed. Specified: BACKLOG O5.25, GAME_BOOK §18, DESIGN_GUIDE §3.4.1. To do.
- **01:09 · Garrisons consume materials when they fire.** Every garrison unit needs a material to fire at all, and can use at least two other materials, when available, to fire better. Consumption happens only while firing. Example given: the cannon needs ore; the orbital cannon needs ore, deals 50% damage with ore alone, 75% with light steel added, full damage with heavy steel added. Do the same for every garrison unit. The owner remembers other rules with fuel cells or something else: find them and reconcile. Found: the only other rule is the daily upkeep of 0.2 fuel cells per installed unit, kept as it is. Specified: DESIGN_GUIDE §10.1.1, COMBAT §30, BACKLOG O4.25. In the game since 14:27 on 27 December.
- **01:09 · Question: service crews.** The owner does not understand how the crew of a service (telescope, probe pad) acts, which systems use it, and sees no penalty for too many people. Answered: there is none, extra people bring nothing. The screen must say it. Specified: BACKLOG O5.26. In the game since 14:27 on 27 December.
- **01:21 · Dismantling does not say what comes back.** The confirmation announces half, but half of what: ore, gold, the first construction cost, everything invested since? The player must see the exact goods and amounts before confirming. Specified: DESIGN_SYSTEM_APP §14.142, BACKLOG O1.88. In progress.
- **01:29 · Each planet has its own hour and its own weather.** The planet view shows day and night and weather (sunny, cloudy, rain, storm, wind and so on). One game day stays the same for everybody and everybody uses the same clock, but each planet has a fixed shift drawn from its seed: at the same moment one is at midnight, another at sunset, another in the morning. The weather follows a schedule drawn from the planet: some worlds are more often sunny, others windier or rainier. The ambient sounds follow the weather and the hour. Specified: DESIGN_SYSTEM_APP §14.145, BACKLOG O1.95 (hour, sky, light) and O1.96 (sounds). To do.
- **01:42 · Training the population is set with a pentagon.** Typing five percentages by hand is tiresome and leads to mistakes. The owner wants a five-pointed figure where a cursor is moved, with the percentage shown at each corner, in steps of 5 % to avoid broken values. Replaced the same night by a radial map, see below. Specified: DESIGN_SYSTEM_APP §14.146, BACKLOG O1.97. In the game.
- **01:45 · Trades: a radial map, not one cursor.** The owner replaces the single cursor: the player drags a handle on each ladder, from the centre to the corner. Specified: DESIGN_SYSTEM_APP §14.146, BACKLOG O1.97. In the game.
- **02:05 · The farm: three foods that are not equal, all eaten by Humans and Vess.** The first idea of the farm was three alternatives that are not equivalent, each eaten by both biological peoples, so that every planet has a high chance to feed its population, more or less well. Staple rations are the reserve food of both, with a lower efficiency, for example 75 %. Preserved food is the fine food of the Humans, cultured meals the fine food of the Vess. A level 2 farm can make two foods at once and consumes the resources of both, a level 3 farm all three, provided the resources are there. Decided by the project, then accepted at 02:25: the fine food of the other people feeds at 50 %, the farm shares its present capacity between its foods, and the silicon diet of the Vess disappears. Specified: GAME_BOOK §§9 and 12, DESIGN_GUIDE §§4.2 and 5.1, BACKLOG O5.27. To do.
- **02:25 · The farm: the three choices are accepted, and the start keeps its supplies.** The owner accepts the three proposals of the project: the fine food of the other people feeds at 50 %, the farm shares its present 10, 20 or 40 batches a day between its foods, and the silicon diet of the Vess disappears. The project also proposed to raise the first supplies so that no start loses days of life: refused. The start becomes a little harder, which the better farms make less pressing, so the initial supply does not change. Specified: DESIGN_GUIDE §4.2, BACKLOG O5.27. To do.
- **03:16 · Question: what is this key of the ship panel for?** With a picture of the tablet: the round target beside the name of a probe goes on and off with no visible effect. Answered: the chart follows the craft. It is on as soon as a craft is chosen, so the chart is already centred, and a craft moves too slowly for the difference to be seen. The only explanation is a tooltip, which a finger never opens. Decided by the project: the key says its state in words and each press is seen on the chart. Specified: DESIGN_SYSTEM_APP §14.147, BACKLOG O1.98. In the game since 13:29 the same day.
- **03:25 · Everything is debited as it is used, never at the signature.** The owner sees the fuel of a trip taken at the departure, and is not sure about the other consumables. Requirement: a flow is the norm for everything. The fuel burns along the trip. A construction takes its goods as it progresses, and stops when a resource needed to finish it is missing. The player can abandon it: this is like a demolition, and half of what was already debited comes back. Specified: DESIGN_GUIDE §6.0, BACKLOG O5.28, O5.29 and O2.52. In the game: constructions, levels, trips, then every other work since 2026-12-28 (DAT §14.164).
- **04:15 · Integrate every finished mission before the plan runs out.** The owner asks that all finished missions be integrated before the Claude plan is used up. Rule: when the five-hour window no longer covers both the integrations to come and a new mission, the integrations come first and new Claude missions wait for the window to reopen. In force.
- **13:42 · Weather bulletin, solar buildings, days of different lengths.** (1) A click on the weather opens the weather bulletin, with the expected hours of dawn and sunset. (2) Solar buildings that recharge the fuel cells, whose efficiency depends on the sun. (3) Each planet has its own length of day and night, drawn from its seed at creation: some worlds have only 10 % of daylight, like Norway, others the reverse, like Antarctica. (4) At least 6 hours of sun are needed to reach 100 % of efficiency. (5) A telescope of level 2 shows the weather forecast of a planet in range. Decided by the project, open to review: the 6 hours are game hours of the 24-hour game day, and below them the efficiency is in proportion; the solar building makes fuel cells from the sun and its crew, without crystal, slower than the refinery. Specified: DESIGN_SYSTEM_APP §14.145 and §14.151, DESIGN_GUIDE §6.1, GAME_BOOK §10, BACKLOG O1.99 (day lengths and bulletin), O5.30 (solar building), O2.53 (forecast by telescope). In the game, the forecast by telescope included since 2026-12-28.
- **14:14 · Solar and wind power only help out.** Answer to the open question on clouds, with an addition. (1) Rain, storm and clouds lower the output of the solar field. (2) A wind turbine is added; it works better with wind and storm. (3) Both make a tiny quantity next to the crystals and compete with them only from afar. They are to energy what the fixed extraction of a mine without a deposit is to minerals: a way to get by. (4) To be balanced so that with two or three garrisons already they are not enough. Decided by the project, open to review: « garrison » is one deployed unit, which uses 0.2 cells a day; one solar field and one wind turbine per world; neither needs a crew. Specified: DESIGN_GUIDE §6.1 and §6.2, GAME_BOOK §10, BACKLOG O5.30 (solar) and O5.31 (wind). In the game.
- **14:24 · Solar and wind power: the reading is confirmed.** The owner agrees that « garrison » means deployed units, each using 0.2 cells a day, with one solar field and one wind turbine per world that need no crew. With them a world can be defended by two or three guns, but no more. They help out and balance the start of the game. The first figures of the project kept one or two units on average, so they are raised to keep two or three. Specified: DESIGN_GUIDE §§6.1 to 6.3. In the game.
- **15:27 · Ages: show how many people pass from one to the next.** The owner thought of a rule where births add children only, children become adults, adults become seniors and seniors die, so that a world without births dies little by little. Answered: this is the rule in the game since the second population model, with its daily shares by people. Requirement: the rule does not change; the screen shows the number of people passing from each category to the next, for each people. Specified: DESIGN_SYSTEM_APP §14.154, BACKLOG O1.100. In the game.
- **15:30 · A graph of the population to come, on pictures first.** Beside the numbers, a graph with forecasts at 30, 60, 90 and 120 days, four shades, and one colour per people, which shows the evolution. Before any code, the project shows fictitious proposals as pictures, and the owner says whether the graph is kept. Three pictures shown the same day; the choice is below.
- **18:23 · The graph of the population to come: proposal C.** The owner chooses the third picture, « the ages in each column », and so agrees to the graph. Accepted proposal: for each people of the world, one group of five columns, today then 30, 60, 90 and 120 game days, in the colour of that people. Each column is cut by age in shades of that colour: adults, children, seniors; for the Forged, in service and worn out. The total stands above each column and one sentence says what the world becomes in 120 days. The shades show the ages, no longer the four dates. Picture: docs/design/prototypes/population-forecast/c-ages.png. Specified: DESIGN_SYSTEM_APP §14.154, BACKLOG O1.100. In the game.
- **18:24 · A new work is never refused for lack of stock, the player is warned.** Answer to the question on works that can all stop together for lack of ore. The rule stays. A player who manages badly and gets stuck has chosen it: the game already warns well. A player may also start works without having enough at that moment, because the goods are to come from elsewhere. Requirement: say that the stock is not enough, never prevent the start. Found: the game warns when the store does not cover the whole work, but still refuses when it lacks the first hour. That refusal is removed. Specified: DESIGN_GUIDE §6.0, BACKLOG O5.32. In the game.
- **21:17 · The Codex plan is open again.** The owner announces that the weekly Codex plan is fully recharged. Missions may run again through the Codex CLI on the plan, with Astra 6.3 at effort `high` or `persistent`. This ends the closure noted until 31 December. The limits of CLAUDE_PROJECT.md stay: four Codex agents, no start under 8 % of the week left. Applied at once.
- **21:47 · The tooling session works on the tooling, and nothing else.** The game coordinator leads the game and works on it without being steered. The tooling session no longer corrects journeys or game code, no longer takes a place for them and no longer proposes an order between missions. Applied at once: `played-fixes-13` is handed over with its patch, the slices of the browser campaign stop, and the tooling session starts one only when the coordinator asks. Specified: BACKLOG O6.83.
- **21:57 · The choice « When silicon runs short » makes less sense.** The owner notes that these options in the planet stats lost their meaning since the meals and the farm were changed (O5.27). Requirement: look at what the choice still decides, and correct or remove it. Decided by the coordinator the same evening, open to revision: the choice leaves the game. Vess eat every food, so cultured meals no longer keep anybody alive, and the parts of the Forged take very little. The world serves the parts first, then shares the rest between its industries and farms in proportion, as for every other resource. Specified: BACKLOG O5.33, DESIGN_GUIDE §3.2-v2 n).
- **23:10 · A level 3 mine may become a « generic mine ».** The owner asks how the three levels of a mine work, and considers this: a level 3 mine can change into a generic mining mode. The change restructures the mine for good and cannot be undone. The mine then extracts at the same time all the resources of the planet as trace mining, each limited to 2 T a day. The explanation was given the same evening and the six proposals below were accepted.
- **22:36 · The generic mine is agreed.** « Oui, les propositions pour la mine générique me paraissent bonnes. » Accepted, as proposed: (1) the generic mine gives 2 T a day of each of the 12 basic materials, 24 T a day in all, also of a material whose deposit exists or is exhausted, and draws nothing from any deposit. Never the crystals. (2) One generic mine per planet. (3) The crew of a level 3 mine. (4) The works are paid as they progress and the mine is stopped meanwhile. Its former deposit is free for another mine. (5) A confirmation screen shows before and after and says that the change is permanent. (6) A model and animations of its own. The price and the duration come from a balance simulation. Unit O5.34. In the game.
- **22:39 · Nothing shortens a construction.** The owner sees no population, no share of trades, no accessory and no research that makes constructions faster, and asks for ideas. Answered the same evening with six ideas; the choice is below.
- **22:47 · Shorter constructions: ideas 1 to 4 agreed, 5 and 6 dropped.** « 1 à 4 ok et 5 et 6 on abandonne car j'aime pas. » Accepted, as proposed: (1) before a construction, the screen shows its duration, what already shortens it and what could still shorten it. (2) Unemployed adults are assigned to the works with a slider: the more there are, the faster the works go, up to −30 %. They come back at the end. (3) The more engineers by trade the population counts, the more effective these workers are, up to −10 % more. (4) A research « Prefabrication », three ranks in the technology DNA, up to −15 % on the whole planet. Guards accepted with them: the effects multiply, a construction never goes below a quarter of its normal duration, and the goods are paid along the works, so faster works empty the store faster. The percentages are starting points, set by simulation. Ideas 5 and 6 remain excluded. DESIGN_GUIDE §6.0 and BACKLOG O5.35 specify the four accepted changes. In the game since 28 December, played in both languages.
- **22:50 · How to visit the inside of buildings; at least the depot.** The owner does not find in the interface how to go inside a building, and expects to visit at least the depot. The owner’s world has neither a spaceport nor a warehouse. The depot, one of the first buildings of a colony, has the same « Go inside » key at the top of its panel. A single line takes its place where an interior cannot yet be visited. BACKLOG O1.59, docs/INTERIORS.md. In the game since 2026-12-28, played and filmed; picture and film sent to the owner.
- **23:15 · What a radar covers stays on the chart, also in flight.** The telescope of the owner is under works, so the stars it showed leave the chart: that is normal. But the zones under the radar of a probe, or of any hull, must stay on the chart as long as they are in its range. Found: the probe of the owner was in flight, and the rule hid what a flying ship covers, except for a probe with a telescope, while the chart drew the radar circle all the same. Decided: every hull shows what its radar covers, stopped or in flight, with the same reading in both cases. Specified: GAME_BOOK §4, DAT §14.92, BACKLOG O1.102. In the game.
- **23:29 · A probe is a real tool of exploration.** The owner makes the rule precise. While it flies and all along its course, a probe or a hull shows everything that enters its radar. This gives the probe its true role: sent to any point of space, it can discover planets; the captain can then send other hulls there while these worlds are visible, or try to contact their owner. The probe becomes an important and strategic object of space exploration, which can be posted in several places, and adversaries can of course come and destroy it. Checked the same evening: a course to a free point, a long watch once stopped, the dispatch of hulls and the hail of a visible world, and the attack of a probe already exist; only the sight in flight was missing. GAME_BOOK §4 and BACKLOG O1.102 cover the rule. In the game.
- **23:37 · A hull lights the space of others while it crosses it, and a probe keeps a journal that dies with it.** Two parts. (1) During its flight, when a probe or a hull crosses the space of another player, it shows what enters its radar. What leaves its range is no longer shown. (2) The journal of discoveries, proposed at 23:29, is agreed, in another form: it lives WITH THE PROBE. A destroyed probe takes its intelligence with it, on purpose. A click on the journal of the probe shows on the chart what it discovered on its way, as transparent elements at 25 % of opacity, with a text journal to read. These elements cannot be selected: they are only drawn, with the visible stats collected during the crossing, a snapshot of the last visit just before the sight was lost. No message in the mailbox, which would survive the probe. Decided by the project, open to review: only probes keep a journal, of every level; what the probe still sees is drawn as usual, not as a memory; the journal is erased whatever way the probe is lost, out of fuel included; whoever holds the probe reads it. GAME_BOOK §4 and BACKLOG O1.102 and O1.103 cover the rule. Sight is in the game. The journal is in the game too, proven in the database and played in both languages, wide and phone.
- **23:40 · What is made keeps the level of its making.** A probe keeps the level it was built at. When the level of probes rises, only those built afterwards have the new level; earlier ones keep theirs. This must hold for everything that is made. The owner asks whether it is the case today. Checked in the code the same evening: yes. A probe writes its level on itself when it is built, and its sight, its burn, its price at a loss and its picture read that level, also after a stay in a cradle or a sale. A turret, a cannon or a tank does the same, from the moment of the order. Accessories and engines, armour, weapons of a higher level are separate objects: a hull keeps the one it carries until its owner installs another. Hulls, colonizers and ground vehicles have no level. O1.103 includes tests of the probe and tank under GAME_BOOK §4. The sale test begins with the lot in custody. The public list accepts sized hulls only. The database runs pass at both speeds.
- **23:52 · A retool announces a duration and happens at once.** The owner saw the review give the time of a retool, then the mine change instantly. Expected: the announced time is taken and the mine shows as out of service meanwhile. Found in the owner's game: the world is ruled by industrialists alone, and their privilege (GAME_BOOK §11, forge world) changes one building at once, once every 24 game hours. Two mines carry that mark. The defect is the review: it prints the long duration and only says that the government « may » do it at once. Decided, open to review: the privilege stays, because it is canon and written on the card of that government. The review states what will really happen, at once or in the exact time, and when the next free change comes. A timed retool keeps the mine stopped, dark and silent until its end. Specified: BACKLOG O5.36. In the game.
- **23:56 · Three retools in a row in much less than 24 minutes.** The owner asks whether the delay is 24 seconds in this game. It is not: at ×60, 24 game hours last 24 real minutes. Measured in the owner's game and its log: 23:13 a timed retool of 24 minutes, while the personal ship was away; then two at once, at 23:48 and 23:51, on two different mines, because the ship had docked and gives the industrialist government. The free change was counted building by building, so a world with five mines had five of them. Decided, open to review: one free change every 24 game hours for the WHOLE world, as DESIGN_GUIDE §4.1 says « at most one switch in 24 h » for the government of a planet; the others take the announced time with the mine out of service. Specified: DESIGN_GUIDE §4.1, BACKLOG O5.36. In the game.

## 2026-12-28

- **00:14 · The player suspends works, and they stay suspended.** The owner wants to be able to suspend works, which also suspends their cost, « but do not reactivate it », and asks for an opinion. Read as: nothing but the player's order starts them again, neither a full store nor the end of other works. Opinion of the project: yes. A player may need the goods elsewhere while keeping the work. Decided, open to review: the progress is kept, nothing is taken and nothing is given back, without limit of time or number. Workers sent to the works (O5.35) are free again. The next works in line get the goods. A level keeps its building out of service while suspended, otherwise a suspension would cost nothing and works would be opened everywhere; the review says so. Specified: DESIGN_GUIDE §6.0, BACKLOG O5.37. In the game since 28 December, with O5.35.
- **00:22 · Prices of a port in kilograms, and a proposed price that leans on our balance.** Four points. (1) The prices of port services are set and shown in kilograms, not in tonnes, or small cargo hulls have no chance. (2) The owner expects several rounds of balance on these prices. (3) As for the market, a reasonable price is proposed from the snapshots that players never see. (4) That proposal weighs the rates of the market against our own balance, and the weight favours our balance. EXCHANGE §§11.5 and 12 and BACKLOG O3.13 give one proposal for ports, fuel rates and sales. BALANCE_LOG Rounds 64–66 test the weights and the port margin. The counter quotes provisions by 100 kg and keeps every fixed price at its original value. Published on 28 December: database trials at both speeds and sixteen played views pass. A normal call of a small cargo costs 21 of its 60 units and leaves a full load a profit of 39 units.
- **00:30 · Training consumes food, not light steel.** Changing the trade of residents makes no sense paid in light steel. It must consume food: during the course they live in the training centre without producing, and study for new skills. Found: 1 kg of light steel per pupil, taken when the class opens. Decided by the project, open to review: a pupil takes one extra daily ration on top of the ordinary one, of what their people already live on, so food for Humans and Vess and cells for the Forged, who do not eat. It is taken along the day of the course, never in advance. Residents are served first; when food is short the course waits, nobody loses their trade and nobody dies of it. Specified in DESIGN_GUIDE §4.4, DAT §14.159 and BACKLOG O2.54. In the game since 28 December.
- **00:52 · Population retrained without light steel.** The owner set new shares without any light steel, saw them as done, and asks that this bug is not carried over to food. Checked in the owner's world and in its seven saves since 22:30: no light steel, no specialist, nobody in training; the order of shares waits in the server as it should, and no gain is given. The defect is the screen: the wanted share stands in large figures with its gain as if it were real, today's share is in small print, and one thin line says that training waits. Decided, open to review: an order with nothing to pay it stays accepted and waits, as for every work (2026-12-27 18:24), but what is real stands first. Specified in DESIGN_SYSTEM_APP §§14.146 and 14.163, BACKLOG O2.54. In the game since 28 December: played with an empty store in both languages, the share stays at 0 % until a class has ended.
- **08:58 · The weather changes nothing on the ground.** The owner sees no visible effect of the weather on the environment of a planet: the trees, for example, but not only them. Expected: the whole place answers its weather. Unit O1.104.
- **08:58 · The large models show the same building twice.** All the later models have one defect: in the dedicated view the high level is the map model beside a smaller copy of itself. In the first models the dedicated view holds the map model AND a second part, the machinery, which the map does not show and which is different. Showing that hidden part is the whole purpose of « Show models ». The owner calls the mission failed. Checked in the picture of the mine, the gas well, the generic mine and the farm sent this morning: true. The cause is our own order, which asked for large models that follow the placed ones. Rule corrected in DESIGN_SYSTEM_APP §14.144, unit O1.105.
- **08:58 · An industry with no workers shuts down.** Lights out, no animation, output zero. This answers the question of O5.38. Services keep the rule of 2026-12-25 as the owner wrote it for them: they slow down.
- **08:58 · The speed of the clock, set from inside the game, in development only.** The owner asks where to change the clock ratio of the test version. Nowhere today: it is fixed when the version starts, at ×60. Requested: in the Time window, in development only, a round dial that sets the multiplier of the game clock. Unit O6.91.
- **09:12 · Does the other captain see my ship, and how questions are asked.** Two points. (1) Exploration in flight works. The owner asks whether another captain saw the ship as soon as it entered the radar of one of their worlds or hulls. Checked in the code: yes, at once, in flight or stopped. `instruments` counts the telescope and base sky of every world they own, the telescopes shared with them and the radar of each of their hulls and probes. The ship then appears under Defense, Contacts, with its name, class, size, position and owner. A level 1 telescope adds the heading, level 2 the destination, level 3 the cargo and the fittings. It leaves the list when it leaves the circle. The personal ship never appears. Found missing: no alert tells the captain, and the galaxy chart draws no foreign ship unless its transponder shows it to a friend. (2) Any pending question to the owner is put with the question tool, as boxes or choices, with a recommended option and the pros and cons of each.
- **09:18 · Do the Forged grow with births?** The owner built no Forged and sees their number rise when the birth rate rises. Checked in the owner's world and in its ten saves since 23:49: the total stays at 54.0k, without a workshop, and births only add Humans and Vess. What rises is the count of worn Forged, from 25.6k to 31.7k, while those in service fall from 28.4k to 22.3k, about 1 % a day. No bug in the count. The screen is at fault: it shows a growing figure without the total beside it, and nothing says that a workshop overhauls them. Unit: BACKLOG O5.39.
- **09:18 · Four choices of the owner.** Answers to four questions put as choices.
  (1) Warning when a foreign ship enters a radar: « I choose per instrument ». Accepted proposal: a switch on each world, hull and probe, on for worlds at first, off for hulls and probes. BACKLOG O2.55.
  (2) Foreign ships on the galaxy chart: « Yes, all in radar ». Accepted proposal: drawn live with name and owner, plus heading and destination when a telescope gives them. BACKLOG O2.55.
  (3) Probes of a Crusader: « Keep 5 a day ». A planet with a better pad stays the better place for exploration.
  (4) Sound of a storm: « A little louder ». Accepted proposal: rain and wind about 3 dB above a calm day. BACKLOG O1.96.
- **09:20 · The Forged do not grow.** The owner confirms the answer of 09:18: their number does not rise. O5.39 stays, for the display only.
- **09:36 · Announcements, and trade between two captains in person.** To discuss before any specification. The owner proposes: (1) in the market, a place for announcements seen by the whole universe: a good, for example fuel cells, an amount and a mandatory expiry date; anyone learns what you look for and can open a chat. (2) In a chat, a captain can share the absolute position of their commander ship without revealing their assets. (3) Two fleets meet and their cargo ships board each other: each chooses what they give, the other sees it, both see whether it can be done (slots, containers, load after the exchange), and both must agree to close it. (4) During the meeting either captain can switch to attack, after a confirmation, and the screen goes to the assault. The risk is intended. It is another way to trade beside the market, and it gives the chat a real depth. Unit O3.14, on hold until the discussion ends.
- **10:19 · Trade in person, first answers of the owner (O3.14, still in discussion).**
  (1) Meeting: it is interactive and needs both commander ships. Each captain sends a fleet that includes their commander ship to the chosen point. The announcer chooses the point; the other accepts or proposes another point, and the roles turn until both accept. The point must be in deep space and inside the radar of one of the two captains, never in unknown space, where it could fall on something that exists.
  (2) What may change hands: resources; items, that is accessories, ship parts and packed vehicles; people and characters. Not whole ships.
  (3) After an attack during a meeting, only the victim knows. No public record.
  (4) A new account that docks for a trade: accepted proposal, « its docked ships are at risk ». After a clear warning only the ships at the meeting lose the shield, until they leave. Its worlds stay protected.
- **10:20 · Filters of the announcements (O3.14, still in discussion).** Three filters that combine: « known », someone visible in my radar; « reachable », someone within reach of any of my fleets; and any chosen resource, item, accessory or plan that I am looking for. Example: this item, reachable.
- **10:31 · Trade in person, second answers of the owner (O3.14, still in discussion).**
  (1) « Reachable » is a filter and nothing more: the board never shows where an announcer is, not even roughly. A place appears only once two captains have talked and agreed on a meeting point. The owner asks how the game computes that two captains can reach each other.
  (2) On an attack the commander ship escapes home at once. Accepted proposal: it stays impossible to lose, the other ships fight and the cargo is the stake.
  (3) The number of ships is agreed with the point. Accepted proposal: the proposal states a maximum, applied by the server to the ships that dock; others may lurk nearby and be caught by a radar.
- **10:37 · Artificial land.** Owner idea, to discuss: a highly advanced structure builds artificial ground. A small world can gain one plot, a medium world two, a large world three. The artificial plots stand outside the main land, beside it, joined by a small bridge once built. It is a DNA structure: the seed of a world may lack it. Like any other DNA, its schema can be bought and imported, even to a world that lacks it. The owner also asks how, when and with what schemas are made. Unit O5.40, in discussion.
- **10:40 · Facts found for O5.40 and O3.14.** Code read: a schema is printed at an active spaceport of an inhabited world that has studied the design, for the materials of the study, in 6 game hours, and a finished copy is used up when read. A world whose DNA lacks the design refuses the imported copy (`technologyMissingPlanetTechDna`), against what the owner says of DNA schemas: question put to the owner. For O3.14, told to the owner: two captains are reachable when a legal meeting point lies within the there-and-back range of one fleet of each, for its fuel and food. The answer is yes or no, worked out once per game day, with a small secret fixed error.
- **10:48 · Artificial land, first answers of the owner (O5.40).** (1) « What if any schema can be bought and applied but if it lacked in the planet then the imported DNA can only be built on the artificial land? In this case, artificial land should be an expensive but basic DNA, always available. You thoughts? » This replaces the morning idea that the seed may lack the structure. (2) One plot per level, as proposed: level 1 one plot, level 2 a second, level 3 a third; a small world stops at level 1, a medium one at level 2. (3) The structure stands outside the plots, as proposed: on the shore, at the foot of the bridge. (4) Late game, plus upkeep, as proposed: heavy steel, fuel cells and gold, several game days per plot, people and energy, then a permanent consumption of energy without which the plots stop working.
- **10:49 · Artificial land, last answer (O5.40).** The schema carries the level limit of the world that printed it (« The printer's limit »). The details told to the owner before this answer, open to objection, are written with the design in DESIGN_GUIDE §6.4.
- **10:52 · Announcements and trade in person approved (O3.14).** « The trade are validated, so add them to the backlog » (typing corrected). Approved: the whole page of EXCHANGE §13, with its lines marked (P): offers of both kinds, the « reachable » calculation, a meeting date, the point picked inside one's own radar, the commander ship without long sight and its world without help meanwhile, both captains present, governors and assigned characters kept out, « fits » or « short by 12 t », any change cancels both agreements. Split into units O3.14 to O3.17.
- **15:00 · The generic mine needs a crew (O5.41).** Question put to the owner with three answers: needs a crew (recommended), keeps working alone, works alone but slowly. Answer: « Needs a crew (Recommended) ». Accepted text: it uses the crew of a level 3 mine and stops when nobody works there. One rule for every industry, and what is seen matches the output. Generic mines already running without a crew stop until staffed. This replaces « the separator runs alone ».
- **22:36 · Planet stats is cluttered, and a rule for every screen.** The owner is angry at the window as it stands. (1) The graph of the Forged has a style completely different from the others. (2) Some figures appear two, three times or more. (3) The figures of the generic mine sit in the Work tab, where they do not belong. (4) The Forged take far too much room. (5) « Next shortage » comes back in the middle of the Population tab. Rule given: « You must from now on, when integrating any UI change, check for clarity, avoid cluttering and absolutely avoid stupidly worded texts if you can make a simpler representation, and avoid any double info on a screen or a block of screens. » Specified: CLAUDE_PROJECT.md « Exigences du responsable », DESIGN_SYSTEM_APP §14.190. Unit: BACKLOG O1.107. The artificial land, ready to publish, waits for the same check.
- **22:40 · Works that do not start, and a crew forgotten.** The owner gave a crew to a new spaceport on Kala and the works did not start. After suspending and resuming them they started, but without the crew: it had to be chosen again. Found in the owner's world: (1) a work waits until the store covers its first hour at the pace of its crew. A crew works faster, so the same store that starts a site without a crew does not start it with one. (2) Resuming sends nobody back, by an old choice (O5.37). Both change: the crew never raises the amount needed to start, and resuming brings the crew back. Unit: BACKLOG O5.42, DESIGN_GUIDE §6.0.
- **22:47 · The workforce is a slider.** « I think workforce should also be a slider with a mark on the sweetspot and a button like the service (fit for if not enough available). Yes, you can over workforce as always so the slider is from 0 up to all the workers available in the planet. » Unit: BACKLOG O5.43, DESIGN_SYSTEM_APP §14.191.
- **22:51 · A site that lacks a material: the rule stays, the amount is shown.** The owner saw the spaceport stuck while ore came in, and asked for the condition. Fact: a waiting work starts again once the store covers one hour of its work (about 4.2 T of ore there), which no screen said. Three choices offered: slow down to the pace of the supply, restart after about ten minutes of material, or keep the rule and show it. Answer: « Keep it, show the amount ». Accepted text: same rule, and the screen says « Restarts at 4.2 T of ore, in 7 hours ». Unit: BACKLOG O5.42.
- **23:00 · An Industry tab in Planet stats.** « I think we miss a tab on the planet stats for industry which should show the building and services stats like input, output, crew optimals and SL (0 to 100%), and clicking on any of them opens the relevant building or service. » Work is refocused on the population: where they work and how (workforce, building crews, shifts) and its projections, without the building figures, which move to the new tab. Unit: BACKLOG O1.108, DESIGN_SYSTEM_APP §14.190.
- **23:15 · Search and filter in the technology tree.** « We should be able to search and filter by kind the DNA tree. » Unit: BACKLOG O1.109, DESIGN_SYSTEM_APP §14.192.
- **23:16 · The Forged still take the right-hand panel, and « Adults on works ».** With two pictures, the owner says the interface is obsessed with the Forged: in the panel at the right of the map they have a total, a bar, two counts, a wear rate, two paragraphs and an alert, where the other peoples have one line. In Planet stats, « Adults on works 0 / Of whom waiting for goods 0 » is unclear: the owner guesses it means the construction crews. The owner asks whether the coming rework of the statistics fixes this. Applies to BACKLOG O1.107: one line per people in the panel, and construction crews called so, shown only when there are some.
- **23:18 · Recycling the Forged, and throwing stock into orbit (ideas, to discuss).** (1) The workshop that makes and overhauls the Forged should also recycle them: the captain who does not want to repair them all, or wants fewer inhabitants, gets a fraction of their building cost back and the number goes down. Unit O5.44. (2) A new accessory of the spaceport, an « orbital waster »: choose any resource and any amount, launch, pay a little aluminium and some fuel, and the stock goes into the orbit of the planet as the same tons of scrap. The original materials are lost, which spares any change to the warehouse. Scrap in orbit adds damage at landing, for one's own ships and allies too, and the recycler can collect it later. A short-term way to handle excess stock, with drawbacks, as a last resort. « Thoughts? » Unit O5.45.
- **23:30 · Forged recycling decided, the orbital waster dropped.** (1) Refund: « Half, a quarter if worn (Recommended) » of the light steel and silicon of the building cost; the fuel cells are spent and never come back. (2) The orbital launcher is abandoned by the owner (« looks a bad idea now »): collected again, cheap water would become steel. New idea, to discuss: the smelter burns unwanted resources to ashes against fuel; the player pays to waste, a last resort for the short term (O5.45). (3) Scrap that damages a ship coming down from orbit stays a wanted idea, but this scrap comes from battles only, as in the original idea (O4.26).
- **23:43 · Debris fades slowly and strikes whoever passes (O4.26).** « Debris should fade yes but slower, make them 1.5 % of the remaining per day unless only 0.1 T is left, in this case they just fade. » The hit is proportional to the total debris the hull passes through. In orbit: hits while orbiting, one hit on landing and one on leaving. Debris also exists in deep space: like the damage of the star fields, a hull that crosses a field during a trip takes a hit too. Replaces the 10 % a day of DESIGN_GUIDE §10.4.
- **23:46 · Dumped cargo leaves no debris; the smelter can burn stock.** Two answers with the choices tool. (1) « It scatters, no debris (Recommended) »: cargo thrown out by a ship disappears, debris comes from battles only, and nobody can build a cheap minefield (O4.26). (2) « Steel stops meanwhile (Recommended) »: the proposal to burn excess stock is accepted: from the stock window, one resource and an amount; the smelter stops its steel while it burns; 40, 80 or 160 T a day by level at its best crew; 1 T of star fuel for 10 T burned, both taken little by little; nothing comes back; it can be stopped at any time (O5.45).
- **23:47 · Debris annoys, it does not punish (O4.26).** « This debris hits and damage have to go through a balance round, don't make it punishing, just annoying, like some hit points at best. Especially recurring hits of orbiting must be very low, not to endanger a hull unless left unattended and unsupervised for a long period. » (The owner typed « supervised », read as « unsupervised ».)

## 2026-12-29

- **01:25 · The workforce slider must be on every building.** « the workforce slider only is applied to some building, how can you say something is finished and it was done not even on a quarter of the gadgets? » Finding: the published version has a slider on the 8 production buildings only, and a bare number on the 21 services and military lines. The new one, not published yet, hid the services' slider behind a fold and left the crews of construction and level-up on an older range. Decision: one control, inside the block of the service shift as today, everywhere a crew is set: production, services, military lines, construction, level-up and the crew of a running site. Only the solar field, the wind turbine and the artificial land have none, since nobody works there. A test goes through the whole catalogue. A thing is called finished only once it is published and every place that has it was counted. Unit: BACKLOG O5.43.
- **01:33 · One coherent building panel.** « Gear fabrication should be a collapsible block (collapsed by default, like shifts on services). As a general note, you really suck at maintaining a coherent UI. Make a full sweep and harmonize the building blocks UI. » Decision: the closed block of the service shift is the model. Every block of every building panel uses one component: icon, name, its one key figure on the closed line, the same mark to open, closed by default, amber when it needs the captain. Gear fabrication, crew, production, recipe, storage, landing, hulls, units, plans and every other block follow it, in the same order in every building. The sweep covers the whole catalogue, buildings at work, stopped and under construction, and a test refuses a block made any other way. Unit: BACKLOG O1.110.
- **01:33 · « I still don't see the farm L2 in my run. »** « I still dont see the farm l2 in my run despite being something asked a few days ago. what the status of the backlog? I feel like you have forgotten to integrate some developed features or you have clearly lost them. » Requirements: find why the level 2 farm does not reach the player, correct it, and compare every delivery with the published game. BACKLOG O5.27. Finding: the feature is published; the DNA of Kala limits its farm to level 1, like 24 % of 4,000 starting worlds measured, and the panel only says « Max level ». No delivery is lost; six were finished and unpublished, five of them went live at 01:36.
- **01:45 · The DNA keeps its limit on the farm, and the panel explains it.** Answer to three choices (level 3 everywhere, at least level 2, keep the limit). Accepted: « Keep the limit, explain it »: planets stay very different and good farm worlds are valuable; Kala stays at one food for good; the panel clearly says that the DNA of this world stops at level 1. Decided by the coordinator: the same words for every building that stands at the limit of its world, because any of them meets the same silence. BACKLOG O1.111.
- **02:03 · Workers and engineers on a retool.** Verbatim: « can't affects workers and engineers.does not seams to affects.retooling ». Read as: during a retool the player cannot assign workers or engineers, and they do not seem to shorten it. Checked at 02:05: true, no crew exists for a retool. Decided by the coordinator: the same rule and slider as a construction, because two works that look alike must behave alike. BACKLOG O5.46, DESIGN_GUIDE §6.0.
- **02:15 · Where a stock can be spent.** « In the stock inspection modal, it would be very useful another block of “can be spent” and the icons are shown in a second modal and can be clicked to open immediately the relevant block. The “can be spent” should only exist in this view for resources, don't put it everywhere. This is for better UX, so the user who has a high stock can easily find how and where to spend it. » BACKLOG O1.112.
- **12:20, recruitment is foggy.** « We really need to explain better how recruitment works... because I have received several refuses to open a pod, once I raised the price without even knowing it and why, I still dont understand how much I am going to pay to open a pod.... everything is foggy from the player prospective and the codex it explain a little but still doesn't make it understandable. » Checked in the owner's world: 11 refusals for 3 pods opened. The screen opens on ore, the dearest good (79 T when Kala held 61 T), never shows what the world holds, and its price changes at each galactic count without a sign. Specified: O1.113, DESIGN_SYSTEM_APP §14.200, DESIGN_GUIDE §11.4. Not in the game yet.
- **20:03 · A checkbox instead of typing a name.** « “Type Nil Linirin to confirm.” this way to confirm is not mobile friendly and even on desktop this is tiresome. Make it a checkbox that enables the proceeding button. » Then, 20:04: « All typing confirmations should be a checkbox. » Counted in the code: five screens, eleven decisions, all changed together. BACKLOG O1.117, DESIGN_SYSTEM_APP §14.208.
- **20:16 · An unlock belongs to its planet.** After unlocking the Signal Mirror, whose text ends with « Fitted for 10 T light steel, on a ship stored in a warehouse of one of your worlds or docked on your large combat hull »: « Which makes me wonder if an unlocks is attached to the account while it is supposed to be attached to the planet and its hulls, items, schemas and buildings. Which means that even a passive unlock like any accessory or study should only apply to the planet where they were unlocked and theirs constructions and never globally. » Checked in the code: `tech_unlocks` holds one row per planet, no table per account exists, and every reader of an unlock asks for one planet. The rule holds; the text hides it. Specified: BACKLOG O1.118, DESIGN_SYSTEM_APP §14.209, MANUAL_PLAN §10.187.
- **23:40 · Food warning and training, two questions.** (1) « In my game it says that food will run out in a few hours but does it count for all types of foods and their rates per race? » Checked: yes. The date counts the three foods, what each is worth for each people, the farm, the crews fed and the training rations; the Forged eat none. (2) « There seems to always be a running training. I can understand that once a day for the growing children to be trained over a period (which is a great deal to favour simple citizens for faster workforce or value the training as a constant cost) but it seems to always start from 0, and I think there is some kind of queue of training? What for? Only the last setting counts. Tell me what I got right or wrong. » Checked: the daily class and the constant cost are right, and only the last setting counts. There is no queue, and nothing restarts: each day is a new class of one day. The rule stays; the screen misleads. Unit: BACKLOG O2.56.

### 12 h 32 — The artworks may be drawn through the API

Verbatim: « You can use the API version for drawing with the got image 2.6 so
they will run faster and in parallels of the pending work. »

- The 128 interior artworks (BACKLOG O1.124) are drawn with GPT Image 2.6 through
  `scripts/media-gen.mjs`, beside the running missions, without waiting for a
  Codex place. This holds for these artworks even while the Codex plan is open.
- The spending limits in force are unchanged: 20 $ over seven days for images and
  voices, and the OpenAI credit. 3.41 $ were left at that hour. The buildings to
  redo come first; the rest follows when the limit frees or on the Codex plan.

### 12 h 36 — The OpenAI credit has one hard limit: the month

Verbatim: « Codex API is one 100$ credit per month, with a recommended 20$ limit
per week but this is not a hard enforced limit. »

- One credit for pictures, voices and Codex agents: 100 $ a month, from the 6th.
  It is the only hard limit. Until 6 January the current credit of 35 $ holds
  (owner, 2026-12-26), with 9.68 $ left at that hour.
- 20 $ a week is a recommendation: the tools say when it is passed and refuse
  nothing. This replaces the weekly ceiling of `scripts/media-gen.mjs`. BACKLOG
  O6.98. The 20 $ over seven days of the Claude API is another credit, unchanged.

### 12 h 41 — The artworks follow the models of the map

Verbatim: « And use references images as to not redraw completely off from the map
buildings, hulls etc.. that will have an interior view. »

- Every artwork of an inside is drawn with the picture of its own model on the map
  as reference: buildings, hulls, domes, gates, orbital places, garrisons. Shape,
  colours and proportions stay those of the model. The building pictures made
  since 12 h 33 already follow it. DESIGN_SYSTEM_APP §14.237, BACKLOG O1.124,
  O1.82, O1.83, O1.84.

## 2026-12-30

- **00:20 · A hail already sent.** « Instead of responding “A hail is already awaiting their reply.” on a hail action press, just disable the action and replace the button with the text. » Every place that offers a hail follows it. Unit: BACKLOG O1.119.
- **00:40 · Why does my planet have no governor?** « Can you explain to me why my planet have and can't have no governor? Because it is a small planet? Is that so? » Checked: yes. Kala is small; a small world has no seat, needs nobody and loses nothing (GAME_BOOK §11). The panel only shows « 0/0 seats · G ×1 » and never says why. Decided by the coordinator: the panel says it in words. Unit: BACKLOG O1.120.
- **00:55 · The preview of a farm that lacks a good.** « In my game, look at the farm. It is stuck as the current producing region [recipe] cannot be covered (it uses more sulfur that produced and there is no stock). The behaviour is fine, the bug is in the production preview which does not work anymore unless you select a lower production ratio or change the workforce. You should be able to preview and select any production crew and ratio, the engine will eventually stop the building because it cannot be fulfilled like it does already. Thoughts? » Checked in the world of the owner: farm at 90 %, sulfur at 0 T with 1.81 T a day arriving. Any higher setting makes the same real output, so the panel sees no difference and hides the whole forecast. Decided by the coordinator: the preview always says what the chosen crew and pace make when supplied, beside what is made now, for every industry; Apply is never refused for it. Unit: BACKLOG O5.47, DESIGN_SYSTEM_APP §14.216.
- **01:04 · Where a good comes from.** « Just like the button that list how can you spend a resource, I would like a button to easily go to the element that produces this. So for ore you will get the mine, for light steel there are numerous ways like building but also accessories… The idea is to guide the player to find with ease what they need to achieve, starting from the resource they need. Just like what it builds, this button is only available in the stock inspection modal. » Decided by the coordinator: unlike the uses, the board also lists the sources not open yet, because the player looks for the way to them. Unit: BACKLOG O1.121, DESIGN_SYSTEM_APP §14.217.
- **01:09 · Where a good comes from, agreed.** « I agree with both choices, go ahead. » The two choices accepted: (1) the sources that are not open yet are listed, with a lock and a few words on what is missing, unlike in « Can be spent »; (2) demolishing a building is never suggested as a source, although it returns half its cost. Unit: BACKLOG O1.121, DESIGN_SYSTEM_APP §14.217.

### 01 h 33 — « What would you do in my situation? »

Request: look at the owner's live world and advise. The economy is almost
stable, fuel cells are missing, trade is out of reach, and the small world has
no plot to spare for the extractor and the refinery.

Read on Kala (nothing changed there): 10 plots of 10 in use, a deposit of
temperate crystal never touched, 165 T of silicon in stock and a silicon
deposit, no captain selling cells, a free small world at 21 pc.

Advice given: borrow a single plot, the telescope's, and use it in turn for the
crystal extractor, the refinery and the shipyard; then found a second world
(70 cells in all: 25 colony program, 15 shipyard, 30 medium civil hull).

Finding for the design: nothing in the game shows that one plot is enough when
the buildings follow one another, nor how many cells separate a small world
from its first colony. O1.121 (« Where to get it ») shows the first half: its
fuel cell entry must name both buildings, the extractor before the refinery.

### 01 h 45 — Dying of air, water and food, and a world of Forged only

Verbatim: « Missing oxigen is instant death for vess and humans in a planet
where the air can't be breathed but forged survives. Missing water is
progressive death of vess and humans, I think seniors and children's dies firsts
then adults starts to fall. Again forged can work without water. Missing food is
like water but slower, starved population have a progressive death rate amongst
seniors and children's at firsts then adults starts to die. In a planet without
biological beings, the warning on oxigen water and food makes no sense as well.
This is how I remember it was conceived, how is it actually done the starving
water and food scenario? how good or wrong am I? »

« I also thought of something a bit more evil: starve to death all living being
and replace all population with forged. BTW if there are living beings, I can
get rid of water and food production entirely and build a workshop for forged.
with no living beings there should be no more birth and death rates and stats
and retraining the forged one is instant as they are simply reprogrammed. »
(« if there are living beings » is read as « if there are no living beings ».)

Findings (code read on 2026-12-30):

- Oxygen: as the owner remembers. Unbreathable world and empty store: every
  human and Vess dies at once, the Forged stay and keep the world.
- Water: 3 days, food: 10 days, a steady loss each day once the reserve is empty
  and arrivals do not cover the ration. Different from the owner's memory: all
  ages die in proportion (`bury`), children and seniors do not go first.
- Forged: they never die of a shortage, but they use 0.3 kg of water (coolant)
  and 0.25 kg of fuel cells a head each day. Without either they stop working.
  Different from « forged can work without water ».
- A world of Forged only is allowed. Births and age deaths are already zero
  there and no death clock starts, but the block of births and health stays on
  screen, and a class still takes one day.

Decided by the coordinator from this message (O2.57): on a world without humans
or Vess, no warning on oxygen, food or drinking water, no block of births,
deaths and health, and new shares of trades apply at once and free of charge.
A mixed world keeps the class of one day: its roll of trades does not say which
people holds a post. What the Forged really lack is still announced.

Answers of the owner to the two questions asked with choices, the same night:

- Who dies first when water or food runs out: « Young and old first
  (Recommended) ». Children and seniors die first, then adults. The deadlines
  stay, 3 days without water and 10 days without food. Known cost: a colony
  saved late has few children left. (O2.58)
- Water of the Forged: « Keep a little coolant ». The rule of today stays:
  0.3 kg a head each day, and a Forged without it stops working.

### 02 h 24 — Codex is available again

Verbatim: « Codex is replenished for the week so use it »

Decided: Codex on its plan develops again, at once, within its four places. It
also takes the missing sounds of the rooms, which only its plan can make. The
paid route of Codex through OpenCode stays closed.

### 03 h 03 — Some machines still have no parts

Verbatim: « Not all machinery have parts, I suppose this job is still running »

To do before the answer: count, in the large machine view, which machines have
the Parts key and which have not, and say whether a job covers the others.

Counted in the code: 13 of the 32 buildings have the Parts key (waterworks,
mine, farm, smelter, refinery, crystal extractor, fuel cell plant, workshop,
homes, depot, warehouse, solar field, wind turbine). 19 do not. Eighteen of
them still show one simple machine, the same at every level, and eight of
those share it with another building. Artificial land has its three machines
and lacks only the key. No mission covered them: the work waited in O1.94.

Decided: the 19 leave in four batches, in the order written in O1.94. The
first holds the spaceport and the probe pad, which stand on the owner's world.

### 09 h 54 — A dead planet in the morning

Verbatim: « I woke up to a dead planet, all people are dead in my game. what
happened? »

Found in the live world, read only (real time, Paris; ×60, so one game day is
24 minutes). A dump of 09 h 54 is kept.

- From 18 h to 06 h 40 the census of all worlds went from 1,379 to 2,667
  people, almost all of the rise on Kala. The waterworks followed the demand.
- Making water takes hydrogen and oxygen. No mine on
  Kala was set to oxygen. Its store reached zero at about 05 h 17 and the waterworks stopped.
- The 7 T of water left were gone at about 06 h 41. The three-day thirst clock
  took the living at 07 h 02, 07 h 26 and 07 h 50, and the last by 07 h 58.
- Only the 54 Forged remain. The death rules O2.57 and O2.58 went live at
  08 h 16, after the last death: they did not cause this.
- The coordinator had said at 01 h 37 that oxygen would last about 20 game
  days. It lasted about 9: the estimate ignored the growth of the population.
- Defect: the water alarm reads today's rate only. It stays silent while the
  waterworks runs on an oxygen store about to end. Unit O2.59.

Nothing is changed in the owner's world before their answer.

### 10 h — Buying people after a world has died: to discuss, no code

Asked: how to repair Kala (bring the people back, return to the save of 29
December 14 h 10, or leave it). Verbatim answer: « There should be a way, only
once per real day (like the recruitment pods) to "buy" people. People arrives
with a civilian cargo that arrives and land, the mechanics is exactly like a
foreigner sovrains dropping some colons. basically you will receive a CPU
commanded meeting point near to you were you trade people to restore your
world. this only happens if all your biologicals dies on a planet and only once
per 24 real hours. dont code it yet, I am not even sure about this, let's
discuss the feature if how and when. »

Status: accepted on 2026-12-31, 11 h 15, unit O3.18. Kala stays as it is until
then; none of the proposed repairs was chosen.

Asked: should the test world pause while nobody plays. Answer: « Keep it
running ». The clock of the live version is not touched.

Answers to the three questions on buying people (choices offered with their
pros and cons):

- Where: « The ship lands on your world (Recommended) ». A neutral civilian
  ship lands and opens the trade table there: always possible, even with no
  crew, fuel or ship.
- Too poor: « Fewer people for less (Recommended) ». The captain buys as many
  as they can pay for, down to a small group. Never free.
- Which worlds: « Any world you own (Recommended) ». One rescue per captain
  every 24 real hours, whichever world it is.

Proposed in the same message, confirmed on 2026-12-31: only when the last human and Vess of a populated world have died; about 200
people, mostly adults; they bring a few days of water, food and oxygen; paid in
any goods at the fair value, dearer than keeping people alive; built after the
water alarm O2.59.

### 13 h 21 — The last two jobs, then stop

Verbatim: « last two finished jobs to be integrated and we should be over, right? »

Confirmed: `civic-parts` and `supply-alarm` were the last two. Both published at 13 h 21.

### 12 h 47 — Integrate finished work while the last one runs

« why dont you start integrating the finished jobs while waiting the last running
so we can finally go suspends once everything over? »

Applied: every finished delivery is published at once. The extra screen sizes of
the three new interiors are played after the pause. They do not hold it back.

### 10 h 45 — Pause of all development

« dont run any new mission up until new order, let the current ones finish and
integrate fix correctly them then suspend all development activity. I need to
suspends this server for a few hours and you are to be at idle when suspended. »

Applied: no new mission until the owner's next order. The four missions running
at that hour end by themselves (`obs-room`, `civic-parts`, `supply-alarm`,
`forged-work`). Every delivery is checked, integrated and published. Then all
campaigns stop, the state is written in `MISSIONS.md`, and the session stays idle.

### 10 h 30 — A service with too many people

Verbatim: « also the spaceport if over recommended workforce is assigned, it
says all action becomes none but the text says assigning more have no effect.
The rule is, over employing a service have no effect, it only serves as a
manouver to avoid unemployment, it should not gives advantages to a service
structure when over employed. on a production site this slash (the courbe) but
is a service is only adds nothing. »

Rule confirmed: above the recommended crew, a service keeps exactly the figures
it has at the recommended crew, no gain and no loss. The extra people count as
employed. A production site keeps its curve and loses output.

### 10 h 29 — A world left with only Forged shows no work

Verbatim: « in my accidentally forged only planet I see there is no work stats
for forged and the structures appears to have no crew (maybe they have standby
forged?who knows?). »

To establish on the world itself: posts held, Forged awake or on standby, and
what each screen says about it. The work figures and the reason for an empty or
sleeping crew must be readable on a world with only Forged.

### 2026-12-31, 16 h 55 — The generic mine works alone and gets a new name

Verbatim: « i think the generic mine should fully autonomous, requiring no crew.
so Max efficiency is 0 crew. and let's call it Autonomous Generic Mine »

This replaces the answer of 2026-12-28, 15:00 (« Needs a crew »). The mine gives
its full output with nobody assigned. Its name is « Autonomous Generic Mine »,
« Mine générique autonome » in French. Unit O5.51.

### 2027-01-01, 0 h 24 — Install the game on a phone, and play full screen

Verbatim: « Le jeu depuis chrome ne peut pas "sinstaller" sur android you iOS et
pas de falcons de passer en plaine écrans non plus »

Two lacks seen on a phone in Chrome: the game cannot be installed on Android or
on iOS, and nothing on screen puts it in full screen. The game must offer both.
Checked the same day: no web app manifest, no home screen icon and no full
screen key exist in the client. Unit O1.128.

### 2027-01-01, 0 h 30 — Opening films that set the world

Verbatim: « Il nous faut une lore, quelque chose comme une animation et une voix
narrateur genre fallout 1 qui pose l'ambiance et créer l'univers . je pensais a
une introduction avec des images ultra realistes du futur imaginé des année 1990
et des effets tv cathodique plus quelque animation effet bande de films animés.
l'introduction de l'univers serais disponible depuis la home avant de
s'enregistrer, puis il y aurait une intro avant de joueur par type de souverain,
qui permettrais de contextualiser la lore du joueur. déjà propose moi le
storyboard, l'Université, etc etc puis je te donnerais le go no go. pour les
images et les animations (keyframes ou et vifs), utilise CODEX. »

The storyboard and the universe come first; nothing is produced before the
owner's go. Pictures and animations then go through Codex. Unit O1.129,
[storyboard](design/INTRO_STORYBOARD.md).

### 2027-01-01, 0 h 32 — https in production only

Verbatim: « https seulement en déploiement prod, en dev le pleine écran donne le
même reusultat »

Answer to the question on the local address. The version on the local network
stays on http and offers full screen. The install on Android comes with the
production deployment, on https. Unit O1.128.

### 2027-01-01 — Go on the opening films, trial first

Verbatim: « go, lance l'essai avec Codex »

Accepted as proposed in the [storyboard](design/INTRO_STORYBOARD.md): seven films
(« The Silence », then one per politics), the last relay and its operator, the
pasts of the six Sovereigns, drawings animated in the game with the tube effect
on top. First a trial through Codex: three pictures (the relay, the market,
Starfall), one moving shot, the voice in two tones. The owner validates the
style, then « The Silence » is made, then the six Sovereigns. Unit O1.129.

### 2027-01-01, 1 h 56 — The narrator is chosen, the film goes on

Verbatim: « trial en is the voice I like, which should be booth registered as
custom voices as we will later on reuse this narrator but for now please go
forward »

The narrator is the old operator of the English trial (`trial-en.mp4`, voice A).
His voice is saved twice as a private custom voice of the owner's Sound account,
one for English and one for French, to be used again later. This is the consent
that the tool asks for. The style of the trial is accepted and « The Silence »
is made in full. Unit O1.129.

### ≈ 3 h 27 — « The Silence » is refused: the picture and the end

Verbatim: « ok, the lore is somewhat fine but in the end it doesn't engage the
player. something like, you're one of the sovrains survivors and you have saved
your people from the bad but did you really saved them from the worsts? Only time
will tell... sire. And... it looks AWFUL, I mean the animated have jumping clunchy
steps, you used out of prospective ships, you can render using 3D if you want. The
market shows a nearly static image with a fully animated fluid 30fps person
passing in front. So really, this is very bad looks horrible terrible ashemably
bad. How can we fix this shit? »

- The story stays. Its end speaks to the player: they are one of the surviving
  Sovereigns, they saved their people from the bad, perhaps not from the worst.
- The picture is refused: movement in jumping steps, ships pasted at a wrong
  angle, one fluid passer-by before a still market. 3D rendering is allowed.
- The film does not go into the game. The player screen waits for the new film.
- Owed: a proposal to fix it, then a short proof before the whole film is made.

Specified: `docs/design/INTRO_STORYBOARD.md` §§3, 4, BACKLOG O1.129. To do.

### 3 h 32 — The opening film is made again: go, with H3

Verbatim: « You may use h3 which is a better model and it should run in this
machine »

Answer to the proposal to make « The Silence » again, which said:

- Movement at a steady 24 pictures a second. No drawn steps, no moving cut-out
  over a still picture. The tube effect stays as a light layer on top.
- Space and places in real 3D with the ships of the game, under one camera and
  one light, with more detail for close views: gate, harvester, star, fleets,
  dead gate, colony.
- Shots with people as real video, the whole picture moving together: relay,
  child, rocket crowd, market, pilot, star charts. On this machine, free. The
  model is H3, the owner's choice, instead of Wan 2.2 which was proposed.
- New end, same narrator: « The Silence has lasted so long that each believes
  they are the last. So do you. You are one of the last Sovereigns. You led your
  people out of the fire. You saved them. But did you save them from the worst?
  Only time will tell… Sire. » The lamps of the colony come on, then the title.
- First a test of about 20 seconds, the gate in 3D and the market as video, which
  the owner judges moving. Nothing else is made again before that.
- No paid service without a new agreement.

Unit O1.129.

### ≈ 3 h 36 — No video model: animated stills, effects, 3D models on top; Codex draws

Verbatim: « Ok, dont use video model and stay on the original idea: animated stills
with effects and overplayed 3d models »

Verbatim: « Use Codex for drawing and editing, but you need to check for my quality
checks from earlier »

- This replaces the choice of H3 and every other video model. None was downloaded.
  For the record, the licence of H3 excludes the European Union and forbids
  showing its films there.
- Pictures are still, drawn and edited by Codex, then animated with effects. Ships,
  gates and machines are real 3D models laid over them.
- The remarks of 3 h 27 become a list of checks that every shot must pass,
  judged moving: INTRO_STORYBOARD §3.1. The coordinator checks it alone before
  sending anything.
- Unchanged from 3 h 32: the steady 24 pictures a second, the new end with the same
  narrator, the proof of about 20 seconds first, no paid service.

Specified: `docs/design/INTRO_STORYBOARD.md` §§3, 3.1, 4. Unit O1.129.

### ≈ 3 h 38 — The changes of shot are refused too, and a film critic is asked for

Verbatim: « And the effects on "page change" are horribles also, the tvbeffects are
all along not only during a slide page change.. shame on you on making such a shitty
job, I want you to make a critic animated video reviewer with AAA still animated
motions requirements. »

- No effect on a change of shot: no band, tear, burnt edge or loss of signal. Clean
  cuts and slow dissolves.
- The tube look is constant and light all along. This is how the sentence is read;
  the other reading, a tube look only on changes, is asked of the owner with the proof.
- A film critic is made: independent from the maker, with the requirements of a major
  studio for animated stills. Nothing goes to the owner before it accepts it. It is
  first proved on the refused film.

Specified: `docs/design/INTRO_STORYBOARD.md` §§3, 3.1, 3.2. Unit O1.129.

### ≈ 3 h 39 — The astronaut of shot 7 is refused

Verbatim: « And the scary astraunat is du FUCKING Slop.. what in the name of god this
shit image was approved, so boring so stupid so out of context »

- The face in a helmet beside a dial leaves the film. The coordinator had approved it
  from a still, without asking what it told.
- In its place, still on « A star has no gauge. »: the view draws back from one
  harvester to hundreds, all drinking from the same star.
- No stock image becomes a check of its own: a picture belongs to this story, or it goes.

Specified: `docs/design/INTRO_STORYBOARD.md` §§3.1, 4, shot 7. Unit O1.129.

### 3 h 43 — Everything of the film is dropped, and the story is told otherwise

Verbatim: « you probably missed that but I said EVERYTHING IS SHIT, you dont just drop
that: you drop EVERYTHING and redo everything. »

Verbatim, for the text: « et in joiurs ILS don't passes les chercher.. et iks les
don't trouvés: les Vess. Et les humans qui avait confies les explorations les plus
dangereuses aux humains artificiels, appelés Les forgés, se sont mis a vivre leurs
civilisations. L'énergie paraissait infinie. mais infinie... elle n'était pas. (la tu
reprends le passage des étoiles} et lors de la première civilisation anéantie on
chercha des coupables. et bla bla tu rzccorde »

- No drawing, shot, movement or sound of the first film or of its trial is used again.
- Only the narrator remains, chosen by the owner at 1 h 56. Every line is recorded anew.
- New story: the question, the departure, the Vess found, the Forged sent to the most
  dangerous places and living their own civilisations, energy that seemed infinite,
  the stars, the first civilisation wiped out, the culprits looked for, the war, the
  Silence, then the player.
- Read from the dictation: it is the Forged who began to live their own civilisations,
  as GAME_BIBLE §3 already says. Told to the owner with the text.

Specified: `docs/design/INTRO_STORYBOARD.md` §§2, 3, 4. Unit O1.129.

### ≈ 3 h 50 — The lore is deepened together, while the proof is made

Verbatim: « travaille avec moi le lore suite a ses explications, ajoutons de la
profondeur et du mystère pendant que le rendu de test tourne. tu peux me faire des
suggestions »

- A discussion: the coordinator suggests, the owner chooses. Nothing enters the Game
  Bible, the film or the game before the owner's choice.
- The narrator's recordings wait for the end of this discussion.

Unit O1.129.

### ≈ 3 h 55 — The lore of the opening: the owner's choices

Verbatim: « le souverain peut-être coupable, le narrateur un vieux forgé qui nous
réveille de notre stase: cela pourrait commencer avec l'animation des yeyux qui se
réouvre tout flous et le liquide qui se vide et la capsule qui se ouvre, nous sommes
accueillis par le forgé qui nous réveille une fois arrives dans notre nouvelle planète.
Ils nous explique que le voyage a duré des siècles et que le réveille est en cours.
notre mémoire a probablement été abimes due a la reconstructions de nos cellules
cérébrales permanentes.. »

« oui les vess personne ne sait qui sont et d'où ils viennent mais s'intégrèrent
rapidement pacifiques a notre société nouvellement stellaire. »

« oui les portes, les premières, on les a trouvée et trouvées DÉSACTIVÉES et ni les
humains ni les vess les avaient fabriqués. et nous avons repliqueR et tout comme nos
prédécesseurs avons finalement décidés de les éteindre.. pour notre propre bien.. ou
mal. t'en dit quoi? d'autres réfections? »

Chosen:
- The Sovereign may be the guilty one. The game never confirms it.
- The narrator is an old Forged who wakes the Sovereign from stasis on arrival at the
  new planet. The film opens through the Sovereign's eyes: blur, liquid that drains,
  capsule that opens. The journey took centuries. Memory was damaged by the rebuilding
  of the brain cells.
- Nobody knows who the Vess are nor where they come from. They joined the young stellar
  society quickly and in peace.
- The first gates were found, switched off. Neither humans nor Vess had built them. They
  were copied, then switched off in turn, for our own good or harm.

Proposed by the coordinator in answer, waiting for the owner:
- The painted pictures are memories given back one by one: still because frozen, they
  come alive as they return. This gives the animated stills their reason.
- All Sovereigns fled the same afternoon, so all wake in the same age.
- The Forged did not sleep during the journey. « Nobody asked why they had been switched
  off. » At « Someone drew once too often »: « Do you not remember?… No. Good. »
- The Vess counted what had been drawn from the star; they were not allowed to finish.
- Each politics later gives back a different memory of that afternoon.
- New text in eighteen shots, given in the conversation:
  1 « Doucement, Sire. N'ouvrez pas encore les yeux. »
  2 « Le voyage a duré des siècles. J'ai veillé sur vous. Je n'ai pas dormi. »
  3 « Votre mémoire a souffert. Il a fallu reconstruire. Voici ce que j'ai pu sauver. »
  4 « Tous les peuples qui ont levé les yeux ont posé la même question : où sont les autres ? »
  5 « Un jour, les humains sont partis les chercher. Les voyages les plus dangereux, ils
    nous les ont confiés. À nous, les Forgés. »
  6 « Ils ont rencontré les Vess. Personne n'a jamais su d'où ils venaient. Ils sont entrés
    dans nos villes en paix, comme s'ils y avaient toujours vécu. »
  7 « Et nous, au bout du plus long voyage, nous avons trouvé les Portes. Éteintes. Ni les
    humains ni les Vess ne les avaient bâties. »
  8 « Nous les avons copiées. Personne n'a demandé pourquoi on les avait éteintes. »
  9 « La galaxie devint petite. L'énergie paraissait infinie. »
  10 « Mais infinie… elle ne l'était pas. Elle venait des étoiles. Et une étoile n'a pas
    de jauge. »
  11 « Quelqu'un a puisé une fois de trop. Vous ne vous rappelez pas ?… Non. Bien. »
  12 « En une après-midi, une civilisation entière a disparu. »
  13 « On a cherché des coupables. Les Vess avaient fait les comptes. On ne les a pas
    laissés finir. »
  14 « Alors ce fut la guerre. »
  15 « À notre tour, nous avons éteint les Portes. Pour notre bien. Ou pour notre mal. »
  16 « Vous avez tiré votre peuple du feu, Sire. Il dort encore, derrière vous. »
  17 « Mais l'avez-vous sauvé du pire ? »
  18 « Seul le temps le dira… Sire. »

Unit O1.129. To do: the Game Bible §§2–4, the storyboard §4 and its English text, after
the owner's answer.

### ≈ 4 h — The text is good, without the ledgers of the Vess

Verbatim: « good mais je ne pigé toujours pas cett3 histoire des vess qui ont tenu des
comptes, ca na pas de sens et ca sors de nullepart »

- The text in eighteen shots of the entry above is accepted, with what was proposed
  beside it: pictures as memories given back, all Sovereigns fled the same afternoon, the
  Forged who did not sleep, some capsules dark behind the Sovereign and never
  mentioned, the same narrator with a slight breath of metal.
- The ledgers of the Vess are removed everywhere. Shot 13 becomes: « On a cherché des
  coupables. Chacun a désigné l'autre. Personne n'a avoué. »
- Corrected by the coordinator for the story to hold: the Sovereigns fled the night the
  gates were switched off, and not the afternoon of the first star, since they remember the
  council and the war. All of them still wake in the same age.

Specified: `docs/design/INTRO_STORYBOARD.md` §§2, 4, GAME_BIBLE §§2, 3, 4. Unit O1.129.

### 4 h 01 — The Vess still lack depth

Verbatim: « mais il nous manque encore de la profondeur pour ces vess. »

Proposed by the coordinator, waiting for the owner's choice:
- The secret, never confirmed: the Vess come from the other side of the first gates.
  They did not build them. They switched them off, behind them. Asked whether they had
  built them, they answered no, which is true. Nobody asked the other question.
- Why nobody has ever seen a poor Vess: only the rich ones came through.
- What is seen of it: they never finish a cup nor a plate, they always leave the last
  share; their silk carries the stars of a sky that nobody recognises; they look away when
  they pass a gate; their word for « star » also means « guest ».
- In the film: shot 6 shows the last mouthful left; shot 8 becomes « Nous les avons
  copiées. On a demandé aux Vess s'ils les avaient bâties. Ils ont dit non. Personne
  n'a pensé à demander qui les avait éteintes. »

Unit O1.129.

### ≈ 4 h 05 — Who the Vess may be: the owner's version

Verbatim: « on les a trouves et pacifiques, intégrés a notre sociétés sans difficultés
(on laisse planer qui sont nos aînés du futur? peut être ce sont les portes dune
civilisation entre nous et eux qui se dont développés aux portes closes?). les vess
nous ont montré la technologie des étoiles, comment puiser le duel, ce cazrburznt
stellaire incroyable et puissant sur qui on a bâti l'exploration a des échelles
inimaginables auparavant »

Decided, in place of the coordinator's secret of 4 h 01 (Vess who came through the gates and
switched them off):
- The Vess were met, peaceful, and joined our society without difficulty.
- Left hanging: are they our elders from the future? Do the gates belong to a
  civilisation between us and them, which grew behind closed doors?
- The Vess showed us the technology of the stars: how to draw the fuel on which
  exploration was built, at a scale nobody could imagine before.

Written in GAME_BIBLE §§2, 3. Proposed by the coordinator, waiting for the owner:
- If they come from our future, they know what will happen. They cannot warn anyone: a saved
  star would mean that they never exist. Never said, only possible.
- They never finish a plate, they leave the last share; their silk carries a sky that nobody
  recognises, which could be ours, much later.
- New shot after the Vess: « Ils nous ont appris à puiser dans les étoiles. Un carburant si
  puissant que plus rien ne semblait loin. »
- End of the shot of the gates: « Les Vess les ont longtemps regardées. Ils n'ont rien dit. »
- Shot of the harvesters: « Mais infinie… elle ne l'était pas. Une étoile n'a pas de jauge.
  Les Vess ne nous l'ont dit qu'après. »

Unit O1.129.

### 4 h 04 — The Vess: everything is merged

Verbatim: « oui merge avec tes suggestions sur les vess en plus cest trop bien »

Accepted, the owner's version and all the coordinator's suggestions together:
- The three lines of the film given in the entry above.
- The hidden truth, known to the authors only: the Vess may come from our future and
  cannot warn anyone, or they would never exist.
- The last share always left; the silk with a sky nobody recognises, perhaps ours much
  later with some stars missing; eyes turned away when passing a gate; one word for « star »
  and « guest »; songs of ours that they know and do not explain.
- As rumours beside it: asked whether they had built the gates they said no, and nobody
  asked who had switched them off; nobody has ever seen a poor Vess, and some fear
  to guess why.

Specified: GAME_BIBLE §3, INTRO_STORYBOARD §4, and the signs in the game in BACKLOG O1.130.

### ≈ 4 h 07 — The embroidered sky of the Vess can never be recognised

Verbatim: « un ciel que personne ne pourra reconnaitre »

Asked: draw it from the real stars of the game, with some missing, or as a sky that nobody
can ever recognise. The second is chosen. The sky is invented and no comparison leads anywhere.
It replaces « perhaps ours much later with some stars missing ». GAME_BIBLE §3, BACKLOG O1.130.

### 9 h 16 — Four answers: voice, tube look, phone, artwork menu

Verbatim, before the questions: « tu attends quoi de moi. askuser »

1. Three lines of the narrator recorded again (French 7 and 11, English 11). Asked: may Codex pass the
   private links of these three recordings, and of no other, to the local tool that copies them into the
   folder of the film? Answer: « Oui, ces trois-là (Recommandé) ». The permission covers only these three.
2. The old television look of the film. Answer: « Léger et constant (Recommandé) ». The accepted proposal: the
   same light look all along, clean cuts. INTRO_STORYBOARD §2, already written so.
3. Full screen and the desktop version asked from a phone, tried by the owner on their phone. Answer:
   « Les deux marchent ». BACKLOG O1.126, O1.128. The kind of phone was not said.
4. The artwork menu (O1.125). Asked: which pictures does the player see? Answer: « Tout, avec des silhouettes ».
   The accepted proposal: every picture has its place from the start; one not discovered yet is a shadow
   without a name. The player can see how many are left. The unit may now be specified.

## 2027-01-01, 10 h 01 · The refused versions of the film proof, then the accepted one

Verbatim: « si tu les as, envoie moi pour me faire patienter les version écartées avec les raison d'écartement. jattenderais la version finale validée par le critique pour donner mon feu vert ou mes réserves. »

- The refused versions of the proof are sent with the reason of each refusal.
- The owner gives their yes or their reservations on the version the critic has accepted, on no other (BACKLOG O1.129).

## 2027-01-01, 11 h 59 · The other refused versions, with their faults

Verbatim: « montre moi déjà les autres version refusés avec les défauts constatés »

Versions 2 to 5 were sent at 10 h 01. Versions 6, 7 and 8 go now, each with its film and a picture of its faults. The rule of 10 h 01
holds: the yes or the reservations of the owner wait for the version that the critic accepts (O1.129).

## 2027-01-01, 12 h 09 · The lessons of the trial go into the final film

Verbatim: « mais tout ca cest pour l'essaie, une fois validé ce niveau d'exigence
sera persisté dans la vidéo finale et on auras pas besoin de autant de boucles car
on enverras les exigences déjà connues et les défauts déjà rencontrés, right? »

Yes. Every requirement and every fault met in the trial is written in
`docs/design/FILM_REVIEW.md` and given to each mission of the final film before it
starts. The maker checks the list first, the critic after. The list: FILM_REVIEW.md §8. O1.129, in progress.

## 2027-01-01, 12 h 12 · Ten versions at most for each shot

Verbatim: « la lampe n'est pas mouette, je pense que quoi qu'il en soit et pour éviter
d'avoir trop de pertes, on va limiter à 10 le nombre de retours par plan. la dixième
version est acceptées et consignée avec les derniers retour du dernier critique. »

- The lamp of version 8 is heard: the critic's fault G5, drawn from a measure, is withdrawn.
- A shot has ten versions at most. The tenth is accepted whatever the critic says, and recorded
  with the last remarks. The trial counts: version 9 is being made, version 10 is the last.
- Specified in `docs/design/FILM_REVIEW.md` §9 and INTRO_STORYBOARD §3.2. O1.129, in force.

## 2027-01-01, 13 h 02 · The trial is superb; corrections up to version 8; the whole audio before the go

Verbatim: « Elle est superbe et la boucle des critique est vraiment utile. on corrige tout
jusqu'à 8, 9 et 10 seulement critique et la 10 acceptées d'office. fait moi écouter l'audio
complet puis je te dis si on fait toute lintro »

- The trial, version 9, pleases the owner. The loop of critics stays.
- Up to version 8 every fault is corrected, minor ones included. Versions 9 and 10 correct only
  the grave ones. Version 10 is accepted whatever the verdict. FILM_REVIEW.md §9.
- The owner listens to the whole audio of the film first. Their go for the 19 shots comes after:
  nothing of the film is launched before it. O1.129.

## 2027-01-01, 13 h 43 · The player answers with the head; new words for the arrival

Verbatim: « When the Forges asks if we remember, lets fade it back from the first view
prospective of the souvrain, we see the forges face with a warm questionning expression and we
shake the caméra left and right (ad if we say no with our head) then the "non? ... good" and
fade again in the story telling.

Also let's explicitly say "You're one of the survinig souvrain, youlet your people out of the
fire" etcetc.. the last sentence should be "Sire? Are you awake to lead us? Again?"

Send me the full audio again with these changes »

Specified in INTRO_STORYBOARD §4, shots 12, 12 bis, 17 and 19. O1.129. The audio is made first;
no shot of the film is launched before the owner's go.

## 2027-01-01, 13 h 52 · Saving the narrator's recordings

Question asked: may Codex pass the private links of the Sound recordings to the local program that
saves them on this machine? Answer: « Yes, all lines of these films (Recommended) ». The accepted
proposal covers the new lines of shots 12, 12 bis, 17 and 19, their retakes, and the narrator's
later lines for the introduction and the six Sovereign films. The links stay on this machine, are
never written in a file and never shared. O1.129.

## 2027-01-01, 13 h 57 · Everything Codex produces may be saved and used

Verbatim: « Tu vas pas me demander la permission à chaque fois d'enregistrer un fichier. Sinon, tu me
fais à chaque fois payer double, espèce de routine. Donc, tout ce qui sort de Codex, tu as le droit de
le télécharger, l'utiliser, le copier dans les repos, etc. C'est évident, quoi. Pourquoi je te donne
une tâche pour que tu n'aies pas le droit de la sauvegarder »

Standing permission, for every mission of this project: whatever Codex produces (images, voices,
sounds, music, code) is downloaded, used and copied into the repository without asking again. It
replaces the narrower answer of the same day on the narrator's recordings. Every Codex launch now
carries this permission from the start.

## 2027-01-01, 14 h 20 · Go for the whole introduction, first priority

Verbatim: « intro is the priority, build the full intro now as everything is perfect 🙂 »

Answers the question: « Est-ce que je lance la fabrication de toute l'introduction, soit 20 plans,
avec cet audio ? » The audio of 3 min 59 s, its words and the 20 shots of INTRO_STORYBOARD §4 are
accepted. The whole introduction is made now and goes before every other work. O1.129.

## 2027-01-01, 15 h 01 · Four answers: narrator, music, what follows, price of pods

The owner asked for the pending questions (« Askuser ») and answered:

- **Narrator.** « Yes, keep him (Recommended) ». The old Forged shown in four expressions (worn ivory
  plates, amber eyes, red cloth, lantern) is the narrator's face. O1.129.
- **Music.** « Keep it almost absent (Recommended) ». Music stays almost absent until the last part,
  where a single theme begins, so that the voice and the silence after the star keep their weight. O1.129.
- **After the introduction.** « The six Sovereign films (Recommended) »: one film of about 40 s for
  each type of Sovereign, shown before the first world, before the missing interiors. O1.129.
- **Pods.** « No, ignore my own stock (Recommended) ». Replaced four minutes later by the entry
  below: the question had not recalled what the price is for.

## 2027-01-01, 15 h 05 · The price of a pod counts everything, my own stock included

Verbatim: « the census which defines price is global, yes including my own stocks. So a very much
available resource will be more expensive to balance the game, so if I forage hundreds of thousands
of ore then it will be the most expensive currency for recruitment. Since hundreds of players will
play, it should balance itself out. THE IDEA IS to push player spend all the available resources thus
making mining everything interesting selon how the universe mine them. Wasn't this the original idea?
Or am I wrong? »

The owner is right and the game already works this way. The rule stays as it was (DESIGN_GUIDE §11.4),
with its reason now written beside it. The unit opened at 15 h 02 is withdrawn. O1.113.

### 15 h 36 — Show every shot as it is made, refused ones too

Verbatim: « Montre-moi les rendus des chaque shot, même s'ils sont refusés. Et
quand ils sont refusés, tu me dis pourquoi. Tu fais ça au fur et à mesure que tu
builds les shots. »

Every version of every shot of the introduction is sent to the owner as soon as
it is rendered and judged, accepted or refused. A refused version comes with the
reasons, in plain words. Written in `docs/design/FILM_REVIEW.md` §9. The same
holds for the six films of the Sovereigns.

## 2027-01-01, 16 h 48 · Shot 2: the hand is on the wrong arm

Verbatim: « the band..is reversed, it looks like a left hand was mounted on the right arm... »

Seen on the first version of shot 2 of the introduction, where the old Forged puts his palm on the
glass: with his right palm towards us, the thumb must be on the side of his face. Corrected at its
cause, the shared model, and every hand of every shot is checked for its side. The check joins
`docs/design/FILM_REVIEW.md` §8, which every team and every critic reads. O1.129.

## 2027-01-01, 23 h 13 · Merge every finished game job first, with the Claude API

Verbatim: « use the Claude api if there are left, to integrate all finished jobs for the game,
there is at least one pending. the work on the intros can continue after you merged all suspended
activity jobs »

- Every finished or suspended game job is merged and published before the introduction goes on.
  The film teams already at work are not stopped; no new film work starts until the merging is done.
- The Claude API may be used for this merging while its month has credit left: 53.86 $ spent of the
  100 $ that run to 7 January. For this work only, the 20 $ over seven days does not close it.
- Known at this hour: the film player of the introduction (O1.129, `intro-player`). The list of all
  other deliveries is checked against the code, not from memory.
- Done at 23 h 51: the film player is merged and published, without the refused film. No other finished
  delivery was left: `intro-score` is a draft that waits for the pictures, `room-art` is already in the repository.

## 2027-01-02, 0 h 39 · Introduction: the end of a civilisation must be shown at its true scale

Verbatim: « in scene 12, where an entire civilation was wiped out... i think you underestimate what
kind of damage an exploding supernova could do. This plan can start indeed with a city (do not
recycle the market..) but should zoom out to show a full galaxy and a cracked floating planet and its
moon with debris.. and the flares feeding of the supernova just exploded then zoom again enought to
see the destroyed city, with floating partially destroyed building and torn citizens floating in space
half frozen half torn. THIS is what AN ENTIRE CIVILATION was wiped out actually feels like. not a
market with some shadows on a ground all buildings intact. Yes, I want this passage VERY graphic so
this adds high dramatic to zeroing a star irresponsibly. »

- The shot meant is the one of the line « In one afternoon, a whole civilisation was gone »: **shot 13**
  of the storyboard. Its market version (v1, v2) is dropped. Shot 12, the hand on the lever, stays.
- The order of the pictures is the owner's: a living city, never the market again; out to the cracked
  planet, its moon, the debris, the flares of the exploded star and the full galaxy; back in to the
  destroyed city, buildings half torn away and floating, its citizens floating in space, half
  frozen, half torn.
- Very graphic, on purpose: the player must feel what emptying a star does.
- Decided by the coordinator: the shot grows from 10 to 24 seconds, the accepted recording does not
  change and is only placed later, and the film goes from 3 min 59 s to 4 min 13 s. The dead are
  adults. Written in INTRO_STORYBOARD §§4 and 4.1, O1.129.

## 2027-01-02, 0 h 44 · Films only: no allowance limit, stop only when the credit is gone

Verbatim, 0 h 44: « remove any plan restriction, use the api Claude and codex as needed. Only stops because no
credits left. » Then, 0 h 45: « this restriction free is ONLY for movies, not for game development: never
for development. »

- **For the films only** (the introduction, then the six Sovereign films: pictures, voices, sound, edit
  and critics), the limits we set on ourselves are lifted: floors of the week, thresholds of the five hours,
  the 20 $ over seven days and the 100 $ a month of the Claude API, the 35 $ and 100 $ of the OpenAI
  credit. A route closes only when its provider refuses for lack of credit or allowance. Work then
  moves at once to the next open route: plan first, as it is already paid, then the API.
- **For the development of the game and its tools, every limit stays as it was.** Never lifted for them,
  even for a program that serves the films. What the films spend counts in the same totals, so it can
  close the paid routes of development.
- Unchanged for both: every expense is recorded and told, the cheapest model that does the work well,
  the places per tool, the memory of the machine, no mission reads a key.

## 2027-01-02, 0 h 48 · OpenAI credit really left: 7 $

Verbatim: « Actual Openai credit left is 7$ (seen in their console) »

- Our own count said 1.09 $. The console is right. These 7 $ go to the paintings of the films, shot 13
  first (the city, its ruin and its dead), then the whole poses missing in the other shots. No Codex
  agent runs on them: one would use them up in an hour. The development of the game does not touch them.

## 2027-01-02, 0 h 49 · Claude API credit really left: 53 $, and the renewal dates

Verbatim: « Actual remaining CLAUDE api is 53$. Each renew date stays what used to be and both they
will reset to 100$ api usage. »

- Claude API: 53 $ left at this hour (our own count said 45 $), back to 100 $ on 15 January (date corrected below).
- OpenAI API: 7 $ left, back to 100 $ on 7 January (date corrected below).
- The films may use both down to the last dollar before these dates. Development keeps its own limits.

## 2027-01-02, 0 h 52 · Renewal dates of the API credits

Verbatim: « Renew is 15th January for Claude, 7th for OpenAI »

- Claude API: renewed on the 15th of each month. OpenAI API: on the 7th. This replaces the 7th and
  the 6th written until now, in CLAUDE_PROJECT.md and in the two scripts that count the spending (O6.98).
- The 53 $ of Claude must therefore last until 15 January, and the 7 $ of OpenAI until the 7th.

## 2027-01-02, 20 h 05 · The workshop is obscure: nothing shows what it is doing

Verbatim: « The workshop mechanics are obscure, you know this repairs hulls and it can overhaul forged
or recycle or build them. There is basically nothing showing the current activity, the progress of the
activity, the effects of the assigned crew... »

- Unit O1.134. The workshop must show, at a glance: what it is doing now (hulls, overhaul, recycling,
  building, articles), how far each job is, when it ends, and what the assigned crew changes.
- Rule of 2026-12-28, 22 h 36 applies: each fact once, a drawing or a figure rather than a sentence.
