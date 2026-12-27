/** @spec docs/BACKLOG.md#O1-102 | docs/GAME_BOOK.md §4 | docs/DAT.md §14.92 | docs/DESIGN_SYSTEM.md §1.5 | docs/DESIGN_SYSTEM_APP.md §14.97 | docs/MANUAL_PLAN.md §10.79 */
/** @verifies docs/BACKLOG.md#O1-102 | docs/GAME_BOOK.md §4 | docs/DAT.md §14.92 | docs/DESIGN_SYSTEM.md §1.5 | docs/DESIGN_SYSTEM_APP.md §14.97 | docs/MANUAL_PLAN.md §10.79 */
/** @verifies docs/BACKLOG.md#O1-79 | docs/AUDIO_PLAN.md §12.8 */
/** @verifies docs/BACKLOG.md#O2-38 | docs/DESIGN_GUIDE.md §4.2/§8.8 | docs/DESIGN_SYSTEM_APP.md §14.106 | docs/MANUAL_PLAN.md §10.90 */
/** @verifies docs/BACKLOG.md#O2-27 | docs/FLIGHT.md §22 | docs/DESIGN_SYSTEM_APP.md §14.85 | docs/MANUAL_PLAN.md §10.9 */
/** @verifies docs/BACKLOG.md#O1-49 | docs/DESIGN_SYSTEM_APP.md §14.85 | docs/DAT.md §14.65 | docs/MANUAL_PLAN.md §10.32 */
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import * as THREE from 'three';
import { mountScreen, type LiveScreen, type Request } from '../testkit/liveScreen';
import { hull, pilot, sun } from '../testkit/fixtures';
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
    scene: new THREE.Scene(), rig: { view: {}, set: still, focus: still }, populate: still, transit: still, nova: still,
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
