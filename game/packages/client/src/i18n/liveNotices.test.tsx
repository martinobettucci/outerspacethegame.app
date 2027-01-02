/** @verifies docs/BACKLOG.md#O1-113 | docs/DESIGN_SYSTEM_APP.md §14.200 */
/** @verifies docs/BACKLOG.md#O1-79 | docs/AUDIO_PLAN.md §12.8 */
/** @verifies docs/BACKLOG.md#O6-72 | docs/DESIGN_SYSTEM_APP.md §14.109 */
/** @verifies docs/BACKLOG.md#O6-71 | docs/DESIGN_SYSTEM_APP.md §5 */
/** @verifies docs/BACKLOG.md#O1-52 | docs/BACKLOG.md#O1-62 | docs/DESIGN_SYSTEM_APP.md §14.109 | docs/DAT.md §14.93, §14.90 | docs/BACKLOG.md#O2-38 */
/** @verifies docs/BACKLOG.md#O1-60 | docs/DESIGN_SYSTEM_APP.md §14.94 */
/** @verifies docs/BACKLOG.md#O1-51 | docs/DAT.md §14.76 | docs/DESIGN_SYSTEM_APP.md §14.85 | docs/MANUAL_PLAN.md §5 */
/** @verifies docs/BACKLOG.md#O1-49 | docs/DESIGN_SYSTEM_APP.md §14.85 | docs/DAT.md §14.65 | docs/MANUAL_PLAN.md §10.32 */
/**
 * One notice stays on each screen while the bridge changes language. The sentence must change at
 * the same place, with no new request, no new delay and no focus jump.
 */
import { technologyName } from './technologyLabels';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useState } from 'react';
import { ALL_RESOURCE_IDS, blueprint, habitatManifest, refusalDetail, refusals, type ExchangeBoard, type Notice } from '@atg/shared';
import type { PlanetDetail } from '../api';
import type { View } from '../state';
import { ShipOrders } from '../exchange/AutoOrders';
import { ExchangeDeck } from '../exchange/ExchangeDeck';
import { MarketScreen } from '../screens/MarketScreen';
import { LoginScreen } from '../screens/LoginScreen';
import { CrewBoard } from '../components/CrewBoard';
import { TechTree } from '../components/TechTree';
import { PatrolEditor, type PatrolValue } from '../programmes/PatrolEditor';
import { YardDesk } from '../engineering/OrbitalInstruments';
import { Atmosphere } from '../engineering/Atmosphere';
import { ExpeditionDesk } from '../watch/ExpeditionDesk';
import { askCouncil } from '../diplomacy/councilDecision';
import { DecisionDialog } from '../diplomacy/Pieces';
import { CommsScreen } from '../screens/CommsScreen';
import { FlightDesk } from '../programmes/FlightDesk';
import { ConvoyDesk } from '../programmes/ConvoyDesk';
import { ConditionRack, type GateCheck } from '../programmes/ConditionRack';
import { useDefenseOrders } from '../combat/useDefense';
import { useOrders } from '../diplomacy/orders';
import { useCustody } from '../custody/useCustody';
import { useRegistry } from '../registry/useRegistry';
import { withStore } from '../testkit/fixtures';
import { mountScreen, type Found, type LiveScreen, type Request, type Service } from '../testkit/liveScreen';
import { pressCheck } from '../testkit/pressCheck';
import { hull } from '../testkit/fixtures';
import { podList } from '../testkit/pods';
import { world } from '../stockUses/world.fixture';

const bridge = vi.hoisted(() => ({ view: { kind: 'market' } as unknown }));
const crew = vi.hoisted(() => ({
  timeScale: 1,
  player: { id: 'pilot-1', displayName: 'Loutre', politics: 'industrialist' },
  planets: [{ id: 'home', name: 'Aube' }],
}));
const still = vi.hoisted(() => async () => {});
vi.mock('../state.tsx', () => ({
  useAppState: () => ({ me: crew, view: bridge.view as View, setView: () => {}, refreshMe: still }),
}));
const quiet = vi.hoisted(() => ({
  manager: {
    playEffect: () => {}, playSelection: () => {}, hail: vi.fn(),
    listener: { field: () => {}, clear: () => {}, register: () => {} },
  },
}));
vi.mock('../audio/useAudio.tsx', () => ({ useAudio: () => quiet }));
vi.mock('../scenes/three/WakeSky', () => ({ WakeSky: () => null }));

