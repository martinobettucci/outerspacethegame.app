/** @spec docs/BACKLOG.md#O1-115 | docs/MANUAL_PLAN.md §10.182 */
/** @spec docs/BACKLOG.md#O1-113 | docs/MANUAL_PLAN.md §10.178 */
/** @spec docs/BACKLOG.md#O3-14 | docs/EXCHANGE.md §13 | docs/DAT.md §14.179 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.179 | docs/MANUAL_PLAN.md §10.156 */
/** @spec docs/BACKLOG.md#O3-9 | docs/EXCHANGE.md §§11.4, 11.7, 12 | docs/DESIGN_GUIDE.md §3.5 | docs/DAT.md §14.162 | docs/MANUAL_PLAN.md §10.142 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.164 */
/** @spec docs/BACKLOG.md#O3-10 | docs/EXCHANGE.md §§11–12 | docs/DAT.md §14.152 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.124, 14.142, 14.156 | docs/MANUAL_PLAN.md §10.133 */
/** @spec docs/BACKLOG.md#O3-12 | docs/EXCHANGE.md §11.7 | docs/DESIGN_SYSTEM.md §§6, 8, 9 | docs/DESIGN_SYSTEM_APP.md §14.132 | docs/MANUAL_PLAN.md §10.115 */
/** @spec docs/BACKLOG.md#O2-51 | docs/DESIGN_GUIDE.md §4.3 | docs/DAT.md §14.155 */
/** @spec docs/BACKLOG.md#O3-8 | docs/EXCHANGE.md §11.7 | docs/MANUAL_PLAN.md §10.115 */
/** @spec docs/BACKLOG.md#O3-8 | docs/EXCHANGE.md §11 | docs/MANUAL_PLAN.md §10.106 */
/** @spec docs/BACKLOG.md#O1-68 | docs/MANUAL_PLAN.md §10.101 | docs/GAME_BOOK.md §12 */
/** @spec docs/BACKLOG.md#O6-71 | docs/DAT.md §14.100 | docs/MANUAL_PLAN.md §10.104 */
/** @spec docs/BACKLOG.md#O2-40 | docs/DESIGN_GUIDE.md §§4.2, 6, 11.4 | docs/MANUAL_PLAN.md §§5, 10.97 */
/** @spec docs/BACKLOG.md#O1-53 | docs/MANUAL_PLAN.md §3/§5/§10.75 | docs/DESIGN_SYSTEM_APP.md §14.93 | docs/DAT.md §14.78 */
/** @spec docs/BACKLOG.md#O6-54 | docs/DESIGN_GUIDE.md §1 | docs/MANUAL_PLAN.md §10.100 */
/** @spec docs/BACKLOG.md#O3-3 | docs/EXCHANGE.md §2/3/7/8 | docs/DESIGN_GUIDE.md §3.5/6 | docs/MANUAL_PLAN.md §5 */
/** @spec docs/BACKLOG.md#O5-6a | docs/GAME_BOOK.md §9/16/18 | docs/DESIGN_GUIDE.md §14 | docs/OPTIONAL_SERVICES.md §6 | docs/DAT.md §14.20 | docs/DESIGN_SYSTEM_APP.md §14.41 | docs/MANUAL_PLAN.md §10.20 */
/** @spec docs/BACKLOG.md#O3 | docs/EXCHANGE.md §3/§5/§9–10 | docs/COMBAT.md §9 | docs/DESIGN_SYSTEM_APP.md §14.13 | docs/MANUAL_PLAN.md §5/§6 */
/** @spec docs/BACKLOG.md#O3 | docs/EXCHANGE.md §9 | docs/DESIGN_GUIDE.md §18 | docs/MANUAL_PLAN.md §6 */
/** @spec docs/BACKLOG.md#O3 | docs/EXCHANGE.md §1–§6 | docs/DESIGN_GUIDE.md §3.5, §6, §11, §18 | docs/MANUAL_PLAN.md §1–§6 | docs/DESIGN_SYSTEM.md §6–§9 | docs/DESIGN_SYSTEM_APP.md §5/§5.1/§7/§9 */
/** Standalone namespace for the Market chapter. Balance values come from the simulation. */
/** One side of the recruitment example: its price, its good, the good after « of ». */
export interface PodSide { price: string; name: string; of: string }

