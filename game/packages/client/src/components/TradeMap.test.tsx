/** @spec docs/BACKLOG.md#O2-57 | docs/GAME_BOOK.md §10 | docs/DESIGN_GUIDE.md §§3.2-v2, 4.4 | docs/DAT.md §14.205 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.218 | docs/MANUAL_PLAN.md §10.196 */
/** @verifies docs/BACKLOG.md#O2-57 */
/** @spec docs/BACKLOG.md#O2-56 | docs/DESIGN_SYSTEM_APP.md §14.213 | docs/MANUAL_PLAN.md §10.191 */
/** @verifies docs/BACKLOG.md#O2-56 | docs/DESIGN_SYSTEM_APP.md §14.213 | docs/MANUAL_PLAN.md §10.191 */
/** @spec docs/BACKLOG.md#O1-107 | docs/BACKLOG.md#O5-39 | docs/DAT.md §14.180 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.190 | docs/MANUAL_PLAN.md §10.168 */
/** @verifies docs/BACKLOG.md#O1-107 | docs/BACKLOG.md#O5-39 | docs/DAT.md §14.180 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.190 | docs/MANUAL_PLAN.md §10.168 */
/** @spec docs/BACKLOG.md#O2-54 | docs/DESIGN_GUIDE.md §§4.2, 4.4, 6.0 | docs/DAT.md §14.159 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.146, 14.163 | docs/MANUAL_PLAN.md §10.140 */
/** @verifies docs/BACKLOG.md#O2-54 | docs/DESIGN_GUIDE.md §§4.2, 4.4, 6.0 | docs/DAT.md §14.159 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.146, 14.163 | docs/MANUAL_PLAN.md §10.140 */
import { act, useState } from 'react';
import { expect, it } from 'vitest';
import { SCHOOL, emptyResidents, keptForPeople, residentNeeds, schoolWork, type TradeTargets } from '@atg/shared';
import type { PlanetDetail } from '../api';
import { mountScreen } from '../testkit/liveScreen';
import { peoplesCopy } from '../codex/peoplesCopy';
import { TradeMap } from './TradeMap';
import { useWorldOrder } from './useWorldOrder';

const adults = { children: 0, actives: 190, seniors: 0 };
const counts = { ...emptyResidents(), human: adults };
const needs = residentNeeds(counts, false, 0);
const accepted = { civilian: 0, engineer: 100, medic: 0, official: 0, soldier: 0 };
/** The map with the orders that the window gives it. */
function School({ planet, onOrdered }: { planet: PlanetDetail; onOrdered?: () => void }) {
  const { busy, send } = useWorldOrder(onOrdered);
  return <TradeMap planet={planet} busy={busy} send={send} />;
}
function desk(target?: TradeTargets) {
  return {
    id: 'class', climate: 'temperate', population: 190, pyramid: adults,
    buildings: [{ key: 'residential', status: 'active' }], stock: { steel_l: { amount: 2, ratePerDay: 0 } },
    worksStore: { stock: { steel_l: 2 }, kept: keptForPeople(needs), base: {}, queue: [], dayMs: 86400000 },
    peoples: {
      counts, needs, trades: { target }, next: null, forged: { awake: 0, standby: 0, maintained: 1 },
      table: { served: { human: 0, vess: 0 }, eaten: { human: {}, vess: {} } },
      workshop: { capacity: 0, order: 0, overhauls: 0, hold: null, crew: { state: 'none', crew: 0, best: 0 },
      recycle: { order: 0, today: { worn: 0, inService: 0 }, posts: 0 } },
    },
  } as unknown as PlanetDetail;
}

it.each(['en', 'fr'] as const)('shows zero trained and the wait before sending, after acceptance and on reopening (%s)', async (lang) => {
  let saved: TradeTargets | undefined;
  function Population() {
    const [planet, setPlanet] = useState(() => desk(saved));
    return <School planet={planet} onOrdered={() => setPlanet(desk(saved))} />;
  }
  const open = () => mountScreen(<Population />, (request) => {
    if (request.path !== '/planets/class/trades' || request.method !== 'POST') return;
    saved = request.body as TradeTargets;
    return { body: { ok: true } };
  }, lang);
  let page = await open();
  const readings: { large: string; corner: string; state: string }[] = [];
  const read = () => readings.push({
    large: page.all('[data-corner="engineer"] b')[0]!.textContent,
    corner: page.all('[data-corner="engineer"]')[0]!.textContent,
    state: page.all('[data-testid="trade-state"]')[0]?.textContent.replace(/\s+/g, ' ') ?? '',
  });
  try {
    const handle = page.all('[data-trade="engineer"]')[0]!;
    await act(async () => { handle.dispatchEvent({ type: 'keydown', key: 'End', target: handle, bubbles: true, defaultPrevented: false }); });
    read();
    const key = page.all('[data-testid="trade-send"]')[0]!;
    expect(key.getAttribute('aria-disabled')).toBe('false');
    await page.press(key);
    expect(saved).toEqual(accepted);
    expect(page.orders()).toHaveLength(1);
    expect(key.getAttribute('aria-disabled')).toBe('true');
    read();
    await page.close();
    page = await open();
    read();
    expect(page.orders()).toHaveLength(0);
    expect(readings.map(r => r.large.trim().replace(/\s/g, ''))).toEqual(['0%', '0%', '0%']);
    for (const { corner, state } of readings) {
      expect(corner).toMatch(lang === 'en' ? /no gain.*Once trained.*100%.*\+10%/i : /aucun gain.*après formation.*100\s*%.*\+10\s*%/i);
      expect(state).toContain(lang === 'en'
        ? 'Waiting for food · 0 of 190k trained' : 'En attente de vivres · 0 sur 190k formés');
    }
  } finally { await page.close(); }
});

