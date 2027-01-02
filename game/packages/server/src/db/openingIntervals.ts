/** @spec docs/BACKLOG.md#O6-40 | docs/DAT.md §14.63 | docs/DESIGN_GUIDE.md §19 */
/** Dated milestones in the order the career can reach them. */
const phases = [
  ['shipyardDays', 'industry'],
  ['hullOrderDays', 'hullSavings'],
  ['hullBuiltDays', 'assembly'],
  ['colonyHardwareDays', 'program'],
  ['colonyLaunchDays', 'provisioning'],
  ['arrivalDays', 'flight'],
  ['secondWorldDays', 'settlement'],
] as const;
export type OpeningDates = Partial<Record<(typeof phases)[number][0], number>>;

export function openingIntervals(dates: OpeningDates) {
  const elapsed: Partial<Record<(typeof phases)[number][1], number>> = {};
  let end = 0;
  let gap = false;
  for (const [milestone, label] of phases) {
    const value = dates[milestone];
    if (value === undefined) {
      gap = true;
      continue;
    }
    if (gap || !Number.isFinite(value) || value < end)
      throw new RangeError('Out of order milestone: ' + milestone);
    elapsed[label] = Number((value - end).toFixed(5));
    end = value;
  }
  return elapsed;
}

interface Shift {
  site: { workforce: number; recipe?: string | null };
  workforce: number;
  producing: boolean;
  ideal: number;
}

/** The planner already staffed the active lines pro rata. Divert at most
 * one worker in four from supporting industries. They still have to supply
 * the foundry and the refinery. Do not recruit, overload or staff a stopped line. */
export function prioritiseMetal(shifts: Shift[]) {
  const metal = (p: Shift) => p.site.recipe === 'steel_l' || extractsOre(p);
  const targets = shifts.filter((p) => p.producing && metal(p));
  // A second furnace must not consume the ore mine's staffing allowance.
  targets.sort((a, b) => Number(extractsOre(b)) - Number(extractsOre(a)));
  for (const source of shifts) {
    if (!source.producing || metal(source)) continue;
    let free = Math.floor(source.workforce / 4);
    for (const target of targets) {
      const transfer = Math.min(free, Math.max(0, target.ideal - target.workforce));
      target.workforce += transfer;
      source.workforce -= transfer;
      free -= transfer;
    }
  }
  // Release workers first, as the real service checks every command.
  shifts.sort((a, b) => a.workforce - a.site.workforce - (b.workforce - b.site.workforce));
}

function extractsOre(shift: Shift) {
  return shift.site.recipe === 'extract:ore';
}
