/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§24–27 | docs/ANIMATION.md §30 | docs/DAT.md §14.210 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.221 | docs/MANUAL_PLAN.md §10.199 | docs/AUDIO_PLAN.md §18 */
/** @verifies docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§24–27 | docs/ANIMATION.md §30 | docs/DAT.md §14.210 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.221 | docs/MANUAL_PLAN.md §10.199 | docs/AUDIO_PLAN.md §18 */
/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§11, 19–21 | docs/ANIMATION.md §28 | docs/DAT.md §14.208 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.219 | docs/MANUAL_PLAN.md §10.197 */
/** @verifies docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§11, 19–21 | docs/ANIMATION.md §28 | docs/DAT.md §14.208 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.219 | docs/MANUAL_PLAN.md §10.197 */
import { readFileSync } from 'node:fs';
import { ALL_BUILDING_KEYS, BUILDING_LEVELS } from '@atg/shared';
import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it } from 'vitest';
import { specimen } from '../../studies/yard/specimen';
import { waterPlant } from '../i18n/waterPlant';
import { frontCases } from '../scenes/three/frontCases';
import { MachineTools } from './WaterTools';

const remaining = [
  'artificial_land', 'artificial_planet_yard', 'casino', 'diplomatic_district', 'faction_hq',
  'terraformer',
];

// Count the actual key, even for a plant without a selected recipe. A new
// building or an empty branch of MachineTools must change the register too.
it.each(['en', 'fr'] as const)('counts the Parts keys and names every workshop still without one in %s', lang => {
  const register = readFileSync(new URL('../../../../../docs/VARIANTS.md', import.meta.url), 'utf8');
  for (const level of BUILDING_LEVELS) {
    const absent = ALL_BUILDING_KEYS.filter(key => {
      const { building } = specimen(key, 'temperate', null, level, 1);
      const html = renderToStaticMarkup(<MachineTools building={building} lang={lang} choose={() => {}} />);
      return !html.includes('>' + waterPlant[lang].key + '</button>');
    }).sort();
    expect(absent, 'L' + level).toEqual(remaining);
    const total = ALL_BUILDING_KEYS.length;
    expect(total - absent.length).toBe(26);
    expect(register).toContain('**Parts key.** ' + (total - absent.length) + ' of ' + total + ' buildings have it. ' + absent.length + ' lack it.');
    const table = register.split('| Building | Recipes')[1]!.split('\n\n')[0]!.split('\n').slice(2);
    expect(table).toHaveLength(total);
    const variants = table.flatMap(row => row.split('|').slice(6, 9).map(cell => cell.trim()));
    const counts = ['own', 'shared', 'to do'].map(state => variants.filter(v => v === state).length);
    expect(register).toContain('| Machines of the buildings | ' + [variants.length, ...counts].join(' | ') + ' |');
    const pairs = BUILDING_LEVELS.flatMap(frontCases);
    const open = pairs.filter(b => b.key === 'artificial_land' || !absent.includes(b.key)).length;
    expect(register).toContain('covers ' + pairs.length + ' pairs');
    for (const n of [open, pairs.length-open]) expect(register).toContain('account for ' + n + ' pairs');
    const uncovered = table.filter(row => row.endsWith('| missing |')).map(row =>
      row.split('|')[1]!.trim().toLowerCase().replaceAll(' ', '_')).sort();
    expect(uncovered).toEqual(absent);
    expect(table.filter(row => row.endsWith('| fitted |'))).toHaveLength(total - absent.length);
  }
});
