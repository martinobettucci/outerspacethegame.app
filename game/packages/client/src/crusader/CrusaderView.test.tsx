/** @verifies docs/BACKLOG.md#O1-57 | docs/DESIGN_SYSTEM_APP.md §14.241 | docs/MANUAL_PLAN.md §10.217 */
/** @spec docs/BACKLOG.md#O1-70 | docs/GAME_BOOK.md §14 | docs/DAT.md §14.167 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.168 | docs/MANUAL_PLAN.md §10.147 */
/** @verifies docs/BACKLOG.md#O1-70 | docs/GAME_BOOK.md §14 | docs/DAT.md §14.167 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.168 | docs/MANUAL_PLAN.md §10.147 */
import { act } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { motionSignal, setMotion } from '../access/motionSignal';
import type { AudioManager } from '../audio/audioManager';
import { mountScreen, type LiveScreen } from '../testkit/liveScreen';
import type { ShipView, WorkReading } from '../api';
import { combat, fullFleet, nearby, flagship, order } from '../testkit/crusader';
import { readDeck } from './manifest';
import { areas, inPicture, register, type Area, type Place } from './layout';
import { CrusaderView } from './CrusaderView';

const picture = vi.hoisted(() => ({
  key: vi.fn(), update: vi.fn(), dispose: vi.fn(), choose: vi.fn<(p: Place) => void>(),
}));
vi.mock('./runtime', () => ({
  openPicture(...args: Parameters<typeof import('./runtime').openPicture>) {
    picture.choose.mockImplementation(args[4].choose);
    args[4].opened();
    return picture;
  },
}));

let screen: LiveScreen;
afterEach(async () => { await screen?.close(); setMotion('system'); vi.clearAllMocks(); });

function open(lang: 'en' | 'fr', fleet = fullFleet(), image = false) {
  const close = vi.fn(), panel = vi.fn(), defence = vi.fn(), choose = vi.fn();
  const deck = readDeck('Sillage', fleet, [nearby('Mist')], combat())!;
  const manager = { playEffect: vi.fn() } as unknown as AudioManager;
  const start = () => mountScreen(() => {
    if (image) Object.assign(window, { WebGL2RenderingContext: class {} });
    return <CrusaderView deck={deck}
    close={close} panel={panel} defence={defence} manager={manager}
    ship={deck.ship} fleet={fleet} openHull={() => {}} choose={choose} scale={1}
    sendProbe={() => {}} feedback={() => {}} refresh={async () => {}} />;
  },
  () => ({ body: { ok: true, orderId: 'made' } }), lang);
  return { start, close, panel, defence, choose, deck };
}
const visit = (area: Area) => screen.press(screen.all('[data-deck-area="' + area + '"]')[0]!);
const part = (id: string) => screen.press(screen.all('[data-thing="' + id + '"]')[0]!);
const detail = () => screen.all('.upper-reading')[0]!.textContent;

