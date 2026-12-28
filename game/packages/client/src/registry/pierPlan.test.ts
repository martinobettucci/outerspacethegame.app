/** @spec docs/BACKLOG.md#O1-107 | docs/BACKLOG.md#O5-39 | docs/DAT.md §14.180 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.190 | docs/MANUAL_PLAN.md §10.168 */
/** @verifies docs/BACKLOG.md#O1-107 | docs/BACKLOG.md#O5-39 | docs/DAT.md §14.180 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.190 | docs/MANUAL_PLAN.md §10.168 */
/** @spec docs/BACKLOG.md#O5-39 | docs/GAME_BOOK.md §10 | docs/DESIGN_GUIDE.md §3.2-v2 n | docs/DAT.md §14.180 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.180 | docs/MANUAL_PLAN.md §10.157 */
/** @verifies docs/BACKLOG.md#O5-39 | docs/GAME_BOOK.md §10 | docs/DESIGN_GUIDE.md §3.2-v2 n | docs/DAT.md §14.180 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.180 | docs/MANUAL_PLAN.md §10.157 */
/** @verifies docs/BACKLOG.md#O2-39 | docs/DAT.md §14.98 | docs/DESIGN_SYSTEM_APP.md §14.117 */
/** @verifies docs/BACKLOG.md#O1-71 | docs/GAME_BOOK.md §10 | docs/DESIGN_SYSTEM_APP.md §14.98 | docs/MANUAL_PLAN.md §10.80 */
/** @verifies docs/BACKLOG.md#O5-5 | docs/OPTIONAL_SERVICES.md §1–2/4–5 | docs/GAME_BOOK.md §3/10/19 | docs/DESIGN_GUIDE.md §2/16/19 | docs/DAT.md §14.13/14.19 | docs/SCHEMA.md §081 | docs/OBSERVATORY.md §2 | docs/DESIGN_SYSTEM_APP.md §14.32/14.38 | docs/MANUAL_PLAN.md §10.17 */
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { LandingBerths } from './LandingBerths';
import type { LandingBerthsProps } from './LandingBerths';
import {
  EMPTY_DESK,
  closeReview,
  idTail,
  openReview,
  planLanding,
  readRoster,
  reconcile,
  release,
  setAboard,
} from './pierPlan';
import type { Desk, LandingPlan, Pyramid, Survey, Tender } from './pierPlan';

const AURORA = 'vessel-aurora-00a1b2';
const BOREALIS = 'vessel-borealis-00c3d4';
const CINDER = 'vessel-cinder-00e5f6';

const people = (children: number, actives: number, seniors: number): Pyramid => ({
  children,
  actives,
  seniors,
});

const tender = (id: string, name: string, settlerManifest: Pyramid): Tender => ({
  id,
  name,
  settlerManifest,
});

/** Fresh objects at every call, as a refetch would produce. */
const fleet = (): Tender[] => [
  tender(BOREALIS, 'Borealis', people(4, 30, 6)),
  tender(AURORA, 'Aurora', people(10, 40, 10)),
  tender(CINDER, 'Cinder', people(0, 0, 0)),
];

// Aurora and Borealis: 14 + 70 + 16 = 100 people, load 89, need 44.5 kg.
const survey = (changes: Partial<Survey> = {}): Survey => ({
  main: AURORA,
  world: 'Thalassa',
  ships: fleet(),
  minimum: 100,
  oxygenKg: 44.5,
  weighted: (p) => p.children * 0.5 + p.actives + p.seniors * 0.75,
  dailyOxygenPerHeadKg: 0.5,
  ...changes,
});

function planned(input: Survey, selected: readonly string[]): LandingPlan {
  const plan = planLanding(input, selected);
  if (!plan.ok) throw new Error(`unexpected fault: ${plan.fault}`);
  return plan.value;
}

function reviewed(input: Survey = survey()): Desk {
  const desk = openReview(setAboard(EMPTY_DESK, BOREALIS, true), input);
  expect(desk.authorized).not.toBeNull();
  return desk;
}

const renamed = (id: string, name: string): Tender[] =>
  fleet().map((ship) => (ship.id === id ? { ...ship, name } : ship));

const recounted = (id: string, settlerManifest: Pyramid): Tender[] =>
  fleet().map((ship) => (ship.id === id ? { ...ship, settlerManifest } : ship));

