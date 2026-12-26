/** @spec docs/BACKLOG.md#O4-6 | docs/COMBAT.md §16 | docs/SCHEMA.md §093 | docs/DAT.md §14.39 | docs/DESIGN_SYSTEM_APP.md §14.63 | docs/MANUAL_PLAN.md §10.40 */
/** @spec docs/BACKLOG.md#O4-3 | docs/COMBAT.md §12 | docs/DAT.md §14.34 | docs/DESIGN_SYSTEM_APP.md §14.58 | docs/MANUAL_PLAN.md §10.35 */
import { simultaneousVolley, type CombatSide, type FireOrder } from './combat.js';
import type { NpcRole } from './types.js';

export const FLEET_TACTICS = [
  'battery',
  'interpose',
  'escort',
  'evade',
  'spread',
  'drive',
  'guns',
  'sensors',
  'breach',
  'patch',
  'pierce',
  'transports',
] as const;
export type FleetTactic = (typeof FLEET_TACTICS)[number];
export type FleetFault = 'guns' | 'sensors';
export type PatchSource = 'steel_l' | 'repair_cassette';
export type TacticBlock = 'pilot' | 'engineer' | 'soldier' | 'mobile' | 'router' | 'intact' | 'parts';
export const FLEET_RULES = {
  // [TUNE] A ship may only choose one of these actions per activation.
  fireShare: {
    battery: 1,
    interpose: 1,
    escort: 1,
    evade: 0.5,
    spread: 0.2,
    drive: 0.5,
    guns: 0.5,
    sensors: 0.5,
    breach: 0.5,
    patch: 0.5,
    pierce: 0.8,
    transports: 1,
  },
  spreadTargets: 5,
  repairHp: 12,
  repairSteelT: 1,
  breachT: 1,
  evasiveDamage: 0.5,
  damagedGuns: 0.5,
} as const satisfies { fireShare: Record<FleetTactic, number>; [key: string]: unknown };

export interface FleetCrew {
  roles: readonly NpcRole[];
  mobile: boolean;
  fittings: readonly string[];
  steelT: number;
  hp: number;
  maxHp: number;
}

export function patchSupply(ship: FleetCrew): PatchSource | null {
  if (ship.hp <= 0 || ship.hp >= ship.maxHp) return null;
  if (
    ship.steelT >= FLEET_RULES.repairSteelT &&
    ship.fittings.some(
      (k) =>
        k === 'fab_bay' ||
        k === 'fab_bay_enhanced' ||
        k === 'hull_patch_kit' ||
        k === 'hull_patch_kit_enhanced',
    )
  )
    return 'steel_l';
  return ship.fittings.includes('repair_cassette') ? 'repair_cassette' : null;
}

export function tacticBlock(ship: FleetCrew, tactic: FleetTactic): TacticBlock | null {
  switch (tactic) {
    case 'battery':
    case 'transports':
      return null;
    case 'interpose':
    case 'escort':
    case 'evade':
      return !ship.roles.includes('pilot') ? 'pilot' : !ship.mobile ? 'mobile' : null;
    case 'patch':
      if (!ship.roles.includes('engineer')) return 'engineer';
      if (ship.hp >= ship.maxHp) return 'intact';
      return patchSupply(ship) ? null : 'parts';
    case 'sensors':
      return ship.roles.includes('engineer') ? null : 'engineer';
    case 'pierce':
    case 'spread': {
      const post = tactic === 'spread' ? 'soldier' : 'engineer';
      return !ship.roles.includes(post) ? post : !ship.fittings.includes('salvo_router') ? 'router' : null;
    }
    case 'guns':
    case 'drive':
    case 'breach':
      return ship.roles.includes('soldier') ? null : 'soldier';
  }
}

export function fleetTactic(value: unknown): FleetTactic {
  return FLEET_TACTICS.find((t) => t === value) ?? 'battery';
}

