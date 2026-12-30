/** @spec docs/BACKLOG.md#O5-46 | docs/DESIGN_GUIDE.md §6.0 | docs/DAT.md §14.194 | docs/DESIGN_SYSTEM_APP.md §14.198 */
/** @verifies docs/BACKLOG.md#O5-46 | docs/DESIGN_GUIDE.md §6.0 | docs/DAT.md §14.194 | docs/DESIGN_SYSTEM_APP.md §14.198 */
/** @spec docs/BACKLOG.md#O6-90 | docs/DAT.md §14.171 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.172 | docs/MANUAL_PLAN.md §10.150 */
/** @verifies docs/BACKLOG.md#O6-90 | docs/DAT.md §14.171 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.172 | docs/MANUAL_PLAN.md §10.150 */
/** @spec docs/BACKLOG.md#O5-29 | docs/DESIGN_GUIDE.md §6.0 | docs/DAT.md §14.164 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.166 | docs/MANUAL_PLAN.md §10.144 */
/** @verifies docs/BACKLOG.md#O5-29 | docs/DESIGN_GUIDE.md §6.0 | docs/DAT.md §14.164 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.166 | docs/MANUAL_PLAN.md §10.144 */
import { ChartSpends } from '../scenes/ChartSpends';
import { hull } from '../testkit/fixtures';
import { ProductionGrid } from '../combat/Production';
import type { GroundLine, GroundWorld } from '@atg/shared';
import { afterEach, describe, expect, it } from 'vitest';
import { GEAR, newWork, ORDER_KINDS, type OrderKind } from '@atg/shared';
import type { PlanetDetail, WorkReading } from '../api';
import { mountScreen, type LiveScreen } from '../testkit/liveScreen';
import { accountLabels } from '../i18n/accountLabels';
import { crewWords } from '../i18n/construction';
import { orderWords } from '../i18n/orderWorks';
import { titleTerm } from '../i18n/catalogue';
import { workTitle } from '../i18n/workTitle';
import { OrderAccount, returnLines } from './OrderAccount';

const owner = { id: 'home', name: 'Yard' };
const refresh = async () => {};
const workOf = (kind: OrderKind): WorkReading => ({
  id: 'job', kind, state: 'waiting', doneMs: 12000, totalMs: 24000,
  subject: { store: kind === 'batch' ? 'hold' : kind === 'ship' ? 'ship' : 'world',
    name: kind === 'ship' ? 'Vega' : kind === 'unit' ? 'turret_light' : kind === 'repair' ? 'mine'
      : kind === 'retool' ? 'extract:ore' : 'cargo_netting', level: 1 },
  asOf: new Date().toISOString(), price: { ore: 1.000002 }, taken: { ore: 0.500001 },
  prepaid: false, waitingFor: ['ore'], perDay: { ore: 1.000002 }, stop: null, endsAt: null, returns: { ore: 0.25 },
});
let screen: LiveScreen;
afterEach(async () => screen?.close());