it.each(['en', 'fr'] as const)('keeps the warning on an empty order when the next count is overdue (%s)', async lang => {
  const planet = desk(accepted);
  planet.peoples.school = { asOfMs: Date.UTC(2035, 1, 4, 0, 0, 1), nextCountMs: Date.UTC(2035, 1, 4) };
  const page = await mountScreen(<School planet={planet} />, () => undefined, lang);
  try {
    const state = page.all('[data-testid="trade-state"]')[0]!.textContent;
    expect(state).toContain(lang === 'fr' ? 'En attente de vivres' : 'Waiting for food');
    // The state names the wait: the goods do not say it again.
    expect(page.all('[data-testid="trade-shortage"]')).toHaveLength(0);
  } finally { await page.close(); }
});

it.each(['en', 'fr'] as const)('does not round away a real specialist or their small gain (%s)', async lang => {
  const planet = desk();
  const pyramid = { ...adults, actives: 4000 };
  planet.pyramid = pyramid;
  planet.peoples = { ...planet.peoples, counts: { ...counts, human: pyramid }, trades: { active: { engineer: 1 } } };
  const page = await mountScreen(<School planet={planet} />, () => undefined, lang);
  try {
    const corner = (selector: string) => page.all('[data-corner="engineer"] ' + selector)[0]!.textContent.replace(/\s/g, '');
    expect(corner('b')).toBe(lang === 'fr' ? '0,025%' : '0.025%');
    expect(corner('.trade-map__gain')).toBe(lang === 'fr' ? 'extraction+0,004%' : 'mining+0.004%');
  } finally { await page.close(); }
});

it.each(['en', 'fr'] as const)('keeps the active lesson visible until the count decides the loss of housing (%s)', async lang => {
  const planet = desk(accepted), dayMs = 86400000;
  planet.buildings = [];
  planet.peoples.trades!.training = { engineer: 9 };
  planet.peoples.school = { asOfMs: Date.UTC(2035, 1, 3), nextCountMs: Date.UTC(2035, 1, 3, 6) };
  planet.worksStore = { stock: { food_2: 2 }, dayMs, base: {}, kept: keptForPeople(needs),
    queue: [{ ...schoolWork(counts, 9, dayMs), doneMs: dayMs / 2, state: 'running' }] };
  const page = await mountScreen(<School planet={planet} />, () => undefined, lang);
  try {
    const reading = (key: string) => page.all(key)[0]!.textContent.replace(/\s+/g, ' ');
    expect(reading('[data-testid="trade-school"]')).toContain(lang === 'fr' ? 'sans remboursement' : 'without a refund');
    expect(reading('[data-testid="trade-state"]')).toMatch(/9k .*50\s*%/);
    expect(reading('time')).toContain('UTC');
    expect(reading('[data-good="food_2"]')).toMatch(/9 kg.*2[.,]25 kg/);
  } finally { await page.close(); }
});