let screen: LiveScreen;
beforeEach(() => {
  bridge.view = { kind: 'market' };
});
afterEach(() => screen?.close());

const words = (e: Found) => e.textContent.replace(/[\u00a0\u202f]/g, ' ').trim();

/** Switch to French, then back, and compare what the captain and the service see. */
async function follow(place: () => Found, english: string, french: string) {
  const before = place();
  const focus = screen.focused();
  const requests = screen.requests.length;
  expect(words(before)).toBe(english);
  await screen.speak('fr');
  expect(words(place())).toBe(french);
  expect(place()).toBe(before);
  expect(screen.focused()).toBe(focus);
  expect(screen.requests).toHaveLength(requests);
  await screen.speak('en');
  expect(words(place())).toBe(english);
  expect(place()).toBe(before);
  expect(screen.requests).toHaveLength(requests);
}

const terms = { dailyLimitT: 0, absoluteLimitT: 0, whitelist: [], available: true, dailyT: 0, lifetimeT: 0 };
const board = {
  serverTime: '2026-01-01T00:00:00Z',
  ports: [{ id: 'home', name: 'Aube', own: true, ships: [] }],
  selected: {
    bodyId: 'home', canTrade: true, publicWarehouse: true, hospitality: null, canBrowse: true, dailyMultiplier: 1,
    warehouses: [], stock: { ore: 100, carbon: 100 }, assets: [], listings: [],
    markets: [{
      id: 'market-1', name: 'Trade Center', level: 1,
      slots: [{ ...terms, mode: 'fixed', index: 0, give: 'ore', get: 'carbon', rate: 2, stockT: 50, nextPriceAt: '2025-01-01T00:00:00Z' }],
    }],
  },
  contacts: [], proposals: [], history: [], claims: [], positions: [],
} as unknown as ExchangeBoard;

describe('market', () => {
  const deck: Service = (r) => {
    if (r.path.startsWith('/exchange')) return r.method === 'GET' ? { body: board } : { body: { ok: true } };
    return r.method === 'GET' ? undefined : { body: { ok: true } };
  };
  it('repeats the confirmation of new terms', async () => {
    screen = await mountScreen(<ExchangeDeck page="trading" onPage={() => {}} />, deck);
    await screen.press(screen.find('button', 'Terms'));
    await screen.submit(screen.all('.ex-dialog form').at(-1)!);
    await screen.submit(screen.all('.ex-dialog form').at(-1)!);
    expect(screen.orders()).toHaveLength(1);
    await follow(() => screen.all('.ex-status span')[0]!, 'Market terms updated.', 'Conditions du marché mises à jour.');
    expect(screen.orders()).toHaveLength(1);
  });

  it('rewrites why a lot cannot be listed', async () => {
    const bondedCrew = refusals.notices.characterStillAccountBound;
    const lot = {
      id: 'hold-1', kind: 'ship', key: 'cargo_s', name: 'Tern', bond: 0, relistAt: null, public: true,
      blocked: bondedCrew.en, blockedDetail: refusalDetail(bondedCrew),
      hull: { hullCategory: 'cargo', hullSize: 's', engineType: 'cold', upgrades: {}, accessories: [], probeLevel: 1 },
    };
    const own = { ...board, selected: { ...board.selected, assets: [lot] } };
    screen = await mountScreen(<ExchangeDeck page="auctions" onPage={() => {}} />, () => ({ body: own }));
    await screen.press(screen.find('button', 'Sell an asset'));
    await follow(() => screen.all('.ex-caution')[0]!, bondedCrew.en, bondedCrew.fr);
    expect(screen.orders()).toHaveLength(0);
  });

  it('passes the confirmation of automatic orders to the chart without a finished sentence', async () => {
    const heard: unknown[] = [];
    const ship = hull({ autoTrade: [{ resource: 'ore', belowT: 1, buyT: 1 }] });
    screen = await mountScreen(
      <ShipOrders ship={ship} reload={still} feedback={(notice) => heard.push(notice)} />,
      () => ({ body: { ok: true } }),
    );
    await screen.press(screen.all('.ex-armed')[0]!);
    await screen.press(screen.all('.ex-dialog button').find((b) => /remove/i.test(b.getAttribute('aria-label') ?? b.textContent))!);
    await screen.submit(screen.all('.ex-dialog form').at(-1)!);
    await screen.submit(screen.all('.ex-dialog form').at(-1)!);
    expect(heard).toHaveLength(1);
    expect(typeof heard[0]).toBe('object');
  });
});

