/** @spec docs/BACKLOG.md#O5-51 | docs/DAT.md §14.229 */
/** @spec docs/BACKLOG.md#O5-40 | docs/DESIGN_GUIDE.md §6.4 | docs/DAT.md §14.183 */
/** @spec docs/BACKLOG.md#O4-23 | docs/COMBAT.md §29 | docs/DAT.md §14.166 | docs/SCHEMA.md §155 */
/** @spec docs/BACKLOG.md#O4-23 | docs/COMBAT.md §§4–5, 29 | docs/DAT.md §14.141 | docs/BALANCE_LOG.md Round 53 */
import type { BuildingKey } from './buildings.js';
import { COMBAT } from './combat.js';
import { BPS_BASE } from './constants.js';
import { DESCENT } from './descent.js';
import {
  combineParties, emptyParty, joinColony, LANDING_SEATS, musterDefence, partyLosses, partySize, shareRoll,
  type GroundColony, type GroundParty,
} from './groundParty.js';
import { RARITY_TIER_INDEX } from './pods.js';
import { headcount, residentTotals } from './residents.js';
import { crewNeeded } from './serviceCrew.js';
import { runsAlone } from './artificialLand.js';
import { tradeCounts, tradeTotal, TRADES, type TradeTargets } from './trades.js';
import type { NpcRole, Rarity } from './types.js';

/** The double majority and the absent owner's floor are fixed. Other parameters [TUNE]. */
export const GROUND = {
  threshold: 5100, absentHours: 36, hours: 120, unprepared: Math.floor(LANDING_SEATS.s / 2),
  pace: 2500, losses: 0.05, medicalSaving: 0.65, supportShare: 0.125,
  battery: 0.25, level: 0.15, delay: 0.30, restart: 6,
} as const;
// The offline replay varies only [TUNE] terms. Neither majority nor the
// absent owner's floor is an experimental parameter.
export type GroundTuning = Readonly<Record<Exclude<keyof typeof GROUND, 'threshold' | 'absentHours'>, number>>;
export const groundTaken = (control: number) => control >= GROUND.threshold;
export const groundMajority = (held: number, total: number) =>
  total > 0 && (total <= 2 ? held === total : held * BPS_BASE >= total * GROUND.threshold);

export interface GroundSite {
  id: string;
  key: BuildingKey;
  recipe?: string | null;
  level: 1 | 2 | 3;
  status: 'active' | 'constructing' | 'demolishing';
  hp?: number | null;
  abandoned?: boolean;
  /** Private links to installed batteries, not extra buildings or votes. */
  guns?: readonly string[];
}
export interface GroundPost extends GroundSite {
  limit: number;
  control: number;
  attack: TradeTargets;
  defence: TradeTargets;
  attackLost: number;
  defenceLost: number;
  attackCarry: number;
  defenceCarry: number;
  idle: boolean;
  idleHours: number;
  restart: number;
}
export interface GroundOrder {
  call: TradeTargets;
  priority: readonly string[];
  leaflet: 'accept' | 'refuse';
}
/** Only awake, owned crew are supplied by the caller, as for descentPlan. */
export interface GroundHero { role: NpcRole; rarity: Rarity }
export interface GroundStart {
  prepared: boolean;
  colony: GroundColony;
  sites: readonly GroundSite[];
  party: GroundParty;
  priority?: readonly string[];
  standing: GroundOrder;
  command?: GroundOrder;
  heroes?: readonly GroundHero[];
}
export interface GroundBattle {
  prepared: boolean;
  hour: number;
  earliest: number;
  outcome: 'fighting' | 'taken' | 'repelled' | 'cancelled';
  posts: GroundPost[];
  reserve: GroundColony;
  attacker: GroundParty;
  defender: GroundParty;
  attackDead: GroundParty;
  defenceDead: GroundParty;
  heroes: readonly GroundHero[];
  priority: readonly string[];
  order: GroundOrder;
}
export interface GroundEdge {
  /** Absolute hour since this operation's first touchdown. */
  hour: number;
  landed?: GroundParty;
  call?: TradeTargets;
  command?: Pick<GroundOrder, 'priority' | 'leaflet'>;
  priority?: readonly string[];
  destroyed?: readonly string[];
  disabledGuns?: readonly string[];
  /** A temporary loss of service leaves the link in place for the next hour. */
  unpoweredGuns?: readonly string[];
  /** Fresh §5 clearance at the award edge of an initially bare world. */
  clearHold?: boolean;
  cancel?: boolean;
}