it.each(['en', 'fr'] as const)('shows a real class, its saved progress, a precise cell weight and the next count (%s)', async (lang) => {
  // One child keeps the class. Every adult in it still runs on fuel cells.
  const members = { ...emptyResidents(), human: { ...adults, children: 1, actives: 0 }, forged: { ...adults, actives: 20 } };
  const needs = residentNeeds(members, false, 0), dayMs = 86400000;
  const target = { ...accepted, civilian: 95, engineer: 5 };
  const planet = desk(target);
  planet.pyramid = { ...planet.pyramid, children: 1, actives: 20 };
  planet.population = 21;
  planet.peoples = { ...planet.peoples, counts: members, needs, trades: { target, training: { engineer: 1 } },
    school: { asOfMs: Date.UTC(2035, 1, 3), nextCountMs: Date.UTC(2035, 1, 4) } };
  const course = { ...schoolWork(members, 1, dayMs), doneMs: dayMs / 2 };
  for (const waiting of [true, false]) {
    planet.worksStore = { stock: { fuel_cells: waiting ? 0 : 1 }, dayMs, base: {}, kept: keptForPeople(needs),
      queue: [{ ...course, state: waiting ? 'waiting' : 'running', waitingFor: waiting ? ['fuel_cells'] : [] }] };
    const page = await mountScreen(<School planet={planet} />, () => undefined, lang);
    try {
      const reading = (key: string) => page.all(key)[0]!.textContent.replace(/\s+/g, ' ');
      const line = reading('[data-testid="trade-state"]');
      if (waiting) {
        expect(line).toContain(lang === 'fr' ? '0 sur 1k formés' : '0 of 1k trained');
        expect(line).toContain(lang === 'fr' ? 'En attente de piles' : 'Waiting for fuel cells');
        expect(line).toMatch(/50\s*%/);
        expect(reading('[data-good="fuel_cells"]')).toMatch(/250 g.*125 g/);
      } else {
        // The one seat fits in one class, but it is the first: no renewal yet.
        expect(line).toContain(lang === 'fr' ? '0 sur 1k formés' : '0 of 1k trained');
        expect(line).toContain(lang === 'fr' ? 'Classe du jour : 1k Ingénieurs' : 'Today’s class: 1k Engineers');
        expect(line).not.toMatch(/\d\s*%/);
        expect(reading('[data-good="fuel_cells"]')).toMatch(/250 g.*125 g/);
      }
      expect(page.all('[data-good="food_1"]')).toHaveLength(0);
      expect(reading('time')).toContain('UTC');
      expect(reading('[data-corner="engineer"] b')).toMatch(/^0\s*%$/);
      expect(page.orders()).toHaveLength(0);
    } finally { await page.close(); }
  }
  const manual = peoplesCopy(lang).paragraphs.join(' ').replace(/\s+/g, ' ');
  expect(manual).toMatch(/1 kg.*800 g.*250 g/);
  expect(manual).not.toMatch(/light steel|acier léger/i);
});

/** A world of 200k adults whose half are wanted as engineers: classes of 10k. */
function studying(active: number, training: number, lang: 'en' | 'fr', course: 'running' | 'waiting' = 'running') {
  const members = { ...emptyResidents(), human: { ...adults, actives: 200 } };
  const half = { ...accepted, civilian: 50, engineer: 50 };
  const planet = desk(half), dayMs = 86400000, asOfMs = Date.UTC(2035, 1, 3);
  planet.pyramid = members.human;
  planet.population = 200;
  planet.peoples = { ...planet.peoples, counts: members, needs: residentNeeds(members, false, 0),
    trades: { target: half, active: { engineer: active }, training: { engineer: training } },
    school: { asOfMs, nextCountMs: asOfMs + dayMs } };
  planet.worksStore = { stock: { food_2: 2 }, dayMs, base: {}, kept: keptForPeople(planet.peoples.needs),
    queue: training ? [{ ...schoolWork(members, training, dayMs), state: course,
      waitingFor: course === 'waiting' ? ['food_2'] : [] }] : [] };
  return mountScreen(<School planet={planet} />, () => undefined, lang);
}
const text = (page: Awaited<ReturnType<typeof studying>>, key: string) =>
  page.all(key).map(node => node.textContent.replace(/\s+/g, ' ')).join(' | ');
const times = (all: string, part: RegExp) => all.match(new RegExp(part, 'g'))?.length ?? 0;

it.each(['en', 'fr'] as const)('draws one bar of the plan and names today’s class while catching up (%s)', async lang => {
  const page = await studying(40, 10, lang), fr = lang === 'fr';
  try {
    const bars = page.all('[data-testid="trade-school"] progress');
    expect(bars.map(bar => [bar.getAttribute('max'), bar.getAttribute('value')])).toEqual([['100', '40']]);
    const state = text(page, '[data-testid="trade-state"]');
    expect(state).toContain(fr ? '40k sur 100k formés' : '40k of 100k trained');
    expect(state).toContain(fr ? 'Classe du jour : 10k Ingénieurs' : 'Today’s class: 10k Engineers');
    expect(state).toContain(fr ? 'Fin du cours' : 'Class ends');
    expect(page.all('[data-testid="trade-state"] time')[0]!.getAttribute('dateTime')).toBe('2035-02-04T00:00:00.000Z');
    const block = text(page, '[data-testid="trade-school"]');
    expect(block).not.toMatch(fr ? /accomplis|Renouvellement|Prochain décompte/ : /complete|Daily renewal|Next count/);
    // The class is said once: its size is not repeated under the map.
    expect(times(block, /(?<!\d)10k/)).toBe(1);
    expect(page.all('[data-good="food_2"]')).toHaveLength(1);
    expect(block).toContain(fr ? 'Reste à prendre' : 'Left to take');
  } finally { await page.close(); }
});

