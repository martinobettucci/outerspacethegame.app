/** @spec docs/BACKLOG.md#O6-34 | docs/DESIGN_GUIDE.md §1 | docs/OVERHAUL.md §O6.34 | docs/DESIGN_SYSTEM_APP.md §14.56 | docs/MANUAL_PLAN.md §10.34 | docs/DAT.md §2.7 */
import { createContext, useContext } from 'react';
import { formatWallTime } from './useGameClock';

type Language = 'en' | 'fr';

/** Only the server knows the correspondence for this career. A host without
 * a career (e.g. the pre-login manual) must not invent a real-world wait. */
const Basis = createContext<number | null>(null);
export const DurationProvider = Basis.Provider;
export const useTimeBasis = () => useContext(Basis);

export function span(ms: number, lang: Language) {
  if (!Number.isFinite(ms) || ms < 0) return '—';
  if (ms > 0 && ms < 1) return '<1 ms';
  const compact = formatWallTime(ms);
  return lang === 'fr' ? compact.replace(/ d\b/, ' j') : compact;
}

export function asReal(ms: number, lang: Language) {
  return span(ms, lang) + (lang === 'fr' ? ' en temps réel' : ' real time');
}

export function asGame(ms: number, lang: Language) {
  return span(ms, lang) + (lang === 'fr' ? ' en jeu' : ' in game');
}

/** Input can be a real deadline minus the server's estimate of now. Never
 * reschedule a command or round its game interval through another timer. */
export function remainingPair(realMs: number, scale: number | null, lang: Language) {
  if (!Number.isFinite(realMs) || realMs < 0) return '—';
  if (!scale || !Number.isFinite(scale) || scale < 0) return asReal(realMs, lang);
  return asGame(realMs * scale, lang) + ' · ' + asReal(realMs, lang);
}

/** For a rule expressed in game time before an order is scheduled. */
export function durationPair(gameMs: number, scale: number | null, lang: Language) {
  if (!Number.isFinite(gameMs) || gameMs < 0) return '—';
  if (!scale || !Number.isFinite(scale) || scale < 0) return asGame(gameMs, lang);
  return asGame(gameMs, lang) + ' · ' + asReal(gameMs / scale, lang);
}
