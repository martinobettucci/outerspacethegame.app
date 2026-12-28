/** @spec docs/BACKLOG.md#O2-55 | docs/GAME_BOOK.md §4 | docs/DESIGN_GUIDE.md §9.2 | docs/DAT.md §14.177 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.178 | docs/MANUAL_PLAN.md §10.155 */
/** @spec docs/BACKLOG.md#O1-102 | docs/GAME_BOOK.md §4 | docs/DAT.md §14.92 | docs/DESIGN_SYSTEM.md §1.5 | docs/DESIGN_SYSTEM_APP.md §14.97 | docs/MANUAL_PLAN.md §10.79 */
/** @verifies docs/BACKLOG.md#O1-102 | docs/GAME_BOOK.md §4 | docs/DAT.md §14.92 | docs/DESIGN_SYSTEM.md §1.5 | docs/DESIGN_SYSTEM_APP.md §14.97 | docs/MANUAL_PLAN.md §10.79 */
/** @verifies docs/BACKLOG.md#O1-79 | docs/AUDIO_PLAN.md §12.8 */
/** @verifies docs/BACKLOG.md#O2-38 | docs/DESIGN_GUIDE.md §4.2/§8.8 | docs/DESIGN_SYSTEM_APP.md §14.106 | docs/MANUAL_PLAN.md §10.90 */
/** @verifies docs/BACKLOG.md#O2-27 | docs/FLIGHT.md §22 | docs/DESIGN_SYSTEM_APP.md §14.85 | docs/MANUAL_PLAN.md §10.9 */
/** @verifies docs/BACKLOG.md#O1-49 | docs/DESIGN_SYSTEM_APP.md §14.85 | docs/DAT.md §14.65 | docs/MANUAL_PLAN.md §10.32 */
/** @verifies docs/BACKLOG.md#O2-55 | docs/GAME_BOOK.md §4 | docs/DESIGN_GUIDE.md §9.2 | docs/DAT.md §14.177 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.178 | docs/MANUAL_PLAN.md §10.155 */
import type { ShipContact, TransponderBeacon } from '@atg/shared';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import * as THREE from 'three';
import { mountScreen, type LiveScreen, type Request } from '../testkit/liveScreen';
import { hull, pilot, sun } from '../testkit/fixtures';
import { CombatScreen } from '../combat/CombatScreen';
import { GalaxyMap } from './GalaxyMap';
import type { View } from '../state';

const bridge = vi.hoisted(() => ({ view: { kind: 'galaxy', shipId: '11111111-1111-4111-8111-111111111111' } as unknown, setView: () => {} }));
const chart = vi.hoisted(() => ({ open: () => ({}) as unknown }));
vi.mock('../state.tsx', () => ({
  useAppState: () => ({ me: pilot, view: bridge.view as View, setView: bridge.setView, refreshMe: async () => {} }),
}));
vi.mock('./three/orrery', () => ({ createChart: () => chart.open() }));
const quiet = vi.hoisted(() => ({
  manager: { playEffect: () => {}, playSelection: () => {}, listener: { field: () => {}, clear: () => {}, register: () => {} } },
}));
vi.mock('../audio/useAudio.tsx', () => ({ useAudio: () => quiet }));

let screen: LiveScreen;
beforeEach(() => {
  bridge.view = { kind: 'galaxy', shipId: '11111111-1111-4111-8111-111111111111' };
  bridge.setView = () => {};
  const still = () => {};
  chart.open = () => ({
    scene: new THREE.Scene(), rig: { view: {}, set: still, focus: still, width: 900, height: 600, project: (x: number, y: number) => ({ x, y }) }, populate: still, transit: still, nova: still,
    scoop: still, invalidate: still, select: still, focus: still, key: still, zoom: still, dispose: still,
  });
});
afterEach(() => screen?.close());