describe.each(['fr', 'en'] as const)('controls for an accepted order in %s', lang => {
  it('uses the engine tank and its standing rate in the winch review, ignoring hold fuel', async () => {
    const ship = hull({ fuel: { cold: 0.5 }, fuelRatePerDay: -0.5, cargo: { fuel_cold: 9 } });
    screen = await mountScreen(<ChartSpends ships={[ship]} scale={3600} close={() => {}} done={() => {}}
      asked={{ kind: 'process', shipId: ship.id, input: { itemKey: 'kedge_winch', runPct: 100, target: { x: 1, y: 1 } },
        line: 'controlled', stop: false }} />, undefined, lang);
    const review = screen.find('[data-testid=spend-review]');
    expect(review.textContent).toMatch(lang === 'fr' ? /réservoir/ : /engine tank/);
    expect(screen.find('.unlock-bill').textContent).toContain(lang === 'fr' ? '0,5' : '0.5');
    expect(screen.all('.works-short-soon')).toHaveLength(1);
    expect(screen.orders()).toHaveLength(0);
  });

  it('formats work title for world equipment vs ship items', () => {
    const work = workOf('item');
    expect(workTitle(work, lang)).toBe(titleTerm(lang, GEAR.cargo_netting!.fabricator) + ' · ' + titleTerm(lang, 'cargo_netting'));
    work.subject!.store = 'ship';
    expect(workTitle(work, lang).startsWith(orderWords[lang].name.item)).toBe(true);
  });

  // O5.45: a burning is only stopped and returns nothing; `burn/burn.test.tsx` proves its account.
  it.each(ORDER_KINDS.filter(kind => kind !== 'burn'))('%s keeps focus and quotes the refund before giving up', async kind => {
    const work = workOf(kind);
    const labels = accountLabels[lang], crew = crewWords[lang];
    screen = await mountScreen(() => <OrderAccount work={work} owner={owner} refresh={refresh} />,
      () => ({ body: { returned: { ore: 0.25 } } }), lang);
    const card = screen.all('.order-account')[0]!;
    expect(card.textContent).toContain(kind === 'item' ? titleTerm(lang, GEAR.cargo_netting!.fabricator) : orderWords[lang].name[kind]);
    expect(card.textContent).toMatch(lang === 'fr' ? /Minerai/ : /Ore/);
    const toggle = screen.all('[data-testid=work-toggle]')[0]!;
    await screen.press(toggle);
    const path = '/' + (work.subject!.store === 'world' ? 'planets' : 'ships') + '/home/works/job/';
    expect(screen.orders()[0]!.path).toContain(path + 'suspend');
    work.state = 'suspended';
    await screen.speak(lang === 'fr' ? 'en' : 'fr');
    await screen.speak(lang);
    expect(screen.focused()).toBe(toggle);
    expect(toggle.getAttribute('aria-label')).toBe(crew.resume);
    expect(card.textContent).toContain(crew.suspended);
    expect(screen.all('[role=timer]')).toHaveLength(0);
    await screen.press(toggle);
    expect(screen.orders()[1]!.path).toContain(path + 'resume');
    await screen.press(screen.find('button', labels.abandon));
    expect(screen.focused()).toBe(screen.all('.unlock-cancel')[0]);
    expect(screen.orders()).toHaveLength(2);
    const refund = screen.all('[data-part=refund]')[0]!.textContent;
    expect(refund).toContain(lang === 'fr' ? '0,5\u00a0T' : '0.5\u00a0T');
    expect(refund).not.toMatch(/[.,]\d{4}/);
    expect(refund).toContain(lang === 'fr' ? '0,25' : '0.25');
    await screen.press(screen.all('.unlock-confirm')[0]!);
    expect(screen.orders()[2]!.path).toContain(path + 'abandon');
  });

  it('offers withdrawal but no countdown or pause for a paid share waiting at the gate', async () => {
    const work = workOf('gate');
    work.subject!.shared = true;
    Object.assign(work, { doneMs: work.totalMs, waitingFor: [], state: 'waiting' });
    screen = await mountScreen(() => <OrderAccount work={work} owner={owner} refresh={refresh} />, undefined, lang);
    const card = screen.all('.order-account')[0]!;
    expect(card.textContent).toContain(lang === 'fr' ? 'Attend l’autre monde' : 'Waiting for the other world');
    expect(screen.all('[role=timer]')).toHaveLength(0);
    expect(screen.all('[data-testid=work-toggle]')).toHaveLength(0);
    await screen.press(screen.find('button', accountLabels[lang].abandon));
    expect(screen.all('[data-testid=spend-review]')[0]!.textContent).toContain(orderWords[lang].undo.gate);
  });
  it('puts the same working keys beside a district job, keeping an old paid job on its own date', async () => {
    const work = workOf('unit');
    work.subject!.queue = 'turn';
    const line: GroundLine = {
      id: 'line', workforce: 10, optimal: 10, runPct: 100, level: 1, durationMs: 36000,
      jobs: ['old', 'turn'].map(id => ({
        id, key: 'turret_light', level: 1, blocked: false, durationMs: 36000,
        readyAt: id === 'old' ? Date.now() + 30000 : null,
      })),
    };
    const world = { ...owner, own: true, cards: [], lines: [line], timeScale: 3600 } as unknown as GroundWorld;
    screen = await mountScreen(() => <ProductionGrid world={world} variant={{ key: 'turret_light', level: 1 }}
      district={line} choose={() => {}} selectLine={() => {}} />, r => {
        if (r.method === 'GET') return { body: { ...owner, orders: [work] } };
        work.state = 'suspended';
        return { body: { state: work.state } };
      }, lang);
    expect(screen.all('[data-order=unit]')).toHaveLength(1);
    expect(screen.all('.def-queue')).toHaveLength(1);
    const key = screen.all('[data-testid=work-toggle]')[0]!;
    await screen.press(key);
    expect(screen.orders()[0]!.path).toContain('/planets/home/works/job/suspend');
    expect(key.getAttribute('aria-label')).toContain(crewWords[lang].resume);
  });
  it('distinguishes a free line from a missing physical copy', async () => {
    const work = { ...workOf('habitat'), waitingFor: [] };
    work.subject!.parts = { total: 4, fitted: 2, waiting: true };
    screen = await mountScreen(() => <OrderAccount work={work} owner={owner} refresh={refresh} compact />, undefined, lang);
    const row = screen.all('[data-order=habitat]')[0]!;
    expect(row.textContent).toContain(orderWords[lang].waitPart);
    await screen.press(row);
    expect(screen.all('[data-testid=order-detail]')[0]!.textContent).toContain(orderWords[lang].module(2, 4));
    expect(screen.orders()).toHaveLength(0);
    expect(screen.all('button button')).toHaveLength(0);
    await screen.press(screen.all('.unlock-close')[0]!);
    expect(screen.focused()).toBe(row);
  });
});

