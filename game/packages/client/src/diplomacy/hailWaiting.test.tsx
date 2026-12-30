/** @spec docs/BACKLOG.md#O1-119 | docs/DESIGN_SYSTEM_APP.md §14.214 | docs/MANUAL_PLAN.md §10.192 */
/** @verifies docs/BACKLOG.md#O1-119 | docs/DESIGN_SYSTEM_APP.md §14.214 | docs/MANUAL_PLAN.md §10.192 */
/** While a hail awaits its reply, its sentence stands where the button was:
 * on a ship, a faction, a planet, an announcement and its review. */
import { act, useState } from 'react';
import { afterEach, expect, it, vi } from 'vitest';
import type { Announcement, PortBrief, ShipContact } from '@atg/shared';
import { mountScreen, type Found, type LiveScreen, type Request } from '../testkit/liveScreen';
import { MarketScreen } from '../screens/MarketScreen';
import { DiplomacyCard, ShipHail } from './EntryPoints';

vi.mock('../state.tsx', () => ({
  useAppState: () => ({ me: { player: { id: 'reader' }, timeScale: 3600, planets: [] },
    view: { kind: 'market' }, setView: () => {} }),
}));

let screen: LiveScreen;
afterEach(() => screen?.close());

const SENTENCE = { en: 'A hail is already awaiting their reply.', fr: 'Un appel attend déjà sa réponse.' } as const;
const awaiting = { status: 409, body: { error: 'not_available',
  detail: { key: 'notices.hailAlreadyAwaitingTheirReply' } } };
const spent = { status: 409, body: { error: 'not_available',
  detail: { key: 'notices.dailyHailLimit', args: [20] } } };
const sent = { body: { ok: true, id: 'ping' } };

/** How many elements state the sentence by themselves. */
const said = (lang: 'en' | 'fr' = 'en') => screen.all('p').filter(p => p.textContent === SENTENCE[lang]);
const keys = (label: string) => screen.all('button').filter(b => b.textContent.trim() === label);
const key = (label: string) => screen.find('button', label);
/** One sentence, which holds the focus and is read by it, not a second time. */
function expectRead(lang: 'en' | 'fr' = 'en') {
  expect(said(lang)).toHaveLength(1);
  expect(screen.focused()).toBe(said(lang)[0]);
  expect(said(lang)[0]!.getAttribute('aria-live')).toBe('off');
}
const announced = (line: Found) => line.getAttribute('aria-live') === 'polite';

const contact = { id: 'ship' } as ShipContact;
async function ship(order: () => { status?: number; body: unknown }, lang: 'en' | 'fr' = 'en', first: ShipContact = contact) {
  let read!: (next: ShipContact) => void;
  const reload = vi.fn();
  function Board() {
    const [ship, set] = useState(first);
    read = set;
    return <ShipHail ship={ship} reload={reload} />;
  }
  screen = await mountScreen(<Board />, r => r.method === 'POST' ? order() : undefined, lang);
  return { reload, read: (next: ShipContact) => act(async () => read(next)) };
}

it.each(['en', 'fr'] as const)('a ship: the sentence stands on arrival, without a key or a focus (%s)', async lang => {
  await ship(() => sent, lang, { ...contact, hailAwaits: true });
  expect(said(lang)).toHaveLength(1);
  expect(screen.all('button')).toHaveLength(0);
  expect(screen.focused().localName).toBe('body');
});

it('a ship: the sentence takes the place of the pressed key and its focus, then the key returns', async () => {
  const board = await ship(() => sent);
  await screen.press(key('Hail ship'));
  expectRead();
  expect(screen.all('button')).toHaveLength(0);
  expect(screen.all('.dip-hail')[0]!.textContent).toBe(SENTENCE.en);
  expect(screen.orders()).toEqual([{ method: 'POST', path: '/diplomacy/orders',
    body: { kind: 'hail', target: 'ship', id: 'ship' } }]);
  expect(board.reload).toHaveBeenCalledOnce();
  // The reading that says it, then the reading after the answer or the dismissal.
  await board.read({ ...contact, hailAwaits: true });
  expect(said()).toHaveLength(1);
  await board.read({ ...contact });
  expect(said()).toHaveLength(0);
  expect(keys('Hail ship')).toHaveLength(1);
});

it('a ship: a state that changed before the press still answers with the sentence', async () => {
  const board = await ship(() => awaiting);
  await screen.press(key('Hail ship'));
  expectRead();
  expect(screen.all('button')).toHaveLength(0);
  expect(screen.all('[data-error]')).toHaveLength(0);
  await board.read({ ...contact, hailAwaits: true });
  await board.read({ ...contact });
  expect(keys('Hail ship')).toHaveLength(1);
});

