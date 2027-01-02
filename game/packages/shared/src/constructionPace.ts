/** @spec docs/BACKLOG.md#O5-40 | docs/DESIGN_GUIDE.md §6.4 | docs/DAT.md §14.183 */
/** @spec docs/BACKLOG.md#O5-35 | docs/BACKLOG.md#O5-37 | docs/DESIGN_GUIDE.md §6.0 | docs/DAT.md §14.154 */
/** @spec docs/BACKLOG.md#O5-46 | docs/DESIGN_GUIDE.md §6.0 | docs/DAT.md §14.194 */
import { buildHours, RETOOL_HOURS } from './buildings.js';
import { GENERIC_MINE } from './genericMine.js';
import { tradeBenefit } from './trades.js';

/** Round 63 [TUNE]. Counts are simulation seats, like a building's shift. */
export const WORK_CREWS = [20, 50, 100] as const;
export const WORK_CREW_SAVING = 0.30;
export const WORK_MIN_DURATION = 0.25;
export const PREFABRICATION = ['prefabrication_1', 'prefabrication_2', 'prefabrication_3'] as const;
export const PREFABRICATION_SAVING = 0.05;
/** Works on a standing building whose normal time does not depend on its level. */
export const FIXED_WORK_HOURS = { retool: RETOOL_HOURS, generic: GENERIC_MINE.hours } as const;
export type FixedWork = keyof typeof FIXED_WORK_HOURS;

export type WorkLevel = 1 | 2 | 3;
export interface ConstructionTerms {
  /** Duration factor of the government, agreed on opening. */
  industry: number;
  /** Saving by the posted character, agreed on opening. */
  engineer: number;
  /** One combined agreed factor for a site opened before the breakdown was recorded. */
  agreed?: boolean;
  /** Saving by the local trade at a full crew, today. */
  trade: number;
  /** Last consecutive study learned here. */
  rank: number;
}

export function prefabricationRank(learned: readonly string[]): number {
  const next = PREFABRICATION.findIndex(key => !learned.includes(key));
  return next < 0 ? PREFABRICATION.length : next;
}

/** `studied`: ranks already learned when the terms of a running work were
 * written after its order. They do not shorten it a second time (DAT §14.194). */
export function constructionTerms(
  industry: number, engineer: number, engineers: number, adults: number, learned: readonly string[], studied = 0,
): ConstructionTerms {
  return { industry, engineer, trade: tradeBenefit(engineers, adults),
    rank: Math.max(0, prefabricationRank(learned) - studied) };
}

/** Pupils leave the posted shifts first. Subtract them only once. */
export function freeWorkers(awake: number, assigned: number, training: number, onWorks: number): number {
  return Math.max(0, Math.floor(awake) - Math.max(assigned, training) - onWorks);
}

/** Ordinary posts survive standby. While a work has workers, a new shift
 * must fit alongside the crew among the adults who are awake now. */
export function assignableAdults(adults: number, awake: number, onWorks: number) {
  return Math.floor(onWorks > 0 ? Math.min(adults, awake) : adults);
}

export interface PaceLine {
  kind: 'industry' | 'engineer' | 'workers' | 'trade' | 'study' | 'agreed';
  saving: number;
}

/** One calculation for signing, changing and explaining any work that takes a
 * crew. `level` sets the full crew. `subject` sets the normal time: the building
 * of a construction or level, or a work of fixed length.
 * The clock rounds once. The price is independent of every term here. */
export function constructionPace(
  level: WorkLevel, terms: ConstructionTerms, workers: number, dayMs = 86_400_000,
  subject?: string,
) {
  const normalHours = FIXED_WORK_HOURS[subject as FixedWork] ?? buildHours(subject, level);
  const x = Math.min(1, Math.max(0, workers) / WORK_CREWS[level - 1]!);
  const crew = 2 * x / (1 + x);
  const lines: PaceLine[] = [];
  const add = (kind: PaceLine['kind'], saving: number) => {
    if (saving !== 0) lines.push({ kind, saving });
  };
  add(terms.agreed ? 'agreed' : 'industry', 1 - terms.industry);
  add('engineer', terms.engineer);
  add('workers', WORK_CREW_SAVING * crew);
  add('trade', terms.trade * crew);
  add('study', Math.min(PREFABRICATION.length, terms.rank) * PREFABRICATION_SAVING);
  const product = lines.reduce((factor, line) => factor * (1 - line.saving), 1);
  const factor = Math.max(WORK_MIN_DURATION, product);
  const hours = normalHours * factor;
  return { normalHours, lines, product, limited: product <= WORK_MIN_DURATION, factor, hours,
    totalMs: Math.max(1, Math.round(hours * dayMs / 24)) };
}
