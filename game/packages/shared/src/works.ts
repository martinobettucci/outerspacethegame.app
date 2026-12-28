/** @spec docs/BACKLOG.md#O5-40 | docs/DESIGN_GUIDE.md §6.4 | docs/DAT.md §14.183 */
/** @spec docs/BACKLOG.md#O5-29 | docs/DESIGN_GUIDE.md §6.0 | docs/DAT.md §14.164 */
/** @spec docs/BACKLOG.md#O5-35 | docs/BACKLOG.md#O5-37 | docs/DESIGN_GUIDE.md §6.0 | docs/DAT.md §14.154 */
/** @spec docs/BACKLOG.md#O5-28 | docs/DESIGN_SYSTEM_APP.md §14.149 | docs/DAT.md §14.143 */
/** @spec docs/BACKLOG.md#O1-81 | docs/DESIGN_SYSTEM_APP.md §14.138 | docs/DAT.md §14.142 | docs/MANUAL_PLAN.md §10.120 */
import type { WorkState } from './pacedWorks.js';
import { buildHours, DEMOLISH_HOURS, RETOOL_HOURS } from './buildings.js';

/** What stands on a plot, from the least built to the whole model. */
export const WORKS_STAGES = ['grounds', 'structure', 'semi', 'finished'] as const;
export type WorksStage = (typeof WORKS_STAGES)[number];
/** Built share at which a stage begins. [TUNE] */
export const WORKS_SHARES = { structure: 0.25, semi: 0.6 } as const;

/** What a work paid along the way says of its progress. */
export interface WorkClock {
  state: WorkState;
  totalMs: number;
  doneMs: number;
  /** Next physical checkpoint. Only a fresh reading can cross it. */
  limitMs?: number;
  /** Instant at which `doneMs` was true. */
  asOf: string;
  /** Next stop foreseen: nothing is built after it until a new reading. */
  stop?: { at: string } | null;
}
/** Real milliseconds of the work that are done now. */
export function builtMs(w: WorkClock, nowMs: number): number {
  if (w.state !== 'running') return w.doneMs;
  const until = w.stop ? Math.min(nowMs, Date.parse(w.stop.at)) : nowMs;
  return Math.min(w.limitMs ?? w.totalMs, w.doneMs + Math.max(0, until - Date.parse(w.asOf)));
}

/** The part of a building the stages read. */
export interface WorksReading {
  status: string;
  startedAt?: string | null;
  completesAt?: string | null;
  /** Built share when the demolition of an unfinished building began. */
  worksFrom?: number | null;
  /** The construction or the level under way. It decides alone of the progress. */
  works?: WorkClock | null;
}

const unit = (v: number) => Math.min(1, Math.max(0, v));
function period(b: WorksReading) {
  if (b.status === 'constructing' && b.works) {
    const { state, totalMs, doneMs, asOf } = b.works;
    return state === 'running' ? { from: Date.parse(asOf) - doneMs, span: totalMs } : null;
  }
  const from = Date.parse(b.startedAt ?? ''), to = Date.parse(b.completesAt ?? '');
  return to > from ? { from, span: to - from } : null;
}

/** How much of the building stands, from 0 to 1. Null when nobody said when the
 * works began. Works that wait for a good stand still. */
export function builtShare(b: WorksReading, nowMs: number): number | null {
  if (b.status !== 'constructing' && b.status !== 'demolishing') return 1;
  if (b.works && b.status === 'constructing') return unit(builtMs(b.works, nowMs) / b.works.totalMs);
  const p = period(b);
  if (!p) return null;
  const done = unit((nowMs - p.from) / p.span);
  return b.status === 'constructing' ? done : unit(b.worksFrom ?? 1) * (1 - done);
}

/** The full model waits for the end of the works. Works of an unknown progress
 * read as semi-finished: it says that a site is open and nothing more. */
export function worksStage(b: WorksReading, nowMs: number): WorksStage {
  if (b.status !== 'constructing' && b.status !== 'demolishing') return 'finished';
  const share = builtShare(b, nowMs);
  if (share === null) return 'semi';
  // A share met exactly belongs to the stage it opens, in both directions of time.
  return share < WORKS_SHARES.structure - 1e-9 ? 'grounds' : share < WORKS_SHARES.semi - 1e-9 ? 'structure' : 'semi';
}

/** Instant of the next stage, the end of the works included. Null when the
 * works stand still or stop before it, or when nothing changes. */
export function nextStageAt(b: WorksReading, nowMs: number): number | null {
  const p = period(b);
  if (!p || (b.status !== 'constructing' && b.status !== 'demolishing')) return null;
  const top = unit(b.worksFrom ?? 1);
  const turns = Object.values(WORKS_SHARES).map((share) =>
    b.status === 'constructing' ? share : top > 0 ? 1 - share / top : 0);
  const due = [...turns, 1].filter((t) => t > 0).map((t) => Math.round(p.from + t * p.span)).filter((at) => at > nowMs);
  if (!due.length) return null;
  const next = Math.min(...due), stop = b.status === 'constructing' && b.works?.stop;
  return stop && Date.parse(stop.at) < next ? null : next;
}

/** Real duration of works whose start was not kept, by the rule of duration. */
export function ruleWorksMs(b: { key?: string; status: string; level: number; upgradeTo?: number | null }, timeScale: number) {
  const hours = b.status === 'demolishing' ? DEMOLISH_HOURS
    : b.status === 'retooling' ? RETOOL_HOURS
    : buildHours(b.key, b.upgradeTo ?? b.level);
  return (hours * 3_600_000) / Math.max(timeScale, 1e-9);
}
