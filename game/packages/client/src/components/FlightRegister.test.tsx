/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§16–18, 28–29, 32 | docs/ANIMATION.md §31 | docs/DAT.md §14.215 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.226 | docs/MANUAL_PLAN.md §10.204 | docs/AUDIO_PLAN.md §20 */
/** @verifies docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§16–18, 28–29, 32 | docs/ANIMATION.md §31 | docs/DAT.md §14.215 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.226 | docs/MANUAL_PLAN.md §10.204 | docs/AUDIO_PLAN.md §20 */
/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§24–27 | docs/ANIMATION.md §30 | docs/DAT.md §14.210 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.221 | docs/MANUAL_PLAN.md §10.199 | docs/AUDIO_PLAN.md §19 */
/** @verifies docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§24–27 | docs/ANIMATION.md §30 | docs/DAT.md §14.210 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.221 | docs/MANUAL_PLAN.md §10.199 | docs/AUDIO_PLAN.md §19 */
/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§11, 19–21 | docs/ANIMATION.md §28 | docs/DAT.md §14.208 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.219 | docs/MANUAL_PLAN.md §10.197 */
/** @verifies docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§11, 19–21 | docs/ANIMATION.md §28 | docs/DAT.md §14.208 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.219 | docs/MANUAL_PLAN.md §10.197 */
import { readFileSync } from 'node:fs';
import { ALL_BUILDING_KEYS, BUILDING_LEVELS, term } from '@atg/shared';
import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it } from 'vitest';
import { specimen } from '../../studies/yard/specimen';
import { waterPlant } from '../i18n/waterPlant';
import { frontCases } from '../scenes/three/frontCases';
import { equipment } from '../scenes/three/worksite/equipment';
import { mechanismFor, mechanismLabels } from '../scenes/three/worksite/site';
import { MachineTools } from './WaterTools';

// Count the rendered controls, even in a workshop without a recipe.
it.each(['en', 'fr'] as const)('fits the whole catalogue with the Parts key in %s', lang => {
  for (const level of BUILDING_LEVELS) {
    const absent = ALL_BUILDING_KEYS.filter(key => {
      const { building } = specimen(key, 'temperate', null, level, 1);
      const html = renderToStaticMarkup(<MachineTools building={building} lang={lang} choose={() => {}} />);
      return !html.includes('>' + waterPlant[lang].key + '</button>');
    });
    expect(absent, 'L' + level).toEqual([]);
  }
});

it('counts fitted levels and map comparisons separately, row by row', () => {
  const page = readFileSync(new URL('../../../../../docs/VARIANTS.md', import.meta.url), 'utf8');
  const table = page.split('| Building | Recipes')[1]!.split('\n\n')[0]!.split('\n').slice(2)
    .map(row => row.split('|').map(cell => cell.trim()));
  const keys = table.map(row => ALL_BUILDING_KEYS.find(k => term('en', k) === row[1]));
  expect([...keys].sort()).toEqual([...ALL_BUILDING_KEYS].sort());
  const cases = BUILDING_LEVELS.flatMap(frontCases);
  const fronts = new Set(cases.map(mechanismFor));
  expect([...fronts].sort()).toEqual(Object.keys(mechanismLabels).sort());
  expect([...fronts].sort()).toEqual(Object.keys(equipment).sort());
  const sheets = readFileSync(new URL('../../../../../docs/MOVEMENTS.md', import.meta.url), 'utf8');
  expect(sheets).toContain(keys.length + ' buildings use ' + fronts.size + ' distinct front mechanisms');
  let pairs = 0;
  for (const [i, row] of table.entries()) {
    expect(row[5], keys[i]).toBe('—');
    expect(row[10], keys[i]).toBe('fitted');
    expect(Number(row[9]), keys[i]).toBe(cases.filter(b => b.key === keys[i]).length);
    pairs += Number(row[9]);
  }
  const variants = table.flatMap(row => row.slice(6, 9));
  const counts = ['own', 'shared', 'to do'].map(state => variants.filter(v => v === state).length);
  expect(counts).toEqual([keys.length * BUILDING_LEVELS.length, 0, 0]);
  expect(page).toContain('| Machines of the buildings | ' + [variants.length, ...counts].join(' | ') + ' |');
  expect(page).toContain('**Parts key.** ' + keys.length + ' of ' + ALL_BUILDING_KEYS.length + ' buildings');
  expect(page).toContain('covers ' + pairs + ' pairs');
  expect(pairs).toBe(cases.length);
  console.info('Buildings, mechanisms, levels, pairs', keys.length, fronts.size, variants.length, pairs);
});