/** Masses keep a no-break space before their unit. */
const plain = (text: string) => text.replace(/(\d) (?=k?g|T)/g, '$1\u00a0');
const line = () => screen.all('.galaxy-notice').map((e) => e.textContent).join('|');
const service =
  (ships: unknown[], orders: (r: Request) => { status?: number; body: unknown } | undefined, bodies = [sun()]) =>
  (r: Request) => {
    if (r.method !== 'GET') return orders(r);
    if (r.path === '/galaxy') return { body: { bodies, junkFields: [], derelicts: [], stargates: [], starfall: [] } };
    if (r.path === '/fleet') return { body: { ships } };
    return undefined;
  };

it('repeats a confirmation in the new language without a new order, a new delay or a focus jump', async () => {
  const ship = hull({ harvestRig: true });
  screen = await mountScreen((lang) => <GalaxyMap lang={lang} />, service([ship], () => ({ body: { ok: true } })));
  const start = screen.all('.flux-panel button')[0]!;
  await screen.press(start);
  expect(line()).toBe('Rig deployed — drinking starlight.');
  const place = screen.all('.galaxy-notice')[0];
  const focus = screen.focused();
  await screen.wait(6000);

  await screen.speak('fr');
  expect(line()).toBe('Module déployé. Collecte de lumière stellaire.');
  expect(screen.all('.galaxy-notice')[0]).toBe(place);
  expect(screen.focused()).toBe(focus);
  expect(screen.orders()).toHaveLength(1);
  // The first delay of 8.5 s still runs from the moment of the order.
  await screen.wait(2400);
  expect(line()).toBe('Module déployé. Collecte de lumière stellaire.');
  await screen.wait(200);
  expect(line()).toBe('');
});

it('keeps a refusal and shows its reason in both languages', async () => {
  const ship = hull({ harvestRig: true });
  screen = await mountScreen(
    (lang) => <GalaxyMap lang={lang} />,
    service([ship], () => ({ status: 409, body: { error: 'insufficient_resources' } })),
  );
  await screen.press(screen.all('.flux-panel button')[0]!);
  expect(line()).toBe('Harvest refused · Insufficient resources. Check available stock.');
  await screen.speak('fr');
  expect(line()).toBe('Récolte refusée · Ressources insuffisantes. Vérifiez le stock disponible.');
  await screen.speak('en');
  expect(line()).toBe('Harvest refused · Insufficient resources. Check available stock.');
});

it('formats the amounts of a loaded ration again', async () => {
  const world = sun({ id: 'home', name: 'Aube', bodyType: 'planet', owned: true, ownerId: 'pilot-1', x: 10 });
  const ship = hull({ status: 'docked', dockedBodyId: 'home' });
  screen = await mountScreen(
    (lang) => <GalaxyMap lang={lang} />,
    service([ship], () => ({ body: { loaded: { food_1: 0.1125, food_2: 0, food_3: 0, water: 0.0005, oxygen: 1, cells: 0.0035 } } }), [world]),
  );
  await screen.press(screen.find('button', /^Provision/));
  expect(line()).toBe(plain('Loaded · Staple rations 112.5 kg · Water 500 g · Oxygen 1 T · Fuel cells 3.5 kg'));
  await screen.speak('fr');
  expect(line()).toBe(plain('Chargé · Rations de base 112,5 kg · Eau 500 g · Oxygène 1 T · Piles à combustible 3,5 kg'));
  expect(screen.orders()).toHaveLength(1);
});

it('explains in the new language why the collector must wait', async () => {
  const ship = hull({ harvestRig: true, transfer: { id: 'line' } as never });
  screen = await mountScreen((lang) => <GalaxyMap lang={lang} />, service([ship], () => undefined));
  const button = screen.all('.flux-panel button')[0]!;
  expect(button.textContent.trim()).toBe('Disconnect the fuel line first');
  await screen.speak('fr');
  expect(button.textContent.trim()).toBe('Débranchez d’abord la conduite de carburant');
});

