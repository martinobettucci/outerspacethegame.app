/** @spec docs/BACKLOG.md#O1-81 | docs/DESIGN_SYSTEM_APP.md §14.138 | docs/DAT.md §14.142 | docs/MANUAL_PLAN.md §10.120 */
import { BUILD_HOURS_BY_LEVEL, DEMOLISH_HOURS, RETOOL_HOURS } from './buildings.js';

/** What stands on a plot, from the least built to the whole model. */
export const WORKS_STAGES = ['grounds', 'structure', 'semi', 'finished'] as const;
export type WorksStage = (typeof WORKS_STAGES)[number];
/** Built share at which a stage begins. [TUNE] */
export const WORKS_SHARES = { structure: 0.25, semi: 0.6 } as const;

/** The part of a building the stages read. */
export interface WorksReading {
  status: string;
  startedAt?: string | null;
  completesAt?: string | null;
  /** Built share when the demolition of an unfinished building began. */
  worksFrom?: number | null;
}
type Instalments = { stepsDone: number; stepsTotal: number };

const unit = (v: number) => Math.min(1, Math.max(0, v));
function period(b: WorksReading) {
  const from = Date.parse(b.startedAt ?? ''), to = Date.parse(b.completesAt ?? '');
  return to > from ? { from, span: to - from } : null;
}

/** How much of the building stands, from 0 to 1. Null when nobody said when the
 * works began. A building machined by instalments follows its payments. */
export function builtShare(b: WorksReading, nowMs: number, order?: Instalments | null): number | null {
  if (b.status !== 'constructing' && b.status !== 'demolishing') return 1;
  if (order && b.status === 'constructing') return unit(order.stepsDone / order.stepsTotal);
  const p = period(b);
  if (!p) return null;
  const done = unit((nowMs - p.from) / p.span);
  return b.status === 'constructing' ? done : unit(b.worksFrom ?? 1) * (1 - done);
}

/** The full model waits for the end of the works. Works of an unknown progress
 * read as semi-finished: it says that a site is open and nothing more. */
export function worksStage(b: WorksReading, nowMs: number, order?: Instalments | null): WorksStage {
  if (b.status !== 'constructing' && b.status !== 'demolishing') return 'finished';
  const share = builtShare(b, nowMs, order);
  if (share === null) return 'semi';
  // A share met exactly belongs to the stage it opens, in both directions of time.
  return share < WORKS_SHARES.structure - 1e-9 ? 'grounds' : share < WORKS_SHARES.semi - 1e-9 ? 'structure' : 'semi';
}

/** Instant of the next stage, the end of the works included. Null when a payment
 * decides it, or when nothing changes. */
export function nextStageAt(b: WorksReading, nowMs: number, order?: Instalments | null): number | null {
  const p = period(b);
  if (!p || (order && b.status === 'constructing') || (b.status !== 'constructing' && b.status !== 'demolishing')) return null;
  const top = unit(b.worksFrom ?? 1);
  const turns = Object.values(WORKS_SHARES).map((share) =>
    b.status === 'constructing' ? share : top > 0 ? 1 - share / top : 0);
  const due = [...turns, 1].filter((t) => t > 0).map((t) => Math.round(p.from + t * p.span)).filter((at) => at > nowMs);
  return due.length ? Math.min(...due) : null;
}

/** Real duration of works whose start was not kept, by the rule of duration. */
export function ruleWorksMs(b: { status: string; level: number; upgradeTo?: number | null }, timeScale: number) {
  const hours = b.status === 'demolishing' ? DEMOLISH_HOURS
    : b.status === 'retooling' ? RETOOL_HOURS
    : BUILD_HOURS_BY_LEVEL[(b.upgradeTo ?? b.level) - 1] ?? BUILD_HOURS_BY_LEVEL[0];
  return (hours * 3_600_000) / Math.max(timeScale, 1e-9);
}
