/** @spec docs/BACKLOG.md#O3-9 | docs/EXCHANGE.md §§11.4, 11.7, 12 | docs/DESIGN_GUIDE.md §3.5 | docs/DAT.md §14.162 | docs/MANUAL_PLAN.md §10.142 */
/** @verifies docs/BACKLOG.md#O3-9 | docs/EXCHANGE.md §§11.4, 11.7, 12 | docs/DESIGN_GUIDE.md §3.5 | docs/DAT.md §14.162 | docs/MANUAL_PLAN.md §10.142 */
/** @verifies docs/BACKLOG.md#O5-28 | docs/DESIGN_GUIDE.md §6.0 | docs/DAT.md §14.143 */
/** @spec docs/BACKLOG.md#O5-29 | docs/DESIGN_GUIDE.md §6.0 | docs/DAT.md §14.164 */
/** @verifies docs/BACKLOG.md#O5-29 | docs/DESIGN_GUIDE.md §6.0 | docs/DAT.md §14.164 */
/** @verifies docs/BACKLOG.md#O5-28 | docs/DESIGN_GUIDE.md §6.0 | docs/DAT.md §14.164 */
import { readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { PAYMENTS } from './paymentInventory.js';

const SRC = fileURLToPath(new URL('../../src/', import.meta.url));
const DAT = fileURLToPath(new URL('../../../../../docs/DAT.md', import.meta.url));

/** What takes goods from a world, a hold or a tank. */
const TAKES = [
  /(?<!function )\b(?:payCost|payStock|payStep|payStepAboard|payStepFrom)\s*\(/,
  /UPDATE\s+planet_stock\s+SET\s+amount_t/i,
  /UPDATE\s+ships\s+SET[^;`'"]*?(?:\b(?:crusader_stock|cargo)|\$\{column\})\s*=/i,
  /\* ?stats\.burnPerPc/,
];
const TIMED = /(?<!function )\bcreateWorkOrder\s*\(/;
const EARLY = [
  ...TAKES, /\b(?:moveStock|postStock|changeCargo|writeHold|settlePayment|allocation|setTankBalance)\s*\(/,
  /INSERT\s+INTO\s+planet_stock\b/i, /(?:cargo|stock)\[[^\]]+\]\s*[-+]?=/,
];
const charged = (body: string) => EARLY.some(pattern => pattern.test(body));
/** Reads a cost or an autonomy and takes nothing. */
const READERS = new Set([
  'services/fleetTravel.ts#assessFlight', 'services/flightCargo.ts#tripReserve',
  'services/fuelLimits.ts#fuelGuard', 'services/fuelPayment.ts',
]);

function sources(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const path = join(dir, e.name);
    // The proof careers give their orders through the same services.
    if (e.isDirectory()) return e.name === 'db' ? [] : sources(path);
    return e.name.endsWith('.ts') ? [path] : [];
  });
}

/** `file#function` of each place that takes goods. */
function payingPlaces() {
  const guarded = new Set<string>();
  const immediate = new Set<string>(), timed = new Set<string>(), early = new Set<string>();
  for (const path of sources(SRC)) {
    const file = relative(SRC, path);
    const text = readFileSync(path, 'utf8');
    const functions = [...text.matchAll(/^(?:export )?(?:async )?(?:function|const) (\w+)/gm)];
    functions.forEach((start, i) => {
      const key = `${file}#${start[1]}`;
      const body = text.slice(start.index, functions[i + 1]?.index);
      if (TIMED.test(body)) {
        timed.add(key);
      } else if (/(?:\bstartWork|\borderDockRepair)\s*\(/.test(body) || key === 'services/workOrders.ts#createWorkOrder') {
        guarded.add(key);
      }
      if ((timed.has(key) || guarded.has(key)) && charged(body)) early.add(key);
      if (!READERS.has(key) && !READERS.has(file) && TAKES.some(t => t.test(body))) immediate.add(key);
    });
  }
  return { immediate, timed, early, guarded };
}
const actual = payingPlaces();
const recorded = (timed: boolean) => Object.keys(PAYMENTS).filter(k => (PAYMENTS[k]!.when === 'paced') === timed).sort();

describe('inventory of the payments', () => {
  it('names every place of the server that takes goods, and no other', () => {
    expect([...actual.timed].sort()).toEqual(recorded(true));
    expect([...actual.immediate].sort()).toEqual(recorded(false));
  });

  it('leaves no construction and no level paid before its works', () => {
    expect(PAYMENTS).not.toHaveProperty(['services/planets.ts#placeBuilding']);
    expect(PAYMENTS).not.toHaveProperty(['services/planets.ts#levelUpBuilding']);
  });

  it('never takes goods for a timed order before the work', () => {
    expect([...actual.early]).toEqual([]);
  });

  it.each(['await payCost(c, price)', 'UPDATE planet_stock\n SET amount_t = $2',
    'UPDATE ships SET\n cargo=$2', 'await changeCargo(ship, key, -bill)',
    'const steel = allocation(points, stock, floor)', 'await postStock(c, body, delta, now)',
    'ship.cargo[resource] -= amount', 'await payStepAboard(c, id, cost, now)', 'await setTankBalance(c, ship, now, 0)'])('detects an extra charge even beside a valid clock (%s)', charge => {
    const order = 'await createWorkOrder(c, quote);\n' + charge;
    expect(TIMED.test(order) && charged(order)).toBe(true);
  });

  it('also protects the original sites, the common opening and the visitor supply path', () => {
    expect([...actual.guarded].sort()).toEqual([
      'services/planets.ts#levelUpBuilding', 'services/planets.ts#placeBuilding',
      'services/planets.ts#restructureMine', 'services/portStock.ts#worksAtPort',
      'services/workOrders.ts#createWorkOrder', 'services/works.ts#startWork',
    ]);
  });

  it('names every timed order in the architecture', () => {
    const chapter = readFileSync(DAT, 'utf8').split('## 14.164 ')[1]?.split('\n## ')[0] ?? '';
    for (const [place, payment] of Object.entries(PAYMENTS)) {
      if (!('lasts' in payment)) continue;
      const row = chapter.split('\n').find((line) => line.startsWith(`| \`${place.replace('#', '` | `')}\``));
      expect(row, `${place} is missing in DAT §14.164`).toBeDefined();
      expect(row).toContain(payment.lasts);
    }
  });
});