describe('recruitment', () => {
  const pods =
    (answer: { status?: number; body: unknown }): Service =>
    (r: Request) => {
      if (r.method !== 'GET') return answer;
      return desk(12)(r);
    };
  /** The readings of the recruitment desk, ore at this price. */
  const desk = (price: number): Service => (r) => {
    if (r.path === '/npcs') return { body: { npcs: [] } };
    if (r.path === '/pods/prices') return { body: podList({ prices: { ore: price } }) };
    if (r.path === '/planets/home') return { body: world({ planet: { id: 'home', serverNowMs: Date.now(),
      stock: { ore: { amount: 100_000, ratePerDay: 0 } } } }) };
    return undefined;
  };
  const place = () => screen.all('.ops-notice span')[0]!;
  beforeEach(() => {
    bridge.view = { kind: 'market', tab: 'recruit' };
  });
  it('repeats an opened pod and its price', async () => {
    const npc = { id: 'n1', people: 'human', role: 'pilot', rarity: 'common', statRolls: {}, accountBoundUntil: '2026-02-01T00:00:00Z' };
    screen = await mountScreen(<MarketScreen />, pods({ body: { npc, paid: { tons: 1234.5, resource: 'ore' } } }));
    await screen.press(screen.all('.recruit-open')[0]!);
    const reveal = () => words(screen.all('.pod-reveal')[0]!);
    expect(reveal()).toContain('1,234.5');
    await follow(() => screen.all('[role="status"]')[0]!, 'Pod opened — a recruit steps out.', 'La capsule s’ouvre. Une recrue en sort.');
    await screen.speak('fr');
    expect(reveal()).toContain('1 234,5');
  });
  it('repeats a refusal', async () => {
    screen = await mountScreen(<MarketScreen />, pods({ status: 409, body: { error: 'insufficient_resources' } }));
    await screen.press(screen.all('.recruit-open')[0]!);
    await follow(
      place,
      'Recruitment refused — Insufficient resources. Check available stock.',
      'Recrutement refusé — Ressources insuffisantes. Vérifiez le stock disponible.',
    );
  });
  it('sends the price read and follows a price that rose', async () => {
    let price = 12;
    const rose = refusals.notices.podPriceRose(15.5, 'ore');
    const body = { error: 'not_available', message: rose.en, detail: { ...refusalDetail(rose), en: rose.en } };
    screen = await mountScreen(<MarketScreen />, (r) => {
      if (r.method !== 'GET') { price = 15.5; return { status: 409, body }; }
      return desk(price)(r);
    });
    const button = () => screen.all('.recruit-open')[0]!;
    expect(words(button())).toBe('Open a pod · 12 T of ore');
    await screen.press(button());
    expect(screen.orders()[0]!.body).toEqual({ planetId: 'home', resource: 'ore', expected: { maxT: 12 } });
    expect(words(button())).toBe('Open a pod · 15.5 T of ore');
    await follow(
      place,
      'Recruitment refused — The pod price rose to 15.5 T of ore. Check the new price, then open the pod again.',
      'Recrutement refusé — ' + rose.fr.replace(/\u00a0/g, ' '),
    );
  });
  it('repeats a refusal with its name and quantities', async () => {
    const short = refusals.notices.missingStock('steel_h', 0, 5);
    const body = { error: 'insufficient_resources', message: short.en, detail: { ...refusalDetail(short), en: short.en } };
    screen = await mountScreen(<MarketScreen />, pods({ status: 409, body }));
    await screen.press(screen.all('.recruit-open')[0]!);
    await follow(
      place,
      'Recruitment refused — Not enough heavy steel in stock (0/5 T).',
      'Recrutement refusé — ' + short.fr.replace(/\u00a0/g, ' '),
    );
    expect(screen.orders()).toHaveLength(1);
  });
});

