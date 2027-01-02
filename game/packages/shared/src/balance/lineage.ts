/** @spec docs/BACKLOG.md#O5-38 | docs/DESIGN_GUIDE.md §3.4.1 | docs/DAT.md §14.173 */
/** @spec docs/BACKLOG.md#O6-19 | docs/OVERHAUL.md §O6.19 | docs/BALANCE_LOG.md §18 | docs/GAME_BOOK.md §10/12 | docs/GAME_BIBLE.md §3 | docs/POP_V2_PLAN.md | docs/DESIGN_GUIDE.md §3.2-v2 */
/** Candidate values, independent of production. One shift is one game day. */
import { type Census, type People, transfer, employees, total, PEOPLES } from './cohorts.js';
import { industryEfficiency, EFFICIENCY_MU } from '../formulas.js';
import { jobsOptimal } from '../popv2.js';
const none = { child: 0, active: 0, senior: 0 };
export function emptyCensus(): Census {
  return { human: { ...none }, forged: { ...none }, vess: { ...none } };
}
export function settlers() {
  const home: Census = {
    human: { child: 40, active: 120, senior: 60 },
    forged: { ...none, active: 110 },
    vess: { child: 40, active: 100, senior: 30 },
  };
  return transfer(home, emptyCensus(), 200);
}
export type Roster = Record<People, number>;
/** Reassignment shocks last one day. Parts pay for serviced robots
 * whether or not they are ordered to work. A Vess stays on the station
 * for four days before there is any ingredient saving. Cases differ
 * in labor, material, and output dimensions, not one invented price. */
export function compareShop(
  census: Census,
  priority: readonly People[],
  period: number,
  serviced: number,
) {
  if (!Number.isSafeInteger(period) || period < 1) throw new RangeError('Invalid rotation period');
  if (priority.length !== 3 || !PEOPLES.every((key) => priority.includes(key)))
    throw new RangeError('Order each people once');
  const available = employees(census, serviced);
  const nominal = jobsOptimal('refinery', 1, total(census)),
    target = nominal * EFFICIENCY_MU;
  let vacancies = target;
  const jobs: Roster = { human: 0, forged: 0, vess: 0 };
  for (const key of priority) {
    const assigned = Math.min(vacancies, census[key].active * (key === 'forged' ? serviced : 1));
    jobs[key] = assigned;
    vacancies -= assigned;
  }
  const assigned = target - vacancies;
  const basic = industryEfficiency(assigned / nominal);
  const yieldAt = Array.from({ length: 12 }, (_, i) => {
    const d = i % period;
    const h = jobs.human;
    const f = jobs.forged * (d === 0 ? 0.9 : 1.04);
    const v = jobs.vess * (d === 0 ? 0.9 : 1);
    const work = h + v + f;
    const output = basic === 0 ? 0 : (basic * work) / assigned;
    const materials = output * (1 - (d >= 4 && work > 0 ? (0.06 * v) / work : 0));
    return { output, materials };
  });
  return {
    available,
    assigned,
    vacancies,
    jobs,
    output: yieldAt.reduce((s, d) => s + d.output, 0),
    inputs: yieldAt.reduce((s, d) => s + d.materials, 0),
    parts: 12 * 0.4 * census.forged.active * serviced,
  };
}
export function rosterTrials() {
  const { arrival } = settlers();
  return PEOPLES.flatMap((people) =>
    [1, 12].map((period) => ({
      people,
      period,
      ...compareShop(arrival, [people, ...PEOPLES.filter((k) => k !== people)], period, 1),
    })),
  );
}
