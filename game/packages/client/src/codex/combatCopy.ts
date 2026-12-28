/** @spec docs/BACKLOG.md#O6-90 | docs/DAT.md §14.171 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.172 | docs/MANUAL_PLAN.md §10.150 */
/** @spec docs/BACKLOG.md#O5-29 | docs/DESIGN_GUIDE.md §6.0 | docs/DAT.md §14.164 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.166 | docs/MANUAL_PLAN.md §10.144 */
/** @spec docs/BACKLOG.md#O4-23 | docs/COMBAT.md §29 | docs/DAT.md §14.166 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.55, 14.103, 14.135 | docs/MANUAL_PLAN.md §10.146 */
/** @spec docs/BACKLOG.md#O4-25 | docs/DESIGN_GUIDE.md §10.1.1 | docs/DAT.md §14.151 | docs/MANUAL_PLAN.md §10.130 */
/** @spec docs/BACKLOG.md#O4-21 | docs/COMBAT.md §29.2 | docs/DESIGN_SYSTEM_APP.md §14.135 | docs/MANUAL_PLAN.md §10.118 */
/** @spec docs/BACKLOG.md#O2-27 | docs/FLIGHT.md §22 | docs/GAME_BOOK.md §4/6/22 | docs/DESIGN_GUIDE.md §8.8/9.2/10.4 | docs/SCHEMA.md §102 | docs/MANUAL_PLAN.md §5/10.7/10.9 */
/** @spec docs/BACKLOG.md#O4-18 | docs/COMBAT.md §§2/4/5/9 | docs/DIPLOMACY.md §5 | docs/MANUAL_PLAN.md §§5/6 */
/** @spec docs/BACKLOG.md §P2 “Fret de véhicules” | docs/VEHICLE_FREIGHT.md | docs/GAME_BOOK.md §9/14/16 | docs/DESIGN_GUIDE.md §6–7 | docs/SCHEMA.md §060/103 | docs/DESIGN_SYSTEM_APP.md §5.1/14.43 | docs/MANUAL_PLAN.md §5 */
/** @spec docs/BACKLOG.md#O3-3 | docs/EXCHANGE.md §2/3/7/8 | docs/DESIGN_GUIDE.md §3.5/6 | docs/MANUAL_PLAN.md §5 */
/** @spec docs/BACKLOG.md#O6-34 | docs/DESIGN_GUIDE.md §1 | docs/OVERHAUL.md §O6.34 | docs/DESIGN_SYSTEM_APP.md §14.56 | docs/MANUAL_PLAN.md §10.34 | docs/DAT.md §2.7 */
/** @spec docs/BACKLOG.md#O4-1 | docs/OVERHAUL.md §O4.1 | docs/COMBAT.md §10 | docs/ANIMATION.md §6 | docs/DESIGN_SYSTEM_APP.md §14.51 | docs/MANUAL_PLAN.md §10.29 */
/** @spec docs/BACKLOG.md#O4 | docs/COMBAT.md §10 | docs/SCHEMA.md §073 | docs/ANIMATION.md §3 | docs/DESIGN_SYSTEM_APP.md §14.17 | docs/MANUAL_PLAN.md §10 */
/** @spec docs/BACKLOG.md#O4 | docs/COMBAT.md §2–5/§9 | docs/FLIGHT.md §14 | docs/DESIGN_SYSTEM_APP.md §14.13 | docs/MANUAL_PLAN.md §7 */
/** @spec docs/BACKLOG.md#O4 | docs/COMBAT.md §2/§3/§4/§7/§8 | docs/OVERHAUL.md §O1 | docs/DESIGN_SYSTEM.md §6/§9 | docs/DESIGN_SYSTEM_APP.md §5/§6/§14 | docs/MANUAL_PLAN.md §6 */
/** @spec docs/BACKLOG.md#O4 | docs/COMBAT.md §1–§7 | docs/MANUAL_PLAN.md §1–§7 | docs/DESIGN_SYSTEM.md §6 | docs/DESIGN_SYSTEM_APP.md §5/§6/§14 */
/** Translation entries for codexEn.combat. All balance values are passed
 * by the renderer so the text can remain stable through tuning changes. */