it('repeats the withdrawal of a claim in the new language and sends the exact order once', async () => {
  const claimsAt = '2026-03-25T02:03:04.000Z';
  const ship = hull({ claimRig: true, accessories: ['claim_rig'] as never, claimingTargetId: 'wreck-1', claimsAt });
  screen = await mountScreen((lang) => <GalaxyMap lang={lang} />, service([ship], () => ({ body: { ok: true } })));
  await screen.press(screen.find('button', /^Cancel claim$/));
  expect(line()).toBe('Claim cancelled.');
  await screen.speak('fr');
  expect(line()).toBe('Récupération annulée.');
  expect(screen.orders()).toHaveLength(1);
  expect(screen.orders()[0]).toMatchObject({ path: `/ships/${ship.id}/claim/cancel`, body: { targetId: 'wreck-1', claimsAt } });
});

it('keeps the reason of a refused withdrawal in both languages', async () => {
  const ship = hull({ claimingTargetId: 'wreck-1', claimsAt: '2026-03-25T02:03:04.000Z' });
  screen = await mountScreen((lang) => <GalaxyMap lang={lang} />, service([ship], () => ({ status: 409, body: { error: 'not_available' } })));
  await screen.press(screen.find('button', /^Cancel claim$/));
  expect(line()).toBe('This order is not available. Check the current conditions.');
  await screen.speak('fr');
  expect(line()).toBe('Cet ordre est indisponible. Vérifiez les conditions actuelles.');
});

it('does not take a language switch for a new fleet reading that ends a signed claim', async () => {
  const wreck = { id: '22222222-2222-4222-8222-222222222222', name: 'Drift', hullCategory: 'cargo', hullSize: 's', x: 10, y: 10 };
  const ship = hull({ claimRig: true, accessories: ['claim_rig'] as never });
  const answer = service([ship], () => ({ body: { claimsAt: new Date(Date.now() + 100).toISOString() } }));
  let online = true;
  screen = await mountScreen((lang) => <GalaxyMap lang={lang} />, (r) => {
    if (r.path === '/galaxy' && r.method === 'GET')
      return { body: { bodies: [sun()], junkFields: [], derelicts: [wreck], stargates: [], starfall: [] } };
    if (r.path === '/fleet' && !online) return { status: 503, body: { error: 'unavailable' } };
    return answer(r);
  });
  await screen.press(screen.all('button').find((b) => /claim/i.test(b.textContent))!);
  const signed = line();
  expect(signed).toMatch(/^Claim under way/);
  // The deadline passes while no fleet reading arrives. Nothing is known yet.
  online = false;
  await screen.wait(200);
  await screen.speak('fr');
  expect(line()).toMatch(/^Récupération en cours/);
});

it('keeps the selected contact through a poll, then explains the loss once in either language', async () => {
  bridge.view = { kind: 'galaxy' };
  const contact = sun({ name: 'Ryne', starFieldPc: null });
  const bodies = [contact];
  screen = await mountScreen((lang) => <GalaxyMap lang={lang} />, service([], () => undefined, bodies));
  await screen.type(screen.all('select')[0]!, 'body:' + contact.id);
  const card = screen.all('.galaxy-panel--body')[0];
  expect(card?.textContent).toContain('Ryne');
  bodies.push(sun({ id: 'sun-2' }));
  await screen.wait(5100);
  expect(screen.all('.galaxy-panel--body')[0]).toBe(card);
  expect(line()).toBe('');
  bodies.shift();
  await screen.wait(5100);
  expect(screen.all('.galaxy-panel--body')).toHaveLength(0);
  expect(line()).toBe('Ryne · No instrument can see this contact now.');
  await screen.speak('fr');
  expect(line()).toBe('Ryne · Aucun instrument ne voit plus ce contact.');
  bodies.push(contact);
  await screen.wait(9000);
  expect(line()).toBe('');
  expect(screen.all('.galaxy-panel--body')).toHaveLength(0);
});

