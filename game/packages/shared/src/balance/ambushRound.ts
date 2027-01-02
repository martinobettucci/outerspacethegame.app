/** @spec docs/BACKLOG.md#O4-27 | docs/COMBAT.md §32 | docs/BALANCE_LOG.md Round 92 */
/** @spec docs/BACKLOG.md#O3-17 | docs/EXCHANGE.md §13.3 | docs/COMBAT.md §31 | docs/BALANCE_LOG.md Round 85 */
/** Is trading in person worth the risk, and what does an ambush earn?
 * Combat uses the rules of the server: one shot a side, simultaneous damage,
 * then the withdrawal. Goods count in tonnes at equal scarcity, where one
 * tonne of any material has the same census value. */
import { AMM_FEE_HOUSE_BP, AMM_FEE_LP_BP } from '../amm.js';
import { BOURSE_HOUSE_BP } from '../bourse.js';
import { battleFragments } from '../battleCargo.js';
import { combatStats, escapeRound, type FireOrder } from '../combat.js';
import { CONVERSIONS } from '../conversions.js';
import { fleetAfter, fleetVolley, type FleetStatus, type FleetTactic } from '../fleetVolley.js';
import type { ResourceBundle } from '../resources.js';
import { HULLS, MIN_CREW, shipBuildCost } from '../ships.js';
import type { HullSize } from '../types.js';

/** `leave` is the setting of a new ship. `stand` returns fire to the end.
 * `cover` needs a pilot and takes the shots meant for the hauler. */
export type EscortOrder = 'leave' | 'stand' | 'cover';
export interface Ambush {
  hauler: HullSize;
  escorts?: number;
  escortGun?: HullSize;
  order?: EscortOrder;
  raiders: number;
  /** Size of the ambushers' hulls. */
  gun?: HullSize;
  /** Share of the hold in use. */
  fill?: number;
}

const mass = (size: HullSize, category: 'cargo' | 'combat') =>
  Object.values(shipBuildCost(HULLS[`${category}_${size}`], 1) as ResourceBundle).reduce((sum, t) => sum + (t ?? 0), 0);

interface Vessel { status: FleetStatus; air: number; speed: number; leaves: boolean; size: HullSize; category: 'cargo' | 'combat' }
function vessel(id: string, side: 'attack' | 'defense', category: 'cargo' | 'combat', size: HullSize,
  standing: FleetTactic, leaves: boolean, cargoUsed = 0): Vessel {
  const hull = HULLS[`${category}_${size}`];
  const stats = combatStats({ category, size, crew: MIN_CREW[size], fuel: hull.tankU, upgrades: {}, anchored: false,
    externalObs: false, cargoUsed });
  return { size, category, leaves, air: stats.air, speed: stats.speed, status: { id, side, standing, cargo: category === 'cargo', joined: 0,
    fired: null, stalled: null, guns: false, sensors: false, mobile: true, hp: hull.armorHp, maxHp: hull.armorHp,
    roles: standing === 'escort' ? ['pilot'] : [], steelT: 0, fittings: [] } };
}

/** One battle at the point. The ambushers aim at the hauler first and ask
 * to leave as soon as they may. Everyone enters at round zero. */
