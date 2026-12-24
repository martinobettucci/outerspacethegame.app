/** @spec docs/BACKLOG.md#O4-3 | docs/COMBAT.md §12 | docs/BACKLOG.md#O4-2 | docs/COMBAT.md §§2–3,8–9,11 | docs/OVERHAUL.md §O4.2 | docs/DESIGN_SYSTEM_APP.md §14.57 */
import {
  COMBAT,
  HULLS,
  MIN_CREW,
  armorHpMult,
  combatStats,
  escapeRound,
  simultaneousVolley,
  fleetAfter,
  fleetVolley,
  type FleetStatus,
  type FleetTactic,
  type Combatant,
  type CombatPriority,
  type FireOrder,
  type InstalledUpgrades,
} from '@atg/shared';

export type Wing = -1 | 1;
export type Id = 'A1' | 'A2' | 'A3' | 'B1' | 'B2' | 'B3' | 'B4' | 'B5';
export type Plan = Exclude<CombatPriority, 'focus'> | 'evade' | 'hold';
export type Scenario = 'convoy' | 'duel' | 'wing';
export type Intent = Plan | Id;
export const turnMs = COMBAT.roundSeconds * 1000;
// An isolated drill has no account, deployment or campaign state. It runs on its
// own timeline. This value only paces the local development example.
export const drillMs = 10_000;

export interface Unit extends Combatant {
  id: Id;
  wing: Wing;
  size: 's' | 'm';
  role: 'combat' | 'cargo';
  max: number;
  crew: number;
  upgrades: InstalledUpgrades;
  stats: ReturnType<typeof combatStats>;
  plan: Intent;
  escaped: boolean;
  station: FleetStatus;
}

function ship(
  id: Id,
  name: string,
  role: Unit['role'],
  size: Unit['size'],
  hp: number,
  plan: Intent,
  upgrades: InstalledUpgrades = {},
  crew = MIN_CREW[size],
): Unit {
  const hull = HULLS[`${role}_${size}`];
  const stats = combatStats({
    category: role,
    size,
    crew,
    fuel: hull.tankU,
    upgrades,
    anchored: false,
    externalObs: true,
  });
  const max = hull.armorHp * armorHpMult(upgrades);
  return {
    id,
    name,
    wing: id[0] === 'A' ? -1 : 1,
    role,
    size,
    max,
    hp: Math.min(hp, max),
    crew,
    upgrades,
    plan,
    stats,
    station: {
      id,
      side: id[0] === 'A' ? 'defense' : 'attack',
      hp: Math.min(hp, max),
      maxHp: max,
      cargo: role === 'cargo',
      mobile: stats.speed > 0,
      steelT: 0,
      roles: size === 'm' ? ['pilot', 'soldier', 'engineer'] : id === 'A2' ? ['engineer'] : ['pilot'],
      fittings: id === 'A1' ? ['salvo_router'] : id === 'A2' ? ['repair_cassette'] : [],
      standing: 'battery',
      joined: 0,
      fired: null,
      stalled: null,
      guns: false,
      sensors: false,
    },
    threat: stats.air,
    mitigation: stats.mitigation,
    escaped: false,
  };
}
export const available = (u: Unit) => u.hp > 0 && !u.escaped;
const active = (units: Unit[], wing: Wing) => units.filter((u) => u.wing === wing && available(u));
export const initial = (scenario: Scenario): Unit[] =>
  scenario === 'duel'
    ? [
        ship('A1', 'Orphée', 'combat', 's', 12, 'strongest'),
        ship('B1', 'Caldera', 'combat', 's', 12, 'strongest'),
      ]
    : scenario === 'wing'
      ? [
          ship('A1', 'Orphée', 'combat', 'm', 174, 'strongest', { weapon: 2 }),
          ship('B1', 'Caldera', 'combat', 's', 48, 'strongest'),
          ship('B2', 'Miroir', 'combat', 's', 60, 'strongest'),
          ship('B3', 'Cérès', 'combat', 's', 52, 'strongest'),
          ship('B4', 'Harpie', 'combat', 's', 59, 'strongest'),
          ship('B5', 'Vesper', 'combat', 's', 42, 'strongest'),
        ]
      : [
          ship('A1', 'Orphée', 'combat', 'm', 144, 'weakest', { weapon: 2 }),
          ship('A2', 'Silex', 'combat', 's', 51, 'weakest'),
          ship('A3', 'Tenax', 'cargo', 's', 80, 'evade'),
          ship('B1', 'Caldera', 'combat', 'm', 76, 'A3'),
          ship('B2', 'Miroir', 'combat', 's', 43, 'A3'),
          ship('B3', 'Cérès', 'combat', 's', 49, 'A3'),
        ];