export interface FleetStatus extends FleetCrew {
  id: string;
  side: CombatSide;
  cargo: boolean;
  joined: number;
  cohort?: number;
  fired: number | null;
  stalled: number | null;
  guns: boolean;
  sensors: boolean;
  standing: FleetTactic;
  order?: { round: number; tactic: FleetTactic; targetId?: string | null };
}
export interface FleetAction {
  id: string;
  side: CombatSide;
  tactic: FleetTactic;
  targetIds: string[];
  cover: boolean;
  patch?: { source: PatchSource; hp: number };
}

export interface FleetEffect {
  id: string;
  kind: 'drive' | 'guns' | 'sensors' | 'breach';
}

type Candidate = FireOrder['candidates'][number];
type Volley = ReturnType<typeof simultaneousVolley>;
type FiringHull = { ship: FleetStatus; order: FireOrder; targets: Candidate[]; tactic: FleetTactic };
const cmp = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);
type TurnRank = Pick<FleetStatus, 'id' | 'cohort' | 'joined' | 'fired'>;
const waiting = (s: TurnRank) => Math.max(s.joined, s.fired ?? 0);
export function compareTurn(a: TurnRank, b: TurnRank) {
  return waiting(a) - waiting(b) || (a.cohort ?? 0) - (b.cohort ?? 0) || cmp(a.id, b.id);
}

function candidateList(
  order: FireOrder,
  ship: FleetStatus,
  roster: Map<string, FleetStatus>,
  round: number,
) {
  const seen = new Set<string>();
  const valid = order.candidates.filter(({ target, power }) => {
    if (power <= 0 || target.hp <= 0 || target.id === ship.id || seen.has(target.id)) return false;
    const contact = roster.get(target.id);
    if (!contact || contact.hp <= 0 || contact.side === ship.side) return false;
    seen.add(target.id);
    return true;
  });
  const request = ship.order?.round === round ? ship.order : undefined;
  const tactic = ship.sensors ? 'battery' : (request?.tactic ?? ship.standing);
  const intent = tacticBlock(ship, tactic) ? 'battery' : tactic;
  const preferred = request?.targetId;
  const direct = !ship.sensors && preferred && seen.has(preferred) ? preferred : null;
  const priority = ship.sensors ? 'weakest' : direct ? 'focus' : order.priority;
  const focus = direct ?? order.focusId;
  valid.sort(({ target: a }, { target: b }) => {
    if (intent === 'transports') {
      const d = Number(roster.get(b.id)!.cargo) - Number(roster.get(a.id)!.cargo);
      if (d !== 0) return d;
    }
    if (priority === 'focus') {
      const d = Number(b.id === focus) - Number(a.id === focus);
      if (d !== 0) return d;
    }
    if (priority === 'strongest' && b.threat !== a.threat) return b.threat - a.threat;
    return a.hp - b.hp || cmp(a.id, b.id);
  });
  return { ship, order, targets: valid, tactic: intent };
}

/** Pick only from server-authorized orders. This function can narrow the
 * targets of an order, but cannot add targets, batteries or participants. */
function choose(orders: readonly FireOrder[], roster: Map<string, FleetStatus>, round: number) {
  const slots = new Map<CombatSide, FiringHull>();
  for (const order of orders) {
    const ship = roster.get(order.source.id);
    if (
      !ship ||
      order.source.hp <= 0 ||
      ship.hp <= 0 ||
      ship.joined >= round ||
      (ship.fired ?? 0) >= round
    )
      continue;
    const last = slots.get(ship.side)?.ship;
    if (last && compareTurn(last, ship) <= 0) continue;
    const choice = candidateList(order, ship, roster, round);
    if (choice.targets.length) slots.set(ship.side, choice);
  }
  return [slots.get('attack'), slots.get('defense')].filter((c): c is FiringHull => Boolean(c));
}