export const combatCopy = {
  title: 'Defense & conquest',
  lead: 'Open Defense to see who is close enough to act. Use Contacts to follow nearby ships, Battles for a live engagement, Garrison for a world’s weapons and Reports for past exchanges. On a narrow screen, scroll down from the choices to the selected unit. You can scroll a long damage table sideways in its frame.',
  contacts: 'Select a ship, then a trace on the Scope or a name in the list. Repeated selections cycle ships at the same position. Widen the plot to bring a distant contact into view. The highlighted inner circle marks your actual weapons range.',
  theater: 'Encounter shows the selected pair at a useful viewing distance. Read the range in parsecs or use Scope for actual separation. Drag to pan and Shift-drag to turn and tilt. With the camera focused, use the arrows to pan, Q and E to rotate, Page Up and Page Down to tilt, plus and minus to zoom and Home to reset. Expand encounter opens a larger view. Escape returns to the instruments.',
  replay: 'In Reports, open a volley and select the camera beside a hit. Replay salvo shows that exchange, including return fire and losses. The impact flash marks a recorded hit. Check the damage table for the exact result. Unknown targets use simple markers. Pause animation freezes the picture while orders continue. The deployment and order panels show both game time and the real wait.',
  sight: (level: number) => `A local scan identifies the visitor. Better telescope coverage adds direction, an estimated destination and finally a manifest with equipment, cargo and hull condition. Hail ship starts a conversation without firing. A Level ${level} telescope covering a debris field names every Sovereign who dumped there until the field disappears. Wreckage and harvesting add no names to that record. Over a star, the same telescope identifies active harvesters and their owners, even outside the scan. The position is the star’s. The reading gives neither a firing lock nor the reserve.`,
  shield: 'Open the shield beside the tabs to see the founding pocket and its current status. Assets can cross the shield boundary in flight. Leaving the pocket exposes the traveler. Returning inside restores protection while the shield remains active.',
  forfeiture: 'Opening hostilities, starting a boarding or landing by force ends your founder shield. Trading with another Sovereign ends it for both sides, even when no materials change hands. The receiving limit still runs to the end of the founding period.',
  protectedSites: 'A new colony has a grace period against surface fire and occupation. Ships hovering above it can still face a blockade. A bound starter cannot be sold or conquered. Only its founder can resettle it during the binding. A sole remaining starter also resists conquest after the binding ends.',
  sanctuary: 'A medium or large world earns sanctuary with diplomats in every permanent seat and a fully upgraded diplomatic district. A visiting Sovereign cannot fill these seats. Sanctuary protects the ground and authorized docks. Combat ships need an explicit landing grant there. Hovering ships remain in open space.',
  watch: 'Set standing orders',
  policies: 'An exterior escort can respond alongside a moving carrier. A ship inside a berth stays out of the fight. A small fighter’s readings say whether friendly external OBS covers it. That coverage follows the ship that provides it, even in flight. Open Orders, choose a response and a target priority, then Apply orders. Hold fire keeps weapons under manual control. Return fire can answer even a friend. Escort covers nearby allies. Unknowns intercepts visitors without a channel or alliance. Everyone can intercept friends too.',
  priority: 'Focus fire follows the chosen contact. Lowest HP and Highest attack redirect each salvo to an eligible opponent. A weapon fires only with enough crew and fuel. An active tanker link silences both hulls.',
  attack: 'Choose Engage to commit your ship. Add nearby ships under Strike group before confirming. Firing declares war. Every living attacker fires in the same round, even if a return shot destroys it. Inspect the event under Reports to see who hit whom and how much damage landed.',
  escape: 'Use Escape when attacked for an automatic attempt or Request retreat during ship combat. A surviving defender can break contact sooner against a slower pursuer. The initiator has a longer commitment. Breaking contact releases the ship where it is. Plot a course to leave.',
  loss: 'A ship at zero hull takes its crew with it. Surviving craft keep their damage. Debris can damage another traveler crossing the field. Personal ships are immune. A probe can be destroyed, but it cannot take or be taken by boarding. If either ship is destroyed during refuelling, the fuel already pumped stays with the receiving ship. Fuel aboard a destroyed ship is lost with it.',
  units: 'Production and deployment',
  district: 'In Garrison, select a world and open Production. Unlock an available unit card using local supplies. The price already includes this world’s research savings and matches the research tree. The review states the price first and what a unit costs afterwards. A staffed military district under militarist government builds the selected model up to its own level. Each district runs an independent queue. The district draws supplies as it builds. You can order with an empty store and deliver what is missing later. A finished vehicle enters an active private warehouse first, then the ground buffer. Public display space cannot take a delivery. If the line is waiting, move a unit or make a warehouse private. The paid order stays in the queue.',
  deployment: 'Under Reserves, choose a stored vehicle and Deploy. A unit already in a warehouse deploys faster. A deployed unit uses garrison slots without using a building tile. The host pays service from local fuel cells at activation and each game day. An unpaid unit stays in place but goes offline and cannot screen buildings. It retries at the next service.',
  targets: 'Select a powered unit to set orders or fire at a visiting ship. Each battery keeps its own target. Change to Hold to cancel that battery’s fire order. A later manual shot can still engage its selected contact. An unknown-only patrol checks identification again before firing. Turrets fire at hovering ships. Orbital cannon fire is limited to the inner hover band. Ground tanks hit landed and force-landing ships. Anti-air and combined tanks can also hit hovering ships.',
  guests: 'The host must allow allied deployments. Visiting owners direct their own units. Eviction or loss of permission locks the weapons, but service and slots continue until the impound period ends. The vehicle then returns to storage or awaits local collection.',
  siege: 'A siege locks reserve moves, deployments and launches. A powered defense screen intercepts every surface strike before it can hit a structure. An unfocused strike stops after clearing the screen or destroying an exposed building. A focused building strike requires current strategic coverage. Structures do not disengage.',
  holds: 'Taking control',
  board: 'Use Board near a defenseless owned ship and hold position. A crewed ship with fuel resists boarding. Movement breaks the attempt. So does a target with both fuel and crew aboard again. Fuel alone does not. Successful boarding keeps the surviving crew, damage, cargo and fittings. An ownerless wreck needs a salvage claim instead.',
  conquest: 'Hover over a foreign colony and choose Surface. Clear orbital defenders before landing and the powered garrison before taking control. A governed militarist world with an active military district must authorize occupation. Choose a medium combat ship and Force landing. A returning defender can interrupt the hold. Track or withdraw your order under Reports. The world keys follow the change within a few seconds, whichever desk you stand on.',
  groundParty: 'Landing party',
  groundLoad: (places: string, minimum: number, home: number, limit: number, armour: number) =>
    `A medium combat ship holds the corridor for your Civil transport. Each free container carries ${places} adults on a small, medium or large Civil, within its passenger limit. Send at least ${minimum} adults on the first trip. The first party must land with a living soldier. Smaller groups can join an ongoing assault as reinforcements. Leave at least ${home} residents at home, including a working adult. Someone who leaves a shift or a lesson gives up their place. Prepare the Civil with level ${armour} armour or better, or use a diversion. Otherwise only ${limit} people can fight at a time even under clear skies.`,
  groundPosts: (share: string) =>
    `Each game hour, soldiers contest the buildings. Engineers weaken cover, medics reduce losses and officials slow the advance. The attackers take a site at ${share} control. Defenders can win it back. To take the world, attackers must hold at least ${share} of the eligible buildings together. A contested site stops work. Its stores stay in place. An occupied school pauses lessons and their extra rations. If it stays closed at the next census, the class ends without a refund. Follow each change in Reports.`,
  groundHold: (live: number, absent: number, last: number) =>
    `A defence order given for this assault by touchdown allows a transfer after ${live} game hours. Otherwise, standing instructions apply and the world is safe for at least ${absent} game hours after landing. Without instructions no one is called. A later call can strengthen the defence but cannot shorten that wait. If the attackers still fall short after ${last} game hours, the defence holds.`,
  groundEnd: (hours: number) =>
    `You cannot abandon the world while people are fighting on it. A retreat leaves the people ashore. Every survivor on the ground joins the population, whoever wins. A failed assault frees the workplaces immediately. After a takeover the captured sites reopen within ${hours} game hours, sooner with officials.`,
  transfer: 'After a successful hold, the population, buildings, deposits and bound staff stay with the planet. Installed defenses and warehoused ships pass with it, including allied ones. The occupying commander keeps a share of materials and whole stored articles within a value budget. Owners can collect the remainder locally. Existing claims and liquidity interests survive.',
  siteDamage: (hours:number) => 'Surface watch marks each damaged or abandoned site. Choose one to move the camera there, or open a building and choose Inspect damage up close. Point to a site or reach it with Tab to read its condition and remaining armour. Active means the installation still provides services, even when it is on fire. With surface video offline, find the same figures on the parcel button. Inspect damage up close enlarges the model and readings on Surface radar. The repair timer can reach zero before the new armour reading arrives. Wait for Surface watch to clear the site. Fire dies down over '+hours+' game hours. A scorched site keeps its services. Workers and production are separate readings. A surviving installation keeps its missing armour through upgrades and changes of owner. Extra armour comes online when construction finishes.',
  repair: (hp:number,ore:number,hours:number) => 'When the site is active and free of siege and occupation, choose Review repair. The site draws ore as repairs advance. If ore runs short, the crew waits and resumes when supplies arrive. Each started '+hp+' HP costs one tonne of ore. Reclaiming an abandoned building adds '+ore+' T per level. Completion takes '+hours+' game hours. A new hit or a change of owner interrupts the work without a refund. At zero HP the building is lost.',
  orbital: 'While hovering above one of your planets, select the ship in Defense and open Orbital refit. Installation draws the equipment and materials from that world. A higher upgrade replaces the previous one. Removing an accessory may dismantle it if storage is full when removal finishes. Travel waits until the refit ends.',
  freight: (weight: string) => `Small, medium and large vehicles occupy ${weight} containers respectively, shared with goods and equipment. Dock your carrier. In Open hull, pick a vehicle under Vehicles ashore. In Open warehouse, select it in Vehicle vaults and choose the carrier. Check its serial and the new hold count, then choose Load vehicle. Ground units also travel through Garrison and Carriers in Defense.`,
  freightArrival: 'After landing, select the vehicle aboard and choose Unload vehicle. It needs one free private slot of its own size. If only public rooms have space, make a warehouse private first. An allied host must allow guest parking on the planet and in a private warehouse. A garrison permit is enough for ground units. A docked visitor may still collect their property after permission ends. A siege stops transfers in both directions.',
  freightRisk: 'Land settlers and empty the hold before storing a ship. Storage releases the crew. Leave it uncrewed, finish any work, cancel any sale and release any seal before loading. Stowed vehicles stay idle. If stranded, recover the carrier and dock. Its next owner takes the load. Destruction loses everything aboard.',
  sizes: 'Values separated by slashes follow small, medium, large or ascending level.',
  age: 'Founder shield radius and real duration',
  quota: 'Maximum received per UTC day while new',
  binding: 'Starter binding in real days',
  grace: 'Colony grace in game days',
  crew: 'Minimum combat crew',
  batteryCount: 'Weapon slots on combat hulls',
  room: 'Base interception range',
  optics: 'Fitted OBS range multipliers',
  accuracy: 'Fitted OBS accuracy multipliers',
  unsupported: 'Small fighter power without external OBS',
  stations: 'Planetary OBS by level',
  armor: 'Mitigation per armor upgrade',
  ammoTitle: 'Ammunition',
  ammo: (half: string, more: string) => `A garrison unit fires with materials from the stores of the world. Each shot takes ore, and ore alone gives ${half} of the fire power. With the unit’s second material in store, the shot gives ${more}. With its third, full power. A shot takes the better of the two, never both. Without ore the unit does not fire: its turn goes to the next gun, and a manual order to it is refused. The host pays, also for the unit of an ally. Fuel cells still keep the unit in service.`,
  ammoRead: 'In Battles, choose a gun and read its ammunition above the battle map. The wheel zooms the map. To scroll the watch, move the pointer off the map. In Garrison, select a unit to read its fire now, the shots left and the material that raises it. Battle reports give the tonnes of each shot. The resources of the world show what the garrison fired in the last game day. An ally reads the share of power and the missing material of their own unit, never the stock of the host.',
  ammoShots: 'One shot at level 1. A higher level takes more, by the multiplier above.',
  ammoRow: (ore: string, mid: string, full: string, other: string, share: string) => `ore ${ore} · ${mid} ${other} (${share}) or ${full} ${other} (full)`,
  shot: 'Each hit',
  damage: 'Attack × unmitigated fraction',
  pulse: 'Salvo interval in game seconds',
  defender: 'Defender lock in rounds, rounded up',
  lock: 'Initiator lock in rounds',
  wreck: 'Build mass and cargo becoming debris',
  base: 'Garrison slots per tile',
  extra: 'Slot bonus per active district level',
  charges: 'Slots occupied by unit level',
  times: 'Base production hours by district level',
  scale: 'Unit power, health, material and shot multipliers',
  teams: 'Simultaneous deployment teams',
  buffer: 'Free ground storage by class',
  wait: 'Ordinary deployment or withdrawal',
  fast: 'Warehouse deployment in game minutes',
  upkeep: 'Host fuel cells per deployed unit per game day',
  detention: 'Off-siege impound',
  takeover: 'Boarding radius and continuous hold',
  duration: 'Occupation hold',
  pillage: 'Material share and whole-article value ceiling',
  gameHours: (n: number) => `${n} game h`,
  escapeFormula: (ratio: number, limit: number) => `${ratio} × pursuer speed / own speed, max ${limit}`,
  pocket: (pc: number, days: number) => `${pc} pc · ${days} days`,
  hold: (pc: number, hours: number) => `${pc} pc · ${hours} game h`,
  tons: (n: number) => `${n} T`,
  parsecs: (value: string | number) => `${value} pc`,
  timesLabel: (value: number) => `×${value}`,
} as const;