export type Maneuvers = Partial<Record<Id, FleetTactic>>;
export type Orders = Partial<Record<Id, Intent>>;
export interface Shot {
  from: Id;
  to: Id;
  damage: number;
}
export interface Salvo {
  no: number;
  before: Unit[];
  after: Unit[];
  shots: Shot[];
  manual: Orders;
  actions: ReturnType<typeof fleetVolley>['actions'];
  tactics: Maneuvers;
  escaped: Id[];
  lost: Id[];
  result: 'held' | 'lost' | 'clear' | 'draw' | null;
}

export function remainingLock(unit: Unit, all: Unit[], elapsedRounds: number) {
  const enemies = active(all, unit.wing === -1 ? 1 : -1);
  if (!enemies.length) return 0;
  return Math.max(
    0,
    escapeRound(unit.wing === 1, Math.max(...enemies.map((u) => u.stats.speed)), unit.stats.speed) -
      elapsedRounds,
  );
}

/** The scenario opens with all actors already in range, identified and exposed.
 * No general rules for range, alliances or private inventories are inferred. */
function instructions(units: Unit[], manual: Orders): FireOrder[] {
  const orders: FireOrder[] = [];
  for (const source of units) {
    if (!available(source) || !source.stats.canFire) continue;
    const intent = manual[source.id] ?? source.plan;
    if (intent === 'hold') continue;
    const priority = intent === 'strongest' || intent === 'weakest' ? intent : 'focus';
    const focusId = priority === 'focus' && intent !== 'evade' ? intent : null;
    const candidates = active(units, source.wing === -1 ? 1 : -1).map((target) => ({
      target,
      power: source.stats.air,
    }));
    orders.push({ source, candidates, priority, focusId });
  }
  return orders;
}

export function resolve(units: Unit[], no: number, manual: Orders = {}, tactics: Maneuvers = {}): Salvo {
  const orders = instructions(units, manual);
  const stations = units
    .filter(available)
    .map((u) => ({
      ...u.station,
      hp: u.hp,
      order: tactics[u.id] ? { round: no, tactic: tactics[u.id]! } : undefined,
    }));
  const volley = fleetVolley(orders, stations, no);
  const { hits, pairs, actions } = volley;
  const shots = hits.map((hit, i) => ({
    from: pairs[i]!.sourceId as Id,
    to: pairs[i]!.targetId as Id,
    damage: hit.damage,
  }));
  const damaged = units.map((u) => {
    if (!available(u)) return u;
    const next = fleetAfter(u.station, no, volley);
    const part = actions.find((a) => a.id === u.id)?.patch?.source;
    const fittings =
      part === 'repair_cassette' ? u.station.fittings.filter((k) => k !== part) : u.station.fittings;
    return { ...u, hp: next.hp, station: { ...u.station, ...next, fittings } };
  });
  const lost = damaged.filter((u, i) => !u.hp && available(units[i]!)).map((u) => u.id);
  const escaped: Id[] = [];
  const after = damaged.map((u) => {
    if (
      available(u) &&
      (manual[u.id] ?? u.plan) === 'evade' &&
      u.stats.speed > 0 &&
      remainingLock(u, damaged, no) === 0 &&
      u.station.stalled !== no
    ) {
      escaped.push(u.id);
      return { ...u, escaped: true };
    }
    return u;
  });
  const cargo = after.find((u) => u.id === 'A3');
  const blue = active(after, -1).length > 0,
    amber = active(after, 1).length > 0;
  const result =
    cargo && !cargo.hp
      ? 'lost'
      : cargo?.escaped
        ? 'clear'
        : !blue && !amber
          ? 'draw'
          : !blue
            ? 'lost'
            : !amber
              ? 'held'
              : shots.length === 0
                ? 'draw'
                : null;
  return {
    before: units,
    after,
    no,
    actions,
    tactics: { ...tactics },
    manual: { ...manual },
    shots,
    lost,
    escaped,
    result,
  };
}

/** Playback is deterministic and independent of the order in which the
 * participant records are read. It never writes to the next round. */
export function sequence(salvo: Salvo): Shot[] {
  const blue = salvo.shots.filter((s) => s.from[0] === 'A');
  const red = salvo.shots.filter((s) => s.from[0] === 'B');
  const result: Shot[] = [];
  for (let i = 0; i < Math.max(blue.length, red.length); i++) {
    if (blue[i]) result.push(blue[i]!);
    if (red[i]) result.push(red[i]!);
  }
  return result;
}
export function duelComparison(first: Wing) {
  // Counterfactual rule used only by the study to isolate the effect of initiative.
  const units = initial('duel');
  const firstPass = simultaneousVolley(
    instructions(units, {}).filter((o) => units.find((u) => u.id === o.source.id)?.wing === first),
  );
  const afterFirst = units.map((u) => ({
    ...u,
    hp: firstPass.impacts.find((i) => i.id === u.id)?.hp ?? u.hp,
  }));
  const secondPass = simultaneousVolley(
    instructions(afterFirst, {}).filter((o) => units.find((u) => u.id === o.source.id)?.wing !== first),
  );
  return afterFirst.map((u) => ({ ...u, hp: secondPass.impacts.find((i) => i.id === u.id)?.hp ?? u.hp }));
}