export function fleetRotation(orders: readonly FireOrder[], ships: readonly FleetStatus[], round: number) {
  return choose(orders, new Map(ships.map((s) => [s.id, s])), round).map((c) => c.ship.id);
}

/** A turn is planned entirely before either damage application. Incoming
 * damage and repair only change the impact baseline, never initiative. */
export function fleetVolley(
  orders: readonly FireOrder[],
  ships: readonly FleetStatus[],
  round: number,
): Volley & { actions: FleetAction[]; effects: FleetEffect[] } {
  const roster = new Map(ships.map((s) => [s.id, s]));
  const chosen = choose(orders, roster, round);
  const actions: FleetAction[] = chosen.map(({ ship, tactic }) => {
    const other = chosen.find((c) => c.ship.side !== ship.side);
    const covering =
      tactic === 'interpose' ||
      (tactic === 'escort' &&
        other?.targets
          .slice(0, other.tactic === 'spread' ? FLEET_RULES.spreadTargets : 1)
          .some((t) => roster.get(t.target.id)?.cargo));
    const cover = !!(covering && other?.targets.some((c) => c.target.id === ship.id));
    const part = tactic === 'patch' ? patchSupply(ship) : null;
    const patch = part
      ? { source: part, hp: Math.min(FLEET_RULES.repairHp, ship.maxHp - ship.hp) }
      : undefined;
    return { id: ship.id, side: ship.side, tactic, cover, patch, targetIds: [] };
  });
  const fire: FireOrder[] = [];
  for (const { ship, order, targets, tactic } of chosen) {
    const friend = actions.find((a) => a.id === ship.id)!;
    const screen = actions.find((a) => a.side !== friend.side && a.cover);
    const shots = screen
      ? targets.filter((t) => t.target.id === screen.id)
      : targets.slice(0, tactic === 'spread' ? FLEET_RULES.spreadTargets : 1);
    for (const { target, power } of shots) {
      const defending = actions.find((a) => a.id === target.id);
      const attack = power * FLEET_RULES.fireShare[tactic] * (ship.guns ? FLEET_RULES.damagedGuns : 1);
      const harm = defending?.tactic === 'evade' ? attack * FLEET_RULES.evasiveDamage : attack;
      const baseline = {
        ...target,
        hp: target.hp + (defending?.patch?.hp ?? 0),
        mitigation: tactic === 'pierce' ? 0 : target.mitigation,
      };
      friend.targetIds.push(target.id);
      fire.push({
        source: order.source,
        priority: 'focus',
        focusId: target.id,
        candidates: [{ target: baseline, power: harm }],
      });
    }
  }
  const volley = simultaneousVolley(fire);
  const effects: FleetEffect[] = [];
  for (const { sourceId, targetId: id } of volley.pairs) {
    const kind = actions.find((a) => a.id === sourceId)!.tactic;
    if (!volley.impacts.some((h) => h.id === id && h.hp > 0)) continue;
    if (kind === 'drive' && roster.get(id)?.stalled !== round - 1) effects.push({ id, kind });
    if (kind === 'guns' || kind === 'sensors' || kind === 'breach') effects.push({ id, kind });
  }
  return { ...volley, actions, effects };
}

/** Consume an old fault only on an actual activation. A newly inflicted
 * fault always applies after this shot, including on a simultaneous hit. */
export function fleetAfter(ship: FleetStatus, round: number, volley: ReturnType<typeof fleetVolley>) {
  const fired = volley.actions.find((a) => a.id === ship.id);
  const received = (kind: FleetEffect['kind']) =>
    volley.effects.some((e) => e.id === ship.id && e.kind === kind);
  return {
    fired: fired ? round : ship.fired,
    guns: received('guns') || (!fired && ship.guns),
    sensors: received('sensors') || (!fired && ship.sensors),
    stalled: received('drive') ? round : ship.stalled,
    hp: volley.impacts.find((i) => i.id === ship.id)?.hp ?? ship.hp + (fired?.patch?.hp ?? 0),
  };
}