/** @verifies docs/BACKLOG.md#O5-46 | docs/DESIGN_SYSTEM_APP.md §14.198 */
it.each(['en', 'fr'] as const)('changes the crew of a running retool where its end is read (%s)', async lang => {
  const now = Date.now(), dayMs = 86_400_000;
  const terms = { industry: 1, engineer: 0, trade: 0, rank: 0 };
  const work: WorkReading = { ...workOf('retool'), state: 'running', price: {}, taken: {}, waitingFor: [], perDay: {},
    returns: {}, workers: 0, requestedWorkers: 0, level: 1, terms, totalMs: dayMs, doneMs: dayMs / 2,
    endsAt: new Date(now + dayMs / 2).toISOString() };
  const planet = { ...owner, serverNowMs: now, receivedAtMs: now, tech: { worksFactor: 1 }, governance: null,
    worksStore: { freeWorkers: 30, stock: {}, base: {}, kept: {}, dayMs,
      queue: [{ ...newWork({}, dayMs, work.id), doneMs: dayMs / 2 }] } } as unknown as PlanetDetail;
  screen = await mountScreen(() => <OrderAccount work={work} owner={owner} refresh={refresh} world={planet} />,
    () => ({ body: { state: 'running', workers: 20 } }), lang);
  const card = screen.all('.order-account')[0]!;
  expect(card.querySelector('[data-testid=crew-editor]')).not.toBeNull();
  // One clock: the countdown of the order, not a second one.
  expect(screen.all('[role=timer]')).toHaveLength(1);
  const dial = screen.all('input[type=range]')[0]!;
  expect(dial.getAttribute('max')).toBe('20');
  await screen.type(dial, '20');
  await screen.press(screen.find('button', crewWords[lang].apply));
  expect(screen.orders()).toMatchObject([{ path: '/planets/home/works/job/workers', body: { workers: 20 } }]);
});

it('includes the amount paid before an assembly once and rounds the return down to a gram', () => {
  const work = workOf('habitat');
  work.subject!.prior = { ore: 0.5 };
  expect(returnLines(work, Date.now())).toEqual([{ good: 'ore', taken: 0.750001, back: 0.375 }]);
});

it('quotes a large structure exactly even when multiplying tonnes by milliseconds exceeds safe integers', () => {
  const work = { ...workOf('habitat'), price: { steel_h: 15000 }, taken: {}, totalMs: 789452232, doneMs: 671134727 };
  expect(returnLines(work, Date.now())).toEqual([{ good: 'steel_h', taken: 12751.906317, back: 6375.953158 }]);
});

it('quotes a half-return on both steels without recharging the former metal', () => {
  const work = { ...workOf('port'), state: 'running' as const, totalMs: 100, doneMs: 30,
    price: { steel_l: 0.3, steel_h: 0.35 }, taken: { steel_l: 0.3 }, perDay: { steel_h: 12 },
    steel: { price: { steel_h: 500000 }, bill: { atMs: 30, taken: { steel_l: 300000 }, rest: {} } } };
  expect(returnLines(work, Date.parse(work.asOf) + 10)).toEqual([
    { good: 'steel_l', taken: 0.3, back: 0.15 }, { good: 'steel_h', taken: 0.05, back: 0.025 },
  ]);
});
