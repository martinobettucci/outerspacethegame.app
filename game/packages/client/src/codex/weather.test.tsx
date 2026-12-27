/** @spec docs/BACKLOG.md#O5-30 | docs/BACKLOG.md#O5-31 | docs/DESIGN_GUIDE.md §§6.1–6.3 */
/** @verifies docs/BACKLOG.md#O5-30 | docs/BACKLOG.md#O5-31 | docs/DESIGN_GUIDE.md §§6.1–6.3 */
/** @spec docs/BACKLOG.md#O1-99 | docs/DESIGN_SYSTEM_APP.md §14.151 | docs/MANUAL_PLAN.md §10.125 */
/** @verifies docs/BACKLOG.md#O1-99 | docs/DESIGN_SYSTEM_APP.md §§14.145, 14.151 | docs/MANUAL_PLAN.md §§5, 10.125 */
import { GENERATOR_CELLS, SOLAR_HOURS, SKY_DAY, UNIT_UPKEEP_CELLS_PER_DAY } from '@atg/shared';
import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it } from 'vitest';
import { skyMinute } from '../i18n/skyLabels';
import { CODEX_FACTS } from './facts';
import { BookLanguage, bookFor } from './language';
import { CODEX_SECTIONS } from './sections';

it.each(['en', 'fr'] as const)('teaches the weather key with the live figures in %s', (lang) => {
  expect(CODEX_FACTS.sky).toEqual(SKY_DAY);
  const Body = CODEX_SECTIONS.find((page) => page.id === 'population')!.Body;
  const page = renderToStaticMarkup(<BookLanguage lang={lang}><Body planetId={null} lang={lang} /></BookLanguage>);
  const sky = page.split('data-passage="sky"')[1]!.split('<figure')[0]!;
  const { pct } = bookFor(lang);
  for (const value of [pct(SKY_DAY.minPercent / 100), pct(SKY_DAY.maxPercent / 100), skyMinute(SKY_DAY.noonMinute)])
    expect(sky).toContain(value);
  expect(sky).toContain(lang === 'fr' ? 'bulletin météo' : 'weather bulletin');
  expect(sky).toContain(SKY_DAY.hours + (lang === 'fr' ? ' prochaines heures de jeu' : ' game hours'));
  expect(sky).toContain(lang === 'fr' ? 'temps réel' : 'real time');
  expect(sky).toContain(lang === 'fr' ? 'champ solaire' : 'solar field');
  expect(sky).toContain(lang === 'fr' ? 'éolienne' : 'wind turbine');
  const Guide = CODEX_SECTIONS.find((page) => page.id === 'buildings')!.Body;
  const guide = renderToStaticMarkup(<BookLanguage lang={lang}><Guide planetId={null} lang={lang} /></BookLanguage>);
  const power = guide.split('data-passage="power"')[1]!.split('data-passage=')[0]!;
  for (const n of [...GENERATOR_CELLS, SOLAR_HOURS, UNIT_UPKEEP_CELLS_PER_DAY])
    expect(power).toContain(n.toLocaleString(lang));
  expect(power).toContain(lang === 'fr' ? 'raffinerie' : 'refinery');
});
