/** @verifies docs/BACKLOG.md#O5-44 | docs/DESIGN_SYSTEM_APP.md §14.193 */
/** @spec docs/BACKLOG.md#O5-39 | docs/GAME_BOOK.md §10 | docs/DESIGN_GUIDE.md §3.2-v2 n | docs/DAT.md §14.180 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.180 | docs/MANUAL_PLAN.md §10.157 */
/** @verifies docs/BACKLOG.md#O5-39 | docs/GAME_BOOK.md §10 | docs/DESIGN_GUIDE.md §3.2-v2 n | docs/DAT.md §14.180 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.180 | docs/MANUAL_PLAN.md §10.157 */
/** @spec docs/BACKLOG.md#O1-100 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_GUIDE.md §3.2-v2/§4.2 | docs/DESIGN_SYSTEM_APP.md §14.154 | docs/MANUAL_PLAN.md §10.98 */
/** @verifies docs/BACKLOG.md#O1-100 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_GUIDE.md §3.2-v2/§4.2 | docs/DESIGN_SYSTEM_APP.md §14.154 | docs/MANUAL_PLAN.md §10.98 */
import { emptyResidents, FORGED_WEAR_WARNING, FORECAST_DAYS, headcount, residentTotals, type AgeForecast } from '@atg/shared';
import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it } from 'vitest';
import { mountScreen } from '../testkit/liveScreen';
import { DurationProvider } from '../hooks/durations';
import { peoplesCopy } from '../codex/peoplesCopy';
import { PopulationAges } from './PopulationAges';

function forecast(): AgeForecast {
  const living = { born: 0, toActives: 0.02, toSeniors: 0.0001, seniorDeaths: 1 };
  return {
    movements: { human: living, vess: living, forged: { built: 3, worn: 1, overhauled: 1 } },
    points: FORECAST_DAYS.map(day => ({ day, residents: emptyResidents(), population: 0 })),
  };
}
const render = (data: AgeForecast, lang: 'en' | 'fr') => {
  for (const point of data.points) point.population = headcount(residentTotals(point.residents));
  return renderToStaticMarkup(<PopulationAges forecast={data} lang={lang} />);
};

it('names an empty world without axes or empty controls', () => {
  const html = render(forecast(), 'fr');
  expect(html).toContain('Aucun habitant');
  expect(html).not.toMatch(/<button|NaN|Infinity/);
});

it('keeps real zeros distinct from tiny movements and gives every date to readers', () => {
  const data = forecast();
  data.points[0]!.residents.human.actives = 240000;
  const html = render(data, 'en');
  expect(html).toMatch(/Births<\/dt><dd>0<\/dd>/);
  expect(html).toContain('&lt;0.001k');
  expect(html).toContain('240,000k');
  expect(html.match(/<button/g)).toHaveLength(5);
  expect(html.match(/<tbody>/g)).toHaveLength(1);
  expect(html.match(/scope="row"/g)).toHaveLength(5);
  expect(html).not.toMatch(/Vess|Forged|NaN|Infinity/);
});

it('includes a future people only in the chart and uses one zero-based scale', () => {
  const data = forecast();
  data.points[0]!.residents.vess.children = 100;
  data.points[1]!.residents.forged.actives = 50;
  const html = render(data, 'fr');
  expect(html.match(/<button/g)).toHaveLength(10);
  expect(html).toContain('50%');
  expect(html).toContain('100%');
  expect(html).toContain('En service');
  expect(html).not.toMatch(/Humains|Construits/);
  expect(html).toContain('0,02k');
});

it('opens and closes the selected figures and translates them without a new reading', async () => {
  const data = forecast();
  data.points[1]!.residents.human = { children: 45, actives: 120, seniors: 32 };
  data.points[1]!.population = 197;
  const screen = await mountScreen(lang => <PopulationAges lang={lang} forecast={data} />);
  try {
    const button = screen.find('button', /Humans · 30 d/);
    await screen.press(button);
    expect(button.getAttribute('aria-expanded')).toBe('true');
    const key = () => screen.all('.ages-key')[0]!.textContent;
    expect(key()).toMatch(/197k.*Adults120k.*Children45k.*Seniors32k/);
    await screen.speak('fr');
    expect(key()).toMatch(/197k.*Adultes120k.*Enfants45k.*Seniors32k/);
    await screen.press(screen.find('button', /Humains · 30 j/));
    expect(button.getAttribute('aria-expanded')).toBe('false');
    expect(key()).not.toContain('120k');
    expect(screen.requests).toEqual([]);
  } finally { await screen.close(); }
});