export const exchangeEn = {
  title: 'Market & claims',
  announcements: {
    post: (days: string, limit: string) => `Open Market, then Announcements, even without a port or a ship. Choose New announcement, Looking for or Offering, a family and a good. Enter a mass in kg or T for resources, or a whole count for items, accessories, ship parts, plans and packed vehicles. Choose a lifetime in real days (${days}). Review and publish. Every captain can read it. Posting takes no deposit, reserves no stock and binds nobody. Keep up to ${limit} open. Use Mine to withdraw one or let it expire.`,
    mass: (kg: string) => `The board shows kilograms below ${kg} kg and tonnes (T) from there up. When the time runs out the row disappears, even while you read it.`,
    find: (size: string) => `Combine a request or offer with a family or a specific good. Known requires a ship or world on your radar right now. The board checks up to ${size} announcements per page. Try Next page even when the current page has no matches.`,
    reach: 'Reachable estimates whether a fleet on each side could fly to the same point in deep space and return. The point must be on either radar. The ship with the shortest range on its fuel and provisions limits each fleet. A small margin of error hides positions. The answer for the pair stays fixed for the game day.',
    hail: 'Hail the author to quote the announcement. A reply opens the private channel in Comms or reuses the existing one. The quote stays after the announcement leaves. A ban on either side or a war prevents this introduction.',
  },
  lead: 'Open Market, choose Trading and select a port. You can manage your own worlds from anywhere. To trade abroad, bring a vessel and dock with something to pay with. The hold gives the asked good first, and star-fuel can pay the rest. Select the vessel portrait to inspect its cargo and fittings.',
  protection: 'Trading with another Sovereign ends initial protection for both sides. The signature screen checks your remaining daily receipt allowance in UTC. Losing protection does not lift that limit. The balance shown before you sign is an estimate because a waiting ship can use fuel and supplies. A rejected settlement moves nothing.',
  pairs: 'In Pairs, read the deal from the visitor’s side. The ship you choose pays and receives. A partial tonne still occupies a container. At home, Move cargo loads payment or unloads the return.',
  terms: 'At your own market, select an available slot to post a fixed price or seed a pool. Terms sets input limits for the last game day and the lifetime of the slot. Leave a limit at zero to lift it. Restrict customers to the Sovereigns you select, or open the pair to any visitor with trade access.',
  pools: 'The ratio of the first deposits sets the opening price. Swapping moves that ratio, so a larger order can return less per tonne. Find best route compares direct pools with a route through another resource. Each leg charges its own fees. Change the payment to see how much you will receive. The dashed line estimates the return at the starting rate. The solid line reflects changing reserves. Both include fees.',
  shares: 'Add liquidity supplies both resources in the current ratio. The provider fee grows the pool. Your share follows you through a change of government. In Claims, open Pool shares to withdraw some or all of it. The last withdrawal frees the slot.',
  hospitality: 'A fully Mercantile world can sell surplus provisions and fuel through Hospitality even without a market. The host chooses how much to keep. A visitor can buy these supplies from orbit.',
  fuel: 'Every world accepts star-fuel for its prices. When your hold is short of the asked good, the form shows the missing part and its cost in cold, hot and gas fuel. Choose one type. It leaves the hold first, then the tank if this ship burns that type. Read what stays in the tank before you sign, because the trip home needs it. The port never takes more than the amount you signed. If the rate has risen meanwhile, it refuses and takes nothing.',
  fuelWhere: 'Pairs, pools, routes, hospitality, sales, manual offers, gate tolls, scan reports and Port services work this way. A fuel cannot pay for itself: to buy hot fuel, choose cold, gas or the asked good.',
  fuelOffer: 'The owner answers a manual offer while you are away. Choose the type and the most that may be taken when you send it. It keeps the rate of that moment. The ship checks its limits when you sign and again at acceptance. The acceptance is refused if your ship can no longer pay as signed. If the owner answers with other terms, you sign again when you accept them.',
  fuelSale: 'Before you list, buy or bid, read the fuel rates per tonne on the review. The port’s rates apply only when the seller owns it. For another seller the game uses fair value. At a fixed price, the rate at purchase applies. If the fuel costs more than you signed, the purchase stops. If it costs less, you pay less.',
  fuelSealed: 'A sealed sale keeps the fuel rates of its opening, and every bidder reads them. Your maximum stays in the asked good: fuel only funds it. You receive back in Claims what the sale does not spend, good for good and fuel for fuel. It arrives as cargo: fuel taken from your tank does not return to it. If the port changes hands, open sales end and every bidder gets the full deposit back.',
  fuelStock: 'The game asks some prices in fuel cells, such as the bond of a sale or the fee of a charter. When your world is short of cells, choose a type of fuel for the missing part. It leaves the planetary stock at the rate the game proposes, whatever rates you have set for visitors.',
  fuelRates: (min: number, max: number) => `Open Fuel rates in Trading to read what a world asks for one tonne of each good, from its dock or its orbit. On your own world, you set these rates there, from ${min} to ${max} T of fuel. The game proposes a rate, and a rate you leave alone follows the proposal. You cannot refuse a type. Fuel paid to the world joins its stock. Sale proceeds go to the seller in Claims.`,
  hover: 'Open Trade on your ship or choose your vessel at the trading port. Choose Automatic orders, then Add order. Set the resource, trigger level and quantity with the faders or enter exact values. Review and save. Back to terms keeps your edits. Closing discards unsigned changes. To disarm, remove every order and sign again. In foreign orbit, the first eligible fixed price or pool spends goods from this ship’s hold. Matching fuel fills the tank, food, oxygen and water refill provisions, and other goods go into cargo. A new owner never inherits a signed purchase order.',
  guard: (multiple: number) => `An order pays at most ${multiple} times the latest census conversion per tonne received. Start at parity before the first census. The check includes price impact and both pool fees. The ship skips offers above the limit. If nothing qualifies, it keeps drawing from its tank.`,
  orderFuel: 'The price check includes the part paid in fuel, counted in the asked good. If an order stops, load that good, look for a cheaper offer or refuel. When an order buys nothing, its line gives the date and the reason of the last attempt.',
  automatic: 'Deliveries and returning vehicles use a private warehouse first, then your ground buffer. Public rooms take no automatic deliveries. If work is waiting, move a unit or make a warehouse private. A paid job resumes without a second charge. Guest property stays hidden and guest parking needs a private room that accepts guests.',
  warehouse: 'In Warehouse, Open to visitors reveals planetary stock quantities and your objects in the selected room. Use Move object to choose what goes into a public room or back to the private reserve. A plan may be sold or bartered as a single item. A listed plan is unavailable to the reader. Collect a purchased plan into a free cargo space, then unload it at its destination. Other objects stay private. A small private ground reserve holds loose gear even before a warehouse exists. An ally with a planetary share can browse from orbit.',
  barter: 'Dock to make a proposal. Choose displayed goods and offer a resource or portable gear from your hold. Proposals keeps the reply. The owner can accept, decline or counter. A counter keeps the original deadline. Keep the named vessel docked and both parcels available until acceptance. If several copies match the item you offer, the first one in the hold changes hands.',
  listing: 'In Auctions, Sell an asset uses a free slot at your own market. Choose a public object, unassigned character or eligible planet. Name the payment resource and price. Signing spends a nonrefundable fuel-cell bond. Empty a hull before sale. Listing it releases its crew. A closed sale starts a relisting delay on that exact object. Cargo transfers, refits and changes of owner keep the same clock. The notice of a published listing or of a proposal sent stays only while that offer waits for its answer.',
  world: 'For a planet, inspect the survey, governors and available technologies. Compare the effect of the parked personal vessel with the permanent government. Confirm by typing the world name. The colony and ground reserves change hands with the world. Ships keep their owners. Your orbiting ships start drawing on their own tanks and rations when you sell. The world keys follow the change within a few seconds, whichever desk you stand on.',
  auction: 'Buy now settles at the posted price. In a sealed sale, the port holds your full maximum. To raise it you pay only the difference. Other players cannot see your maximum. Withdrawing before the first bid puts the object back on your display. An expired sale returns it privately. If your reserve is full, unsold gear waits in Claims.',
  pricing: 'The highest maximum wins. An earlier bid breaks a tie. A sole bidder pays the reserve. Otherwise the price rises above the runner-up’s maximum, stopping at the winner’s maximum.',
  claims: 'Open Claims for proceeds, refunds, gear and visitor withdrawals. Collect into local stock on your own world or send a vessel to the original port. It can pick up from orbit even after a landing ban. At a port short of crew, loading a parcel into a docked ship waits for the quay, like freight. Take a partial amount if space is tight. If the world is destroyed, choose a surviving colony.',
  vehicles: 'A purchased vessel stays in storage. Assign a full crew before launching abroad. In Berth, choose Port services to buy provisions, air or fuel for that ship. Another ship of yours here can pay. Embark purchased ground units at the local garrison. Characters join your roster. Sale history keeps the receipt.',
  history: 'Sale history lists your own sales, your purchases and the sales you bid on. Open sales come first, then the latest closed ones.',
  census: 'Census publishes global totals, including pools and outstanding escrow. It does not say who holds what.',
  recruit: {
    what: 'A pod brings one new character to your account. Each has one of the six specialities below, all with the same chance, and a rarity drawn by chance.',
    chances: (list: string) => `Chances by rarity: ${list}.`,
    bound: (days: number) => `You cannot sell a new recruit during the first ${days} real days.`,
    tiles: 'On the screen, each tile is one good: its price for one pod, and a gauge of what the chosen world holds against that price. The goods this world can pay come first; the one that takes the smallest share of its store leads. A dimmed tile says how much is missing. Goods this world does not hold are folded under “Not in store”.',
    why: 'The more of a good the galaxy holds, the more of it a pod costs. Pay with what is rare.',
    example: (dear: PodSide, cheap: PodSide) => `Right now a pod costs ${dear.price} ${dear.of} but only ${cheap.price} ${cheap.of}: the galaxy holds more ${dear.name} than ${cheap.name}.`,
    same: (one: PodSide) => `Right now a pod costs ${one.price} ${one.of}, as much as in any other basic material.`,
    counts: 'Prices are set when the galaxy is counted and stay fixed until the next count. A pod you open does not move them. The screen shows the time left, then reads the new prices by itself. An arrow marks a price that changed.',
    grace: (minutes: number) => `A price seen just before a count still holds for ${minutes} real ${minutes > 1 ? 'minutes' : 'minute'}. After that, if the price has risen, nothing is paid and the new price shows. If it has fallen, you pay the lower one.`,
    cap: (pods: number) => `You can open ${pods} pods per real day. Each opening frees its place one real day later.`,
    closed: 'When a pod cannot be opened, the key says why.',
    short: 'Too little of the good: the key shows the amount missing. Choose another good, bring some to this world, or pick another world.',
    spent: 'All pods of the day used: wait for the time shown on the key.',
    sealed: 'No recruiting under seal: a world under seal stands greyed in the world choice. Pick another world.',
    young: (days: number) => `New account: the first pod opens after ${days} days in game. The key shows the time left.`,
  },
  specialities: {
    look: 'Every character is she, he or androgynous, and has a face. Both are drawn at recruitment and last for life, even after a sale. They change neither abilities nor price.',
    lead: 'Each card states what the speciality does and the figure drawn for this person. The figure drawn never changes. Two characters of one speciality and one rarity can be far apart, so compare the cards before you assign anyone.',
    post: 'A character without a post has no effect. Assign the recruit to a ship, a government or a building. A building lists the roles it accepts and shows the gain before you assign someone for good. The card then gives their workplace. A specialist aboard works on your world while the ship is docked there. In orbit or in flight, this work stops.',
    best: 'For the same effect on a world or ship, only the best specialist counts. Pilots aboard the same ship add up. Each permanent post serves its own building.',
    roles: {
      pilot: (divisor: number, base: string) => `Fewer settlers lost on each flight of the ship. Without a pilot, the base risk of a crossing is ${base}. A pilot takes off the figure drawn divided by ${divisor}, and the card gives the points removed. With enough pilots, nobody is lost to the crossing itself. No effect in office.`,
      engineer: 'Shorter construction and upgrades on the world. The duration is set when you give the order. The ships of the yard keep their own.',
      merchant: 'Aboard a docked ship, a lower house fee for you in the pools of that port. In office, a higher house fee for the world, paid by whoever trades there.',
      diplomat: (points: number) => `More hails per window, from any of your worlds. The card gives one hail for about ${points} points drawn, and always one at least.`,
      soldier: 'Aboard, stronger fire from the batteries of that ship. In office, stronger fire from your own ground weapons on that world. The weapons of an ally there keep their usual fire.',
      scientist: 'A lower price for each unlock on the world. The limit on unlock savings still applies.',
    },
    draw: 'Figure drawn by rarity',
  },
  exampleTitle: 'Try a sealed sale',
  exampleLead: 'Enter a reserve and a pair of qualifying bids. The earlier bidder has priority on a tie. This calculator uses the live pricing rule and spends nothing.',
  reserve: 'Reserve (T)',
  earlier: 'Earlier bid (T)',
  later: 'Later bid (T)',
  invalid: 'Set positive amounts and meet the reserve with both bids.',
  first: 'Earlier bidder wins',
  second: 'Later bidder wins',
  price: 'Price',
  unused: 'Returned to the winner',
  facts: {
    shield: 'Receipt limit per UTC day for new accounts',
    age: 'Receipt limit applies for the first',
    starter: 'Original starter binding',
    slots: 'Slots per market, by level',
    reprice: 'Minimum interval between fixed price changes',
    proposal: 'Open proposals per requested object and port',
    daily: 'Proposals per rolling day',
    expiry: 'Original proposal deadline',
    minimum: 'Minimum starting deposit per resource',
    provider: 'Provider fee by pool level',
    house: 'Base house fee on each input',
    casino: 'Relative house fee increase per casino level',
    district: 'Daily limit increase per commerce district level',
    hover: 'Auto-trade rules per vessel',
    ceiling: 'Maximum cost relative to the census conversion',
    buffer: 'Private ground buffer',
    room: 'Places per level of an active warehouse',
    bond: 'Bond as a share of the census appraisal',
    upgrade: 'First market level for sealed bids',
    duration: 'Sealed sale lengths',
    bump: 'Increase over the runner-up’s maximum',
    relist: 'Delay before relisting a closed lot',
    trim: 'Supply trim at each end before the weighted mean',
    base: 'Pod base and price floor',
    exponent: 'Supply ratio exponent',
    poolRule: 'For each pool leg, subtract both fees from the input. Multiply this net input by the output reserve and divide by the input reserve plus net input. The provider fee stays in the pool and the house fee goes to planetary stock.',
    appraisal: 'The census conversion divides the pod price in the payment resource by the pod price in the requested resource. Before the first census, the conversion is at parity. Appraisals use these same prices to value replacement materials in fuel cells.',
    podRule: 'For a recruitment price, divide this resource’s supply by the trimmed supply-weighted mean. Raise the result to the supply exponent, multiply by the base, round to hundredths of a tonne and apply the floor.',
  },
  units: { items: 'items', tonnes: 'T', seconds: 'real seconds', hours: 'real hours', days: 'real days', gameDays: 'game days', duration: 'game hours', bp: 'bp' },
} as const;