describe('readRoster', () => {
  it('separates the main hull and hides hulls without people', () => {
    const roster = readRoster(fleet(), AURORA);
    expect(roster.ok && roster.value.lead.name).toBe('Aurora');
    expect(roster.ok && roster.value.companions.map((ship) => ship.id)).toEqual([BOREALIS]);
  });

  it('requires a main hull that is docked and carries people', () => {
    expect(readRoster(fleet(), 'elsewhere')).toEqual({ ok: false, fault: 'main-missing' });
    expect(readRoster([], AURORA)).toEqual({ ok: false, fault: 'main-missing' });
    expect(readRoster(fleet(), CINDER)).toEqual({ ok: false, fault: 'main-empty' });
  });

  it('rejects duplicate ids, even on a hull that would be hidden', () => {
    const ships = [...fleet(), tender(CINDER, 'Cinder II', people(0, 0, 0))];
    expect(readRoster(ships, AURORA)).toEqual({ ok: false, fault: 'duplicate-ship' });
  });

  it('accepts two hulls sharing a name', () => {
    expect(readRoster(renamed(BOREALIS, 'Aurora'), AURORA).ok).toBe(true);
  });

  it.each([
    ['negative', people(-1, 5, 5)],
    ['fractional', people(1.5, 5, 5)],
    ['NaN', people(Number.NaN, 5, 5)],
    ['infinite', people(Number.POSITIVE_INFINITY, 5, 5)],
    ['missing cohort', { children: 1, actives: 2 } as unknown as Pyramid],
    ['missing manifest', undefined as unknown as Pyramid],
  ])('rejects a %s manifest', (_label, manifest) => {
    expect(readRoster(recounted(BOREALIS, manifest), AURORA)).toEqual({
      ok: false,
      fault: 'roster-unreadable',
    });
  });

  it('rejects missing hulls, names and lists', () => {
    const fault = { ok: false, fault: 'roster-unreadable' };
    expect(readRoster([...fleet(), undefined as unknown as Tender], AURORA)).toEqual(fault);
    expect(readRoster(renamed(BOREALIS, ' '), AURORA)).toEqual(fault);
    expect(readRoster(undefined as unknown as Tender[], AURORA)).toEqual(fault);
  });
});

describe('planLanding', () => {
  it('always counts the main hull, alone if nothing else is selected', () => {
    const plan = planned(survey(), []);
    expect(plan.totals).toEqual(people(10, 40, 10));
    expect(plan).toMatchObject({ people: 60, missingPeople: 40, ready: false });
  });

  it('sums each cohort with the main hull first', () => {
    const plan = planned(survey(), [BOREALIS]);
    expect(plan.aboard.map((ship) => ship.id)).toEqual([AURORA, BOREALIS]);
    expect(plan.totals).toEqual(people(14, 70, 16));
  });

  it('is ready when people and oxygen are exactly enough', () => {
    const plan = planned(survey(), [BOREALIS]);
    expect(plan.air).toEqual({ kind: 'stocked', surfaceKg: 44.5, needKg: 44.5, missingKg: 0 });
    expect(plan).toMatchObject({ people: 100, minimum: 100, missingPeople: 0, ready: true });
  });

  it('is short when oxygen misses the need by any amount', () => {
    const plan = planned(survey({ oxygenKg: 44.25 }), [BOREALIS]);
    expect(plan.air).toMatchObject({ missingKg: 0.25 });
    expect(plan.ready).toBe(false);
  });

  it('treats null as breathable and zero as an empty stock', () => {
    expect(planned(survey({ oxygenKg: null }), [BOREALIS])).toMatchObject({
      air: { kind: 'breathable' },
      ready: true,
    });
    expect(planned(survey({ oxygenKg: 0 }), [BOREALIS]).ready).toBe(false);
  });

  it('accepts zero for the minimum, the ration and the stock', () => {
    expect(planned(survey({ minimum: 0, oxygenKg: 0, dailyOxygenPerHeadKg: 0 }), []).ready).toBe(true);
  });

  it.each([
    ['NaN stock', { oxygenKg: Number.NaN }],
    ['negative stock', { oxygenKg: -1 }],
    ['missing stock', { oxygenKg: undefined as unknown as null }],
    ['infinite ration', { dailyOxygenPerHeadKg: Number.POSITIVE_INFINITY }],
    ['NaN load', { weighted: () => Number.NaN }],
    [
      'throwing load',
      {
        weighted: () => {
          throw new Error('broken');
        },
      },
    ],
  ] satisfies [string, Partial<Survey>][])('rejects a %s', (_label, changes) => {
    expect(planLanding(survey(changes), [])).toEqual({ ok: false, fault: 'oxygen-unreadable' });
  });

  it('rejects an unreadable minimum and a missing world', () => {
    expect(planLanding(survey({ minimum: Number.NaN }), [])).toEqual({
      ok: false,
      fault: 'minimum-unreadable',
    });
    expect(planLanding(survey({ world: '' }), [])).toEqual({ ok: false, fault: 'world-missing' });
  });

  it('rejects a selected hull that is absent or empty', () => {
    const fault = { ok: false, fault: 'companion-missing' };
    expect(planLanding(survey(), ['gone'])).toEqual(fault);
    expect(planLanding(survey(), [CINDER])).toEqual(fault);
  });
});