it('sign-in: repeats a refusal and keeps what was typed', async () => {
  screen = await mountScreen(<LoginScreen />, (r) =>
    r.method === 'GET' ? undefined : { status: 401, body: { error: 'bad_credentials' } });
  await screen.type(screen.all('input')[0]!, 'loutre@example.test');
  await screen.submit(screen.find('form'));
  await follow(
    () => screen.find('alert'),
    'Unknown e-mail or wrong password.',
    'Adresse inconnue ou mot de passe incorrect.',
  );
  expect(screen.all('input')[0]!.value).toBe('loutre@example.test');
});

describe('crew board', () => {
  const person = { id: 'abcdef-1', people: 'human', role: 'pilot', rarity: 'common', statRolls: {}, boundHostType: null,
    boundHostId: null, accountBoundUntil: null };
  const ship = hull({ status: 'docked', dockedBodyId: 'home', crewCount: 0,
    crewPeople: { human: 0, forged: 0, vess: 0 } });
  const open = async (service: Service, changes = {}) => {
    screen = await mountScreen(
      <CrewBoard ship={{ ...ship, ...changes }} fleet={[]} refresh={() => {}} />,
      (r) => (r.method === 'GET' ? { body: { npcs: [person] } } : service(r)),
    );
    await screen.press(screen.all('.crew-trigger')[0]!);
  };
  const assign = async () => {
    await screen.press(screen.all('button.crew-ticket')[0]!);
    await screen.press(screen.all('.crew-send')[0]!);
  };
  const place = () => screen.all('.crew-response')[0]!;
  it('repeats an assignment', async () => {
    await open(() => ({ body: { ok: true } }));
    await assign();
    // The person selected in the manifest answers (docs/AUDIO_PLAN.md §12.8).
    expect(quiet.manager.hail).toHaveBeenCalledWith(person);
    await follow(place, 'pilot #ABCDEF is aboard Brave Loutre.', 'Pilote nº ABCDEF à bord de Brave Loutre.');
    expect(screen.orders()).toHaveLength(1);
  });
  it('repeats the reason that blocks a relief', async () => {
    await open(() => undefined, { installingItem: 'cargo_net' });
    await follow(() => screen.all('.crew-issue')[0]!, 'Wait for the refit to finish.', 'Attendez la fin des travaux à bord.');
  });
});

it('research: repeats an accepted unlock and a refusal', async () => {
  const world = withStore({
    id: 'home', name: 'Aube', stock: { ore: { amount: 1e6 }, carbon: { amount: 1e6 }, steel_l: { amount: 1e6 } }, buildings: [], hibernation: null, deposits: [], tiles: 0,
    civil: { projects: {}, cycle: null },
    tech: { available: ['mine'], unlocked: [], maskAllowed: ['mine'], researchCostFactor: 0, maxLevel: {} },
    climate: 'temperate',
  } as unknown as PlanetDetail);
  let answer: () => Promise<void> = async () => {};
  const unlock = vi.fn(() => answer());
  screen = await mountScreen((lang) => <TechTree planet={world} lang={lang} onUnlock={unlock} onClose={() => {}} />);
  const place = () => screen.all('.tech-dossier__commit p[role="status"]')[0]!;
  const order = async () => {
    await screen.press(screen.all('.tech-dossier__unlock')[0]!);
    await screen.press(screen.all('.unlock-confirm')[0]!);
  };
  const refused = () => screen.all('.unlock-answer p')[0]!;
  await order();
  await follow(place, 'Mine unlock command accepted.', 'Ordre de déblocage accepté · Mine.');
  answer = async () => {
    throw Object.assign(new Error(), { status: 409, error: 'insufficient_resources', message: '' });
  };
  await order();
  await follow(
    refused,
    'Insufficient resources. Check available stock.',
    'Ressources insuffisantes. Vérifiez le stock disponible.',
  );
  expect(unlock).toHaveBeenCalledTimes(2);
  // The connection failed after the order left. Nobody may read that as a refusal.
  answer = () => Promise.reject({ status: 0, error: 'unavailable', message: '', language: 'en' });
  await screen.press(screen.all('.unlock-confirm')[0]!);
  await follow(
    refused,
    'Order unconfirmed. Check the latest balance, positions or receipts before sending it again.',
    'Ordre non confirmé. Vérifiez le solde, les positions ou les reçus avant de le renvoyer.',
  );
});