it.each(['en', 'fr'] as const)('names the daily renewal, its new adults, their date and food a day (%s)', async lang => {
  const page = await studying(92, 8, lang), fr = lang === 'fr';
  try {
    expect(page.all('[data-testid="trade-school"] progress')).toHaveLength(0);
    const order = text(page, '[data-testid="trade-order"]');
    expect(order).toContain(fr ? 'Renouvellement quotidien' : 'Daily renewal');
    expect(order).toContain(fr ? 'Nouveaux actifs en cours aujourd’hui : 8k Ingénieurs'
      : 'New adults studying today: 8k Engineers');
    expect(order).toContain(fr ? 'En plus par jour de jeu' : 'Extra per game day');
    expect(order).toContain(fr ? 'Fin du cours' : 'Class ends');
    expect(text(page, '[data-good="food_2"]')).toMatch(/8 kg/);
    expect(order).not.toMatch(fr ? /formés|Reste à prendre|Stock au-delà|population constante|classes|accomplis|Ordre en vigueur/
      : /trained|Left to take|Store above|today’s population|last class|complete|Order in force/);
    expect(page.all('[data-testid="trade-shortage"]')).toHaveLength(0);
    expect(times(text(page, '[data-testid="trade-school"]'), /(?<!\d)8k/)).toBe(1);
  } finally { await page.close(); }
});

it.each(['en', 'fr'] as const)('keeps one state while the class waits (%s)', async lang => {
  const page = await studying(92, 8, lang, 'waiting'), fr = lang === 'fr';
  try {
    expect(page.all('[data-testid="trade-school"] progress')).toHaveLength(0);
    const order = text(page, '[data-testid="trade-order"]');
    expect(order).toContain(fr ? 'En attente de vivres · 92k sur 100k formés' : 'Waiting for food · 92k of 100k trained');
    expect(order).not.toMatch(fr ? /Renouvellement|Classe du jour/ : /Daily renewal|Today’s class/);
  } finally { await page.close(); }
});

it.each(['en', 'fr'] as const)('says today in the order in force and only the new shares in the draft (%s)', async lang => {
  const page = await studying(40, 10, lang), fr = lang === 'fr';
  try {
    const handle = page.all('[data-trade="engineer"]')[0]!;
    await act(async () => { handle.dispatchEvent({ type: 'keydown', key: 'End', target: handle, bubbles: true, defaultPrevented: false }); });
    const draft = text(page, '[data-testid="trade-draft"]'), block = text(page, '[data-testid="trade-school"]');
    expect(draft).toContain(fr ? 'Si vous fixez ces parts' : 'If you set these shares');
    expect(draft).toContain(fr ? 'Reste à prendre' : 'Left to take');
    expect(draft).not.toMatch(fr ? /formés|en cours|accomplis|Prochain décompte/ : /trained|studying|complete|Next count/);
    expect(text(page, '[data-testid="trade-send"]')).toMatch(fr ? /160k à former · .*de cours/ : /160k to train · .*of lessons/);
    expect(times(block, /(?<!\d)10k/)).toBe(1);
    expect(times(block, /40k of 100k|40k sur 100k/)).toBe(1);
  } finally { await page.close(); }
});

it.each(['en', 'fr'] as const)('drops “Once trained” from a corner that is already there (%s)', async lang => {
  const page = await studying(100, 0, lang);
  try {
    const once = lang === 'fr' ? /Après formation/ : /Once trained/;
    for (const trade of ['civilian', 'engineer', 'medic'])
      expect(text(page, `[data-corner="${trade}"]`)).not.toMatch(once);
    expect(text(page, '[data-testid="trade-state"]')).toContain(lang === 'fr' ? 'Parts atteintes' : 'Targets met');
  } finally { await page.close(); }
});

it.each(['en', 'fr'] as const)('says in the Codex, once, that each day has its own class (%s)', lang => {
  const manual = peoplesCopy(lang).paragraphs.join(' ').replace(/\s+/g, ' '), fr = lang === 'fr';
  expect(times(manual, fr ? /Une classe dure 1 jour de jeu/ : /A class lasts 1 game day/)).toBe(1);
  expect(manual).toMatch(new RegExp(`${SCHOOL.classPct} ?%`));
  for (const part of fr
    ? [/gardent ce métier/, /en ouvre une autre/, /dernières parts fixées/, /renouvellement quotidien/, /enfants devenus adultes/,
      /Plus vous gardez de civils, plus elle est petite/]
    : [/keep it for good/, /opens another/, /Only the last shares you set count/, /daily renewal/, /children who become adults/,
      /The more civilians you keep, the smaller it is/])
    expect(times(manual, part)).toBe(1);
  expect(manual).not.toMatch(fr ? /pour 1 jour de jeu de cours/ : /for 1 game day of lessons/);
});