it('a ship: another refusal keeps the key and says why', async () => {
  await ship(() => spent);
  await screen.press(key('Hail ship'));
  expect(said()).toHaveLength(0);
  expect(keys('Hail ship')).toHaveLength(1);
  expect(screen.all('[data-error]')[0]!.textContent).toBe('All 20 daily hails have been sent.');
});

it('a ship: a reading alone announces the change once, and moves the focus only from the key', async () => {
  const board = await ship(() => sent);
  await board.read({ ...contact, hailAwaits: true });
  expect(said().map(announced)).toEqual([true]);
  expect(screen.focused().localName).toBe('body');
  await board.read({ ...contact });
  key('Hail ship').focus();
  await board.read({ ...contact, hailAwaits: true });
  expectRead();
});

const banner = { id: 'league', name: 'Quiet Harbours', tag: 'QH', crest: 'dawn', retiredUntil: null };
const brief = (hail: PortBrief['hail'] = { world: 'open', faction: false }): PortBrief => ({
  banner, charter: 'Open docks', guestParking: false, guestPlaces: null, ally: false, excluded: false,
  neutralGround: false, sanctuary: false, mayInstall: false, combatGrant: false, policies: [], free: null, hail,
} as PortBrief);

async function card(first: PortBrief['hail'] | undefined, order: (r: Request) => { status?: number; body: unknown } = () => sent) {
  let hail = first;
  const failed = vi.fn();
  screen = await mountScreen(<DiplomacyCard bodyId="velix" failed={failed} />, r => r.method === 'POST' ? order(r)
    : r.path === '/diplomacy/brief/velix' ? { body: brief(hail) } : undefined);
  return { failed, read: async (next: PortBrief['hail']) => { hail = next; await screen.wait(12_000); } };
}
const fold = () => screen.all('details')[0]!;

it('a faction: its hail stands in the charter, which opens by itself, and the planet key remains', async () => {
  await card({ world: 'open', faction: true });
  expect(said()).toHaveLength(1);
  expect(fold().querySelectorAll('p').filter(p => p.textContent === SENTENCE.en)).toHaveLength(1);
  expect(fold().open).toBe(true);
  expect(keys('Hail faction')).toHaveLength(0);
  expect(keys('Ping')).toHaveLength(1);
});

it('a faction: the sentence replaces the pressed key and the key returns after the reply', async () => {
  const desk = await card(undefined);
  await screen.press(screen.find('summary'));
  await screen.press(key('Hail faction'));
  expectRead();
  expect(keys('Hail faction')).toHaveLength(0);
  expect(screen.orders()).toEqual([{ method: 'POST', path: '/diplomacy/orders',
    body: { kind: 'hail', target: 'faction', id: 'velix' } }]);
  await desk.read({ world: 'open', faction: true });
  expect(said()).toHaveLength(1);
  await desk.read({ world: 'open', faction: false });
  expect(said()).toHaveLength(0);
  expect(keys('Hail faction')).toHaveLength(1);
  expect(fold().open).toBe(true);
});

it('a faction: a refusal that no reading explains keeps the sentence until the card is opened again', async () => {
  const desk = await card(undefined, () => awaiting);
  await screen.press(screen.find('summary'));
  await screen.press(key('Hail faction'));
  expectRead();
  await desk.read({ world: 'open', faction: false });
  expect(said()).toHaveLength(1);
  expect(keys('Hail faction')).toHaveLength(0);
});

it('a planet: waiting on arrival, after a press, and back once the reply is read', async () => {
  const desk = await card({ world: 'waiting', faction: false });
  expect(said()).toHaveLength(1);
  expect(keys('Ping')).toHaveLength(0);
  expect(keys('Hail faction')).toHaveLength(1);
  expect(screen.focused().localName).toBe('body');
  await desk.read({ world: 'open', faction: false });
  await screen.press(key('Ping'));
  expectRead();
  expect(keys('Ping')).toHaveLength(0);
  expect(screen.orders()).toEqual([{ method: 'POST', path: '/pings', body: { bodyId: 'velix' } }]);
  await desk.read({ world: 'waiting', faction: false });
  await desk.read({ world: 'open', faction: false });
  expect(keys('Ping')).toHaveLength(1);
});

it('a planet: a state that changed answers with the sentence, another refusal goes to the chart notice', async () => {
  let answer: { status?: number; body: unknown } = spent;
  const desk = await card(undefined, () => answer);
  await screen.press(key('Ping'));
  expect(desk.failed).toHaveBeenCalledOnce();
  expect(keys('Ping')).toHaveLength(1);
  answer = awaiting;
  await screen.press(key('Ping'));
  expectRead();
  expect(desk.failed).toHaveBeenCalledOnce();
});

