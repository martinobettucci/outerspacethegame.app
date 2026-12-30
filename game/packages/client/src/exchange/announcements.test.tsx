/** @spec docs/BACKLOG.md#O3-14 | docs/EXCHANGE.md §13 | docs/DAT.md §14.179 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.179 | docs/MANUAL_PLAN.md §10.156 */
/** @verifies docs/BACKLOG.md#O1-119 | docs/DESIGN_SYSTEM_APP.md §14.214 */
/** @verifies docs/BACKLOG.md#O3-14 | docs/EXCHANGE.md §13 | docs/DAT.md §14.179 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.179 | docs/MANUAL_PLAN.md §10.156 */
import { afterEach, expect, it, vi } from 'vitest';
import { ANNOUNCEMENT_LIMIT, ANNOUNCEMENT_GOODS, announcementName, type Announcement } from '@atg/shared';
import { mountScreen, type LiveScreen, type Service } from '../testkit/liveScreen';
import { MarketScreen } from '../screens/MarketScreen';
import { CommsScreen } from '../screens/CommsScreen';

const changeView = vi.fn();
vi.mock('../state.tsx', () => ({
  useAppState: () => ({ me: { player: { id: 'reader' }, timeScale: 3600, planets: [] },
    view: { kind: 'market' }, setView: changeView }),
}));

const path = '/exchange/announcements';
const listing = (ms = 86_400_000): Announcement => ({
  good: 'water', amount: 0.125, kind: 'offering', author: 'Amiral Étoile',
  faction: { tag: 'ORB', name: 'Les Navigateurs du levant' }, id: 'first', own: false,
  expiresAt: new Date(Date.now() + ms).toISOString(),
});
const reply = (entries: Announcement[], open = 0) => ({
  body: { serverTime: new Date().toISOString(), open, entries },
});
let screen: LiveScreen;
afterEach(() => screen?.close());
async function open(service: Service) {
  screen = await mountScreen(<MarketScreen />, r => r.path.includes('census')
    ? { body: { perDay: 4, census: null } } : service(r));
  await screen.press(screen.find('button', 'Announcements'));
}
const button = (label: string) => screen.find('button', label);
const sign = () => screen.submit(screen.all('dialog form').at(-1)!);

it('reads without a port, changes language and drops an expired row before the next refresh', async () => {
  await open(() => reply([listing(1800)]));
  expect(screen.requests.at(-1)?.path).toBe(path);
  const row = () => screen.find('article').textContent.replace(/\s/g, ' ');
  expect(row()).toContain('125 kg');
  expect(row()).toContain('Amiral Étoile');
  expect(row()).toContain('Les Navigateurs du levant');
  expect(row()).toContain('Water');
  await screen.speak('fr');
  expect(row()).toContain('Eau');
  expect(row()).toContain('Propose');
  button('Appeler').focus();
  await screen.wait(1799);
  expect(screen.all('article')).toHaveLength(1);
  await screen.wait(1);
  expect(screen.all('article').length).toBe(0);
  expect(screen.focused().textContent).toBe('Annonces');
  expect(screen.orders()).toEqual([]);
});

it('combines filters, continues from an empty page, resets the cursor and keeps a failed reading', async () => {
  let failing = false;
  await open(r => {
    if (failing) return { status: 503, body: {} };
    if (r.path.includes('before=42')) return reply([listing()]);
    return { body: { ...reply([]).body, before: '42' } };
  });
  const choose = (name: string, value: string) => screen.type(screen.find('select[name="' + name + '"]'), value);
  await choose('kind', 'offering');
  await choose('family', 'resource');
  await screen.press(button('Any good'));
  await screen.press(screen.find('[role="option"]', 'Water'));
  for (const key of ['Known', 'Reachable']) await screen.press(button(key));
  await screen.press(button('Next page'));
  const params = new URLSearchParams(screen.requests.at(-1)!.path.split('?')[1]);
  expect(Object.fromEntries(params)).toEqual({
    kind: 'offering', family: 'resource', good: 'water', known: 'true', reachable: 'true', before: '42',
  });
  failing = true;
  await screen.press(button('Refresh'));
  expect(screen.find('article').textContent).toContain('Water');
  expect(screen.find('alert').textContent).toContain('last reading');
  failing = false;
  await screen.press(button('Clear filters'));
  expect(screen.requests.at(-1)?.path).toBe(path);
  await screen.press(button('Mine'));
  expect(screen.requests.at(-1)?.path).toBe(path + '?mine=true');
});

it('reviews a French decimal in kg, keeps edits on going back and posts only the terms', async () => {
  await open(r => r.method === 'POST' ? { body: { id: 'new', expiresAt: listing().expiresAt } } : reply([]));
  await screen.press(button('New announcement'));
  const change = (name: string, value: string) =>
    screen.type(screen.find('dialog [name="' + name + '"]'), value);
  await screen.press(screen.find('dialog .ex-good-pick'));
  await screen.press(screen.find('dialog [role="option"]', 'Water'));
  await change('unit', 'kg');
  await change('amount', '125,5');
  await change('days', '7');
  await sign();
  expect(screen.orders()).toEqual([]);
  await screen.speak('fr');
  expect(screen.all('dialog form').at(-1)!.textContent).toContain('125,5');
  await screen.press(button('Revoir les conditions'));
  expect(screen.find('dialog input').value).toBe('125,5');
  await sign();
  await sign();
  expect(screen.orders()).toEqual([{ method: 'POST', path, body: { kind: 'looking', good: 'water', days: 7, amount: 0.1255 } }]);
  expect(screen.all('dialog')).toHaveLength(0);
});

