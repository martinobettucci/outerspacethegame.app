/** @spec docs/BACKLOG.md#O4-24 | docs/COMBAT.md §29.5 | docs/DAT.md §14.222 | docs/BALANCE_LOG.md Round 91 */
import { GROUND, groundWorkplaces, type GroundBattle } from './groundAssault.js';

const hours = 24; // [TUNE] Including the signing hour, never extending the assault.
export const LEAFLET = {
  first:GROUND.absentHours, until:GROUND.hours - hours, hours, ships:1,
} as const;

export type LeafletTerms = 'offered' | 'countered';
export type LeafletResult = 'surrendered' | 'withdrawn' | 'refused' | 'void';
export type LeafletAnswer = 'accept' | 'counter' | 'refuse';
export type LeafletReading =
  | { phase:'ready' | LeafletResult }
  | { phase:LeafletTerms; dueAt:number };

export function leafletDeadline(hour: number) {
  if (Number.isSafeInteger(hour) && hour >= LEAFLET.first && hour < LEAFLET.until) return hour + LEAFLET.hours;
}

/** One table for signed answers and the absence of an answer. Silence
 * can bind only the original addressee, never the sender of the offer. */
export function decideLeaflet(phase: LeafletTerms | LeafletResult, side: 'attack' | 'defence' | 'clock',
  answer: LeafletAnswer = 'refuse'): 'countered' | Exclude<LeafletResult,'void'> | undefined {
  if (phase !== 'offered' && phase !== 'countered') return;
  if (side === 'clock') return phase === 'offered' && answer === 'accept' ? 'surrendered' : 'refused';
  if (side !== (phase === 'offered' ? 'defence' : 'attack')) return;
  if (answer === 'counter') return phase === 'offered' ? 'countered' : undefined;
  if (answer === 'refuse') return 'refused';
  return phase === 'offered' ? 'surrendered' : 'withdrawn';
}

function requireFront(state: GroundBattle) {
  if (state.outcome !== 'fighting' || state.hour < Math.max(state.earliest, LEAFLET.first)
      || state.hour >= GROUND.hours || !state.attacker.trades.soldier || !state.posts.length) {
    throw new RangeError('No live ground negotiation');
  }
}

/** Work stopped at the opening of this hour. Count the cost without
 * touching a casualty remainder, a call, the crews or the firing order. */
export function leafletHour(state: GroundBattle): GroundBattle {
  requireFront(state);
  if (state.hour + 1 >= GROUND.hours) throw new RangeError('Last hour reserved for settlement');
  const idle = new Set(groundWorkplaces(state));
  return { ...state, hour:state.hour + 1,
    posts:state.posts.map(p => idle.has(p.id) ? { ...p, idleHours:p.idleHours+1 } : p) };
}

/** A cession replaces the majority check. Only sites already won have
 * a restart delay. The ordinary settlement still owns both living rolls. */
export function surrenderGround(state: GroundBattle): GroundBattle {
  requireFront(state);
  return { ...state, outcome:'taken', posts:state.posts.map(p => ({ ...p, idle:p.restart > 0 })) };
}