it('explains each daily share and each forecast day in the population chapter', () => {
  for (const lang of ['en', 'fr'] as const) {
    const text = peoplesCopy(lang).paragraphs.join(' ');
    for (const span of [20, 60, 30, 40, 100, 50])
      expect(text).toContain(lang === 'fr' ? `sur ${span}` : `in ${span}`);
    expect(text).toContain('30, 60, 90, 120');
  }
});

function wornWorld(): AgeForecast {
  const data = forecast();
  data.movements.forged = { built: 0, worn: 0.284, overhauled: 0 };
  for (const [i, p] of data.points.entries()) {
    const actives = [28.4, 22.3, 18, 12, 8]![i]!;
    p.residents.forged = { children: 0, actives, seniors: 54 - actives + i * 0.001 };
    p.forgedTotal = 54;
    p.residents.human.actives = 100 + i;
    p.population = 154 + i;
  }
  return data;
}

it.each([1, 3600])('keeps the same day of loss at ×%i and translates the real wait', scale => {
  const html = renderToStaticMarkup(<DurationProvider value={scale}><PopulationAges lang="en" forecast={wornWorld()} /></DurationProvider>);
  expect(html).toContain('0.284k');
  expect(html).toContain('100 d');
  expect(html).toContain(scale === 1 ? '100 d' : '40 min');
  expect(html).toContain('real time');
  expect(html).toContain('Births never add');
});

it('reads the same two counts in the daily group, all five keys, selection, summary and table', async () => {
  const data = wornWorld();
  const screen = await mountScreen(lang => <PopulationAges lang={lang} forecast={data} />);
  try {
    const text = (selector: string) => screen.all(selector)[0]!.textContent;
    expect(text('.ages-groups [data-folk="forged"]')).toMatch(/Total.*54k.*In service.*28.4k.*Worn out.*25.6k.*Wearing out.*0.284k/);
    const chart = '.ages-chart[data-folk="forged"] ';
    const buttons = screen.all(chart + 'button');
    expect(buttons).toHaveLength(5);
    for (const key of buttons) expect(key.getAttribute('aria-label')).toMatch(/Total 54k.*In service.*Worn out/);
    expect(text(chart + '.ages-key')).toMatch(/54k.*28.4k.*25.6k/);
    expect(text(chart + 'thead')).toMatch(/Total.*In service.*Worn out/);
    expect(text(chart + 'tbody')).toMatch(/30 d54k22.3k31.7k/);
    await screen.press(buttons[1]!);
    expect(text(chart + '.ages-key')).toMatch(/54k.*22.3k.*31.7k/);
    await screen.speak('fr');
    expect(text(chart + '.ages-key')).toMatch(/54k.*En service.*22,3k.*Usés.*31,7k/);
    expect(text('.ages-forged-summary')).toMatch(/54k.*28,4k.*8k/);
    expect(screen.requests).toEqual([]);
  } finally { await screen.close(); }
});

it('teaches the threshold, the hatched part and why the graph differs from a constant loss', () => {
  for (const lang of ['en', 'fr'] as const) {
    const text = peoplesCopy(lang).paragraphs.join(' ').replace(/\s+/g, ' ');
    expect(text).toContain(String(FORGED_WEAR_WARNING * 100) + (lang === 'fr' ? ' %' : '%'));
    expect(text).toMatch(lang === 'fr' ? /hachurée.*même nombre.*recalcule/ : /hatched.*same number.*recalculates/);
    expect(text).toMatch(lang === 'fr' ? /plan de l’atelier/ : /workshop plan/);
  }
});

it('adds the Forged recycled in the coming day, only when there are some', () => {
  const data = wornWorld();
  expect(render(data, 'en')).not.toContain('Recycled');
  data.movements.forged.recycled = 4;
  expect(render(data, 'en')).toMatch(/<dt>Recycled<\/dt><dd>4k<\/dd>/);
  expect(render(data, 'fr')).toMatch(/<dt>Recyclés<\/dt><dd>4k<\/dd>/);
});
