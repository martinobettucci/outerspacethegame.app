/** @spec docs/BACKLOG.md#O1-113 | docs/DESIGN_SYSTEM_APP.md §14.200 */
/** @verifies docs/BACKLOG.md#O1-113 | docs/DESIGN_SYSTEM_APP.md §14.200 | docs/DAT.md §14.195 */
/** The recruitment desk on the screen, with a server that answers. */
/** @verifies docs/BACKLOG.md#O1-115 | docs/DESIGN_SYSTEM_APP.md §14.204 | docs/MANUAL_PLAN.md §10.182 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { refusals, refusalDetail } from '@atg/shared';
import { DurationProvider } from '../hooks/durations';
import type { View } from '../state';
import { world } from '../stockUses/world.fixture';
import { mountScreen, type Found, type LiveScreen, type Request } from '../testkit/liveScreen';
import { podList, type PodChanges } from '../testkit/pods';
import { RecruitDesk } from './RecruitDesk';

const bridge = vi.hoisted(() => ({ view: { kind: 'market', tab: 'recruit' } as unknown }));
const me = vi.hoisted(() => ({ timeScale: 60,
  planets: [{ id: 'home', name: 'Aube' }, { id: 'far', name: 'Sel' }] as { id: string; name: string; sealed?: boolean }[] }));
vi.mock('../state.tsx', () => ({
  useAppState: () => ({ me, view: bridge.view as View, setView: () => {}, refreshMe: async () => {} }),
}));
const quiet = vi.hoisted(() => ({ manager: { playEffect: () => {}, playSelection: () => {}, hail: () => {},
  listener: { field: () => {}, clear: () => {}, register: () => {} } } }));
vi.mock('../audio/useAudio.tsx', () => ({ useAudio: () => quiet }));

const PRICES = { sulfur: 5, water: 10, ore: 78 };
let screen: LiveScreen;
/** What the server holds: a test changes it between two readings. */
let served: PodChanges;
let held: Record<string, Record<string, number>>;
let order: (request: Request) => { status?: number; body: unknown };

const npc = { id: 'abcdef-1', people: 'human', role: 'pilot', rarity: 'rare', gender: 'she', face: 1, statRolls: {},
  accountBoundUntil: '2026-03-01T00:00:00Z' };

beforeEach(() => {
  bridge.view = { kind: 'market', tab: 'recruit' };
  served = { prices: PRICES };
  held = { home: { sulfur: 16.04, water: 3, ore: 100 }, far: { water: 40 } };
  order = () => ({ body: { npc, paid: { resource: 'sulfur', tons: 5 } } });
});
afterEach(() => screen?.close());

const open = async (lang: 'en' | 'fr' = 'en') => {
  screen = await mountScreen(<DurationProvider value={me.timeScale}><RecruitDesk /></DurationProvider>, (r) => {
    if (r.method !== 'GET') return order(r);
    if (r.path === '/npcs/pods/prices' || r.path === '/pods/prices') return { body: podList(served) };
    if (r.path === '/npcs') return { body: { npcs: [] } };
    const id = /^\/planets\/(\w+)$/.exec(r.path)?.[1];
    if (!id) return undefined;
    return { body: world({ planet: { id, serverNowMs: Date.now(),
      stock: Object.fromEntries(Object.entries(held[id]!).map(([good, amount]) => [good, { amount, ratePerDay: 0 }])) } }) };
  }, lang);
  await screen.wait(0);
};

const words = (e: Found) => e.textContent.replace(/[\u00a0\u202f]/g, ' ').replace(/\s+/g, ' ').trim();
const key = () => screen.all('.recruit-open')[0]!;
const tiles = () => screen.all('.pod-tile').map((tile) => tile.getAttribute('data-good'));
const radios = () => screen.all('input[type="radio"]');
const field = (radio: Found) => radio as unknown as { checked: boolean; value: string };
const radio = (good: string) => radios().find((one) => field(one).value === good)!;
const chosen = () => radios().map(field).find((one) => one.checked)?.value;
/** A press on a tile, as a browser does it: the box is ticked, then the click is told. */
const pick = async (good: string) => {
  const box = radio(good);
  Object.getOwnPropertyDescriptor(Object.getPrototypeOf(box), 'checked')!.set!.call(box, true);
  await screen.press(box);
};

