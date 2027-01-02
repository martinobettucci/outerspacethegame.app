/** @spec docs/BACKLOG.md#O1-107 | docs/BACKLOG.md#O5-39 | docs/DAT.md §14.180 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.190 | docs/MANUAL_PLAN.md §10.168 */
/** @verifies docs/BACKLOG.md#O1-107 | docs/BACKLOG.md#O5-39 | docs/DAT.md §14.180 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.190 | docs/MANUAL_PLAN.md §10.168 */
/** @spec docs/BACKLOG.md#O5-39 | docs/GAME_BOOK.md §10 | docs/DESIGN_GUIDE.md §3.2-v2 n | docs/DAT.md §14.180 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.180 | docs/MANUAL_PLAN.md §10.157 */
/** @verifies docs/BACKLOG.md#O5-39 | docs/GAME_BOOK.md §10 | docs/DESIGN_GUIDE.md §3.2-v2 n | docs/DAT.md §14.180 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.180 | docs/MANUAL_PLAN.md §10.157 */
/** @spec docs/BACKLOG.md#O1-100 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_GUIDE.md §3.2-v2/§4.2 | docs/DESIGN_SYSTEM_APP.md §14.154 | docs/MANUAL_PLAN.md §10.98 */
/** @verifies docs/BACKLOG.md#O1-100 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_GUIDE.md §3.2-v2/§4.2 | docs/DESIGN_SYSTEM_APP.md §14.154 | docs/MANUAL_PLAN.md §10.98 */
import { emptyResidents, FORGED_WEAR_WARNING, FORECAST_DAYS, headcount, residentTotals, type AgeForecast } from '@atg/shared';
import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it } from 'vitest';
import { mountScreen } from '../testkit/liveScreen';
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

it('draws nothing for an empty world', () => {
  expect(render(forecast(), 'fr')).toBe('');
});

it('gives every day to come to readers, and leaves today to the residents above', () => {
  const data = forecast();
  for (const point of data.points) point.residents.human.actives = 240000 + point.day;
  const html = render(data, 'en');
  expect(html).toContain('240,030k');
  expect(html).not.toContain('240,000k');
  expect(html.match(/<button/g)).toHaveLength(FORECAST_DAYS.length - 1);
  expect(html.match(/<tbody>/g)).toHaveLength(1);
  expect(html.match(/scope="row"/g)).toHaveLength(FORECAST_DAYS.length - 1);
  expect(html).not.toMatch(/Vess|Forged|NaN|Infinity/);
});

it('includes a people to come and uses one zero-based scale', () => {
  const data = forecast();
  data.points[0]!.residents.vess.children = 100;
  data.points[1]!.residents.forged.actives = 50;
  const html = render(data, 'fr');
  expect(html.match(/<button/g)).toHaveLength(2 * (FORECAST_DAYS.length - 1));
  expect(html).toContain('50%');
  expect(html).toContain('100%');
  expect(html).toContain('En service');
  expect(html).not.toMatch(/Humains|Construits/);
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
    const key = () => screen.all('.ages-reading')[0]!.textContent;
    expect(key()).toMatch(/30 d.*Adults 120k.*Children 45k.*Seniors 32k/);
    await screen.speak('fr');
    expect(key()).toMatch(/30 j.*Adultes 120k.*Enfants 45k.*Seniors 32k/);
    await screen.press(screen.find('button', /Humains · 30 j/));
    expect(button.getAttribute('aria-expanded')).toBe('false');
    expect(key()).toBe('');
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

it('draws the Forged as the other peoples: same columns, same table, two shades', async () => {
  const data = wornWorld();
  const screen = await mountScreen(lang => <PopulationAges lang={lang} forecast={data} />);
  try {
    const text = (selector: string) => screen.all(selector)[0]!.textContent;
    const chart = '.ages-chart[data-folk="forged"] ';
    const buttons = screen.all(chart + 'button');
    expect(buttons).toHaveLength(FORECAST_DAYS.length - 1);
    expect(screen.all('.ages-chart[data-folk="human"] button')).toHaveLength(buttons.length);
    expect(buttons[0]!.getAttribute('aria-label')).toBe('Forged · 30 d · 54k');
    expect(text(chart + 'thead')).toMatch(/In service.*Worn out.*Total/);
    expect(text(chart + 'tbody')).toMatch(/30 d22\.3k31\.\d+k54k/);
    // Nothing is open at first.
    expect(screen.all('[aria-expanded="true"]')).toHaveLength(0);
    expect(text(chart + '.ages-reading')).toBe('');
    await screen.press(buttons[0]!);
    expect(text(chart + '.ages-reading')).toMatch(/30 d.*In service 22\.3k.*Worn out 31\.\d+k/);
    await screen.speak('fr');
    expect(text(chart + '.ages-reading')).toMatch(/30 j.*En service 22,3k.*Usés 31,\d+k/);
    // One legend for all the peoples.
    expect(screen.all('.ages-key')).toHaveLength(1);
    expect(text('.ages-key')).toMatch(/Adultes · En service.*Enfants.*Seniors · Usés/);
    expect(screen.requests).toEqual([]);
  } finally { await screen.close(); }
});

it('teaches the threshold of the workshop mark and why the wear slows down', () => {
  for (const lang of ['en', 'fr'] as const) {
    const text = peoplesCopy(lang).paragraphs.join(' ').replace(/\s+/g, ' ');
    expect(text).toContain(String(FORGED_WEAR_WARNING * 100) + (lang === 'fr' ? ' %' : '%'));
    expect(text).toMatch(lang === 'fr' ? /recalcule l’usure chaque jour/ : /recalculates wear each day/);
    expect(text).toMatch(lang === 'fr' ? /plan de l’atelier/ : /workshop plan/);
  }
});