it.each([
  ['colony_program', 'Programme colonial'],
  ['unit_turret_light', 'Tourelle légère'],
] as const)('research: names %s in French', async (node, name) => {
  const world = {
    id: 'home', name: 'Aube', stock: Object.fromEntries(ALL_RESOURCE_IDS.map((k) => [k, { amount: 1e6 }])),
    buildings: [], hibernation: null, deposits: [], tiles: 0, civil: { projects: {}, cycle: null },
    tech: { available: [node], unlocked: ['mine', 'workshop', 'spaceport'], maskAllowed: [node], researchCostFactor: 0, maxLevel: {} },
  } as unknown as PlanetDetail;
  screen = await mountScreen((lang) => <TechTree planet={world} lang={lang} onUnlock={async () => {}} onClose={() => {}} />);
  const tile = screen.all('button').find((b) => (b.getAttribute('aria-label') ?? b.textContent).toLowerCase().includes(technologyName('en', node).toLowerCase()));
  if (tile) await screen.press(tile);
  await screen.press(screen.all('.tech-dossier__unlock')[0]!);
  await screen.press(screen.all('.unlock-confirm')[0]!);
  await screen.speak('fr');
  expect(words(screen.all('.tech-dossier__commit p[role="status"]')[0]!)).toBe(`Ordre de déblocage accepté · ${name}.`);
});

it('research: marks the tiers with the letter of the language', async () => {
  const world = {
    id: 'home', name: 'Aube', stock: {}, buildings: [], hibernation: null, deposits: [], tiles: 0,
    civil: { projects: {}, cycle: null }, climate: 'temperate',
    tech: { available: ['mine'], unlocked: [], maskAllowed: ['mine'], researchCostFactor: 0, maxLevel: {} },
  } as unknown as PlanetDetail;
  screen = await mountScreen((lang) => <TechTree planet={world} lang={lang} onUnlock={async () => {}} onClose={() => {}} />);
  const marks = () => screen.all('.tech-tree-tier span').map((plate) => plate.textContent);
  expect(marks()).toEqual(['T0', 'T1', 'T2', 'T3', 'T4', 'T5']);
  await screen.speak('fr');
  expect(marks()).toEqual(['N0', 'N1', 'N2', 'N3', 'N4', 'N5']);
  expect(words(screen.all('.tech-tree-overlay')[0] ?? screen.all('section')[0]!)).not.toMatch(/\bT[0-5]\b/);
});

describe('orders that need a confirmation', () => {
  const guest = { id: 'ping-1', fromId: 'p2', fromName: 'Iron Will', kind: 'planet', bodyName: 'Ryne', createdAt: '2026-01-01T00:00:00Z' };
  const comms = { incoming: [guest], outgoing: [], channels: [], allowance: { pings: 0, maxPings: 3, shares: 0, maxShares: 3 } };
  it('diplomacy: words an open confirmation in the active language', async () => {
    bridge.view = { kind: 'comms', tab: 'signals' };
    screen = await mountScreen(<CommsScreen />, (r) => (r.method === 'GET' ? { body: comms } : { body: { ok: true } }));
    await screen.press(screen.all('button').find((b) => /^Dismiss hail/.test(b.getAttribute('aria-label') ?? ''))!);
    const dialog = () => screen.all('dialog')[0]!;
    expect(words(dialog())).toContain('Iron Will can send another hail later. No channel opens today.');
    await screen.speak('fr');
    expect(words(screen.all('dialog h2')[0]!)).toBe('Laisser l’appel sans réponse ?');
    expect(words(dialog())).toContain('Iron Will pourra envoyer un autre appel plus tard.');
    expect(words(dialog())).not.toMatch(/hail|later|channel/);
    expect(screen.orders()).toHaveLength(0);
    await screen.submit(screen.all('dialog form')[0]!);
    expect(screen.orders()).toHaveLength(1);
    expect(words(screen.all('.dip-notice span')[0]!)).toBe('Appel laissé sans réponse.');
  });
});

