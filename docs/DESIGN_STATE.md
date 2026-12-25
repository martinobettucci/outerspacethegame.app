# DESIGN STATE

The decision in force on each subject, one line each, with its date, its
authoritative chapter and its state in the game. Read it first to know where a
subject stands, then open the chapter.

- **The most recent entry wins.** When two documents disagree on a subject, the later decision holds and the older text is corrected.
- **Exception.** A later choice made by an agent does not silently replace a decision of the owner. The owner's decision stays here and the state says what the game applies meanwhile.
- **Maintained with the decision.** A decision that changes a line changes this file in the same commit. So does a unit that puts a decision into the game.
- **No values here.** This file points to the chapters and copies no table. What the owner asked for, by date, is in [OWNER_DIRECTIVES](OWNER_DIRECTIVES.md). The remaining work is in [BACKLOG](BACKLOG.md).

States: **served**, a player can reach it in the game. **Served, proof open**,
the same with a played proof still to run. **Partly served**, the unit says what
is missing. **Specified**, written and not built. **Studied only**, measured
offline. **Idea**, no decision. **Dropped**.

Established on 2026-12-25 by reading the documents, the journal and the code
(BACKLOG O6.47). No game session was played for it.

## Foundations

| Subject | Decision in force | Date | Chapter | State | Unit |
|---|---|---|---|---|---|
| Authority | One database decides everything, the client never does | 2026-07-11 | [GAME_BOOK §1](GAME_BOOK.md#1-architecture-the-split) | served | – |
| Universe | One persistent universe, no shard and no reset | 2026-07-11 | [GAME_BOOK §2](GAME_BOOK.md#2-the-universe) | served | – |
| Isolation | Distance separates new players, no special starter zone | 2026-07-11 | [DESIGN_GUIDE §2.2](DESIGN_GUIDE.md#22-new-player-spawn-the-fermi-pocket) | served | – |
| Shield of a new account | For a time, near the first world, with a limit on goods received | 2026-07-12 | [DESIGN_GUIDE §2.2](DESIGN_GUIDE.md#22-new-player-spawn-the-fermi-pocket) | served | – |
| Time | One clock for the whole simulation. Social delays stay in real time | 2026-07-24 | [DESIGN_GUIDE §1](DESIGN_GUIDE.md#1-time--simulation-model) | served | – |
| Speed factor | Never shown or named in play. In production one game day lasts six real hours | 2026-12-25 | [OVERHAUL §O6.34](OVERHAUL.md#o634-player-time-and-the-development-clock) | served, value to be set | O6.54 |
| Currency | None is invented. Prices are in goods, and fuel is accepted everywhere | 2026-12-25 | [EXCHANGE §11](EXCHANGE.md#11-fuel-is-always-accepted) | partly served, prices in goods only | O3.8, O3.9 |

## Start and frontier

| Subject | Decision in force | Date | Chapter | State | Unit |
|---|---|---|---|---|---|
| Starter world | One random world, safe from supernovas by its place, with basic knowledge, provisions and a pilot | 2026-07-19 | [DESIGN_GUIDE §2.2](DESIGN_GUIDE.md#22-new-player-spawn-the-fermi-pocket) | served | – |
| Lucky starts | Rarely a second or third starter or more wild neighbours | 2026-07-20 | [DESIGN_GUIDE §2.2b](DESIGN_GUIDE.md#22b-pocket-luck--far-bonus-worlds-owner-directive-2026-07-20) | served | – |
| Hidden frontier | Each new player creates distant rich worlds, richer away from the inhabited centre | 2026-07-21 | [DESIGN_GUIDE §2.2b](DESIGN_GUIDE.md#22b-pocket-luck--far-bonus-worlds-owner-directive-2026-07-20) | served | – |
| Renewal | No region returns and no deposit refills. New players extend the frontier | 2026-12-24 | [GAME_BOOK §27](GAME_BOOK.md#27-open-questions--unspecified-mechanics) | served | – |
| Colony programme | The port makes the colonizer. The first is free once per world, the next cost basic goods | 2026-07-24 | [GAME_BOOK §19.3](GAME_BOOK.md#193-the-colony-program--the-anti-soft-lock-reform-canon-owner-decision-2026-07-24) | served | – |
| Supplies of a founding | Taken from the departure world, nothing created on arrival | 2026-12-25 | [DESIGN_GUIDE §12](DESIGN_GUIDE.md#12-colonization--planet-trading) | specified | O2.37 |
| Second planet | Target of 30 to 45 days. Measured above 51 days | 2026-07-12 | [DESIGN_GUIDE §19](DESIGN_GUIDE.md#19-balance-targets) | target missed | O6.49 |
| Grace of a new world | 14 days without conquest nor loss through unemployment | 2026-07-19 | [DESIGN_GUIDE §3.2-v2](DESIGN_GUIDE.md#32-v2-population-demographics--employment-v2--the-central-mechanic) | served, answer awaited | – |

## Population and government

| Subject | Decision in force | Date | Chapter | State | Unit |
|---|---|---|---|---|---|
| Needs of a person | The same aboard as on a world, according to the people | 2026-12-25 | [DESIGN_GUIDE §4.2](DESIGN_GUIDE.md#42-npc-roles) | specified, one human ration served | O2.38 |
| Mixed populations | The population of a world is a mix of the three peoples | 2026-12-25 | [GAME_BOOK §10](GAME_BOOK.md#10-efficiency-population--employment) | studied only | O2.39 |
| Three ages | Children, adults and seniors. Only adults work | 2026-07-19 | [DESIGN_GUIDE §3.2-v2](DESIGN_GUIDE.md#32-v2-population-demographics--employment-v2--the-central-mechanic) | served | – |
| Births | Housing allows them. Growth follows efficiency and local supplies | 2026-07-19 | [DESIGN_GUIDE §3.2-v2](DESIGN_GUIDE.md#32-v2-population-demographics--employment-v2--the-central-mechanic) | served | – |
| Employment | Every building employs, its optimum grows with the population | 2026-07-19 | [DESIGN_GUIDE §3.2-v2](DESIGN_GUIDE.md#32-v2-population-demographics--employment-v2--the-central-mechanic) | served | – |
| Unemployment | Tolerated for a time, then deaths in every class | 2026-07-19 | [DESIGN_GUIDE §3.2-v2](DESIGN_GUIDE.md#32-v2-population-demographics--employment-v2--the-central-mechanic) | served | – |
| Efficiency | A curve per building. Services are active or not, without a staffing threshold | 2026-12-24 | [DESIGN_GUIDE §3.4](DESIGN_GUIDE.md#34-efficiency-the-tilted-bell--the-formula) | served, answer awaited | – |
| Survival clocks | Water, then food, then oxygen on hostile climates | 2026-07-19 | [DESIGN_GUIDE §3.2-v2](DESIGN_GUIDE.md#32-v2-population-demographics--employment-v2--the-central-mechanic) | served | – |
| Medicine and clinic | Optional, weighted by age. They lower illness | 2026-07-20 | [DESIGN_GUIDE §3.2-v2](DESIGN_GUIDE.md#32-v2-population-demographics--employment-v2--the-central-mechanic) | served | – |
| Extinction | The owner loses the world, buildings and knowledge stay, governors die | 2026-07-19 | [DESIGN_GUIDE §3.2-v2](DESIGN_GUIDE.md#32-v2-population-demographics--employment-v2--the-central-mechanic) | served | O6.14 |
| Governors | None on a small world, one on a medium, three on a large. Permanent, with a preview | 2026-07-11 | [GAME_BOOK §11](GAME_BOOK.md#11-governance) | served, except crew promoted at a founding | – |
| World without its governors | A large world runs at half. The game does the same to a medium world, not confirmed by the owner | 2026-07-11 | [DESIGN_GUIDE §4.1](DESIGN_GUIDE.md#41-archetypes--masks) | served | – |
| Privileges | Six, one per type of government, which add up | 2026-07-12 | [DESIGN_GUIDE §4.1](DESIGN_GUIDE.md#41-archetypes--masks) | served | – |
| Sanctuary | Earned with Diplomat governors only and a district of level 3 | 2026-07-12 | [GAME_BOOK §11](GAME_BOOK.md#11-governance) | served | O3.6 |
| Governors after a conquest | They pass to the winner with the world, changed by an agent | 2026-07-12 | [GAME_BOOK §12](GAME_BOOK.md#12-npcs--characters) | served, answer awaited | – |

## Characters

| Subject | Decision in force | Date | Chapter | State | Unit |
|---|---|---|---|---|---|
| Peoples and roles | Human, Forged and Vess. Any people can hold any role | 2026-07-12 | [GAME_BOOK §12](GAME_BOOK.md#12-npcs--characters) | served | – |
| Look | He, she or androgynous | 2026-07-11 | [GAME_BOOK §12](GAME_BOOK.md#12-npcs--characters) | partly served, one picture per people and role | O1.68 |
| Personal statistics | Two characters of one type and rarity differ | 2026-07-12 | [DESIGN_GUIDE §11.4](DESIGN_GUIDE.md#114-recruitment-pods-loot-boxes) | partly served, only the pilot's counts | O2.40 |
| Bond to a ship | A crew leaves a hull only in a warehouse or at a founding | 2026-07-12 | [GAME_BOOK §12](GAME_BOOK.md#12-npcs--characters) | served | – |
| Recruitment | Paid in goods at a price from the census, with a daily limit and an age of account | 2026-07-13 | [DESIGN_GUIDE §11.4](DESIGN_GUIDE.md#114-recruitment-pods-loot-boxes) | served | – |

## Buildings, industry and technologies

| Subject | Decision in force | Date | Chapter | State | Unit |
|---|---|---|---|---|---|
| Technology of a world | Each world draws a partial tree. The basic set is never hidden | 2026-07-24 | [GAME_BOOK §18](GAME_BOOK.md#18-tech-tree) | served | – |
| Purchase of a technology | The player confirms that it gives the right to build only | 2026-12-25 | [BACKLOG](BACKLOG.md#work-stack) | specified | O1.60 |
| Buildings that stack | Fifteen can be repeated, fourteen are single | 2026-07-20 | [DESIGN_GUIDE §5.1](DESIGN_GUIDE.md#51-building-catalog-v0--complete-every-effect-tune) | served | – |
| Telescope | One per world, on a plot, range by level | 2026-07-20 | [DESIGN_GUIDE §5.1](DESIGN_GUIDE.md#51-building-catalog-v0--complete-every-effect-tune) | served | – |
| Building and installing | Made where allowed, installed anywhere | 2026-07-12 | [GAME_BOOK §9](GAME_BOOK.md#9-buildings-autonomous-policy-agents) | served | – |
| Partial machining | With a factory of level 3, paid in twenty steps | 2026-07-21 | [MASTER_PLAN W7](MASTER_PLAN.md) | served | – |
| Warehouses | Separate room by size, no upkeep, factories wait when full | 2026-07-12 | [DESIGN_GUIDE §6](DESIGN_GUIDE.md#6-buildings--industry) | served | – |
| Allies in a warehouse | Chosen per planet and per warehouse | 2026-07-12 | [DIPLOMACY §4](DIPLOMACY.md#4-gates-landing-and-allied-facilities) | partly served | O3.5 |
| Berths for new hulls | A hull appears only in a free berth | 2026-12-25 | [BACKLOG](BACKLOG.md#work-stack) | specified | O2.37 |
| Inside the buildings | Port, warehouse and every building can be visited | 2026-12-25 | [BACKLOG](BACKLOG.md#work-stack) | specified | O1.58, O1.59 |
| Civil works | One grade of improvement per world, funded in parts | 2026-12-23 | [CIVIL_ENGINEERING §2](CIVIL_ENGINEERING.md#2-one-grade-of-improvement) | served | – |
| Artificial worlds | An owned world built anywhere in space, that moves slowly and carries its gate | 2026-07-11 | [GAME_BOOK §25](GAME_BOOK.md#25-content-catalogue-buildings-districts-ground-units--v0) | partly served, only near the parent world | O5.21 |
| Poison worlds | Never settled. Nox is lifted from orbit | 2026-12-23 | [FLIGHT §19](FLIGHT.md#19-winching-nox-from-a-poison-world) | served | – |
| Printed plans | A plan is a physical copy used once | 2026-12-23 | [OPTIONAL_SERVICES §6](OPTIONAL_SERVICES.md#6-transportable-building-plans) | served | – |

## Trade

| Subject | Decision in force | Date | Chapter | State | Unit |
|---|---|---|---|---|---|
| Markets | One to three automatic channels by level. Fixed rate, pools and auctions | 2026-07-12 | [EXCHANGE §3](EXCHANGE.md#3-market-terms-and-liquidity) | served | – |
| Manual offers | Any price, answered by the other side, items included | 2026-07-25 | [EXCHANGE §2](EXCHANGE.md#2-a-public-warehouse-is-a-choice) | served | – |
| Merchant world | Sells survival goods and fuel without a market, above a reserve | 2026-07-12 | [DESIGN_GUIDE §11.2](DESIGN_GUIDE.md#112-amm--liquidity-the-no-currency-answer) | served | – |
| Automatic purchases | Limited to three times the last census conversion | 2026-12-25 | [DESIGN_GUIDE §3.5](DESIGN_GUIDE.md#35-hovering) | served | – |
| Census | Global totals only, four times a day | 2026-07-13 | [DESIGN_GUIDE §11.5](DESIGN_GUIDE.md#115-global-supply-census) | served | – |
| Galactic Exchange | Orders by correspondence on visited places with a merchant governor | 2026-12-24 | [BOURSE §1](BOURSE.md#1-places-and-access) | served | O3.2 |
| Titles and convoys | Gains stay titles until delivery. A carrier may be hired | 2026-12-24 | [BOURSE §4](BOURSE.md#4-titles-netting-and-settlement) | served | – |
| Forwards and options | Always covered, with an end date | 2026-12-24 | [BOURSE §7](BOURSE.md#7-terms-and-covered-options--second-stage) | served | – |
| Exposed share of a stock | Set freely by each planet. The game stops at half | 2026-12-24 | [BOURSE §3](BOURSE.md#3-cover-always-complete) | partly served | O3.7 |
| Access to the Exchange | A station of the bridge, no longer a channel of the news set | 2026-12-25 | [BOURSE §9](BOURSE.md#9-on-screen) | served, proof open | O1.55 |

## Ships and movement

| Subject | Decision in force | Date | Chapter | State | Unit |
|---|---|---|---|---|---|
| Engines | One type per hull, fixed at build, with small differences in flight | 2026-07-21 | [DESIGN_GUIDE §8.3](DESIGN_GUIDE.md#83-fuel--engine-matrix-tune) | served, proof open | O2.29 |
| Personal ship | Cannot be destroyed, visits owned and allied worlds only | 2026-07-12 | [GAME_BOOK §21](GAME_BOOK.md#21-personal-ship) | served | – |
| Probes | Unlimited in number, limited in daily starts. Lost when dry | 2026-07-20 | [DESIGN_GUIDE §8.1](DESIGN_GUIDE.md#81-hull-table-category--size-tune-all-numbers) | served | – |
| Probe of level 3 | Refuels a stopped hull in open space | 2026-07-21 | [DESIGN_GUIDE §8.1](DESIGN_GUIDE.md#81-hull-table-category--size-tune-all-numbers) | served | – |
| Worlds met on the way | A stop of a day at least, even at an unknown world, with its toll | 2026-12-25 | [FLIGHT §29](FLIGHT.md#29-a-world-on-the-line) | specified | O2.47 |
| New course in flight | Allowed, the unspent fuel returns | 2026-12-24 | [FLIGHT §20](FLIGHT.md#20-a-new-course-in-flight) | served | O2.25 |
| Dangers on the way | A crossing costs what it costs at rest | 2026-12-24 | [FLIGHT §21](FLIGHT.md#21-what-a-course-crosses) | served, proof open | O2.26 |
| Way out of a course | A selected Sovereign can always cancel | 2026-12-25 | [FLIGHT §27.1](FLIGHT.md#271-a-course-always-has-a-way-out) | served, proof open | O1.56 |
| Trip selector | Shows its target, reveals no unknown one | 2026-12-25 | [BACKLOG](BACKLOG.md#work-stack) | specified | O1.64 |
| Gates | Shared cost by consent. No wear. A lost end leaves a one-way exit | 2026-12-24 | [GAME_BOOK §6](GAME_BOOK.md#6-movement--navigation) | served, proof open | O2.24 |
| Landing | Self, friends, neighbours, everyone, exclusions and reserved berths. Landing wears the hull | 2026-12-23 | [DIPLOMACY §4](DIPLOMACY.md#4-gates-landing-and-allied-facilities) | served | – |
| Flight instructions | A ship may follow automatic orders | 2026-12-24 | [FLEET_INSTRUCTIONS](FLEET_INSTRUCTIONS.md) | served | – |
| Fleets | Named groups with a leader, sent as one | 2026-12-24 | [FLIGHT §23](FLIGHT.md#23-formations-and-reinforcements) | served | – |
| Vehicle freight | A stored hull or a vehicle can be cargo | 2026-12-25 | [VEHICLE_FREIGHT](VEHICLE_FREIGHT.md) | served | – |
| Repairs | Docked, with light then heavy steel | 2026-07-25 | [DESIGN_GUIDE §8.7](DESIGN_GUIDE.md#87-repair--rearm) | served | – |
| Services of a port | Sold by the owner at posted prices: landing, berth, repair, fuel, provisions | 2026-12-25 | [EXCHANGE §12](EXCHANGE.md#12-services-of-a-port) | specified | O3.10 |

## Gear

| Subject | Decision in force | Date | Chapter | State | Unit |
|---|---|---|---|---|---|
| Accessories and upgrades | Items made in a host building, installed in the slots of their family | 2026-07-22 | [GEAR_CATALOG §1](GEAR_CATALOG.md#1-accessoires-passifs) | served | – |
| Three classes | Passive, continuous and batch | 2026-07-22 | [GEAR_CATALOG §3](GEAR_CATALOG.md#3-accessoires-actifs-batch-immobiles-zéro-carburant-efficaces) | served | – |
| Discovery of accessories | Each world draws those it can learn, a study unlocks one | 2026-12-25 | [GEAR_CATALOG §4](GEAR_CATALOG.md#4-upgrades-rappel--pas-des-accessoires-mêmes-familles-de-slots) | specified | O2.41 |
| Metamorphic hull | Free on every new hull, gives the climate shield | 2026-07-22 | [GEAR_CATALOG](GEAR_CATALOG.md) | served | – |
| Deep scan | A picture that ages | 2026-07-22 | [GEAR_CATALOG §3](GEAR_CATALOG.md#3-accessoires-actifs-batch-immobiles-zéro-carburant-efficaces) | partly served, the picture stays live | O2.42 |
| Accessories set aside | Four, one of which has no obstacle left | 2026-07-22 | [GEAR_CATALOG §5](GEAR_CATALOG.md#5-parqués-motifs-au-journal-2026-07-22) | idea | O2.45 |
| Final gear table | Promised to the owner | 2026-07-22 | [GEAR_CATALOG](GEAR_CATALOG.md) | specified | O2.44 |

## Crusader

| Subject | Decision in force | Date | Chapter | State | Unit |
|---|---|---|---|---|---|
| Flagship | Never lands, works as a small planet with fixed infrastructure and no market | 2026-07-21 | [GAME_BOOK §14](GAME_BOOK.md#14-ships) | served | – |
| What it makes | Everything aboard except another Crusader and a colonizer. Probes, printed plans and ground vehicles are still refused | 2026-12-25 | [GAME_BOOK §14](GAME_BOOK.md#14-ships) | partly served | O2.46 |
| How it is shown | As a mobile planet, in a view of its own | 2026-12-25 | [GAME_BOOK §14](GAME_BOOK.md#14-ships) | specified | O1.70 |
| What follows it | Everything hovering with it. The game asks for an escort order | 2026-07-21 | [GAME_BOOK §14](GAME_BOOK.md#14-ships) | partly served | O2.43 |

## Combat

| Subject | Decision in force | Date | Chapter | State | Unit |
|---|---|---|---|---|---|
| Shots | One unit fires per side and per round, both at once | 2026-12-24 | [COMBAT §12](COMBAT.md#12-fleet-command-and-simultaneous-fire) | served | – |
| Tactics aboard | Shielding, split fire, repair under fire, aimed fire and more | 2026-12-24 | [COMBAT §12.2](COMBAT.md#122-tactical-choices) | served, proof open | O4.3 |
| Watching battles | Every battle of the player from one place | 2026-12-24 | [COMBAT §13](COMBAT.md#13-all-active-engagements) | served, proof open | O4.4 |
| Reinforcements | A battle is a destination, allies fight together | 2026-12-24 | [FLIGHT §23](FLIGHT.md#23-formations-and-reinforcements) | served, proof open | O2.32 |
| Vengeance | The mark of an attacker returns with the contact | 2026-12-24 | [COMBAT §15](COMBAT.md#15-vengeance-and-contact-memory) | served, proof open | O4.5 |
| Retreat | After twenty volleys, even when nobody can reach the attacker | 2026-12-25 | [COMBAT §3](COMBAT.md#3-rounds-escape-and-destruction) | served, proof open | O4.18 |
| Observation | A telescope gives heading, destination, then cargo | 2026-07-11 | [COMBAT §2](COMBAT.md#2-contact-and-fire-control) | served | – |
| Conquest, boarding, plunder | A held landing takes the world, a boarding takes the hull | 2026-07-12 | [COMBAT §5](COMBAT.md#5-boarding-and-occupation) | served, proof open | O4.20 |
| Ground of a battle | Both sides see the attacked world and its buildings | 2026-12-24 | [COMBAT §26](COMBAT.md#26-the-colony-on-the-battlefield) | served | – |
| One field per range | Orbit, hover and landing each have their own | 2026-12-24 | [COMBAT §25](COMBAT.md#25-planetary-battlefield) | partly served, one theatre with three altitudes | O4.22 |
| Contested landing | Allowed after preparation, helped by a hero | 2026-12-25 | [COMBAT §29](COMBAT.md#29-taking-a-world-by-the-ground) | specified, numbers to study | O4.21 |
| Taking a world by the ground | Inhabitants with trades occupy the buildings, 51 % of them take the world | 2026-12-25 | [COMBAT §29](COMBAT.md#29-taking-a-world-by-the-ground) | specified, numbers to study | O4.23, O4.24 |
| Trades of the population | Civilians, engineers, medics, officials, soldiers | 2026-12-25 | [DESIGN_GUIDE §4.4](DESIGN_GUIDE.md#44-trades-of-the-population-proposed) | specified, numbers to study | O2.48 |

## Stars and debris

| Subject | Decision in force | Date | Chapter | State | Unit |
|---|---|---|---|---|---|
| Stars | Finite fuel, hidden stock, a flare before the end, added by an agent | 2026-07-11 | [GAME_BOOK §22](GAME_BOOK.md#22-stars-black-holes--space-junk) | served, answer awaited | – |
| Supernova | No protection for owned or purchased worlds | 2026-12-24 | [FLIGHT §16](FLIGHT.md#16-the-warehouse-in-a-supernova) | served | – |
| Black holes | A pure sink | 2026-12-24 | [GAME_BOOK §22](GAME_BOOK.md#22-stars-black-holes--space-junk) | served | – |
| Authors of dumps and harvests | Named by a telescope of level 3 | 2026-12-24 | [FLIGHT §22](FLIGHT.md#22-who-dumped-who-harvests-who-claims) | served, proof open | O2.27 |
| Space debris | Visible, selectable, with three to five models | 2026-12-25 | [BACKLOG](BACKLOG.md#work-stack) | specified | O1.67 |

## Diplomacy

| Subject | Decision in force | Date | Chapter | State | Unit |
|---|---|---|---|---|---|
| First contact | A hail, an answer, then a channel | 2026-07-11 | [DIPLOMACY §1](DIPLOMACY.md#1-first-contact) | served | – |
| Factions | A charter with three founders, banners and moderators | 2026-07-12 | [DIPLOMACY §2](DIPLOMACY.md#2-banners-and-charters) | served | O3.6 |
| Shared charts | Maps and dated reports, given or sold | 2026-07-12 | [DIPLOMACY §3](DIPLOMACY.md#3-shared-charts-and-reports) | served | O3.6 |

## Picture and interface

| Subject | Decision in force | Date | Chapter | State | Unit |
|---|---|---|---|---|---|
| Rendering | The whole game in live 3D | 2026-12-23 | [ASSET_PIPELINE §10](ASSET_PIPELINE.md#10-live-geometry-o1) | served | O1 |
| Picture | Realistic space opera on a tube set, a direct picture on demand | 2026-12-23 | [DESIGN_SYSTEM_APP §14.1](DESIGN_SYSTEM_APP.md#141-broadcast-picture) | served | – |
| Camera | A plane with partly free rotation and tilt | 2026-12-23 | [DESIGN_SYSTEM_APP §14.2](DESIGN_SYSTEM_APP.md#142-strategic-camera) | served | – |
| Ship bridge | Phosphor, switches, dials and levers | 2026-12-23 | [DESIGN_SYSTEM_APP §14.3](DESIGN_SYSTEM_APP.md#143-compact-bridge-instruments) | partly served, some former windows remain | O1.61, O1.66 |
| Colour of the bridge | Follows the situation, as console light | 2026-12-23 | [DESIGN_SYSTEM_APP §14.20](DESIGN_SYSTEM_APP.md#1420--action-lighting-and-music) | served in that form | – |
| Living worlds | Waves, wind, traffic, engines, damage and animals | 2026-12-23 | [ANIMATION §1](ANIMATION.md#1-surface) | served | – |
| Management by objects | Open the object, see pictures and quantities | 2026-07-23 | [DESIGN_SYSTEM_APP §5.1](DESIGN_SYSTEM_APP.md#51-icon-first-command-deck-owner-directive-2026-07-23) | served | – |
| Hand of cards | Useful cards only, folded | 2026-07-20 | [DESIGN_SYSTEM_APP §5](DESIGN_SYSTEM_APP.md#5-core-components) | served | – |
| Ship panel | Real tabs | 2026-12-25 | [BACKLOG](BACKLOG.md#work-stack) | specified | O1.63 |
| Radar | Drawn and moving for the selected ship | 2026-12-25 | [BACKLOG](BACKLOG.md#work-stack) | specified | O1.65 |
| Where units are | Landed, docked and stored units leave the chart | 2026-12-25 | [GAME_BOOK §17](GAME_BOOK.md#17-rendering) | specified | O1.57 |
| Phone | The whole bridge, scaled | 2026-12-25 | [DESIGN_SYSTEM_APP §7](DESIGN_SYSTEM_APP.md#7-platforms--responsive) | served, proof open | O6.46 |
| Languages | One per screen, French or English | 2026-12-24 | [DESIGN_SYSTEM_APP §14.54](DESIGN_SYSTEM_APP.md#1454-language-through-a-change-of-station) | partly served | O1.51, O1.52, O1.62 |
| Units of measure | UTC, tonnes, whole people | 2026-12-25 | [DESIGN_SYSTEM_APP §14.81](DESIGN_SYSTEM_APP.md#1481--site-beacons-and-work-list) | served, proof open | O1.50 |
| Keyboard and access | One cabinet for shortcuts, motion and picture | 2026-12-24 | [DESIGN_SYSTEM_APP §14.47](DESIGN_SYSTEM_APP.md#1447-bridge-accessibility-controls) | served | O1.33 |

## Sound, news and manual

| Subject | Decision in force | Date | Chapter | State | Unit |
|---|---|---|---|---|---|
| Sounds and replies | One per building and unit, placed in space | 2026-12-23 | [AUDIO_PLAN §9](AUDIO_PLAN.md#9-acoustic-perspective-and-radio-responses) | served | – |
| Voices | Recorded replies and station idents | 2026-12-24 | [AUDIO_PLAN §11](AUDIO_PLAN.md#11-spoken-replies-station-idents-and-exchange-sounds) | served | O1.37 |
| Music | Follows building, trade and war | 2026-12-23 | [AUDIO_PLAN §10](AUDIO_PLAN.md#10-procedural-score-and-variation) | served | – |
| News set | Real events, one presenter per people, three keys | 2026-12-25 | [BROADCAST §7.4](BROADCAST.md#74-the-destination-of-each-preset) | served, proof open | O1.55 |
| People of a new colony in the news | Named with the bulletin | 2026-12-23 | [BROADCAST §7.1](BROADCAST.md#71-live-read) | specified, after mixed populations | O1.69 |
| Player Codex | Explains every visible behaviour, without spoiler | 2026-07-24 | [MANUAL_PLAN §1](MANUAL_PLAN.md#1-owner-decisions-validated-2026-07-20) | partly served | O1.53 |
| First hour | A guided first watch | 2026-12-24 | [FIRST_HOUR §1](FIRST_HOUR.md#1-a-route-through-the-first-hour) | served | O1.30 |

## Money, chain and deployment

| Subject | Decision in force | Date | Chapter | State | Unit |
|---|---|---|---|---|---|
| Purchased worlds | The only thing sold for money | 2026-07-11 | [DESIGN_GUIDE §16](DESIGN_GUIDE.md#16-monetization-fiat-only--canon) | partly served, simulated payment | P6 |
| Regulator of purchased worlds | Would lower their richness when cells inflate | 2026-12-25 | [DESIGN_GUIDE §16](DESIGN_GUIDE.md#16-monetization-fiat-only--canon) | idea, only the measure exists | O5.20 |
| Chain | An optional export. A local registry stands in | 2026-12-23 | [OPTIONAL_SERVICES §5](OPTIONAL_SERVICES.md#5-the-local-charter-counter) | partly served, development only | P6 |
| Hibernation and custody | An exported asset is frozen and returns with its receipt | 2026-12-23 | [OPTIONAL_SERVICES §5](OPTIONAL_SERVICES.md#5-the-local-charter-counter) | partly served, development only | O5.6 |
| Deployment | Never deployed | 2026-12-25 | [PROD_MIGRATIONS](PROD_MIGRATIONS.md) | specified | P7 |
| Measures | Twelve indicators with their provenance | 2026-12-23 | [OBSERVATORY §2](OBSERVATORY.md#2-measures) | in use as an operator tool, no player screen | O6.17 |

## Method

| Subject | Decision in force | Date | Chapter | State | Unit |
|---|---|---|---|---|---|
| Order of work | A stack, the current item first, feedback at the bottom | 2026-12-25 | [BACKLOG](BACKLOG.md#work-stack) | in force | – |
| Persist first | Every request is written, committed and pushed before anything else | 2026-12-25 | [OWNER_DIRECTIVES](OWNER_DIRECTIVES.md) | in force | – |
| Several writers | Allowed with a coordination channel. The method files still name a single writer, and missions write in their own folder | 2026-12-23 | [CLAUDE_PROJECT](../CLAUDE_PROJECT.md) | in force, wording awaited from the owner | – |
| Pace of missions | Five to ten at once, twelve at most | 2026-12-24 | [CLAUDE_PROJECT](../CLAUDE_PROJECT.md) | in force | – |

## Answers awaited from the owner

None of them stops the other work. Until an answer comes, the game keeps what
the line says.

| Question | What the game does today | Recommendation | Unit |
|---|---|---|---|
| Does a medium world without a governor run at half? | Yes, set by an agent | Keep | – |
| Do governors pass to the winner of a conquest? They were first lost | Yes, set by an agent | Keep | – |
| Does a star flare before its end? Its remaining fuel was first unknowable | Yes, in its last twentieth, set by an agent | Keep | – |
| Does the grace of a new world stop unemployment, or soften it? | It stops it for 14 days | Keep | – |
| Does a service building need a minimum staff? | No | Keep | – |
| How is the daily limit of probes counted? | Five starts per pad and per day | Keep | – |
| What stands free without a warehouse? | 2 medium, 2 small, 10 items, no large place | Keep | – |
| What quality does a purchased world guarantee? | See DESIGN_GUIDE §16 | Decide before any real sale | O5.20 |
| Do creators receive rights on resold assets, and can an asset be minted once only? | Not in the game | Decide with the real chain | P6 |
| Which licence does the repository carry? | No licence file | Decide before any publication of the code | – |
| May the method files follow the present organisation? They still name a single writer and the former site | Unchanged | Align them | – |
