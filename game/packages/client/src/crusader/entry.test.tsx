/** @spec docs/BACKLOG.md#O1-70 | docs/GAME_BOOK.md §14 | docs/DAT.md §14.167 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.168 | docs/MANUAL_PLAN.md §10.147 */
/** @verifies docs/BACKLOG.md#O1-70 | docs/GAME_BOOK.md §14 | docs/DAT.md §14.167 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.168 | docs/MANUAL_PLAN.md §10.147 */
import { createContext, useContext, useState } from 'react';
import { afterEach, expect, it, vi } from 'vitest';
import * as T from 'three';
import type { View } from '../state';
import { GalaxyMap } from '../scenes/GalaxyMap';
import { FleetScreen } from '../screens/FleetScreen';
import { mountScreen, type LiveScreen, type Request } from '../testkit/liveScreen';
import { pilot, hull, sun } from '../testkit/fixtures';
import { combat, flagship, order } from '../testkit/crusader';

const audio = vi.hoisted(() => ({ manager: { playEffect() {}, playSelection() {},
  listener: { field() {}, clear() {}, register() {} } } }));
const turns = vi.hoisted(() => ({ created: vi.fn(), restore: vi.fn(), dispose: vi.fn() }));
const route = createContext<{ view: View; setView: (v: View) => void } | null>(null);
const refreshMe = async () => {};
vi.mock('../state.tsx', () => ({
  useAppState: () => ({ me: pilot, refreshMe, ...useContext(route) }),
}));
vi.mock('../audio/useAudio.tsx', () => ({ useAudio: () => audio }));
vi.mock('../scenes/three/renderer', () => ({ createRenderer() { throw Error('no graphics context'); } }));
vi.mock('../scenes/three/VesselStage', () => ({ hullPortrait: () => '', VesselStage: () => null }));
vi.mock('../scenes/three/orrery', () => ({
  createChart() {
    turns.created();
    return { scene: new T.Scene(), rig: { view: { yaw: 79 }, set: turns.restore, focus() {} },
      populate() {}, transit() {}, nova() {}, scoop() {}, invalidate() {}, select() {},
      focus() {}, key() {}, zoom() {}, dispose: turns.dispose };
  },
}));

function Desk({ start, lang }: { start: View; lang: 'en' | 'fr' }) {
  const [view, setView] = useState<View>(start);
  return <route.Provider value={{ view, setView }}>
    {view.kind === 'galaxy' && view.fleet ? <FleetScreen lang={lang} /> : <GalaxyMap lang={lang} />}
  </route.Provider>;
}

let screen: LiveScreen;
afterEach(async () => { await screen?.close(); vi.clearAllMocks(); });
const carrier = hull({ ...flagship(), id: hull().id, survival: hull().survival });
const service = (ships = [carrier]) => ({ path }: Request) => {
  if (path === '/fleet') return { body: { ships: [...ships] } };
  if (path === '/galaxy') return { body: { bodies: [sun()], junkFields: [], derelicts: [], stargates: [], starfall: [] } };
  if (path === '/combat') return { body: combat({ id: carrier.id }) };
};
const press = (selector: string) => screen.press(screen.all(selector)[0]!);

it('returns from Fleet and the helm to the initiating key and restores the chart bearing', async () => {
  const start: View = { kind: 'galaxy', fleet: true, shipId: carrier.id };
  screen = await mountScreen((lang) => <Desk start={start} lang={lang} />, service());
  await press('.atg-fleet-details .upper-key');
  expect(screen.all('.upper-decks').length).toBe(1);
  expect(turns.created).not.toHaveBeenCalled();
  expect(screen.all('.helm').length).toBe(0);
  await press('.upper-back');
  expect(screen.focused()).toBe(screen.all('.atg-fleet-details .upper-key')[0]);
  await screen.press(screen.find('button', /Command ship/));
  expect(turns.created).toHaveBeenCalledTimes(1);
  const helm = screen.all('.helm')[0];
  await press('.helm .upper-key');
  expect(turns.dispose).toHaveBeenCalledTimes(1);
  await screen.speak('fr');
  expect(screen.all('.upper-head')[0]!.textContent).toContain('Ponts supérieurs');
  await press('.upper-back');
  expect(turns.restore).toHaveBeenCalledWith({ yaw: 79 });
  expect(screen.all('.helm')[0]).toBe(helm);
  expect(screen.focused()).toBe(screen.all('.helm .upper-key')[0]);
  expect(screen.orders()).toEqual([]);
});

it('can read the decks and get back to Fleet even if the sky is unavailable', async () => {
  const start: View = { kind: 'galaxy', fleet: true, shipId: carrier.id };
  screen = await mountScreen((lang) => <Desk start={start} lang={lang} />,
    (r) => r.path === '/galaxy' ? { status: 503, body: {} } : service()(r));
  await press('.upper-key');
  expect(screen.all('.upper-decks').length).toBe(1);
  await press('.upper-back');
  expect(screen.all('.atg-fleet-details .upper-key').length).toBe(1);
});

