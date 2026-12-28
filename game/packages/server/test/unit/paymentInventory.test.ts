/** @spec docs/BACKLOG.md#O3-9 | docs/EXCHANGE.md §§11.4, 11.7, 12 | docs/DESIGN_GUIDE.md §3.5 | docs/DAT.md §14.162 | docs/MANUAL_PLAN.md §10.142 */
/** @verifies docs/BACKLOG.md#O3-9 | docs/EXCHANGE.md §§11.4, 11.7, 12 | docs/DESIGN_GUIDE.md §3.5 | docs/DAT.md §14.162 | docs/MANUAL_PLAN.md §10.142 */
/** @verifies docs/BACKLOG.md#O5-28 | docs/DESIGN_GUIDE.md §6.0 | docs/DAT.md §14.143 */
import { readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { PAYMENTS } from './paymentInventory.js';

const SRC = fileURLToPath(new URL('../../src/', import.meta.url));
const DAT = fileURLToPath(new URL('../../../../../docs/DAT.md', import.meta.url));

/** What takes goods from a world, a hold or a tank. */
const TAKES = [
  /(?<!function )\b(?:payCost|payStock|payStep|payStepAboard|payStepFrom|createWorkOrder)\(/,
  /UPDATE planet_stock\s+SET amount_t/,
  /UPDATE ships SET[^;]*?\b(?:crusader_stock|cargo) ?=/,
  /\* ?stats\.burnPerPc/,
];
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
function payingPlaces(): Set<string> {
  const places = new Set<string>();
  for (const path of sources(SRC)) {
    const file = relative(SRC, path);
    let name = '';
    const lines = readFileSync(path, 'utf8').split('\n');
    lines.forEach((line, i) => {
      const opens = /^(?:export )?(?:async )?(?:function|const) (\w+)/.exec(line);
      if (opens) name = opens[1]!;
      const pair = `${line}\n${lines[i + 1] ?? ''}`;
      const found = TAKES.some((take) => {
        const hit = take.exec(pair);
        return hit && hit.index <= line.length;
      });
      if (found && !READERS.has(`${file}#${name}`) && !READERS.has(file)) places.add(`${file}#${name}`);
    });
  }
  return places;
}

describe('inventory of the payments', () => {
  it('names every place of the server that takes goods, and no other', () => {
    expect([...payingPlaces()].sort()).toEqual(Object.keys(PAYMENTS).sort());
  });

  it('leaves no construction and no level paid before its works', () => {
    expect(PAYMENTS).not.toHaveProperty(['services/planets.ts#placeBuilding']);
    expect(PAYMENTS).not.toHaveProperty(['services/planets.ts#levelUpBuilding']);
  });

  it('gives each payment made in advance to a unit, in the same words as the architecture', () => {
    const chapter = readFileSync(DAT, 'utf8').split('## 14.143 ')[1]?.split('\n## ')[0] ?? '';
    for (const [place, payment] of Object.entries(PAYMENTS)) {
      if (!('unit' in payment)) continue;
      const row = chapter.split('\n').find((line) => line.startsWith(`| \`${place.replace('#', '` | `')}\``));
      expect(row, `${place} is missing in DAT §14.143`).toBeDefined();
      expect(row).toContain(payment.unit);
    }
  });
});
