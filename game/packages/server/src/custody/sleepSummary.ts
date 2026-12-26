/** @spec docs/BACKLOG.md#O5-6f | docs/OPTIONAL_SERVICES.md §3/4/7.5/7.6 | docs/GAME_BOOK.md §7/10/16/19 | docs/DESIGN_GUIDE.md §3/8/14 | docs/SCHEMA.md §084 | docs/DAT.md §14.24/14.25 | docs/DESIGN_SYSTEM_APP.md §14.46 | docs/MANUAL_PLAN.md §10.24 */
/**
 * Turns the private list of work suspended on a sleeping world into the small
 * aggregate its drawer may show: counts and shortest waits, never the events.
 *
 * Pure and clock-free: a remaining delay is frozen while the world sleeps, so
 * nothing here reads the current time.
 */

export type QueueKind =
  | 'construction_complete'
  | 'demolition_complete'
  | 'retool_complete'
  | 'terraform_complete'
  | 'work_step'
  | 'item_fabricated'
  | 'ship_built'
  | 'structure_mended'
  | 'orbital_step'
  | 'combat_ground'
  | 'pop_daily'
  | 'pop_clock';

/** `kind` stays a string: the queue may hold kinds newer than this module. */
export type PauseInput = { kind: string; remainingMs: number };

export type WorkGroupKey = 'people' | 'sites' | 'factory' | 'defence' | 'world' | 'other';

export type WorkGroup = { key: WorkGroupKey; count: number; nextMs: number };

export type WorkSummary = {
  total: number;
  /** Shortest wait of all; `null` only when nothing is suspended. 0 means due on waking. */
  nextMs: number | null;
  /** Non-empty groups only, always in the same display order. */
  groups: WorkGroup[];
};

export type WorkLang = 'fr' | 'en';

const DISPLAY_ORDER: readonly WorkGroupKey[] = ['people', 'sites', 'factory', 'defence', 'world', 'other'];

/** The Record makes the compiler reject a QueueKind left without a group. */
const GROUP_OF_KIND: Readonly<Record<QueueKind, WorkGroupKey>> = {
  construction_complete: 'sites',
  demolition_complete: 'sites',
  structure_mended: 'sites',
  work_step: 'sites',
  retool_complete: 'factory',
  item_fabricated: 'factory',
  ship_built: 'factory',
  orbital_step: 'defence',
  combat_ground: 'defence',
  terraform_complete: 'world',
  pop_daily: 'people',
  pop_clock: 'people',
};

/** A Map lookup, so that kinds such as "constructor" cannot match Object.prototype. */
const GROUP_LOOKUP: ReadonlyMap<string, WorkGroupKey> = new Map(Object.entries(GROUP_OF_KIND));

const GROUP_NAMES: Readonly<Record<WorkLang, Readonly<Record<WorkGroupKey, string>>>> = {
  fr: {
    people: 'Population',
    sites: 'Chantiers',
    factory: 'Ateliers',
    defence: 'Défense',
    world: 'Planète',
    other: 'Autres travaux',
  },
  en: {
    people: 'Population',
    sites: 'Building sites',
    factory: 'Workshops',
    defence: 'Defence',
    world: 'Planet',
    other: 'Other work',
  },
};

/** The message names neither the value nor the kind: it may end up in shared logs. */
function checkedDelay(value: unknown): number {
  if (typeof value !== 'number' || !(value >= 0 && value <= Number.MAX_SAFE_INTEGER)) {
    throw new RangeError('Suspended work has an invalid remaining delay');
  }
  return value + 0; // -0 becomes 0
}

/**
 * Aggregates suspended work by group. Unknown kinds count under `other`.
 *
 * @throws RangeError if any delay is not a finite number of milliseconds from 0
 * to Number.MAX_SAFE_INTEGER. The whole summary is refused, because skipping
 * the row would silently understate the work that is waiting.
 */
export function summarizeWork(rows: readonly PauseInput[]): WorkSummary {
  const tallies = new Map<WorkGroupKey, { count: number; nextMs: number }>();
  let total = 0;
  let nextMs: number | null = null;

  for (const row of rows) {
    const delay = checkedDelay(row.remainingMs);
    const key = GROUP_LOOKUP.get(row.kind) ?? 'other';
    const tally = tallies.get(key);
    if (tally === undefined) {
      tallies.set(key, { count: 1, nextMs: delay });
    } else {
      tally.count += 1;
      tally.nextMs = Math.min(tally.nextMs, delay);
    }
    total += 1;
    nextMs = nextMs === null ? delay : Math.min(nextMs, delay);
  }

  const groups: WorkGroup[] = [];
  for (const key of DISPLAY_ORDER) {
    const tally = tallies.get(key);
    if (tally !== undefined) groups.push({ key, count: tally.count, nextMs: tally.nextMs });
  }
  return { total, nextMs, groups };
}

/** Player-facing name of a group. */
export function workGroupName(key: WorkGroupKey, lang: WorkLang): string {
  return GROUP_NAMES[lang][key];
}