it('diplomacy: keeps the confirmation tick and the focus in the other language', async () => {
  const finish = vi.fn();
  const decision = { ask: askCouncil('declareWar', 'Kestrel'), tick: true, danger: true, finish };
  screen = await mountScreen(<DecisionDialog decision={decision} />);
  const field = screen.all('dialog input')[0]!;
  const key = screen.all('dialog button[type=submit]')[0]!;
  expect(key.disabled).toBe(true);
  for (const closed of [false, true, false]) {
    await pressCheck(screen, field);
    expect(key.disabled).toBe(closed);
  }
  const focus = screen.focused();
  await screen.speak('fr');
  expect(words(screen.all('dialog h2')[0]!)).toBe('Déclarer la guerre à Kestrel ?');
  expect(screen.all('dialog input')[0]).toBe(field);
  expect(screen.focused()).toBe(focus);
  expect(finish).not.toHaveBeenCalled();
  await screen.submit(screen.all('dialog form')[0]!);
  expect(finish).toHaveBeenCalledTimes(1);
  expect(finish).toHaveBeenCalledWith(true);
});

describe('civil engineering', () => {
  const world = (changes: object = {}) => ({
    id: 'home', name: 'Aube', size: 'm', quality: 'D', climate: 'temperate', stock: {}, buildings: [], popCap: 100, colony: { stored: 0 },
    civil: { projects: {}, cycle: null, completedAt: null, artificial: false, stage: 0 },
    pyramid: { children: 0, actives: 0, seniors: 0 },
    tech: { available: [], unlocked: [], maskAllowed: [], researchCostFactor: 0, maxLevel: {} }, ...changes,
  }) as unknown as PlanetDetail;
  it('repeats why the climate cannot change', async () => {
    const site = { id: 'b1', key: 'terraformer', status: 'active' } as never;
    screen = await mountScreen(<Atmosphere world={world()} site={site} scale={1} refresh={still} locate={() => {}} />);
    await follow(() => screen.find('status'), 'Research this technology first', 'Recherchez d’abord cette technologie');
  });
  const yard = (changes: object, cabins: Notice | null = null, readyAt: string | null = null) =>
    world({
      buildings: [{ id: 'b1', key: 'stargate_yard', status: 'active' }],
      orbital: {
        hull: { ...blueprint('artificial_planet_yard', 1), id: 'h', startedAt: readyAt && '2025-12-01T00:00:00Z', readyAt },
        course: null,
        cabins: { issue: cabins?.en ?? null, detail: cabins && refusalDetail(cabins) },
      },
      tech: { available: [], unlocked: [], maskAllowed: ['artificial_planet_yard'], researchCostFactor: 0, maxLevel: {} },
      ...changes,
    });
  const past = '2025-12-02T00:00:00Z';
  // The service sends the key of this survey line beside its English sentence.
  const crew = { pyramid: { children: 0, actives: 0, seniors: 0 } };
  const empty = habitatManifest(crew.pyramid, {}, 'temperate').refusal!;
  it.each([
    ['no active yard', yard({ buildings: [] }), 'Waiting for an active yard.', 'En attente d’un chantier actif.'],
    ['no council permit', yard({ tech: { maskAllowed: [], unlocked: [] } }),
      'An Industrialist council must authorize the yard.', 'Un conseil Industrialiste doit autoriser le chantier.'],
    ['unpaid', yard({}), 'Only colonizers stored here count. Make more at the spaceport.',
      'Seuls les colonisateurs stockés ici comptent. Produisez-en d’autres au spatioport.'],
    ['assembly', yard({}, null, '2099-01-01T00:00:00Z'), 'The hull will stay here until you commission it.',
      'La coque restera ici jusqu’à sa mise en service.'],
    ['cabins', yard(crew, empty, past),
      empty.en, empty.fr],
  ])('repeats what the habitat yard waits for: %s', async (_case, planet, english, french) => {
    expect(french).not.toBe(english);
    screen = await mountScreen(<YardDesk world={planet} site="b1" open={() => {}} deliver={() => {}} />);
    await follow(() => screen.all('.orbital-works > p')[0]!, english, french);
  });
});

it('fleet desk: repeats a refusal without sending the order again', async () => {
  bridge.view = { kind: 'fleet' };
  const ship = hull({ hullCategory: 'combat', status: 'hovering', hoverBodyId: 'home' });
  const place = () => screen.all('.wing-feedback')[0]!;
  screen = await mountScreen((lang) => (
    <ExpeditionDesk lang={lang} ships={[ship]} ready retry={() => {}} error={false} />
  ), (r) => {
    if (r.path === '/fleets') return { body: { wings: [], missions: [], battles: [], contacts: [], records: [] } };
    if (r.method === 'GET') return { body: { bodies: [{ id: 'far', name: 'Ryne', bodyType: 'planet', x: 12, y: 10 }] } };
    return { status: 409, body: { error: 'insufficient_resources' } };
  });
  const target = screen.all('select').at(-1)!;
  await screen.type(target, 'far');
  await screen.press(screen.find('button', /^Review/));
  await follow(place, 'Insufficient resources. Check available stock.', 'Ressources insuffisantes. Vérifiez le stock disponible.');
  expect(screen.orders()).toHaveLength(1);
});