describe('The captain’s deck instrument without a graphics context', () => {
  it.each(['en', 'fr'] as const)('opens every family and every listed object without sending an order in %s', async (lang) => {
    const { start, close, deck } = open(lang);
    screen = await start();
    expect(screen.all('.upper-retry')).toHaveLength(1);
    expect(screen.all('[data-deck-area]')).toHaveLength(areas.length);
    for (const area of areas) {
      await visit(area);
      const entries = register(deck).filter((e) => e.area === area && e.kind !== area);
      expect(screen.all('[data-thing]')).toHaveLength(entries.length);
      expect(screen.all('[data-deck-area="' + area + '"]')[0]!.getAttribute('aria-pressed')).toBe('true');
      for (const e of entries) {
        await part(e.id);
        expect(screen.all('[data-thing="' + e.id + '"]')[0]!.getAttribute('aria-pressed'), e.id).toBe('true');
        expect(detail().length).toBeGreaterThan(0);
        expect(detail()).not.toMatch(/undefined|NaN|\[object Object\]/);
      }
    }
    await screen.press(screen.all('.upper-back')[0]!);
    expect(close).toHaveBeenCalledOnce();
    expect(screen.orders()).toEqual([]);
  });

  it.each(['en', 'fr'] as const)('writes the carrier in orbit and its docked guest aboard, in %s', async (lang) => {
    // A hull that hovers circles a named world: the plain fixture names none.
    const [carrier, ...others] = fullFleet();
    const { start, deck } = open(lang, [{ ...carrier!, hoverBodyId: 'Mist' }, ...others]);
    screen = await start();
    expect(screen.all('.upper-state')[0]!.textContent).toBe(lang === 'fr' ? 'en orbite' : 'in orbit');
    await visit('docks');
    const lock = register(deck).find((e) => e.area === 'docks' && e.kind === 'lock'
      && deck.locks[e.i]?.guest?.status === 'docked')!;
    await part(lock.id);
    expect(detail()).toContain(lang === 'fr' ? 'à bord' : 'aboard');
    // The fixture names a guest after its state and size: that name may stay.
    expect(detail()).not.toMatch(/docked(?![lms]\d)|à quai/);
  });

  it('distinguishes an empty apron, the real count and the examples in the picture', async () => {
    screen = await open('en', [flagship()]).start();
    await visit('docks');
    expect(detail()).toContain('0 / 0');
    expect(screen.all('[data-thing]')).toHaveLength(21);
    await visit('quarters');
    expect(detail()).toContain('No shift reading');
    await screen.close();
    screen = await open('en').start();
    for (const [area, total] of [['docks', 18], ['vehicles', 27], ['quarters', 400]] as const) {
      await visit(area);
      expect(detail()).toContain('6 / ' + total);
    }
    await visit('escorts');
    expect(detail()).toContain('3 / 5');
    await visit('probes');
    expect(detail()).toContain('2 / 2');
    expect(detail()).toContain('3 / 5');
  });

  it.each([['en', 'Build vehicle'], ['fr', 'Construire le véhicule']] as const)(
    'takes the ordinary vehicle review, sends once and keeps all four workshops in %s', async (lang, label) => {
      screen = await open(lang, [flagship({ stock: { fuel_cold: 60, steel_l: 120 } })]).start();
      await visit('article');
      expect(screen.all('.mobile-port select')).toHaveLength(1);
      await visit('hulls');
      expect(screen.all('.mobile-port select')).toHaveLength(3);
      await visit('probes');
      expect(screen.all('.probe-grade button')).toHaveLength(3);
      await visit('vehicles');
      await screen.press(screen.find('button', label));
      expect(screen.orders()).toEqual([]);
      expect(screen.all('[data-testid="spend-review"]')).toHaveLength(1);
      await screen.press(screen.all('.unlock-confirm')[0]!);
      expect(screen.orders()).toEqual([expect.objectContaining({
        method: 'POST', path: '/ships/Sillage/units', body: { unit: 'turret_light', level: 1 },
      })]);
    });

  it('keeps the language and selection live, with exits to a guest, equipment and defence', async () => {
    const { start, panel, defence, choose } = open('en');
    screen = await start();
    await visit('docks');
    await part('guest-dockedl5');
    await screen.speak('fr');
    expect(detail()).toContain('dockedl5');
    await screen.press(screen.all('.upper-command')[0]!);
    expect(choose).toHaveBeenCalledWith(expect.objectContaining({ id: 'dockedl5' }));
    await visit('fittings');
    await screen.press(screen.all('.upper-route')[0]!);
    expect(panel).toHaveBeenCalledWith('Hold');
    await visit('battery');
    await screen.press(screen.all('.upper-defence')[0]!);
    expect(defence).toHaveBeenCalledOnce();
  });
});