it('changes the open card as a probe passes a world still in telescope range', async () => {
  bridge.view = { kind: 'galaxy' };
  const planet = sun({ bodyType: 'planet', id: 'planet', name: 'Ryne', starFieldPc: null, x: 10 });
  const scout = (x: number) => hull({ hullCategory: 'probe', hullSize: null, status: 'transit', probeLevel: 1, x });
  let ships = [scout(100)];
  let tier = 1;
  const chart = service([], () => undefined, [planet]);
  screen = await mountScreen((lang) => <GalaxyMap lang={lang} />, (r) => {
    if (r.path === '/fleet') return { body: { ships } };
    if (r.path === '/bodies/planet/intel') return { body: { intel: { ...planet, tier, tiles: 12, tilesUsed: 0 } } };
    return chart(r);
  });
  await screen.type(screen.all('select')[0]!, 'body:planet');
  const card = screen.all('.galaxy-panel--body')[0]!;
  expect(card.textContent).toContain('Intel L1');
  ships = [scout(10)];
  tier = 4;
  await screen.wait(5100);
  expect(screen.all('.gx-reading')[0]?.textContent).toBe('Deep sight');
  ships = [scout(-80)];
  tier = 1;
  await screen.wait(5100);
  expect(screen.all('.galaxy-panel--body')[0]).toBe(card);
  expect(card.textContent).toContain('Intel L1');
  expect(screen.all('.gx-reading')[0]?.textContent).toBe('Intel L1');
  expect(line()).toBe('');
});

const foreign: ShipContact = {
  id: 'foreign', name: 'Swan', ownerName: 'Ada', x: 310, y: 180, category: 'cargo', size: 's',
  status: 'transit', tier: 0, protected: false,
};
async function liveRadar(sky: { contacts: ShipContact[]; beacons?: TransponderBeacon[]; refused?: boolean }) {
  bridge.view = { kind: 'galaxy' };
  const nav = vi.fn();
  bridge.setView = nav;
  const background = service([], () => undefined);
  screen = await mountScreen(lang => <GalaxyMap lang={lang} />, r => {
    if (r.path !== '/galaxy') return background(r);
    return sky.refused ? { status: 403, body: { error: 'session_changed' } } :
      { body: { bodies: [sun()], junkFields: [], derelicts: [], stargates: [], starfall: [], ...sky } };
  });
  return nav;
}

it('downgrades an open ship in place, drops the lost key, restores focus and never reopens a stale reading', async () => {
  const sky: { contacts: ShipContact[] } = { contacts: [{
    ...foreign, tier: 2, heading: { x: 1, y: 0 }, destination: { x: 515, y: 280 },
  }] };
  const nav = await liveRadar(sky);
  const index = screen.all('select')[0]!;
  await screen.type(index, 'radar:foreign');
  const card = screen.all('.radar-card')[0]!;
  expect(card.textContent).toContain('Destination');
  expect(screen.all('.radar-mark')).toHaveLength(1);
  sky.contacts = [{ ...foreign, x: 335 }];
  await screen.wait(5100);
  expect(screen.all('.radar-card')[0]).toBe(card);
  expect(card.textContent).not.toContain('Destination');
  expect(card.textContent).toContain('335');
  await screen.speak('fr');
  await screen.press(screen.find('button', /Ouvrir dans Défense/));
  expect(nav).toHaveBeenLastCalledWith({ kind: 'combat', tab: 'contacts', contactId: 'foreign' });
  sky.contacts = [];
  await screen.wait(5100);
  expect(screen.all('.radar-card,.radar-mark')).toHaveLength(0);
  expect(screen.all('option').some(o => o.textContent.includes('Swan'))).toBe(false);
  expect(screen.focused()).toBe(index);
  expect(line()).toContain('Contact hors de vue');
  sky.contacts = [foreign];
  await screen.wait(5100);
  expect(screen.all('.radar-card')).toHaveLength(0);
  expect(screen.all('.radar-mark')).toHaveLength(1);
});

