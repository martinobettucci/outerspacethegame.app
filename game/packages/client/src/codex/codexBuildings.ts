/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.218 | docs/MANUAL_PLAN.md §10.207 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.214 | docs/MANUAL_PLAN.md §10.203 */
/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§16–18, 28–29, 32 | docs/ANIMATION.md §31 | docs/DAT.md §14.215 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.226 | docs/MANUAL_PLAN.md §10.204 | docs/AUDIO_PLAN.md §20 */
/** @spec docs/BACKLOG.md#O5-44 | docs/DESIGN_GUIDE.md §3.2-v2 n | docs/DAT.md §14.191 | docs/DESIGN_SYSTEM_APP.md §14.193 | docs/MANUAL_PLAN.md §10.171 */
/** @spec docs/BACKLOG.md#O5-39 | docs/GAME_BOOK.md §10 | docs/DESIGN_GUIDE.md §3.2-v2 n | docs/DAT.md §14.180 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.180 | docs/MANUAL_PLAN.md §10.157 */
/** @spec docs/BACKLOG.md#O5-40 | docs/DESIGN_GUIDE.md §6.4 | docs/DAT.md §14.183 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.183 | docs/MANUAL_PLAN.md §10.160 */
/** @spec docs/BACKLOG.md#O2-53 | docs/DAT.md §14.160 | docs/GAME_BOOK.md §4 | docs/DESIGN_SYSTEM.md §9 | docs/DESIGN_SYSTEM_APP.md §14.151 | docs/MANUAL_PLAN.md §10.141 */
/** @spec docs/BACKLOG.md#O5-34 | docs/DAT.md §14.153 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.157 | docs/MANUAL_PLAN.md §10.134 */
/** @spec docs/BACKLOG.md#O3-10 | docs/EXCHANGE.md §§11–12 | docs/DAT.md §14.152 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.124, 14.142, 14.156 | docs/MANUAL_PLAN.md §10.133 */
/** @spec docs/BACKLOG.md#O5-30 | docs/BACKLOG.md#O5-31 | docs/DESIGN_GUIDE.md §§6.1–6.3 */
/** @spec docs/BACKLOG.md#O5 | docs/CIVIL_ENGINEERING.md §1–3 | docs/GAME_BOOK.md §10/§18/§19.3 | docs/DESIGN_GUIDE.md §3.2/§5.1/§13 | docs/SCHEMA.md §076 | docs/DAT.md §14.8 | docs/DESIGN_SYSTEM_APP.md §14.23 | docs/MANUAL_PLAN.md §10.2 */
import { LAND_UPKEEP_CELLS, WEATHER_TELESCOPE_LEVEL, TERRAFORM_HOURS, TERRAFORM_CORES, PROBE } from '@atg/shared'
/** @spec All declarations and algorithms in this file implement: docs/BACKLOG.md §P2.codex; docs/MANUAL_PLAN.md §2–§7. */
/** Every building has a role and an instance policy matching the catalogue. */
export type CodexInstances = 'single' | 'multiple';

export interface CodexBuildingEntry {
  /** Rôle du bâtiment, en une phrase joueur (sans spoiler). */
  role: string;
  instances: CodexInstances;
  /** Précision d'instance (pourquoi single / comment ça empile). */
  note: string;
}