it('opens an unpictured finished vehicle and keeps loose items separate from warehouse levels', async () => {
  const carrier = flagship({
    items: { cargo_netting: 2, solar_sails: 3, junk_collector: 1, probe_cradle: 2 },
    vehicles: [
      { key: 'tank_antiair', level: 1, count: 8 }, { key: 'tank_ground', level: 2, count: 2 },
      { key: 'turret_heavy', level: 1, count: 2 }, { key: 'turret_light', level: 2, count: 4 },
      { key: 'cannon', level: 2, count: 1 }, { key: 'tank_combined', level: 3, count: 1 },
      { key: 'tank_antiair', level: 3, count: 7 },
    ],
  });
  screen = await open('en', [carrier]).start();
  await visit('stores');
  await part('item-probe_cradle');
  expect(screen.all('.upper-values .upper-line').length).toBe(0);
  expect(detail()).not.toMatch(/undefined|NaN/);
  await visit('vehicles');
  expect(screen.all('[data-thing]')).toHaveLength(7);
  expect(detail()).toContain('6 / 25');
  await part('vehicle-tank_antiair-3-1');
  expect(detail()).toContain('beyond the picture limit');
  expect(detail()).toContain('× 7');
  expect(screen.orders()).toEqual([]);
});

it.each([['en', 'Play'], ['fr', 'Animer']] as const)('explains held motion in %s and hands focus to the framing key on play', async (lang, label) => {
  setMotion('reduce');
  screen = await open(lang, [flagship()], true).start();
  await screen.wait(0);
  expect(screen.all('.upper-held').length).toBe(1);
  expect(motionSignal().matches).toBe(true);
  await screen.press(screen.find('button', label));
  expect(motionSignal().matches).toBe(false);
  expect(screen.all('.upper-held').length).toBe(0);
  expect(screen.focused()).toBe(screen.all('[data-camera="Home"]')[0]);
  await screen.press(screen.focused());
  expect(picture.key).toHaveBeenCalledWith('Home');
  expect(screen.orders()).toEqual([]);
  await screen.close();
  expect(picture.dispose).toHaveBeenCalledOnce();
});

it.each([['en', 'Awaiting stock'], ['fr', 'En attente de stock']] as const)(
  'opens a stalled work order at the tool and returns to the right workshop in %s', async (lang, state) => {
    screen = await open(lang).start();
    await visit('article');
    expect(detail()).toContain(state);
    expect(screen.all('.upper-values [role="progressbar"]')[0]?.getAttribute('aria-valuenow')).toBe('30');
    await screen.press(screen.all('.upper-ticket')[0]!);
    expect(screen.all('[data-thing="ticket-o-item"]')[0]!.getAttribute('aria-pressed')).toBe('true');
    expect(screen.all('.upper-reading [role="progressbar"]')).toHaveLength(1);
    expect(screen.focused()).toBe(screen.all('.upper-scroll')[0]);
    await screen.press(screen.all('.upper-workshop')[0]!);
    expect(screen.all('[data-deck-area="article"]')[0]!.getAttribute('aria-pressed')).toBe('true');
    await visit('hulls');
    expect(detail()).toContain('Trident');
    expect(detail()).toContain('Cargo S');
    await screen.press(screen.all('.upper-ticket')[0]!);
    expect(detail()).toContain('Cargo S');
    expect(screen.orders()).toEqual([]);
  });

it.each([['en', 'Radiation', 'cold'], ['fr', 'Rayonnements', 'froid']] as const)(
  'reads the engine and a protection being fitted in %s', async (lang, protection, grade) => {
    screen = await open(lang, [flagship({}, { morphingShield: 'radio', morphCompletesAt: new Date(Date.now() + 8_000).toISOString() })]).start();
    await visit('drive');
    expect(screen.all('.upper-line b')[0]?.textContent).toBe(grade);
    await visit('armor');
    expect(detail()).toContain(' · ' + protection);
  });

it.each([['en', 'L3', 'Article types', 'Anti-ship'], ['fr', 'N3', 'Types d’articles', 'Antivaisseau']] as const)(
  'identifies the fixed pad, workbenches, battery and stocked kinds in %s', async (lang, level, types, battery) => {
    screen = await open(lang).start();
    await visit('stores');
    expect(detail()).toContain(types);
    expect(detail()).toContain('2 / 2');
    await part('item-cargo_netting');
    expect(detail()).toContain('× 104');
    for (const id of ['article', 'vehicles', 'hulls', 'probes'] as const) {
      await visit(id);
      expect(screen.all('.upper-values')[0]!.textContent, id).toContain(level);
    }
    await visit('battery');
    expect(detail()).toContain(battery);
    expect(detail()).toContain('45');
    expect(detail()).toContain('18');
  });