interface Contest {
  limit: number;
  level: GroundSite['level'];
  armed: boolean;
  attack: TradeTargets;
  defence: TradeTargets;
  heroes: readonly GroundHero[];
}

/** One simultaneous exchange. Both casualties and control are in ten-thousandths.
 * Only actual soldiers contribute, even in the company of a legendary hero. */
export function groundTurn({ limit, level, armed, attack, defence, heroes }: Contest, rates: GroundTuning = GROUND) {
  function boost(role: NpcRole) {
    let best = 0;
    for (const hero of heroes) if (hero.role === role) best = Math.max(best, RARITY_TIER_INDEX[hero.rarity]);
    return 1 + best * DESCENT.savingPerGrade;
  }
  const support = (n: number) => Math.min(1, Math.max(0, n) / (limit * rates.supportShare));
  const breach = support(attack.engineer * boost('engineer') - defence.engineer);
  const cover = ((armed ? rates.battery : 0) + (level - 1) * rates.level) * (1 - breach);
  const assault = attack.soldier * (1 - cover);
  const lead = assault - defence.soldier;
  const pace = lead > 0 ? boost('soldier') * (1 - rates.delay * support(defence.official)) : 1;
  const losses = (enemy: number, medics: number) =>
    Math.round(BPS_BASE * enemy * rates.losses * (1 - rates.medicalSaving * support(medics)));
  return {
    progress: Math.round(rates.pace * lead * pace / limit),
    attackLoss: losses(defence.soldier, attack.medic),
    defenceLoss: losses(assault, defence.medic),
    restart: rates.restart - Math.floor((rates.restart - 1) * support(attack.official)),
  };
}

// Automatic sites have no post to hold and no gun to silence. They follow the world.
const standingSite = (s: GroundSite) =>
  s.status === 'active' && !s.abandoned && (s.hp ?? 1) > 0 && !runsAlone(s.key, s.recipe);

/** Neither the order of a query nor an extra unfinished building changes the
 * control point of an emplacement. Store this map once, at touchdown. */
export function linkGroundSites(sites: readonly GroundSite[], units: readonly string[]): GroundSite[] {
  const keys = sites.filter(standingSite).map(s => s.id).sort();
  if (new Set(keys).size !== keys.length || new Set(units).size !== units.length) {
    throw new RangeError('Duplicate ground position');
  }
  const links = new Map<string, string[]>(keys.map(key => [key, []]));
  if (keys.length) {
    for (const [i, id] of [...units].sort().entries()) links.get(keys[i % keys.length]!)!.push(id);
  }
  return sites.map(s => ({ ...s, guns: standingSite(s) ? links.get(s.id) : undefined }));
}

const blank = () => tradeCounts({}, 0);
const strength = (r: TradeTargets) => tradeTotal(r) + r.civilian;

/** Only the first landed edge can select an empty §5 hold. Its existence
 * is never queried for review or admission. */
export function beginGround(input: GroundStart): GroundBattle {
  const sites = input.sites.filter(standingSite);
  const guns = sites.flatMap(s => s.guns ?? []);
  if (new Set(sites.map(s => s.id)).size !== sites.length || new Set(guns).size !== guns.length) {
    throw new RangeError('Duplicate ground position');
  }
  partySize(input.party);
  const population = headcount(residentTotals(input.colony.residents));
  const posts = sites.sort((a, b) => a.id < b.id ? -1 : a.id > b.id ? 1 : 0).map(site => {
    const limit = crewNeeded(site.key, site.level, population, site.recipe);
    if (!limit) throw new RangeError('Unknown workplace');
    // A defender needs the building, never the owner's product.
    const { recipe: _recipe, ...position } = site;
    return { ...position, limit, control: 0, attack: blank(), defence: blank(),
      attackLost: 0, defenceLost: 0, attackCarry: 0, defenceCarry: 0, idle: false, idleHours: 0, restart: 0 };
  });
  const order = input.command ?? input.standing;
  const { home, party } = posts.length ? musterDefence(input.colony, order.call)
    : { home: input.colony, party: emptyParty() };
  return {
    prepared: input.prepared, hour: 0, earliest: input.command ? COMBAT.occupationHours : GROUND.absentHours, outcome: 'fighting',
    posts, reserve: home, attacker: input.party, defender: party, attackDead: emptyParty(), defenceDead: emptyParty(),
    heroes: input.heroes ?? [], priority: input.priority ?? [], order,
  };
}

