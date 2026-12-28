/** @spec docs/BACKLOG.md#O6-91 | docs/DAT.md §14.174 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.175 */
/** @spec docs/BACKLOG.md#O6-34 | docs/DESIGN_GUIDE.md §1 | docs/OVERHAUL.md §O6.34 | docs/DESIGN_SYSTEM_APP.md §14.56 | docs/MANUAL_PLAN.md §10.34 | docs/DAT.md §2.7 */
import { clockSetting, useClockSetting, wallDelay } from './devClock';
import { createContext, useContext } from 'react';
import { formatWallTime } from './useGameClock';
import { pauseWords } from '../i18n/devClock';

type Language = 'en' | 'fr';

/** Only the server knows the correspondence for this career. A host without
 * a career (e.g. the pre-login manual) must not invent a real-world wait. */
const Basis = createContext<number | null>(null);
export const DurationProvider = Basis.Provider;
export function useTimeBasis() {
  useClockSetting();
  return useContext(Basis);
}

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

export function realWait(ms: number, lang: Language) {
  const delay = wallDelay(ms);
  return delay == null ? pauseWords[lang] : asReal(delay, lang);
}

/** Input can be a calendar deadline minus the server's estimate of now. Never
 * reschedule a command or round its game interval through another timer. */
export function remainingPair(realMs: number, scale: number | null, lang: Language) {
  if (!Number.isFinite(realMs) || realMs < 0) return '—';
  if (!scale || !Number.isFinite(scale) || scale < 0) return asReal(realMs, lang);
  return asGame(realMs * scale, lang) + ' · ' + realWait(realMs, lang);
}

/** For a rule expressed in game time before an order is scheduled. */
export function durationPair(gameMs: number, scale: number | null, lang: Language) {
  if (!Number.isFinite(gameMs) || gameMs < 0) return '—';
  if (!scale || !Number.isFinite(scale) || scale < 0) return asGame(gameMs, lang);
  const pace = clockSetting()?.speed ?? scale;
  return asGame(gameMs, lang) + ' · ' + (pace ? asReal(gameMs / pace, lang) : pauseWords[lang]);
}