describe('programmes', () => {
  it('flight desk: repeats a stopped programme and keeps the first delay', async () => {
    const sites = ['a', 'b'].map((id, i) => ({ id, name: id === 'a' ? 'Éridan' : 'Borée', bodyType: 'planet', x: 10 + i, y: 10 }));
    const record = {
      id: 'order-1', shipId: 'patrol-ship', wake: 3, phase: 'wait', progress: { index: 0, arrived: false }, completed: 0,
      anchor: 0, slot: 0, due: null, blocked: null, lastAction: null, lastAt: null,
      signature: {
        kind: 'patrol', period: 1, engage: 'hold', checks: [], start: { x: 10, y: 10 },
        points: sites.map(({ id, name, x, y }) => ({ id, name, x, y })),
      },
    };
    const ship = hull({ id: 'patrol-ship', hullCategory: 'combat', name: 'Heron' });
    function Bench() {
      const [rows, set] = useState<unknown[]>([record]);
      const book = { rows, ready: true, fault: false, read: still, amend: () => set([]) };
      return (
        <FlightDesk ship={ship} fleet={[ship]} bodies={sites as never} gates={[]} book={book as never} viewer="pilot-1"
          close={() => {}} refresh={still} />
      );
    }
    screen = await mountScreen(<Bench />, () => ({ body: { programme: null } }));
    await screen.press(screen.find('button', /^Stop/));
    // The strip asks once more before the order leaves.
    await screen.press(screen.find('button', /^Confirm stop/));
    const place = () => screen.all('.fd-flash')[0]!;
    await screen.wait(4000);
    await follow(place, 'Programme stopped. Paid flights continue.', 'Ordre arrêté. Les vols payés continuent.');
    expect(screen.orders()).toHaveLength(1);
    await screen.wait(400);
    expect(screen.all('.fd-flash')).toHaveLength(0);
  });
  it('flight desk: rewrites the reason that holds a programme, with its quantities', async () => {
    const short = refusals.manifest.stock('ore', 9, 1.5, 9);
    const sites = ['a', 'b'].map((id, i) => ({ id, name: id === 'a' ? 'Éridan' : 'Borée', bodyType: 'planet', x: 10 + i, y: 10 }));
    const record = {
      id: 'order-1', shipId: 'patrol-ship', wake: 3, phase: 'wait', progress: { index: 0, arrived: false }, completed: 0,
      anchor: 0, slot: 0, due: null, blocked: short.en, blockedDetail: refusalDetail(short), lastAction: null, lastAt: null,
      signature: {
        kind: 'patrol', period: 1, engage: 'hold', checks: [], start: { x: 10, y: 10 },
        points: sites.map(({ id, name, x, y }) => ({ id, name, x, y })),
      },
    };
    const ship = hull({ id: 'patrol-ship', hullCategory: 'combat', name: 'Heron' });
    const book = { rows: [record], ready: true, fault: false, read: still, amend: () => {} };
    screen = await mountScreen(
      <FlightDesk ship={ship} fleet={[ship]} bodies={sites as never} gates={[]} book={book as never} viewer="pilot-1"
        close={() => {}} refresh={still} />,
    );
    const place = () => screen.all('p, small, span').filter((e) => /plus 9 T to keep|supplémentaires à conserver/.test(words(e))).at(-1)!;
    await follow(place, short.en, short.fr.replace(/\u00a0/g, ' '));
    expect(words(place())).toContain('1.5 T');
  });
  const ports = [
    { id: 'a', name: 'Éridan', x: 0, y: 0 },
    { id: 'b', name: 'Borée', x: 3, y: 4 },
    { id: 'c', name: 'Cassini', x: 3, y: 0 },
  ];
  it('repeats a change of the patrol loop', async () => {
    function Bench({ lang }: { lang: 'en' | 'fr' }) {
      const [value, set] = useState<PatrolValue>({ points: ['a', 'b', 'c'], period: 30, engage: 'retaliate' });
      return <PatrolEditor lang={lang} ports={ports} value={value} onValue={set} />;
    }
    screen = await mountScreen((lang) => <Bench lang={lang} />);
    const keys = screen.all('.ptl-keys')[0]!.querySelectorAll('button');
    await screen.press(keys[1]!);
    await follow(
      () => screen.all('p.ptl-sr[role="status"]').at(-1)!,
      'Éridan is now stop 2 of 3.',
      'Éridan est maintenant l’escale 2 sur 3.',
    );
  });
  it('repeats a waypoint added to a convoy', async () => {
    screen = await mountScreen((lang) => (
      <ConvoyDesk language={lang} ship={{ id: 'ship', name: 'Asterion', x: 0, y: 0 }} ports={ports} leaders={[]} cargo={[]}
        busy={false} onReview={() => {}} onCancel={() => {}} />
    ));
    await screen.type(screen.all('select')[0]!, 'a');
    await screen.press(screen.find('button', /^Add/));
    await follow(() => screen.all('[role="status"]').find((e) => /Éridan/.test(e.textContent))!, 'Éridan added as point 1.', 'Éridan : ajouté en position 1.');
  });
  it('repeats a condition with the amount in the new format', async () => {
    function Bench({ lang }: { lang: 'en' | 'fr' }) {
      const [checks, set] = useState<readonly GateCheck[]>([
        { kind: 'price', resource: 'iron', side: 'sell', limit: 12.5 },
      ]);
      return <ConditionRack language={lang} resources={[{ id: 'iron', name: 'Iron' }]} value={checks} update={set} />;
    }
    screen = await mountScreen((lang) => <Bench lang={lang} />);
    await screen.press(screen.find('button', /^Remove/));
    await follow(() => screen.all('[role="status"]').find((e) => /12[.,]5/.test(e.textContent))!, 'Removed: Iron, selling price at least 12.5.', 'Retirée : Iron, prix de vente au moins 12,5.');
  });
});