export function silentGuns(state: GroundBattle) {
  return state.outcome === 'fighting'
    ? state.posts.flatMap(post => groundTaken(post.control) ? post.guns ?? [] : []) : [];
}

/** The local reserve excludes those under arms. Merge the two surviving rolls
 * only at settlement. Title cancels classes and targets, never earned skills. */
export function groundColony(state: GroundBattle): GroundColony {
  if (state.outcome === 'fighting') throw new RangeError('Unsettled ground operation');
  const colony = joinColony(joinColony(state.reserve, state.defender), state.attacker);
  if (state.outcome === 'taken') {
    delete colony.trades.training;
    delete colony.trades.target;
  }
  return colony;
}

/** Fill disjoint crews. The posts are already in stable ID order for ties. */
function assign(posts: GroundPost[], roll: TradeTargets, priority: readonly string[], side: 'attack' | 'defence') {
  const available = { ...roll };
  const rank = (post: GroundPost) => {
    const index = priority.indexOf(post.id);
    return index < 0 ? priority.length : index;
  };
  const ordered = priority.length ? [...posts].sort((a, b) => rank(a) - rank(b)) : posts;
  for (const post of ordered) {
    if (side === 'attack' && groundTaken(post.control) && !post.defence.soldier) {
      post.attack = blank();
      if (available.soldier) {
        post.attack.soldier++;
        available.soldier--;
      }
      continue;
    }
    const crew = shareRoll(available, Math.min(post.limit, strength(available)));
    post[side] = crew;
    for (const k of TRADES) available[k] -= crew[k];
  }
}

function charge(exposed: TradeTargets, loss: number, dead: TradeTargets) {
  const count = Math.min(strength(exposed), Math.floor(loss / BPS_BASE));
  if (count) {
    const roll = shareRoll(exposed, count);
    for (const k of TRADES) dead[k] += roll[k];
  }
  return { count, carry: loss % BPS_BASE };
}

/** Mutations below belong only to the fresh working copy made by advanceGround. */
function postCrews(state: GroundBattle, rates: GroundTuning) {
  assign(state.posts, state.defender.trades, state.order.priority, 'defence');
  const force = state.attacker.trades;
  const front = !state.prepared && strength(force) > rates.unprepared ? shareRoll(force, rates.unprepared) : force;
  assign(state.posts, front, state.priority, 'attack');
  for (const p of state.posts) p.idle = p.control > 0 || p.attack.soldier > 0;
}

/** Production changes at the opening of the hour. Preview the actual posting
 * without resolving a casualty or advancing the saved clock. */
export function groundWorkplaces(state: GroundBattle) {
  const opening = { ...state, posts: state.posts.map(p => ({ ...p })) };
  if (state.outcome === 'fighting') postCrews(opening, GROUND);
  return opening.posts.filter(p => p.idle).map(p => p.id);
}

