# OWNER DIRECTIVES

Requests, rules, feedback and accepted proposals of the project owner, newest
last. Written before any action (CLAUDE_PROJECT.md, « Persister d’abord, agir
ensuite »). Each entry says what was asked, where it is specified and whether it
is in the game. Between two entries on one subject, the most recent one wins.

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
- **Stars, black holes and junk.** Stars hold finite fuel and explode at the end, without a known stock. A black hole takes junk without consequence. Junk in open space damages hulls and can be recovered. Specified: GAME_BOOK §22. In the game, with a flare before the end added by an agent.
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
- **Partial machining.** With any factory of level 3, a work dearer than the stock starts anyway and is paid in twenty steps, buildings included. It waits when a good runs short. Specified: DESIGN_GUIDE §6, MASTER_PLAN W7. In the game.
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
- **Afternoon · Worlds met on the way.** When the straight line of a trip crosses a world, the trip plans a stop there, even when that world is unknown at departure. The world appears when the ship’s own sight reaches it. The hull then hovers there for one day at the very least. Meanwhile it can carry out its automatic trades and react to events, an attack for example. If a toll is due, the ship pays it when it can. Otherwise it stops its mission and waits for the player. Specified: FLIGHT §29, BACKLOG O2.47. Not in the game.
- **Afternoon · Fuel buys everything.** Anything can be bought with pure fuel, which is always accepted, so that nobody is stuck. Every world sets its own rates between its resources and each type of fuel. Every ship and every automatic trade rule sets its prices in fuel and the fuel reserve it may spend as a last resort. Fuel is the universal money of the galaxy. There is still no invented currency. Specified: GAME_BOOK §13, EXCHANGE §11, BACKLOG O3.8, O3.9. In the game on twelve of the twenty payments of EXCHANGE §11.7. The limits per ship and per order are not in the game.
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
- **Evening · A Crusader is a mobile planet.** It is shown almost like a world on the ground, with its turrets and all the rest, in a view of its own and with its own specifications. BACKLOG O1.70. Not in the game.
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
- **Characters assigned to buildings.** Idea of the owner: a character can be assigned to a building in exchange for a bonus. Each building accepts only some characters: a merchant cannot serve in a spaceport, an engineer or a pilot can. Specified: BACKLOG O2.51. To do.
- **The assignment to a building is permanent, as for governors.** Accepted proposal: the character cannot be taken back. They are lost if the building is destroyed or demolished, with a warning before a demolition, and pass to the winner of a conquest. Specified: GAME_BOOK §12, BACKLOG O2.51. To do.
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
- **23:34 · The way inside a building is not found, for example the water plant.** Only the spaceport and the warehouse have an interior today, with the key « Go inside » at the top of their panel. The other buildings wait for O1.59. The water plant becomes the first of them. Specified: BACKLOG O1.59. To do, right after O1.78.
- **23:35 · A building is seen being built.** Four stages of its model: the grounds, the structure, semi-finished, then finished, which is the full model. Both for the small model on the planet and for the full-scale model of the inspection. Specified: BACKLOG O1.81, DESIGN_SYSTEM_APP §14.138. To do.
- **23:43 · Everything has an interior that can be visited.** Every building, hull, dome, gate, garrison. The interiors are in scale and fully animated, with the people working inside. All pending interiors are tracked. Specified: docs/INTERIORS.md, the register of the 53 interiors, BACKLOG O1.59, O1.82, O1.83, O1.84. In progress: 2 served.
- **23:53 · Nothing says what an item is for before it is paid.** An item, an upgrade or an accessory does not tell its purpose. The owner had to place a mine to see what a mine does, and to pay for the bilge purifier only to guess its use. Decided: the purpose, in plain words and with its figures, stands beside every choice, before any payment. Specified: BACKLOG O1.85, DESIGN_SYSTEM_APP §14.139. To do, before the next interiors.
- **23:53 · The efficiency setting shows no output.** The panel says « preview » when the staff or the rate is changed, but no quantity follows. The owner wants the output that the previewed settings would give. Specified: BACKLOG O1.86, DESIGN_SYSTEM_APP §14.140. To do, with O1.85.
- **23:56 · The technology constellation does not show the accessories.** Observed: the chart leaves them out on purpose, and they only appear in the file of the building that makes them. Decided: they are drawn in the chart, attached to that building. Specified: BACKLOG O1.87, DESIGN_SYSTEM_APP §14.141. To do, with O1.85.