it('removes the deck, the private panels and the entry on loss, then reports the matching receipt', async () => {
  const start: View = { kind: 'galaxy', shipId: carrier.id, deck: 'fleet' };
  const ships = [carrier];
  screen = await mountScreen((lang) => <Desk start={start} lang={lang} />, (r) =>
    r.path === '/combat/reports' ? { body: [{ hits: [{ replay: {
      targetLost: true, to: { kind: 'ship', ownId: carrier.id },
    } }] }] } : service(ships)(r));
  expect(screen.all('.upper-decks').length).toBe(1);
  ships.splice(0, 1);
  await screen.wait(5100);
  expect(screen.all('.upper-decks').length).toBe(0);
  expect(screen.all('.upper-key').length).toBe(0);
  expect(screen.all('.helm').length).toBe(0);
  expect(screen.all('.galaxy-notice')[0]!.textContent).toContain('destroyed');
  expect(screen.orders()).toEqual([]);
});

it('offers a return key during a failed initial private read without opening any private instruments', async () => {
  const start: View = { kind: 'galaxy', shipId: carrier.id, deck: 'fleet' };
  let online = false;
  screen = await mountScreen((lang) => <Desk start={start} lang={lang} />, (r) =>
    r.path === '/fleet' && !online ? { status: 503, body: {} } : service()(r));
  expect(screen.all('.upper-decks').length).toBe(0);
  expect(screen.requests.some((r) => r.path === '/combat')).toBe(false);
  online = true;
  await screen.press(screen.find('button', 'Leave the decks'));
  expect(screen.all('.atg-fleet-details .upper-key').length).toBe(1);
});

it.each([401, 403])('clears private instruments immediately on a refused fleet reading (%i)', async (status) => {
  const start: View = { kind: 'galaxy', shipId: carrier.id, deck: 'fleet' };
  let authorized = true;
  screen = await mountScreen((lang) => <Desk start={start} lang={lang} />, (r) =>
    r.path === '/fleet' && !authorized ? { status, body: {} } : service()(r));
  expect(screen.all('.upper-decks').length).toBe(1);
  authorized = false;
  await screen.wait(5100);
  expect(screen.all('.upper-decks').length).toBe(0);
  expect(screen.all('.helm').length).toBe(0);
  const n = screen.requests.filter((r) => r.path === '/combat').length;
  await screen.wait(6000);
  expect(screen.requests.filter((r) => r.path === '/combat').length).toBe(n);
});

it('warns during a late fleet reading and keeps the selected place until the answer arrives', async () => {
  const start: View = { kind: 'galaxy', shipId: carrier.id, deck: 'fleet' };
  let online = true;
  screen = await mountScreen((lang) => <Desk start={start} lang={lang} />, (r) =>
    r.path === '/fleet' && !online ? { status: 503, body: {} } : service()(r));
  await press('[data-deck-area="quarters"]');
  online = false;
  await screen.wait(5100);
  expect(screen.all('.upper-reading')[0]!.textContent).toContain('last fleet reading');
  await screen.speak('fr');
  expect(screen.all('.upper-reading')[0]!.textContent).toContain('Dernier relevé');
  online = true;
  await screen.wait(5100);
  expect(screen.all('.upper-reading')[0]!.textContent).not.toContain('Dernier relevé');
  expect(screen.all('.upper-reading')[0]!.getAttribute('data-area')).toBe('quarters');
  expect(screen.orders()).toEqual([]);
});

it('closes an unsigned review and gives the reason for loss even without a chart', async () => {
  const start: View = { kind: 'galaxy', shipId: carrier.id, deck: 'fleet' };
  const ships = [carrier];
  screen = await mountScreen((lang) => <Desk start={start} lang={lang} />, (r) => {
    if (r.path === '/galaxy') return { status: 503, body: {} };
    if (r.path === '/combat/reports') return { body: [{ hits: [{ replay: {
      sourceLost: true, from: { kind: 'ship', ownId: carrier.id },
    } }] }] };
    return service(ships)(r);
  });
  await press('[data-deck-area="article"]');
  await screen.press(screen.find('button', 'Fabricate'));
  expect(screen.all('[data-testid="spend-review"]').length).toBe(1);
  ships.length = 0;
  await screen.wait(5100);
  expect(screen.all('[data-testid="spend-review"]').length).toBe(0);
  expect(screen.all('.upper-decks').length).toBe(0);
  expect(screen.find('alert', /destroyed/).textContent).toContain('destroyed');
  await screen.speak('fr');
  expect(screen.find('alert', /détruit/).textContent).toContain('détruit');
  expect(screen.orders()).toEqual([]);
});

it('withdraws the names in the sky during an unanswered survey and keeps the owner reading', async () => {
  const start: View = { kind: 'galaxy', shipId: carrier.id, deck: 'fleet' };
  let online = true;
  screen = await mountScreen((lang) => <Desk start={start} lang={lang} />, (r) =>
    r.path === '/galaxy' && !online ? { status: 503, body: {} } : service()(r));
  const bridge = () => screen.all('.upper-reading')[0]!.textContent;
  expect(bridge()).toContain('Ryne Alpha');
  online = false;
  await screen.wait(5100);
  expect(bridge()).not.toContain('Ryne Alpha');
  online = true;
  await screen.wait(5100);
  expect(bridge()).toContain('Ryne Alpha');
});

