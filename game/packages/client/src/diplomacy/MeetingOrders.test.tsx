/** @spec docs/BACKLOG.md#O3-15 | docs/EXCHANGE.md §13.1 | docs/GAME_BOOK.md §§4–5, 13, 21 | docs/DAT.md §14.182 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.182 | docs/MANUAL_PLAN.md §10.159 */
/** @verifies docs/BACKLOG.md#O3-15 | docs/EXCHANGE.md §13.1 | docs/GAME_BOOK.md §§4–5, 13, 21 | docs/DAT.md §14.182 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.182 | docs/MANUAL_PLAN.md §10.159 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { MeetingCard, MeetingReview, MeetingRoster } from '@atg/shared';
import { gameNow } from '../hooks/devClock';
import { mountScreen, type LiveScreen, type Request } from '../testkit/liveScreen';
import { Appointments } from '../components/Appointments';
import { MeetingDesk } from './MeetingDesk';

const setView = vi.hoisted(() => vi.fn());
vi.mock('../state.tsx', () => ({
  useAppState: () => ({ me: { player: { id: 'alice' }, timeScale: 1 }, setView }),
}));

let screen: LiveScreen;
afterEach(async () => { await screen?.close(); });
const path = '/channels/channel/meetings';
const home = { id: 'site', name: 'Faro', x: 10, y: 8, helped: true };
const roster: MeetingRoster = {
  home, circles: [{ x: 10, y: 8, radius: 30 }],
  ships: [{ id: 'anchor', commander: true, category: 'personal', size: null, name: 'Alta' }],
};

function world() {
  const now = gameNow();
  const terms = { date: now + 86_400_000, x: 12, y: 7, limit: 2 };
  const proposal: MeetingCard = {
    id: 'proposal', channel: 'channel', partner: 'Bob', mine: false, phase: 'offered', revision: 3,
    opens: now, closes: now + 2 * 86_400_000, terms, passage: 'ready', home: null, presence: [], ships: [],
  };
  const review: MeetingReview = {
    home, now, arrival: now + 1000, review: 'signature', stops: 0,
    bills: [{ id: 'anchor', fuel: 0, aboard: 0, days: 1, crewDays: null, fuelShort: false, storesShort: false, waiting: false }],
  };
  const state = { card: proposal as MeetingCard | null, fail: false };
  function service(r: Request) {
    if (r.path === '/meetings') return { body: { appointments: [state.card] } };
    if (r.path === '/galaxy') return { body: { bodies: [home] } };
    if (r.path === path + '/fleet') return { body: roster };
    if (r.path === path + '/review') return { body: review };
    if (r.path !== path) return;
    if (r.method === 'GET') return { body: { current: state.card, history: [], before: null } };
    if (state.fail) return { status: 409, body: { error: 'not_available' } };
    const { kind } = r.body as { kind: string };
    if (kind === 'accept') state.card = { ...proposal, phase: 'agreed', revision: 4, home: 'Faro', ships: ['anchor'] };
    if (kind === 'depart') state.card = { ...state.card!, passage: 'away' };
    if (kind === 'return') state.card = { ...state.card!, passage: 'returning', phase: 'ended', revision: 5 };
    return { body: { id: proposal.id, revision: state.card?.revision } };
  }
  return { service, state, proposal, review };
}
const press = (label: string | RegExp) => screen.press(screen.find('button', label));
const sent = () => screen.orders().filter(order => order.path === path).map(order => order.body);

describe('signing from a mounted conversation', () => {
  it('takes Time back to the exact channel', async () => {
    const close = vi.fn();
    screen = await mountScreen(<Appointments lang="en" viewer="alice" close={close} />, world().service);
    await press(/Bob/);
    expect(close).toHaveBeenCalledOnce();
    expect(setView).toHaveBeenCalledWith({ kind: 'comms', tab: 'signals', meetingChannel: 'channel' });
    expect(screen.orders()).toEqual([]);
  });

  it('separates agreement, confirmation of the reviewed trip and the return', async () => {
    const { service, proposal } = world();
    screen = await mountScreen(<MeetingDesk channel="channel" partner="Bob" requested />, service);
    await press('Choose my fleet');
    await screen.submit(screen.all('form')[0]!);
    expect(sent()).toEqual([]);
    expect(screen.orders()[0]?.body).toEqual({ terms: proposal.terms, ships: ['anchor'] });
    await press('Accept the meeting');
    expect(sent()).toEqual([{ kind: 'accept', id: 'proposal', revision: 3, ships: ['anchor'] }]);
    await press('Review departure');
    expect(screen.focused().textContent).toBe('Cancel');
    expect(sent()).toHaveLength(1);
    await screen.speak('fr');
    expect(screen.focused().textContent).toBe('Annuler');
    await press('Confirmer le départ');
    expect(sent().at(-1)).toEqual({ kind: 'depart', id: 'proposal', revision: 4, review: 'signature' });
    await press('Mettre le cap sur le retour');
    expect(sent()).toHaveLength(2);
    await press('Confirmer le retour');
    expect(sent().at(-1)).toEqual({ kind: 'return', id: 'proposal', revision: 4 });
    expect(screen.find('status').textContent).toMatch(/retour/);
  });

  it('asks for a fresh confirmation after a change while waiting, in both languages', async () => {
    const { state, service, proposal } = world();
    state.card = { ...proposal, phase: 'agreed', home: 'Faro', ships: ['anchor'], reviewAgain: true };
    screen = await mountScreen(<MeetingDesk channel="channel" partner="Bob" requested />, service);
    expect(screen.all('[role="alert"]')[0]?.textContent).toMatch(/review/i);
    await screen.speak('fr');
    expect(screen.all('[role="alert"]')[0]?.textContent).toMatch(/départ/i);
    expect(sent()).toEqual([]);
  });

  it('counters on berths alone without moving the signed date by a millisecond', async () => {
    const { state, service, proposal } = world();
    const at = gameNow();
    const terms = { ...proposal.terms, date: at + 14_400_001 };
    state.card = { ...proposal, terms };
    screen = await mountScreen(<MeetingDesk channel="channel" partner="Bob" requested />, service);
    vi.setSystemTime(at);
    await press('Change the terms');
    await screen.type(screen.all('input')[3]!, '1');
    await screen.submit(screen.find('form'));
    expect(screen.orders()[0]?.body).toMatchObject({ terms: { ...terms, limit: 1 } });
  });

  it('retires a departure review after refusal and obtains another before spending', async () => {
    const { state, service, proposal, review } = world();
    state.card = { ...proposal, phase: 'agreed', home: 'Faro', ships: ['anchor'] };
    screen = await mountScreen(<MeetingDesk channel="channel" partner="Bob" requested />, service);
    await press('Review departure');
    state.fail = true;
    await press('Confirm departure');
    expect(screen.all('button').some(b => b.textContent === 'Confirm departure' && !b.disabled)).toBe(false);
    expect(screen.all('[role="alert"]')).toHaveLength(1);
    state.fail = false;
    review.review = 'revised';
    await press('Read again');
    expect(sent()).toHaveLength(1);
    await press('Confirm departure');
    expect(sent()[1]).toMatchObject({ kind: 'depart', review: 'revised' });
  });

  it('retires the keys when the other captain changes the terms', async () => {
    const { state, service, proposal } = world();
    screen = await mountScreen(<MeetingDesk channel="channel" partner="Bob" requested />, service);
    await press('Choose my fleet');
    await screen.submit(screen.all('form')[0]!);
    state.card = { ...proposal, revision: 4 };
    await screen.wait(2600);
    expect(screen.all('[role="alert"]')[0]?.textContent).toContain('has changed');
    expect(screen.all('button').some(b => b.textContent === 'Accept the meeting')).toBe(false);
    expect(sent()).toEqual([]);
  });

  it('preserves the proposed fix across a refusal and a return to the chooser', async () => {
    const { state, service } = world();
    state.card = null;
    state.fail = true;
    screen = await mountScreen(<MeetingDesk channel="channel" partner="Bob" requested />, service);
    await press('Propose a meeting');
    const inputs = screen.all('input');
    await screen.type(inputs[0]!, '17,25');
    await screen.type(inputs[1]!, '12');
    await screen.submit(screen.all('form')[0]!);
    await press('Send proposal');
    expect(sent()[0]).toMatchObject({ kind: 'propose', terms: { x: 17.25, y: 12 }, ships: ['anchor'] });
    expect(screen.all('[role="alert"]')).toHaveLength(1);
    await press('Cancel');
    expect(screen.all('input')[0]?.value).toBe('17,25');
  });
});