## 2026-12-27

- **00:05 · A level up starts on the first click.** No confirmation was asked, which punishes every unwanted click, and nothing says what the new level brings. Decided: no action that spends goods leaves on the first click, and the confirmation shows what the player gains. Specified: BACKLOG O1.88, DESIGN_SYSTEM_APP §14.142. To do, first part of the mission of O1.85.
- **00:40 · What works must move and be heard.** Buildings have no looped sound when the player comes close, and their animations are partial: fans do not turn, turbines stand still. When the production is zero, everything stops and the lights go out: this is required. When it runs, it runs, and it makes its own noise when approached. The owner judges that the fault touches almost everything, hulls and garrisons included. Specified: BACKLOG O1.90 (sound), O1.91 (buildings), O1.92 (hulls), O1.93 (garrison, gates, domes), DESIGN_SYSTEM_APP §14.143. To do.
- **00:55 · Nature covers the machines.** The owner found it: the sounds of the buildings leave with the ambience, and the sounds of the planet (birds, water) are too present and mask them. The ambience and the sound of the things must be set separately. Specified: BACKLOG O1.90, DESIGN_SYSTEM_APP §14.143. To do.
- **01:00 · Not only fans and turbines.** Look at each structure and imagine what should move, and how, if it were running. Specified: DESIGN_SYSTEM_APP §14.143, BACKLOG O1.91 to O1.93. To do.
- **01:08 · Every level and every fitted part is seen in the large models.** The level shows on the models placed on the planet, but the large models that can be explored all look the same: no difference for the upgrades, the accessories and so on. Each fitted element and each level must be seen in the models and in the animations. Keep a register of every possibility. Specified: BACKLOG O1.94, DESIGN_SYSTEM_APP §14.144, docs/VARIANTS.md. To do.
- **00:42 · Each accessory is modelled individually.** The owner learns that 81 of the 90 accessories share a shape on the hull and asks whether nobody took the trouble to model them one by one. Requirement: every accessory has its own model, on the hull as in the store. Specified: BACKLOG O1.94, DESIGN_SYSTEM_APP §14.144, docs/VARIANTS.md. To do.
- **00:56 · One probe pad per planet.** The owner accepts the proposal: one probe pad per planet, whose level raises the quota to 5, 10 then 15 probes a day. Unlike the proposal, the extra pads that exist are not kept: they are removed and reimbursed. Specified: BACKLOG O5.25, GAME_BOOK §18, DESIGN_GUIDE §3.4.1. To do.
- **01:09 · Garrisons consume materials when they fire.** Every garrison unit needs a material to fire at all, and can use at least two other materials, when available, to fire better. Consumption happens only while firing. Example given: the cannon needs ore; the orbital cannon needs ore, deals 50% damage with ore alone, 75% with light steel added, full damage with heavy steel added. Do the same for every garrison unit. The owner remembers other rules with fuel cells or something else: find them and reconcile. Found: the only other rule is the daily upkeep of 0.2 fuel cells per installed unit, kept as it is. Specified: DESIGN_GUIDE §10.1.1, COMBAT §30, BACKLOG O4.25. To do.
- **01:09 · Question: service crews.** The owner does not understand how the crew of a service (telescope, probe pad) acts, which systems use it, and sees no penalty for too many people. Answered: there is none, extra people bring nothing. The screen must say it. Specified: BACKLOG O5.26. To do.
- **01:21 · Dismantling does not say what comes back.** The confirmation announces half, but half of what: ore, gold, the first construction cost, everything invested since? The player must see the exact goods and amounts before confirming. Specified: DESIGN_SYSTEM_APP §14.142, BACKLOG O1.88. In progress.
