/** @spec docs/BACKLOG.md#O4-23 | docs/COMBAT.md §29 | docs/DAT.md §14.166 | docs/SCHEMA.md §155 */
import {
  COMBAT, landingRound, type LandingRound, advanceGround, beginGround, combineParties, emptyParty, groundColony, groundMajority, groundTaken,
  linkGroundSites, partySize, type GroundBattle, type GroundEdge, type GroundParty, type GroundStart,
} from '@atg/shared';

/** An absolute hour is measured from touchdown even after a worker restart. */
export function groundTime(start: number, hour: number, scale: number) {
  return start + Math.round(hour * 3_600_000 / scale);
}

export function openFront(input: GroundStart, powered: readonly string[]) {
  // No contest and no local call when the last soldier died crossing.
  if (!input.party.trades.soldier) {
    const repelled = beginGround({ ...input, sites:[] });
    repelled.outcome = 'repelled';
    return repelled;
  }
  return beginGround({ ...input, sites: linkGroundSites(input.sites, powered) });
}

/** The due event and a long replay use exactly the same absolute-hour reducer. */
export function postHour(state: GroundBattle, hour: number, edges: readonly GroundEdge[] = []) {
  return advanceGround(state, hour, edges);
}

export function settleFront(state: GroundBattle, waiting: GroundParty = emptyParty()) {
  const attacker = partySize(waiting) ? combineParties(state.attacker, waiting) : state.attacker;
  return groundColony({ ...state, attacker });
}

/** The site keeps the casualties it received, even when its vote is gone. */
export const releasedPost = { control:0, restart:0, idle:false } as const;

/** A nova consumes both rolls ashore, including relief between two postings.
 * Passengers still aloft follow the fate of their hull instead. */
export function lostAtSite(state: GroundBattle, waiting: GroundParty): GroundBattle {
  if (state.outcome !== 'fighting') return state;
  return { ...state, outcome:'cancelled',
    attackDead: combineParties(state.attackDead,combineParties(state.attacker,waiting)),
    defenceDead: combineParties(state.defenceDead,state.defender),
    attacker:emptyParty(), defender:emptyParty(),
    posts:state.posts.map(p => ({...p,...releasedPost})) };
}

/** The stock line and its claim always add back to the settled quantity. */
export function divideStock(total: number) {
  const kept = total * COMBAT.plunderFraction;
  return { kept, returned: total - kept };
}

export function controlChanges(before: GroundBattle, after: GroundBattle) {
  const held = (s: GroundBattle) => new Set(s.posts.filter(p => groundTaken(p.control)).map(p => p.id));
  const old = held(before), current = held(after);
  const changes = after.posts.filter(p => old.has(p.id) !== current.has(p.id));
  const threshold = groundMajority(current.size, after.posts.length);
  return { changes, threshold, crossed: threshold !== groundMajority(old.size, before.posts.length) };
}

export interface GroundRotation {
  ready: boolean;
  silent: string[];
  fired: Record<string, number>;
}

export function firingTurn(previous: number | null, at: number, interval: number) {
  return previous === null || at - previous >= interval;
}

/** A silenced battery drops out of this screen. A busy one still screens,
 * but a raid or another relief can already have spent the firing turn. */
export function approachRound(input: LandingRound, rotation: GroundRotation) {
  return landingRound({ ...input, guns: input.guns.filter(g => !rotation.silent.includes(g.id)).map(g => ({
    ...g, responds: g.responds && rotation.ready, fired: rotation.fired[g.id] ?? g.fired,
  })) });
}
