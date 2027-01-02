/** @spec docs/BACKLOG.md#O2-39 | docs/OVERHAUL.md §O6.19 | docs/DESIGN_GUIDE.md §3.4/§4.2 | docs/GAME_BOOK.md §10 | docs/BALANCE_LOG.md Round 39 | docs/DAT.md §14.98 | docs/SCHEMA.md §120 */
/**
 * What the people of a team change to its work. Every job is open to everyone,
 * and every team holds the same mix as the residents able to work. A difference
 * counts for the share of the team that has it, never for the world. Pure rules.
 */
import type { Residents } from './residents.js';

/** Extra output of the Forged of a team that receives its spare parts. [TUNE] */
export const FORGED_OUTPUT = 0.04;
/** Inputs saved by the Vess of a team, once it has settled. [TUNE] */
export const VESS_SAVING = 0.06;
/** Output lost by the Forged and the Vess of a team that has just changed. [TUNE] */
export const NEW_TEAM_LOSS = 0.1;
/** Game days before a changed team works normally, then before a Vess saves inputs. [TUNE] */
export const TEAM_DAYS = { settling: 1, steady: 4 } as const;

/** Share of the hands of each people. */
export interface TeamMix { forged: number; vess: number }
export function teamMix(r: Residents, awake: number): TeamMix {
  const forged = r.forged.actives * awake, all = r.human.actives + r.vess.actives + forged;
  return all > 1e-9 ? { forged: forged / all, vess: r.vess.actives / all } : { forged: 0, vess: 0 };
}

export interface TeamWork { output: number; inputs: number }
/** `sinceDays`: game days since the staff was last changed. */
export function teamWork(mix: TeamMix, sinceDays: number, maintained: number): TeamWork {
  if (sinceDays < TEAM_DAYS.settling - 1e-6) return { output: 1 - NEW_TEAM_LOSS * (mix.forged + mix.vess), inputs: 1 };
  return { output: 1 + FORGED_OUTPUT * mix.forged * maintained,
    inputs: sinceDays < TEAM_DAYS.steady - 1e-6 ? 1 : 1 - VESS_SAVING * mix.vess };
}
/** The next day count at which the work of a team changes, or null. */
export function nextTeamDay(sinceDays: number): number | null {
  return sinceDays < TEAM_DAYS.settling - 1e-6 ? TEAM_DAYS.settling
    : sinceDays < TEAM_DAYS.steady - 1e-6 ? TEAM_DAYS.steady : null;
}
