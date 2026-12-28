/** @spec docs/BACKLOG.md#O1-104 | docs/ANIMATION.md §26 | docs/DAT.md §14.176 | docs/DESIGN_SYSTEM.md §§7–9 | docs/DESIGN_SYSTEM_APP.md §14.177 | docs/MANUAL_PLAN.md §10.154 */
/** @verifies docs/BACKLOG.md#O1-104 | docs/ANIMATION.md §26 | docs/DAT.md §14.176 | docs/DESIGN_SYSTEM.md §§7–9 | docs/DESIGN_SYSTEM_APP.md §14.177 | docs/MANUAL_PLAN.md §10.154 */
/** @spec docs/BACKLOG.md#O1-96 | docs/AUDIO_PLAN.md §8.4 | docs/DAT.md §14.161 | docs/DESIGN_SYSTEM_APP.md §14.145 | docs/MANUAL_PLAN.md §10.125 */
/** @verifies docs/BACKLOG.md#O1-96 | docs/AUDIO_PLAN.md §8.4 | docs/DAT.md §14.161 | docs/DESIGN_SYSTEM_APP.md §14.145 | docs/MANUAL_PLAN.md §10.125 */
/** @spec docs/BACKLOG.md#O2-53 | docs/DAT.md §14.160 | docs/GAME_BOOK.md §4 | docs/DESIGN_SYSTEM.md §9 | docs/DESIGN_SYSTEM_APP.md §14.151 | docs/MANUAL_PLAN.md §10.141 */
/** @verifies docs/BACKLOG.md#O2-53 | docs/DAT.md §14.160 | docs/GAME_BOOK.md §4 | docs/DESIGN_SYSTEM.md §9 | docs/DESIGN_SYSTEM_APP.md §14.151 | docs/MANUAL_PLAN.md §10.141 */
/** @spec docs/BACKLOG.md#O5-30 | docs/BACKLOG.md#O5-31 | docs/DESIGN_GUIDE.md §§6.1–6.3 */
/** @verifies docs/BACKLOG.md#O5-30 | docs/BACKLOG.md#O5-31 | docs/DESIGN_GUIDE.md §§6.1–6.3 */
/** @spec docs/BACKLOG.md#O1-99 | docs/DESIGN_SYSTEM_APP.md §14.151 | docs/MANUAL_PLAN.md §10.125 */
/** @verifies docs/BACKLOG.md#O1-99 | docs/DESIGN_SYSTEM_APP.md §§14.145, 14.151 | docs/MANUAL_PLAN.md §§5, 10.125 */
import { mountScreen } from '../testkit/liveScreen';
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
  expect(sky).toContain(lang === 'fr' ? 'tonnerre' : 'thunder');
  expect(sky).toContain(lang === 'fr' ? 'Ambiance' : 'Ambience');
  expect(sky).toContain('Machines');
  const traces = lang === 'fr'
    ? ['rafale', 'fanions', 'oiseaux', 'abri', 'brouillard', 'port', 'ordres', 'flaques', 'neige', 'glace', 'sable', 'à votre retour', 'immobiles']
    : ['gust', 'flags', 'birds', 'shelter', 'fog', 'port', 'orders', 'puddles', 'snow', 'ice', 'sand', 'when you return', 'still'];
  for (const word of traces) expect(sky.toLowerCase(), word).toContain(word);
  const Guide = CODEX_SECTIONS.find((page) => page.id === 'buildings')!.Body;
  const guide = renderToStaticMarkup(<BookLanguage lang={lang}><Guide planetId={null} lang={lang} /></BookLanguage>);
  const power = guide.split('data-passage="power"')[1]!.split('data-passage=')[0]!;
  for (const n of [...GENERATOR_CELLS, SOLAR_HOURS, UNIT_UPKEEP_CELLS_PER_DAY])
    expect(power).toContain(n.toLocaleString(lang));
  expect(power).toContain(lang === 'fr' ? 'raffinerie' : 'refinery');
});

it.each(['en', 'fr'] as const)('explains the forecast on the chart and at the telescope in %s', async lang => {
  const reading = lang === 'fr' ? /niveau 2[^.]*bulletin météo/i : /level 2[^.]*weather bulletin/i;
  const Chart = CODEX_SECTIONS.find(page => page.id === 'discovery')!.Body;
  const Guide = CODEX_SECTIONS.find(page => page.id === 'buildings')!.Body;
  const render = (Body: typeof Guide) =>
    renderToStaticMarkup(<BookLanguage lang={lang}><Body planetId={null} lang={lang} /></BookLanguage>);
  expect(render(Chart)).toMatch(reading);
  expect(render(Guide)).not.toMatch(reading);
  const screen = await mountScreen(
    <BookLanguage lang={lang}><Guide planetId="home" lang={lang} /></BookLanguage>,
    ({ path }) => path === '/planets/home'
      ? { body: { id: 'home', tech: { available: ['telescope'] }, buildings: [] } } : undefined, lang,
  );
  try {
    expect(screen.all('li').some(row => reading.test(row.textContent ?? ''))).toBe(true);
  } finally {
    await screen.close();
  }
});
