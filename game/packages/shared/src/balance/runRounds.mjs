/** @verifies docs/BACKLOG.md#O5-30 | docs/BACKLOG.md#O5-31 | docs/DESIGN_GUIDE.md §§6.1–6.3 */
/** @spec docs/BACKLOG.md#O5-27 | docs/BALANCE_LOG.md Round 56 */
/** @spec docs/BACKLOG.md#O2-41 | docs/BALANCE_LOG.md Round 45 */
/** @spec docs/BACKLOG.md#O2-39 | docs/BALANCE_LOG.md Round 39 */
/** @spec docs/BACKLOG.md#O2-38 | docs/BALANCE_LOG.md Round 35 | docs/DESIGN_GUIDE.md §4.2 */
/** @spec docs/BACKLOG.md#O6 | docs/MASTER_PLAN.md §W9f | docs/BACKLOG.md#O4 | docs/BACKLOG.md#O3-2 | docs/OVERHAUL.md §§O6.2–O6.5 | docs/GEAR_CATALOG.md §§1–5 | docs/COMBAT.md §8 | docs/BOURSE.md §§2–6/10 | docs/DESIGN_GUIDE.md §19 */
/** @spec docs/BACKLOG.md#O5-30 | docs/BACKLOG.md#O5-31 | docs/DESIGN_GUIDE.md §§6.1–6.3 */
import { energyChecks, energyRound } from '../../dist/balance/energyRound.js';
// After building shared, emit a deterministic JSON document to stdout. No DB, server or disk writes.
import { discoveryRound, startersOnly } from '../../dist/balance/accessoryDiscoveryRound.js';
import { accessoryRound } from '../../dist/balance/accessoryRound.js';
import { bourseRound } from '../../dist/balance/bourseRound.js';
import { campaignRound, holdoutRound } from '../../dist/balance/campaignRound.js';
import { combatRound } from '../../dist/balance/combatRound.js';
import { crewRound } from '../../dist/balance/crewRound.js';
import { foodRound } from '../../dist/balance/foodRound.js';
import { peopleRound } from '../../dist/balance/peopleRound.js';
import { opening } from '../../dist/balance/starterRound.js';

const [mode = 'all', count, policy, speed, history] = process.argv.slice(2);
const scenarios = {
  energy: () => count === 'check' ? energyChecks() : energyRound(),
  accessories: () => accessoryRound(),
  starter: () => campaignRound(Number(count ?? 1024)),
  holdout: () => holdoutRound(Number(count ?? 2048)),
  combat: () => [combatRound(1), combatRound(3600), combatRound(1, 1.1), combatRound(1, 1.2)],
  bourse: () => bourseRound(Number(count ?? 4096)),
  crews: () => crewRound(),
  foods: () => foodRound(Number(count ?? 1024)),
  peoples: () => peopleRound(Number(count ?? 256)),
  discovery: () => [discoveryRound(Number(count ?? 500)), discoveryRound(Number(count ?? 500), 100, startersOnly)],
};
function run() {
  if (mode === 'all') return { accessories: accessoryRound(), starter: campaignRound(), holdout: holdoutRound(),
    combat: scenarios.combat(), bourse: bourseRound() };
  if (mode === 'trace') return opening(Number(count ?? 6), {
    policy, scale: Number(speed ?? 1), history, traceShifts: true,
  });
  if (!Object.hasOwn(scenarios, mode)) throw new RangeError('Choose all, accessories, starter, holdout, combat, bourse, crews, foods, peoples, discovery, energy or trace');
  return scenarios[mode]();
}
console.log(JSON.stringify(run(), null, 2));