it.each([['en', 'Fabricate'], ['fr', 'Fabriquer']] as const)(
  'takes a single order through review, receipt, machining, completion and preserves a draft in %s', async (lang, make) => {
    const start: View = { kind: 'galaxy', shipId: carrier.id, deck: 'fleet' };
    const ships = [{ ...carrier, crusader: { ...carrier.crusader!, stock: { steel_l: 30 } } }];
    const work = { ...order('item', 'running'), stepsDone: 0 };
    const update = (complete = false) => {
      const current = ships[0]!;
      ships[0] = { ...current, crusader: { ...current.crusader,
        orders: complete ? [] : [{ ...work }], items: complete ? { cargo_netting: 1 } : {} } };
    };
    screen = await mountScreen((current) => <Desk start={start} lang={current} />, (r) => {
      if (r.path === '/ships/' + carrier.id + '/fabricate') {
        update();
        return { body: { orderId: work.id } };
      }
      return service(ships)(r);
    }, lang);
    await press('[data-deck-area="hulls"]');
    await screen.type(screen.all('.mobile-port input')[0]!, 'My next ship');
    await press('[data-deck-area="article"]');
    await screen.press(screen.find('button', make));
    expect(screen.orders()).toEqual([]);
    await press('.unlock-confirm');
    expect(screen.all('.upper-reading p[role="status"]').length).toBe(1);
    const paid = () => screen.all('.upper-reading [role="progressbar"]')[0]?.getAttribute('aria-valuenow');
    expect(paid()).toBe('0');
    await press('.upper-ticket');
    work.stepsDone = 2;
    update();
    await screen.wait(5100);
    expect(paid()).toBe('10');
    expect(screen.all('[data-thing="ticket-o-item"]')[0]!.getAttribute('aria-pressed')).toBe('true');
    update(true);
    await screen.wait(5100);
    expect(paid()).toBeUndefined();
    expect(screen.all('.upper-reading')[0]!.getAttribute('data-area')).toBe('orders');
    await press('[data-deck-area="stores"]');
    expect(screen.all('[data-thing="item-cargo_netting"]')).toHaveLength(1);
    await press('[data-deck-area="hulls"]');
    expect(screen.all('.mobile-port input')[0]!.value).toBe('My next ship');
    expect(screen.orders()).toEqual([expect.objectContaining({
      method: 'POST', path: '/ships/' + carrier.id + '/fabricate', body: { itemKey: 'cargo_netting' },
    })]);
  });

it('opens an available helm family from each deck and puts keyboard focus on its controls', async () => {
  const start: View = { kind: 'galaxy', shipId: carrier.id, deck: 'fleet' };
  const expected = {
    bridge: 'Flight', quarters: 'Systems', stores: 'Hold', docks: 'Systems', escorts: 'Systems',
    orders: 'Systems', article: 'Systems', vehicles: 'Hold', probes: 'Systems', hulls: 'Systems',
    fittings: 'Hold', drive: 'Flight', armor: 'Systems', battery: 'Systems',
  };
  screen = await mountScreen((lang) => <Desk start={start} lang={lang} />, service());
  for (const [area, tab] of Object.entries(expected)) {
    await press('[data-deck-area="' + area + '"]');
    await press('.upper-route');
    expect(screen.all('.upper-decks')).toHaveLength(0);
    const target = screen.all('.helm [data-bank="' + tab + '"]')[0]!;
    expect(target.hasAttribute('hidden'), area).toBe(false);
    expect(screen.focused() === target, area).toBe(true);
    // Keep the entry inside the scrolling body so that it cannot hide orders on short screens.
    await press('.helm-scroll .upper-key');
  }
  expect(screen.orders()).toEqual([]);
});

it('opens a docked guest in its own helm, including the translated issued name', async () => {
  const start: View = { kind: 'galaxy', shipId: carrier.id, deck: 'fleet' };
  const guest = hull({ id: '22222222-2222-4222-8222-222222222222', followShipId: carrier.id, hullCategory: 'cargo', hullSize: 's',
    status: 'docked', name: 'First hauler', issuedName: 'hauler' });
  const host = { ...carrier, crusader: { ...carrier.crusader!, docks: { s: 1, m: 0, l: 0 } } };
  screen = await mountScreen((lang) => <Desk start={start} lang={lang} />, service([host, guest]), 'fr');
  await press('[data-deck-area="docks"]');
  await press('[data-thing="guest-' + guest.id + '"]');
  expect(screen.all('.upper-reading h3')[0]!.textContent).toContain('Premier cargo');
  await press('.upper-command');
  expect(screen.all('.helm')[0]?.getAttribute('aria-label')).toBe('Premier cargo');
  expect(screen.all('.upper-key')).toHaveLength(0);
  expect(screen.focused()?.getAttribute('data-bank')).toBe('Berth');
  expect(screen.orders()).toEqual([]);
});