function contest(state: GroundBattle, rates: GroundTuning, unpowered?: readonly string[]) {
  postCrews(state, rates);
  const attackDead = blank(), defenceDead = blank();
  for (const p of state.posts) {
    if (!p.idle) continue;
    p.idleHours++;
    const held = groundTaken(p.control);
    const turn = groundTurn({ limit: p.limit, level: p.level, armed: !held && !!p.guns?.some(id => !unpowered?.includes(id)),
      attack: p.attack, defence: p.defence, heroes: state.heroes }, rates);
    p.control = Math.min(BPS_BASE, Math.max(0, p.control + turn.progress));
    if (!groundTaken(p.control)) p.restart = 0;
    else if (!held) p.restart = turn.restart;
    if (strength(p.attack)) {
      const loss = charge(p.attack, p.attackCarry + turn.attackLoss, attackDead);
      p.attackCarry = loss.carry;
      p.attackLost += loss.count;
    }
    if (strength(p.defence)) {
      const loss = charge(p.defence, p.defenceCarry + turn.defenceLoss, defenceDead);
      p.defenceCarry = loss.carry;
      p.defenceLost += loss.count;
    }
  }
  if (strength(attackDead)) {
    const loss = partyLosses(state.attacker, attackDead);
    state.attacker = loss.alive;
    state.attackDead = combineParties(state.attackDead, loss.dead);
  }
  if (strength(defenceDead)) {
    const loss = partyLosses(state.defender, defenceDead);
    state.defender = loss.alive;
    state.defenceDead = combineParties(state.defenceDead, loss.dead);
  }
}

function receive(state: GroundBattle, edge: GroundEdge) {
  if (edge.cancel) {
    state.outcome = 'cancelled';
    return;
  }
  if (edge.destroyed && state.posts.length) {
    state.posts = state.posts.filter(p => !edge.destroyed!.includes(p.id));
    if (!state.posts.length) {
      state.outcome = 'cancelled';
      return;
    }
  }
  if (edge.disabledGuns) {
    for (const p of state.posts) if (p.guns) p.guns = p.guns.filter(id => !edge.disabledGuns!.includes(id));
  }
  if (edge.command) state.order = { call: edge.call ?? state.order.call,
    priority: edge.command.priority, leaflet: edge.command.leaflet };
  if (edge.priority) state.priority = edge.priority;
  if (edge.landed) state.attacker = combineParties(state.attacker, edge.landed);
  if (edge.call && state.posts.length) {
    const { home, party } = musterDefence(state.reserve, edge.call);
    state.reserve = home;
    state.defender = combineParties(state.defender, party);
  }
}

/** Advance to an absolute whole game hour. An earlier edge is never charged
 * again. The event owner supplies only landed reinforcements, in receipt order. */
export function advanceGround(previous: GroundBattle, until: number, edges: readonly GroundEdge[] = [],
  rates: GroundTuning = GROUND): GroundBattle {
  if (!Number.isSafeInteger(until) || until < 0 ||
      edges.some(e => !Number.isSafeInteger(e.hour) || e.hour <= 0)) throw new RangeError('Invalid ground hour');
  if (previous.outcome !== 'fighting' || previous.hour >= until) return previous;
  const state: GroundBattle = { ...previous, posts: previous.posts.map(p => ({ ...p })) };
  while (state.hour < until && state.outcome === 'fighting') {
    state.hour++;
    // An empty landing cannot establish a corridor for the first relief.
    if (!state.attacker.trades.soldier) {
      state.outcome = 'repelled';
      break;
    }
    let cleared = false;
    let unpowered: readonly string[] | undefined;
    for (const edge of edges) {
      if (edge.hour !== state.hour) continue;
      cleared = edge.clearHold ?? cleared;
      unpowered = edge.unpoweredGuns ?? unpowered;
      receive(state, edge);
      if (state.outcome !== 'fighting') break;
    }
    if (state.outcome !== 'fighting') break;
    if (!state.posts.length) {
      if (state.hour >= state.earliest) state.outcome = cleared ? 'taken' : 'repelled';
      continue;
    }
    contest(state, rates, unpowered);
    const held = state.posts.filter(p => groundTaken(p.control)).length;
    if (!state.attacker.trades.soldier) state.outcome = 'repelled';
    else if (state.hour >= state.earliest && groundMajority(held, state.posts.length)) state.outcome = 'taken';
    else if (state.hour >= rates.hours) state.outcome = 'repelled';
  }
  if (state.outcome !== 'fighting') {
    for (const p of state.posts) {
      if (state.outcome !== 'taken') p.restart = 0;
      p.idle = p.restart > 0;
    }
  }
  return state;
}