describe('review and confirmation', () => {
  it('cannot open a review while something is short', () => {
    expect(openReview(EMPTY_DESK, survey()).authorized).toBeNull();
  });

  it('never releases an order that was not reviewed', () => {
    const desk = setAboard(EMPTY_DESK, BOREALIS, true);
    expect(release(desk, survey()).manifests).toBeNull();
  });

  it('releases the exact manifests, main hull first', () => {
    const order = release(reviewed(), survey());
    expect(order.manifests).toEqual([
      { shipId: AURORA, manifest: people(10, 40, 10) },
      { shipId: BOREALIS, manifest: people(4, 30, 6) },
    ]);
    expect(order.desk).toMatchObject({ authorized: null, notice: 'sent' });
    expect(release(order.desk, survey()).manifests).toBeNull();
  });

  it('releases copies that later cache mutations cannot reach', () => {
    const input = survey();
    const order = release(reviewed(input), input);
    for (const ship of input.ships) ship.settlerManifest.actives = 999;
    expect(order.manifests?.map((entry) => entry.manifest.actives)).toEqual([40, 30]);
  });

  it('survives a repaint with a new but equal array', () => {
    const desk = reviewed();
    expect(reconcile(desk, survey()).desk).toBe(desk);
  });

  it('survives a reordered roster and an oxygen tick that still covers the need', () => {
    const desk = reviewed();
    expect(reconcile(desk, survey({ ships: fleet().reverse(), oxygenKg: 45 })).desk).toBe(desk);
  });

  it.each([
    ['main counts', { ships: recounted(AURORA, people(10, 41, 10)) }],
    ['companion counts', { ships: recounted(BOREALIS, people(5, 30, 6)) }],
    ['cohorts at equal headcount', { ships: recounted(BOREALIS, people(5, 29, 6)) }],
    ['main name', { ships: renamed(AURORA, 'Aurora II') }],
    ['companion name', { ships: renamed(BOREALIS, 'Boreal') }],
    ['minimum', { minimum: 99 }],
    ['ration', { dailyOxygenPerHeadKg: 0.25 }],
    ['atmosphere', { oxygenKg: null }],
    ['world', { world: 'Nereid' }],
    ['duplicate hull', { ships: [...fleet(), ...fleet()] }],
  ] satisfies [string, Partial<Survey>][])('breaks when live data changes: %s', (_label, changes) => {
    // Ample oxygen, so that only the change under test can break the review.
    const desk = reviewed(survey({ oxygenKg: 500 }));
    const live = survey({ oxygenKg: 500, ...changes });
    expect(reconcile(desk, live).desk).toMatchObject({ authorized: null, notice: 'changed' });
    expect(release(desk, live).manifests).toBeNull();
  });

  it('breaks when the surface oxygen drops below the need', () => {
    expect(release(reviewed(), survey({ oxygenKg: 44 })).manifests).toBeNull();
  });

  it('refuses a cached list mutated in place after authorization', () => {
    const cached = survey({ oxygenKg: 500 });
    const desk = reviewed(cached);
    for (const ship of cached.ships) {
      if (ship.id === BOREALIS) ship.settlerManifest.actives += 1;
    }
    expect(release(desk, cached)).toMatchObject({ manifests: null, desk: { notice: 'changed' } });
  });

  it('refuses a review made on an old cache, and does not revive it later', () => {
    const old = survey({ oxygenKg: 500 });
    const live = survey({ oxygenKg: 500, ships: recounted(BOREALIS, people(4, 31, 6)) });
    const broken = reconcile(reviewed(old), live).desk;
    expect(broken.authorized).toBeNull();
    expect(reconcile(broken, old).desk).toBe(broken);
    expect(release(broken, old).manifests).toBeNull();
  });

  it('drops a companion that left, without reselecting it on return', () => {
    const gone = survey({ ships: fleet().filter((ship) => ship.id !== BOREALIS) });
    const { desk } = reconcile(reviewed(), gone);
    expect(desk).toEqual({ selected: [], authorized: null, notice: 'departed' });
    expect(reconcile(desk, survey()).desk.selected).toEqual([]);
  });

  it('keeps the selection while the roster is momentarily unreadable', () => {
    const { desk } = reconcile(reviewed(), survey({ ships: [] }));
    expect(desk).toMatchObject({ selected: [BOREALIS], authorized: null });
  });

  it('keeps the sent notice when the landed hulls empty out', () => {
    const { desk } = release(reviewed(), survey());
    const landed = survey({ ships: recounted(BOREALIS, people(0, 0, 0)) });
    expect(reconcile(desk, landed).desk).toEqual({ selected: [], authorized: null, notice: 'sent' });
  });

  it('closes when a companion is toggled or the player cancels', () => {
    const desk = reviewed();
    expect(setAboard(desk, BOREALIS, false)).toEqual({
      selected: [],
      authorized: null,
      notice: 'changed',
    });
    expect(release(closeReview(desk, 'cancelled'), survey()).manifests).toBeNull();
  });
});