export const BUILDING_CODEX: Record<string, CodexBuildingEntry> = {
  solar_field: {
    role: 'Makes fuel cells from sunlight, even during the night. Clouds and storms reduce the yield.',
    instances: 'single',
    note: 'One per planet, on a plot. No crew or crystals needed.',
  },
  wind_turbine: {
    role: 'Turns stronger winds into more fuel cells. A storm can make up for a dim sky.',
    instances: 'single',
    note: 'One per planet with weather, on a plot. No crew or crystals needed.',
  },
  artificial_land: {
    role: 'A platform off the shore: each level opens one more plot for other buildings.',
    instances: 'single',
    note: `One per planet, no tile needed. No crew. It uses ${LAND_UPKEEP_CELLS} fuel cells a day for each open plot.`,
  },
  telescope: {
    role: 'Opens your sky: each level extends how far this world can see and read other worlds.',
    instances: 'single',
    note: `One per world, on a single plot. From level ${WEATHER_TELESCOPE_LEVEL}, its crew can read the weather bulletin of each world in range on the chart.`,
  },
  probe_pad: {
    role: 'Builds crewless solar-sail probes that hover here until you send them to scout.',
    instances: 'single',
    // @spec docs/BACKLOG.md#O5-25 | docs/DESIGN_GUIDE.md §3.4.1
    note: `One per planet, no tile needed. Its level sets the probe starts of a day: ${PROBE.startsPerDay.pad.join(', ')} with a full crew.`,
  },
  depot: {
    role: 'Fungible storage: raises the tonnage cap of this world.',
    instances: 'multiple',
    note: 'Every depot adds its storage bonus — they stack.',
  },
  warehouse: {
    role: 'Shelters vehicles and items outside the living economy: stored things consume nothing.',
    instances: 'multiple',
    note: 'Each warehouse adds vehicle and item balance — they stack.',
  },
  mine: {
    role: 'When you build a mine, choose one basic material. It works a deposit or gathers traces where none exists.',
    instances: 'multiple',
    note: 'Stackable, but at most ONE extractor per deposit.',
  },
  farm: {
    role: 'Grows food — the first thing your colonists starve without.',
    instances: 'multiple',
    note: 'One food per level, side by side. Each farm adds throughput.',
  },
  waterworks: {
    role: 'Synthesises water — the shortest death clock of them all.',
    instances: 'multiple',
    note: 'Each plant adds throughput.',
  },
  smelter: {
    role: 'Refines ore into structural steels for construction and hulls.',
    instances: 'multiple',
    note: 'Each smelter adds throughput.',
  },
  crystal_extractor: {
    role: 'Harvests this climate’s crystal from its deposit.',
    instances: 'multiple',
    note: 'Stackable, but at most ONE extractor per deposit.',
  },
  refinery: {
    role: 'Turns crystals into fuel cells — the currency of the spacelanes.',
    instances: 'multiple',
    note: 'Each refinery adds throughput.',
  },
  fuelcell_plant: {
    role: 'A dedicated fuel-cell line, twice the pace of a refinery.',
    instances: 'multiple',
    note: 'Each plant adds throughput.',
  },
  spaceport: {
    role: 'Landing rights: docks for visiting hulls, sized by level.',
    instances: 'multiple',
    note: 'Docks of every active spaceport add up.',
  },
  workshop: {
    role: 'Recycles Forged on order, then overhauls worn ones before building new ones. Repairs your docked hulls automatically. A visitor orders hull points in Port services. The workshop uses light steel first, then heavy steel. It also makes accessories to fit in storage.',
    instances: 'single',
    note: 'Repair uses your BEST workshop — a second adds nothing. Where the port itself wears hulls, the workshop holds your own full hull at full and bills only the steel that makes good that wear.',
  },
  market: {
    role: 'Opens trade slots (fixed-rate, then liquidity pools at higher levels).',
    instances: 'multiple',
    note: 'Each market adds its own slots.',
  },
  residential: {
    role: 'Allows Humans and Vess to have children. Births never add Forged.',
    instances: 'single',
    note: 'Raise the level of the district to increase births.',
  },
  lab: {
    role: 'Produces medicine, softening illness and its deaths.',
    instances: 'single',
    note: 'One lab per world.',
  },
  clinic: {
    role: 'Pushes the illness index down — the denser the world, the more it matters.',
    instances: 'single',
    note: 'One clinic per world; its LEVEL sets the reduction.',
  },
  obs_station: {
    role: 'Dome that guides small combat hulls close to its world.',
    instances: 'single',
    note: 'One station per world.',
  },
  shipyard: {
    role: 'Lays keels: builds hulls up to its level’s size.',
    instances: 'multiple',
    note: 'Several yards run parallel keels.',
  },
  military_district: {
    role: 'Trains ground units and anchors your garrison.',
    instances: 'multiple',
    note: 'Districts stack production and garrison slots.',
  },
  weapon_foundry: {
    role: 'Forges heavy weaponry for units and hulls.',
    instances: 'multiple',
    note: 'Foundries stack production.',
  },
  research_center: {
    role: 'Lowers the cost of studies on its own world.',
    instances: 'single',
    note: 'One centre per world.',
  },
  diplomatic_district: {
    role: 'Allows more hails per day and more shares at the same time.',
    instances: 'single',
    note: 'One district per world.',
  },
  casino: {
    role: 'Increases the house share of the fee on pool exchanges.',
    instances: 'single',
    note: 'One casino per world.',
  },
  commerce_district: {
    role: 'Civic commerce hub amplifying local trade.',
    instances: 'single',
    note: 'One district per world.',
  },
  faction_hq: {
    role: 'An active headquarters lets you found a faction and ratify its charter.',
    instances: 'single',
    note: 'One HQ per world.',
  },
  stargate_yard: {
    role: 'Assembles stargates: the safe instant shortcuts of the network.',
    instances: 'single',
    note: 'One yard per world (one gate build per level at a time).',
  },
  terraformer: {
    role: 'Raises the world’s quality — once, permanently.',
    instances: 'single',
    note: `Open Review funding on a Civic world. Adjust each delivery, check the balance, then confirm. Include ${TERRAFORM_CORES} completed colonizers stored on that planet. The first payment fixes the research price. Keep control of the active terraformer throughout the cycle. At full service the cycle takes ${TERRAFORM_HOURS} game hours. Service at the start sets the duration. An upgrade or demolition stops the cycle. Your population limit permanently rises by one grade, up to A, with no change to deposits. A world can benefit once.`,
  },
  artificial_planet_yard: {
    role: 'Assembles the hull of an orbital habitat.',
    instances: 'single',
    note: 'One yard per world. An Industrialist government can fund research over several deliveries. The first fixes the discounted bill. Confirmed payments are spent, stay on the planet if it changes hands and never cover construction.',
  },
};

export const CODEX_BUILDING_KEYS = Object.keys(BUILDING_CODEX);
