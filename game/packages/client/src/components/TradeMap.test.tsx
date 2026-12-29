/** @spec docs/BACKLOG.md#O1-107 | docs/BACKLOG.md#O5-39 | docs/DAT.md §14.180 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.190 | docs/MANUAL_PLAN.md §10.168 */
/** @verifies docs/BACKLOG.md#O1-107 | docs/BACKLOG.md#O5-39 | docs/DAT.md §14.180 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.190 | docs/MANUAL_PLAN.md §10.168 */
/** @spec docs/BACKLOG.md#O2-54 | docs/DESIGN_GUIDE.md §§4.2, 4.4, 6.0 | docs/DAT.md §14.159 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.146, 14.163 | docs/MANUAL_PLAN.md §10.140 */
/** @verifies docs/BACKLOG.md#O2-54 | docs/DESIGN_GUIDE.md §§4.2, 4.4, 6.0 | docs/DAT.md §14.159 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.146, 14.163 | docs/MANUAL_PLAN.md §10.140 */
import { act, useState } from 'react';
import { expect, it } from 'vitest';
import { emptyResidents, keptForPeople, residentNeeds, schoolWork, type TradeTargets } from '@atg/shared';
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
    expect(page.all('[data-testid="trade-shortage"]')[0]!.textContent).toContain(lang === 'fr' ? 'maintenant' : 'now');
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
  const members = { ...emptyResidents(), forged: { ...adults, actives: 20 } };
  const needs = residentNeeds(members, false, 0), dayMs = 86400000;
  const target = { ...accepted, civilian: 95, engineer: 5 };
  const planet = desk(target);
  planet.pyramid = { ...planet.pyramid, actives: 20 };
  planet.population = 20;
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
      expect(line).toContain(lang === 'fr' ? '0 sur 1k formés' : '0 of 1k trained');
      expect(line).toContain(waiting
        ? lang === 'fr' ? 'En attente de piles' : 'Waiting for fuel cells'
        : lang === 'fr' ? '1k en cours' : '1k studying');
      expect(line).toMatch(/50\s*%/);
      expect(reading('[data-good="fuel_cells"]')).toMatch(/250 g.*125 g/);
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