export function ambush({ hauler, escorts = 0, escortGun = 'm', order = 'leave', raiders, gun = 'm', fill = 1 }: Ambush) {
  const used = HULLS[`cargo_${hauler}`].containers * fill;
  let fleet = [
    ...Array.from({ length: raiders }, (_, i) => vessel(`a${i}`, 'attack', 'combat', gun, 'transports', true)),
    vessel('d-hauler', 'defense', 'cargo', hauler, 'battery', true, used),
    ...Array.from({ length: escorts }, (_, i) =>
      vessel(`e${i}`, 'defense', 'combat', escortGun, order === 'cover' ? 'escort' : 'battery', order === 'leave')),
  ];
  const lost: Vessel[] = [], fled: Vessel[] = [];
  let round = 0;
  const sides = () => new Set(fleet.map(v => v.status.side)).size;
  while (sides() === 2 && round < 200) {
    round++;
    const actor = (v: Vessel) => ({ id: v.status.id, name: v.status.id, hp: v.status.hp, threat: v.air, mitigation: 0 });
    const orders: FireOrder[] = fleet.filter(v => v.air > 0).map(v => ({ source: actor(v), priority: 'weakest',
      candidates: fleet.filter(t => t.status.side !== v.status.side).map(t => ({ target: actor(t), power: v.air })) }));
    const volley = fleetVolley(orders, fleet.map(v => v.status), round);
    fleet = fleet.map(v => ({ ...v, status: { ...v.status, ...fleetAfter(v.status, round, volley) } }));
    lost.push(...fleet.filter(v => v.status.hp <= 0));
    fleet = fleet.filter(v => v.status.hp > 0);
    const gone = fleet.filter(v => {
      const chase = Math.max(0, ...fleet.filter(o => o.status.side !== v.status.side && o.air > 0).map(o => o.speed));
      return v.leaves && chase > 0 && round >= escapeRound(v.status.side === 'attack', chase, v.speed);
    });
    fled.push(...gone);
    fleet = fleet.filter(v => !gone.includes(v));
  }
  const dead = (id: string) => lost.filter(v => v.status.id.startsWith(id));
  const saved = !dead('d').length;
  const cargo = saved ? 0 : used;
  const built = (ships: Vessel[]) => ships.reduce((sum, v) => sum + mass(v.size, v.category), 0);
  // The historical Round 85 bound assumes the entire hold is destroyed.
  // Round 92 prices these same losses after separating the intact share.
  const debris = battleFragments(cargo + built(lost));
  return { rounds: round, saved, haulerHp: [...fled, ...fleet].find(v => v.status.id === 'd-hauler')?.status.hp ?? 0,
    escortsLost: dead('e').length, raidersLost: dead('a').length,
    victimLoss: cargo + built([...dead('d'), ...dead('e')]), raiderLoss: built(dead('a')), debris,
    /** An upper bound: a freighter with a collector takes all of it at once. */
    recovered: salvageSteel(debris) };
}

export function salvageSteel(debris: number) {
  const { input, output } = CONVERSIONS.smelting_run as { input: Record<string, number>; output: Record<string, number> };
  return debris * output.steel_l! / input.junk!;
}

/** Fuel of the warships for one round trip, in tonnes. They bring no
 * ammunition: only the garrison of a world uses any. */
export const ambushFuel = (raiders: number, oneWayPc: number, gun: HullSize = 'm') =>
  raiders * 2 * oneWayPc * HULLS[`combat_${gun}`].burnUPerPc;

export function ambushProfit(setup: Ambush, oneWayPc: number) {
  const battle = ambush(setup), fuel = ambushFuel(setup.raiders, oneWayPc, setup.gun);
  return { ...battle, fuel, profit: battle.recovered - battle.raiderLoss - fuel };
}

/** What the same goods lose without a meeting. `depth` is the stock of the
 * good in the pool, for as many tonnes at equal prices on the other side. */
export function marketCost(tonnes: number, depth: number) {
  const net = tonnes * (1 - AMM_FEE_LP_BP / 10_000) * (1 - AMM_FEE_HOUSE_BP / 10_000);
  return { book: tonnes * BOURSE_HOUSE_BP / 10_000, pool: tonnes - depth * net / (depth + net) };
}

/** Chance of an ambush above which the market is the cheaper way. */
export const breakEven = (saved: number, loss: number) => loss > 0 ? Math.min(1, saved / loss) : 1;

export const AMBUSH_CASES = {
  alone: { escorts: 0 }, leaving: { escorts: 1, order: 'leave' }, standing: { escorts: 1, order: 'stand' },
  covering: { escorts: 1, order: 'cover' }, pair: { escorts: 2, order: 'cover' },
} as const satisfies Record<string, Partial<Ambush>>;

export function ambushRound(oneWayPc = 40, guns: readonly HullSize[] = ['m', 'l']) {
  return (['s', 'm', 'l'] as const).flatMap(hauler => (Object.keys(AMBUSH_CASES) as (keyof typeof AMBUSH_CASES)[]).flatMap(guard =>
    guns.flatMap(gun => [1, 2, 3].map(raiders => ({
      hauler, guard, gun, raiders, ...ambushProfit({ hauler, gun, raiders, ...AMBUSH_CASES[guard] }, oneWayPc) })))));
}