it('reveals both keys of a pick on a short screen without taking keyboard focus', async () => {
  const { start, deck } = open('fr', fullFleet(), true);
  screen = await start();
  await screen.wait(0);
  const focus = screen.focused();
  const pick = (id: string) => act(async () => {
    picture.choose(register(deck).filter(inPicture).find((p) => p.id === id)!);
  });
  const strip = screen.all('.upper-bank')[0]!;
  const battery = screen.all('[data-deck-area="battery"]')[0]!;
  const bridge = screen.all('[data-deck-area="bridge"]')[0]!;
  const rect = strip.getBoundingClientRect();
  vi.spyOn(strip, 'getBoundingClientRect').mockReturnValue({ ...rect, left: 5, right: 785 });
  vi.spyOn(battery, 'getBoundingClientRect').mockImplementation(() => ({
    ...rect, left: 1002 - strip.scrollLeft, right: 1074 - strip.scrollLeft,
  }));
  await pick('gun-0');
  expect(strip.scrollLeft).toBe(289);
  const keys = screen.all('.upper-slots')[0]!;
  const last = screen.all('[data-thing="gun-3"]')[0]!;
  vi.spyOn(keys, 'getBoundingClientRect').mockReturnValue({ ...rect, top: 90, bottom: 143 });
  vi.spyOn(last, 'getBoundingClientRect').mockReturnValue({ ...rect, top: 138, bottom: 182 });
  await pick('gun-3');
  expect(keys.scrollTop).toBe(39);
  expect(strip.scrollLeft).toBe(289);
  vi.spyOn(bridge, 'getBoundingClientRect').mockReturnValue({ ...rect, left: -284, right: -212 });
  await pick('bridge');
  expect(strip.scrollLeft).toBe(0);
  // Tabbing through the strip scrolls it. Leaving it shows the pressed key again.
  const leave = (to: unknown) => act(async () => {
    battery.dispatchEvent({ type: 'focusout', target: battery, bubbles: true, defaultPrevented: false, relatedTarget: to } as never);
  });
  strip.scrollLeft = 289;
  await leave(bridge);
  expect(strip.scrollLeft).toBe(289);
  await leave(null);
  expect(strip.scrollLeft).toBe(0);
  expect(screen.focused()).toBe(focus);
  expect(screen.orders()).toEqual([]);
});

it.each([['en', 'Suspend'], ['fr', 'Suspendre']] as const)(
  'opens the account of the selected order alone, with its own controls, in %s', async (lang, word) => {
    const account = (id: string, name: string): WorkReading => ({
      id, kind: 'item', state: 'waiting', doneMs: 6000, totalMs: 24000, subject: { store: 'ship', name },
      asOf: new Date().toISOString(), price: { ore: 4 }, taken: { ore: 1 }, prepaid: false, waitingFor: ['ore'],
      perDay: { ore: 1 }, stop: null, endsAt: null, returns: { ore: 0.5 },
    });
    const ark = {
      ...flagship({ orders: [{ ...order('item', 'starved'), id: 'one' }, { ...order('item', 'queued'), id: 'two' }] }),
      aboard: { works: [account('one', 'cargo_netting'), account('two', 'electrolysis_vat')],
        cargo: { queue: [], stock: {}, kept: {}, base: {}, dayMs: 86400000 } },
    } as ShipView;
    screen = await open(lang, [ark]).start();
    await visit('orders');
    await part('ticket-two');
    expect(screen.all('.order-account')).toHaveLength(1);
    const toggle = screen.all('[data-testid=work-toggle]')[0]!;
    expect(toggle.getAttribute('aria-label')).toContain(word);
    await screen.press(toggle);
    expect(screen.orders().map(({ path }) => path)).toEqual(['/ships/Sillage/works/two/suspend']);
  });