it('keeps a single keyboard option and a single mark when a friend broadcasts and clears both on refusal', async () => {
  const sky = { contacts: [foreign], refused: false, beacons: [{ ...foreign, link: 'friend' as const }] };
  await liveRadar(sky);
  await screen.type(screen.all('select')[0]!, 'beacon:foreign');
  expect(screen.all('option').filter(o => o.textContent.includes('Swan'))).toHaveLength(1);
  expect(screen.all('.radar-mark')).toHaveLength(0);
  expect(screen.all('.beacon-mark')).toHaveLength(1);
  await screen.press(screen.find('button', /Radar reading/));
  expect(screen.all('.radar-card')[0]?.textContent).toContain('Ada');
  expect(screen.all('.beacon-card')).toHaveLength(0);
  sky.refused = true;
  await screen.wait(5100);
  expect(screen.all('.beacon-mark,.radar-card,.radar-mark')).toHaveLength(0);
  expect(screen.all('option').some(o => o.textContent.includes('Swan'))).toBe(false);
});

it('opens the requested visitor in Defense and returns to a dated point without inventing a live contact', async () => {
  const crossing = Date.parse('2026-12-28T10:11:12Z') + 0.25;
  const radar = { crossing, instrument: 'Moon', name: 'Swan', captain: 'Ada', count: 1, x: 216, y: 180 };
  const entry = { id: '90', incident: 'pass', eventAt: crossing, kind: 'contact', radar, hits: [],
    title: 'Radar entry · Swan · Ada', detail: 'Moon · 216 · 180 pc',
    french: { title: 'Entrée dans le radar · Swan · Ada', detail: 'Moon · 216 · 180 pc' } };
  const contacts = [{ ...foreign, name: 'Aster', id: 'first' }, foreign];
  const board = { nowMs: crossing + 200, timeScale: 1, shieldUntil: 0, shieldVoided: false, primary: null,
    receivedToday: 0, militaryAuthority: false, ships: [], contacts, worlds: [], targets: [], operations: [],
    dumping: [], harvesting: [] };
  bridge.view = { kind: 'combat', tab: 'contacts', contactId: foreign.id };
  bridge.setView = (next?: View) => { bridge.view = next; };
  const create = chart.open, focus = vi.fn();
  chart.open = () => ({ ...(create() as object), focus });
  const background = service([], () => undefined);
  screen = await mountScreen(lang =>
    (bridge.view as View).kind === 'combat' ? <CombatScreen /> : <GalaxyMap lang={lang} />, r => {
      if (r.path === '/combat') return { body: board };
      if (r.path === '/combat/reports') return { body: [entry] };
      if (r.path === '/combat/ground') return { body: { operations: [] } };
      return background(r);
    });
  const subject = screen.all('.def-subject')[0];
  expect(subject?.textContent).toContain('Swan');
  expect(screen.focused()).toBe(subject);
  await screen.press(screen.find('button', /^Reports/));
  await screen.speak('fr');
  expect(screen.all('.def-choice')[0]?.textContent).toContain('Entrée dans le radar · Swan · Ada');
  expect(screen.all('.def-choice')[0]?.textContent).toContain('Moon');
  await screen.press(screen.find('button', /Voir le point d’entrée sur la carte/));
  expect(bridge.view).toEqual({ kind: 'galaxy', radarPoint: radar });
  await screen.speak('en');
  expect(focus).toHaveBeenCalledWith(radar);
  expect(line()).toContain('Swan');
  expect(line()).toContain('216');
  expect(screen.all('.radar-mark,.radar-card')).toHaveLength(0);
  expect(bridge.view).toEqual({ kind: 'galaxy' });
  expect(screen.orders()).toHaveLength(0);
});