describe('the board', () => {
  it('opens on the lightest payable good and says the deal', async () => {
    await open();
    expect(tiles()).toEqual(['sulfur', 'ore', 'water']);
    expect(chosen()).toBe('sulfur');
    expect(words(key())).toBe('Open a pod · 5 T of sulfur');
    expect(key().textContent).toContain('5\u00a0T');
    expect(key().disabled).toBe(false);
    expect(words(screen.all('.pod-tile')[0]!)).toBe('Sulfur5 T16 T in store');
    expect(words(screen.all('.pod-tile')[2]!)).toContain('7 T missing');
    expect(words(screen.all('.pod-fold')[0]!)).toBe('Not in store (28)');
    expect(words(screen.all('.pod-count')[0]!)).toBe('Prices change in 3 min 20 s');
  });

  it('reads its tiles in one group, with price, store and what is missing', async () => {
    await open();
    expect(screen.all('[role="radiogroup"]')).toHaveLength(1);
    expect(new Set(radios().map((radio) => radio.getAttribute('name'))).size).toBe(1);
    expect(radios()[2]!.getAttribute('aria-label')!.replace(/\u00a0/g, ' '))
      .toBe('Water, 10 T a pod, 3 T in store, 7 T missing');
  });

  it('unfolds the goods not in store', async () => {
    await open();
    await screen.press(screen.all('.pod-fold')[0]!);
    expect(tiles()).toHaveLength(31);
  });

  it('reads the new prices by itself at the count, and no tile nor choice moves', async () => {
    await open();
    await pick('ore');
    served = { prices: { sulfur: 90, water: 1, ore: 60 }, countInMs: 360_000 };
    held.home = { sulfur: 16.04, water: 30, ore: 100 };
    const readings = () => screen.requests.filter((r) => r.path === '/pods/prices').length;
    const before = readings();
    await screen.wait(201_000);
    await screen.wait(0);
    expect(readings()).toBe(before + 1);
    expect(tiles()).toEqual(['sulfur', 'ore', 'water']);
    expect(chosen()).toBe('ore');
    expect(words(key())).toBe('Open a pod · 60 T of ore');
    expect(radios()[0]!.getAttribute('aria-label')).toContain('price up');
    expect(radios()[1]!.getAttribute('aria-label')).toContain('price down');
    // The arrows stay until the next press.
    await pick('sulfur');
    expect(radios()[0]!.getAttribute('aria-label')).not.toContain('price up');
    expect(words(key())).toBe('90 T of sulfur missing'.replace('90', '74'));
  });

  it('keeps a good asked for from a stock, even one this world cannot pay', async () => {
    bridge.view = { kind: 'market', tab: 'recruit', bodyId: 'home', pay: 'water' };
    await open();
    expect(chosen()).toBe('water');
    expect(key().disabled).toBe(true);
    expect(words(key())).toBe('7 T of water missing');
  });

  it('opens the fold on a good asked for that the world does not hold', async () => {
    bridge.view = { kind: 'market', tab: 'recruit', bodyId: 'home', pay: 'gold' };
    await open();
    expect(chosen()).toBe('gold');
    expect(words(key())).toBe('40 T of gold missing');
  });

  it('keeps the good on another world only when that world can pay it', async () => {
    await open();
    const choose = screen.all('select')[0]!;
    await screen.type(choose, 'far');
    await screen.wait(0);
    expect(tiles()).toEqual(['water']);
    expect(chosen()).toBe('water');
    expect(words(key())).toBe('Open a pod · 10 T of water');
  });
});

describe('the key', () => {
  it('sends the price shown', async () => {
    await open();
    await screen.press(key());
    expect(screen.orders()[0]!.body).toEqual({ planetId: 'home', resource: 'sulfur', expected: { maxT: 5 } });
  });

  it('puts the recruit and what was paid beside it, and keeps the good', async () => {
    await open();
    expect(screen.all('.pod-odds')).toHaveLength(1);
    order = () => {
      held.home = { sulfur: 1, water: 30, ore: 100 };
      served = { prices: PRICES, left: 9, freeInMs: 86_400_000 };
      return { body: { npc, paid: { resource: 'sulfur', tons: 5 } } };
    };
    await screen.press(key());
    await screen.wait(0);
    expect(screen.all('.pod-odds')).toHaveLength(0);
    expect(words(screen.all('.pod-reveal')[0]!)).toContain('Paid 5 T of sulfur');
    // The date of sale stands once, on the card of the character below.
    expect(words(screen.all('.pod-reveal')[0]!)).not.toContain('cannot be sold');
    expect(words(screen.all('[role="status"]')[0]!)).toBe('Pod opened — a recruit steps out.');
    expect(words(screen.all('.pod-left')[0]!)).toBe('9 of 10 pods left today');
    // Sorted again after an opening: the payable first. The choice does not move.
    expect(tiles()).toEqual(['water', 'ore', 'sulfur']);
    expect(chosen()).toBe('sulfur');
    expect(words(key())).toBe('4 T of sulfur missing');
  });

  it('shows the refusal of the server and the price it read again', async () => {
    await open();
    const rose = refusals.notices.podPriceRose(6, 'sulfur');
    order = () => {
      served = { prices: { ...PRICES, sulfur: 6 } };
      return { status: 409, body: { error: 'not_available', message: rose.en, detail: { ...refusalDetail(rose), en: rose.en } } };
    };
    await screen.press(key());
    await screen.wait(0);
    expect(words(screen.all('.ops-notice')[0]!)).toContain('Recruitment refused — The pod price rose to 6 T of sulfur.');
    expect(words(key())).toBe('Open a pod · 6 T of sulfur');
  });

  it('cannot be pressed by a young account, and says how long', async () => {
    served = { prices: PRICES, youngMs: 3_600_000 };
    await open();
    expect(key().disabled).toBe(true);
    expect(words(key())).toBe('New accountPods open in 2 d 12 h in game · 1 h real time');
  });

  it('cannot be pressed when the pods of the day are used up, and says until when', async () => {
    served = { prices: PRICES, left: 0, freeInMs: 3 * 3_600_000 };
    await open();
    expect(key().disabled).toBe(true);
    expect(words(key())).toBe('Pods of the day used upNext one in 3 h');
    expect(words(screen.all('.pod-left')[0]!)).toBe('0 of 10 pods left today');
  });
});