describe('LandingBerths markup', () => {
  const render = (changes: Partial<LandingBerthsProps> = {}): string =>
    renderToStaticMarkup(
      createElement(LandingBerths, {
        lang: 'en',
        busy: false,
        daily: () => ({ waterT: 1, foodT: 1, oxygenT: 1, mealsIn: () => 1 }),
        submit: () => undefined,
        ...survey(),
        ...changes,
      }),
    );
  const checkboxes = (html: string): number => html.split('type="checkbox"').length - 1;

  it('gives each hull and the selected landing party its split, keeping worn chassis out of the ages', () => {
    const ships = fleet();
    ships[1]!.settlerPeoples = { human: people(10, 30, 8), forged: people(0, 10, 2), vess: people(0, 0, 0) };
    ships[0]!.settlerPeoples = { human: people(4, 27, 5), forged: people(0, 3, 1), vess: people(0, 0, 0) };
    const html = render({ ships }).replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ');
    expect(html.match(/Forged 12k 10k In service 2k Worn out/g)).toHaveLength(2);
    expect(html).toMatch(/Humans 36k 4k Children 27k Adults 5k Seniors Forged 4k 3k In service 1k Worn out/);
  });

  it('lists hulls with people, and one unchecked box per companion', () => {
    const html = render();
    expect(html).toContain('Aurora');
    expect(html).toContain(idTail(AURORA));
    expect(html).toContain('Borealis');
    expect(html).toContain('00c3d4');
    expect(html).not.toContain('Cinder');
    expect(checkboxes(html)).toBe(1);
    expect(html).not.toContain('checked=""');
  });

  it('starts short, without a confirmation, and submits nothing', () => {
    const submit = vi.fn();
    const html = render({ submit });
    expect(html).toContain('Shortage: 40k more people needed.');
    expect(html).toContain('aria-disabled="true"');
    expect(html).not.toContain('Confirm landing');
    expect(submit).not.toHaveBeenCalled();
  });

  it('enables the review once the main hull is enough, unless busy', () => {
    expect(render({ minimum: 60 })).toContain('Ready to land.');
    expect(render({ minimum: 60 })).toContain('aria-disabled="false"');
    const busy = render({ minimum: 60, busy: true });
    expect(busy).toContain('An order is in progress.');
    expect(busy).toContain('aria-disabled="true"');
  });

  it('shows the need, the stock and the breathable case', () => {
    const html = render();
    expect(html).toContain('26.25 kg');
    expect(html).toContain('44.5 kg');
    expect(render({ oxygenKg: null })).toContain('Breathable atmosphere');
  });

  it('speaks French', () => {
    const html = render({ lang: 'fr' });
    expect(html).toContain('Quais de débarquement');
    expect(html).toContain('il manque 40k personnes');
    expect(html).toContain('26,25 kg');
  });

  it('locks the landing on duplicate data', () => {
    const html = render({ ships: [...fleet(), ...fleet()] });
    expect(html).toContain('role="alert"');
    expect(html).toContain('The same transport is listed twice.');
    expect(checkboxes(html)).toBe(0);
    expect(html).not.toContain('<button');
  });
});