describe('shared order desks', () => {
  function Defence() {
    const { send, notice } = useDefenseOrders();
    return <><button onClick={() => void send({ action: 'install', shipId: 's', key: 'k' } as never)}>Send</button><p>{notice?.message}</p></>;
  }
  function Council() {
    const { run, notice } = useOrders();
    return <><button onClick={() => void run(async () => {
      throw Object.assign(new Error(), { status: 409, error: 'insufficient_resources', message: '' });
    }, null)}>Send</button><p>{notice?.text}</p></>;
  }
  it('defence: repeats a confirmation without a new delay', async () => {
    screen = await mountScreen(<Defence />, () => ({ body: { ok: true } }));
    await screen.press(screen.find('button'));
    const place = () => screen.all('p')[0]!;
    const english = words(place());
    expect(english).not.toBe('');
    await screen.wait(4000);
    await screen.speak('fr');
    expect(words(place())).not.toBe('');
    expect(words(place())).not.toBe(english);
    expect(screen.orders()).toHaveLength(1);
    await screen.wait(1900);
    expect(words(place())).not.toBe('');
    await screen.wait(200);
    expect(words(place())).toBe('');
  });
  it('council: repeats a refusal', async () => {
    screen = await mountScreen(<Council />);
    await screen.press(screen.find('button'));
    await follow(() => screen.all('p')[0]!, 'Insufficient resources. Check available stock.',
      'Ressources insuffisantes. Vérifiez le stock disponible.');
  });
  it('registry and custody: a new language does not read the service again', async () => {
    function Registry({ lang }: { lang: 'en' | 'fr' }) {
      const room = useRegistry('pilot-1', lang);
      const vault = useCustody(crew as never, 'home', null, lang);
      return <><p>{room.error}</p><p>{vault.error}</p></>;
    }
    screen = await mountScreen((lang) => <Registry lang={lang} />, () => ({ status: 409, body: { error: 'insufficient_resources' } }));
    await follow(() => screen.all('p')[0]!, 'Insufficient resources. Check available stock.',
      'Ressources insuffisantes. Vérifiez le stock disponible.');
    await follow(() => screen.all('p')[1]!, 'Reading unavailable. Refresh the registry.',
      'Relevé indisponible. Actualisez le registre.');
  });
});