it('signs a hail by announcement id only, and the row says it awaits a reply', async () => {
  await open(r => r.method === 'POST' ? { body: { ok: true } } : reply([listing()]));
  await screen.press(button('Hail'));
  await screen.wait(1000);
  expect(screen.find('dialog').textContent).toContain('Amiral Étoile');
  await sign();
  expect(screen.orders()).toEqual([{ method: 'POST', path: '/diplomacy/orders',
    body: { kind: 'hail', target: 'announcement', id: 'first' } }]);
  const line = screen.focused();
  expect(line.textContent).toBe('A hail is already awaiting their reply.');
  expect(screen.all('[role="status"]').map(e => e.textContent).join()).not.toContain('Hail sent');
  expect(changeView).not.toHaveBeenCalled();
});

it('shows the limit and withdraws only an own row after review', async () => {
  let posted = true;
  await open(r => {
    if (r.method === 'POST') { posted = false; return { body: { ok: true } }; }
    return posted ? reply([{ ...listing(), own: true }], ANNOUNCEMENT_LIMIT) : reply([]);
  });
  expect(button('New announcement').disabled).toBe(true);
  await screen.press(button('Withdraw'));
  expect(screen.orders()).toEqual([]);
  await sign();
  expect(screen.orders()).toEqual([{ method: 'POST', path: path + '/withdraw', body: { id: 'first' } }]);
  expect(button('New announcement').disabled).toBe(false);
  expect(screen.all('article')).toHaveLength(0);
});

it('prints distinct names and a picture for every catalogue entry in both languages', async () => {
  const page = ANNOUNCEMENT_GOODS.map(g => ({ ...listing(), good: g.key, id: g.key, amount: 2 }));
  await open(() => reply(page));
  for (const lang of ['en', 'fr'] as const) {
    await screen.speak(lang);
    const names = screen.all('article h3').map(e => e.textContent);
    expect(names).toEqual(ANNOUNCEMENT_GOODS.map(g => announcementName(lang, g)));
    expect(new Set(names).size).toBe(page.length);
    expect(names.join(' ')).not.toContain('_');
    expect(screen.all('article img')).toHaveLength(page.length);
  }
});

it('leaves a whole item unsigned for a fractional count and never selects a hidden good', async () => {
  await open(() => reply([]));
  await screen.press(button('New announcement'));
  await screen.type(screen.find('dialog select[name="family"]'), 'vehicle');
  await screen.press(screen.find('dialog .ex-good-pick'));
  const packed = screen.all('dialog [role="option"]');
  expect(packed).toHaveLength(ANNOUNCEMENT_GOODS.filter(g => g.family === 'vehicle').length);
  await screen.press(packed.at(-1)!);
  expect(screen.all('dialog select[name="unit"]')).toHaveLength(0);
  await screen.type(screen.find('dialog input'), '2.5');
  expect(button('Review announcement').disabled).toBe(true);
  await sign();
  expect(screen.all('dialog form')).toHaveLength(1);
  expect(screen.orders()).toEqual([]);
  await screen.type(screen.find('dialog input'), '2');
  await sign();
  expect(screen.find('dialog .ex-receipt').textContent).toContain(packed.at(-1)!.textContent);
});

it('keeps focus on a surviving filter when another row expires, and cancels an expired review', async () => {
  await open(() => reply([listing(1500), { ...listing(3500), id: 'later', author: 'Aurora' }]));
  button('Known').focus();
  await screen.wait(2000);
  expect(screen.focused()).toBe(button('Known'));
  await screen.press(button('Hail'));
  await screen.wait(2000);
  expect(screen.all('dialog')).toHaveLength(0);
  expect(screen.find('status').textContent).toContain('left the board');
  expect(screen.orders()).toEqual([]);
});

it('reads an expired quote in both signal lists and the channel in the current language', async () => {
  const { author, good, kind, amount, expiresAt } = listing(-1);
  const announcement = { author, good, kind, amount, expiresAt };
  const createdAt = new Date(Date.parse(expiresAt) - 1000).toISOString();
  const hail = { announcement, kind: 'announcement', bodyName: author, createdAt };
  const desk = {
    incoming: [{ ...hail, id: 'to', fromName: 'Aurora', banner: null }],
    outgoing: [{ ...hail, id: 'from', status: 'answered' }],
    channels: [{ id: 'talk', withName: author, withId: 'peer', openedAt: createdAt, banner: null }],
    allowance: { pings: 1, maxPings: 3, shares: 0, maxShares: 3 },
  };
  const message = { id: '1', authorName: 'Aurora', body: 'Plain fallback', announcement, mine: false, createdAt };
  screen = await mountScreen(<CommsScreen />, r => ({ body: r.path === '/comms' ? desk : { messages: [message] } }));
  for (const [lang, word] of [['fr', 'Eau'], ['en', 'Water']] as const) {
    await screen.speak(lang);
    const copies = screen.all('.dip-announcement');
    expect(copies).toHaveLength(3);
    for (const copy of copies) {
      expect(copy.textContent).toContain(word);
      expect(copy.textContent).toContain(author);
      expect(copy.textContent.replace(/\s/g, ' ')).toContain('125 kg');
    }
    expect(screen.all('.dip-announcement img')).toHaveLength(3);
    expect(screen.all('.dip-announcement time').map(t => t.getAttribute('dateTime'))).toEqual(Array(3).fill(expiresAt));
    expect(screen.find('.dip-screen').textContent).not.toContain('Plain fallback');
  }
  expect(screen.orders()).toEqual([]);
});
