/** @spec docs/BACKLOG.md#O2-50 | docs/GEAR_CATALOG.md §1 | docs/DAT.md §14.139 */
/** @spec docs/BACKLOG.md#O2-44 | docs/GEAR_CATALOG.md §§1–4 | docs/GEAR_TABLE.md | docs/DESIGN_GUIDE.md §8.2 */
import { CONVERSIONS, ENHANCED_SUFFIX } from '../conversions.js';
import { GEAR, type GearDef } from '../items.js';
import { gearPhrase } from '../thingFigures.js';
import { term } from '../vocabulary/catalogue.js';
import { resourceName } from '../vocabulary/terms.js';

/** The table the owner reads. Every figure comes from the rule the game applies. */

const figure = (n: number) => String(Math.round(n * 100) / 100);
const cost = (bundle: Record<string, number | undefined>) =>
  Object.entries(bundle).map(([key, tons]) => `${figure(tons!)} T ${resourceName('en', key as never).toLowerCase()}`).join(', ') || 'none';

const kindOf = (key: string) =>
  CONVERSIONS[key] ? (CONVERSIONS[key].mode === 'continuous' ? 'under way' : 'stopped') : 'passive';
const effectOf = (def: GearDef) => gearPhrase(def.key, 'en');

const maker = (def: GearDef) => `${term('en', def.fabricator)} L${def.fabricatorMinLevel ?? 1}`;
const line = (cells: string[]) => '| ' + cells.join(' | ') + ' |';

export function gearTable(): string {
  const all = Object.values(GEAR).filter((def) => !def.design);
  const section = (title: string, rows: GearDef[], effect: (def: GearDef) => string, use: (def: GearDef) => string) => [
    `## ${title}`, '',
    line(['Name', 'Effect', 'Use', 'Slot', 'Made at', 'Price', 'Time', 'Fitting']),
    '|---|---|---|---|---|---|---|---|',
    ...rows.map((def) => line([
      `${term('en', def.key)}<br>\`${def.key}\``, effect(def), use(def), def.freightOnly ? 'freight' : def.slot, maker(def),
      cost(def.fabricationCost), figure(def.fabricationHours) + ' h',
      def.freightOnly ? 'never fitted' : `${cost(def.installCost)}, ${figure(def.installHours)} h`,
    ])), '',
  ];
  const base = all.filter((def) => def.kind === 'accessory' && !def.key.endsWith(ENHANCED_SUFFIX));
  return [
    '# GEAR_TABLE — every accessory and upgrade of the game', '',
    '> @spec docs/BACKLOG.md#O2-44 | docs/GEAR_CATALOG.md §§1–4', '',
    'Generated from the constants the game applies, by `game/packages/shared/src/balance/gearTable.ts`.',
    'Do not edit it by hand: `UPDATE_GEAR_TABLE=1 npx vitest run src/balance/gearTable.test.ts` in',
    '`game/packages/shared` writes it again, and the same test fails when it is out of date.',
    'Times are game hours. Every value is `[TUNE]`. The reasons are in GEAR_CATALOG.', '',
    ...section('Accessories', base, effectOf, (def) => kindOf(def.key)),
    ...section('Enhanced accessories', all.filter((def) => def.key.endsWith(ENHANCED_SUFFIX)), effectOf, (def) => kindOf(def.key.replace(ENHANCED_SUFFIX, ''))),
    ...section('Upgrades', all.filter((def) => def.kind === 'upgrade'), effectOf, () => 'passive'),
  ].join('\n');
}