it('says the same in French', async () => {
  await open('fr');
  expect(words(key())).toBe('Ouvrir une capsule · 5 T de soufre');
  expect(words(screen.all('.pod-tile')[2]!)).toContain('Il manque 7 T');
  expect(words(screen.all('.pod-count')[0]!)).toBe('Les prix changent dans 3 min 20 s');
});

/** @verifies docs/BACKLOG.md#O1-115 | docs/DESIGN_SYSTEM_APP.md §14.204 | docs/MANUAL_PLAN.md §10.182 */
describe.each(['en', 'fr'] as const)('a world that cannot recruit, %s', (lang) => {
  const reason = lang === 'fr' ? 'Sous scellés' : 'Sealed';
  const options = () => screen.all('option');
  afterEach(() => { for (const planet of me.planets) delete planet.sealed; });

  it('is shown unavailable with its reason, and the desk opens on another', async () => {
    me.planets[0]!.sealed = true;
    await open(lang);
    expect(options()[0]!.getAttribute('disabled')).not.toBeNull();
    expect(words(options()[0]!)).toContain('Aube');
    expect(words(options()[0]!)).toContain(reason);
    expect(options()[1]!.getAttribute('disabled')).toBeNull();
    expect(screen.requests.some((r) => r.path === '/planets/far')).toBe(true);
    expect(screen.requests.some((r) => r.path === '/planets/home')).toBe(false);
  });

  it('gives the reason on the key when no world can recruit', async () => {
    for (const planet of me.planets) planet.sealed = true;
    await open(lang);
    expect(key().disabled).toBe(true);
    expect(words(key())).toContain(reason);
  });
});

describe.each(['en', 'fr'] as const)('the character just recruited, %s', (lang) => {
  const pilot = { ...npc, statRolls: { settler_risk_reduction: 0.12 }, boundHostType: null, boundHostId: null, post: null };

  it('has its effect on the revealed card only, until the card leaves', async () => {
    let roster: unknown[] = [];
    screen = await mountScreen(<DurationProvider value={me.timeScale}><RecruitDesk /></DurationProvider>, (r) => {
      if (r.method !== 'GET') { roster = [pilot]; return { body: { npc: pilot, paid: { resource: 'sulfur', tons: 5 } } }; }
      if (r.path === '/pods/prices') return { body: podList(served) };
      if (r.path === '/npcs') return { body: { npcs: roster } };
      const id = /^\/planets\/(\w+)$/.exec(r.path)?.[1];
      return id ? { body: world({ planet: { id, serverNowMs: Date.now(), stock: { sulfur: { amount: 90, ratePerDay: 0 } } } }) } : undefined;
    }, lang);
    await screen.wait(0);
    await screen.press(key());
    await screen.wait(0);
    const effects = (inside: string) => screen.all(inside + ' .speciality b').length;
    expect(screen.all('.roster-card')).toHaveLength(1);
    expect(effects('.pod-reveal')).toBe(1);
    expect(effects('.roster-card')).toBe(0);
    // Another world turns the page: the card leaves and the list says the effect again.
    await screen.type(screen.all('select')[0]!, 'far');
    await screen.wait(0);
    expect(screen.all('.pod-reveal')).toHaveLength(0);
    expect(effects('.roster-card')).toBe(1);
  });
});