it('a founder’s world: the faction hail is said once, in the charter, and the planet key leaves', async () => {
  await card({ world: 'said', faction: true });
  expect(said()).toHaveLength(1);
  expect(keys('Ping')).toHaveLength(0);
  expect(keys('Hail faction')).toHaveLength(0);
});

const announcement = (id: string, author: string, hailAwaits?: true): Announcement => ({
  good: 'water', amount: 0.125, kind: 'offering', author, faction: null, id, own: false,
  expiresAt: new Date(Date.now() + 86_400_000).toISOString(), ...(hailAwaits && { hailAwaits }),
});

/** Two notices of one author and one of another. `waits` is what the server holds. */
async function board(order: () => { status?: number; body: unknown }, first = false) {
  let waits = first;
  screen = await mountScreen(<MarketScreen />, r => {
    if (r.path.includes('census')) return { body: { perDay: 4, census: null } };
    if (r.method === 'POST') {
      const reply = order();
      waits ||= reply === sent || reply === awaiting;
      return reply;
    }
    const mark = waits || undefined;
    return { body: { serverTime: new Date().toISOString(), open: 0, entries: [
      announcement('first', 'Amiral Étoile', mark), announcement('second', 'Amiral Étoile', mark),
      announcement('third', 'Capitaine Brume'),
    ] } };
  });
  await screen.press(screen.find('button', 'Announcements'));
  return { read: async (next: boolean) => { waits = next; await screen.wait(15_000); } };
}
const row = (at: number) => screen.all('article')[at]!;
const inRow = (at: number) => row(at).querySelectorAll('p').filter(p => p.textContent === SENTENCE.en);
const dialog = () => screen.all('dialog')[0];
const review = () => screen.submit(screen.all('dialog form')[0]!);

it('an announcement: both notices of the author say it on arrival, the third keeps its key', async () => {
  await board(() => sent, true);
  expect([inRow(0).length, inRow(1).length, inRow(2).length]).toEqual([1, 1, 0]);
  expect(keys('Hail')).toHaveLength(1);
  expect(screen.focused().textContent).not.toBe(SENTENCE.en);
});

it('an announcement: after the signature the sentence takes the key of the row and its focus, alone', async () => {
  const desk = await board(() => sent);
  await screen.press(row(1).querySelector('button')!);
  await review();
  expect(dialog()).toBeUndefined();
  // The signature alone answers on the signed row; the reading it asks for
  // (a window event, which this page does not carry) marks the author's others.
  expect(screen.focused()).toBe(inRow(1)[0]);
  expect(inRow(1)[0]!.getAttribute('aria-live')).toBe('off');
  await desk.read(true);
  expect([inRow(0).length, inRow(1).length, inRow(2).length]).toEqual([1, 1, 0]);
  expect(screen.focused()).toBe(inRow(1)[0]);
  // No strip says it a second time.
  expect(screen.all('[role="status"]').map(e => e.textContent).join()).not.toContain('Hail sent');
  await desk.read(false);
  expect(said()).toHaveLength(0);
  expect(keys('Hail')).toHaveLength(3);
});

it('the review: a state that changed replaces the send key, and closing it leaves the focus on the row', async () => {
  await board(() => awaiting);
  await screen.press(row(0).querySelector('button')!);
  await review();
  const inside = () => dialog()!.querySelectorAll('p').filter(p => p.textContent === SENTENCE.en);
  expect(inside()).toHaveLength(1);
  expect(screen.focused()).toBe(inside()[0]);
  expect(keys('Send hail')).toHaveLength(0);
  expect(dialog()!.querySelectorAll('[role="alert"]')).toHaveLength(0);
  await screen.press(key('Cancel'));
  expect(dialog()).toBeUndefined();
  expect(screen.focused()).toBe(inRow(0)[0]);
});

it('the review: a reading that arrives while it is open replaces the send key, and the key returns', async () => {
  const desk = await board(() => sent);
  await screen.press(row(0).querySelector('button')!);
  await desk.read(true);
  expect(keys('Send hail')).toHaveLength(0);
  expect(dialog()!.querySelectorAll('p').filter(p => p.textContent === SENTENCE.en)).toHaveLength(1);
  await desk.read(false);
  expect(keys('Send hail')).toHaveLength(1);
});

it('the review: another refusal keeps the send key and says why', async () => {
  await board(() => spent);
  await screen.press(row(0).querySelector('button')!);
  await review();
  expect(keys('Send hail')).toHaveLength(1);
  expect(dialog()!.querySelectorAll('[role="alert"]')[0]!.textContent).toBe('All 20 daily hails have been sent.');
});
