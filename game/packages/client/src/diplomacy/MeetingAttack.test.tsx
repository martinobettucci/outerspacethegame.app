/** @spec docs/BACKLOG.md#O3-17 | docs/EXCHANGE.md §13.3 | docs/COMBAT.md §31 | docs/DAT.md §14.189 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.189 | docs/MANUAL_PLAN.md §10.167 */
/** @verifies docs/BACKLOG.md#O3-17 | docs/EXCHANGE.md §13.3 | docs/COMBAT.md §31 | docs/DAT.md §14.189 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.189 | docs/MANUAL_PLAN.md §10.167 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { AttackReading, MeetingCard, MeetingPage } from '@atg/shared';
import { gameNow } from '../hooks/devClock';
import { attackWords } from '../i18n/meetingAttack';
import { meetingWords } from '../i18n/meetings';
import { mountScreen, type LiveScreen, type Request } from '../testkit/liveScreen';
import { MeetingDesk } from './MeetingDesk';
import { AttackSlip } from './MeetingAttack';

const setView = vi.hoisted(() => vi.fn());
vi.mock('../state.tsx', () => ({
  useAppState: () => ({ me: { player: { id: 'alice' }, timeScale: 1 }, setView }),
}));

let screen: LiveScreen;
afterEach(async () => { await screen?.close(); setView.mockClear(); });
const path = '/channels/channel/meetings', en = attackWords.en, fr = attackWords.fr;

function world() {
  const now = gameNow();
  const side = (mine: boolean) => ({ mine, count: 3, since: now - 1000, until: now + 86_400_000,
    commander: { category: 'personal' as const, size: null, name: mine ? 'Alta' : 'Brio' } });
  const together: MeetingCard = {
    id: 'meeting', channel: 'channel', partner: 'Bob', mine: true, phase: 'agreed', revision: 4,
    opens: now - 1000, closes: now + 86_400_000, terms: { date: now, x: 12, y: 7, limit: 3 }, passage: 'away', home: 'Faro',
    presence: [side(true), side(false)], ships: ['anchor'],
  };
  const reading: AttackReading = {
    ships: [
      { id: 'gun', name: 'Sentinel', armed: true, docked: true },
      { id: 'late', name: 'Latecomer', armed: true, docked: false },
      { id: 'hauler', name: 'Packhorse', armed: false, docked: true },
    ], opposite: 2, voids: false, ally: false, review: 'a'.repeat(64),
  };
  const state = { card: together, reading, refusal: undefined as object | undefined, reads: 0, history: [] as MeetingPage['history'] };
  const struck = (mine: boolean): MeetingCard => ({ ...together, phase: 'ended', passage: 'returning', revision: 5, presence: [],
    attack: { mine, battle: 'battle', open: true, home: now + 3_600_000 } });
  function service(r: Request): { status?: number; body: unknown } | undefined {
    if (r.path === path + '/attack') {
      state.reads++;
      return state.refusal ? { status: 409, body: state.refusal } : { body: state.reading };
    }
    if (r.path !== path) return;
    if (r.method === 'GET') return { body: { current: state.card, history: state.history, before: null } };
    if (state.refusal) return { status: 409, body: state.refusal };
    state.card = struck(true);
    return { body: { id: 'meeting', revision: 5, battle: 'battle' } };
  }
  return { service, state, together, struck };
}
const press = (label: string | RegExp) => screen.press(screen.find('button', label));
const labels = () => screen.all('button').map(b => b.textContent);
const sent = () => screen.orders().filter(order => order.path === path).map(order => order.body);
const text = () => screen.find('[role="dialog"]').textContent ?? '';
const open = (service: ReturnType<typeof world>['service']) =>
  mountScreen(<MeetingDesk channel="channel" partner="Bob" requested />, service);

describe('the attack key', () => {
  it('exists only while both fleets are docked, last in the window and never as the main key', async () => {
    const { service, state, together } = world();
    screen = await open(service);
    const key = screen.find('button', en.key);
    expect(key.className).not.toContain('meet-main');
    expect(labels().at(-1)).toBe(en.key);
    expect(screen.focused()).not.toBe(key);
    expect(key.closest('.meet-actions')).toBeNull();
    state.card = { ...together, presence: together.presence.slice(0, 1) };
    await screen.wait(2600);
    expect(labels()).not.toContain(en.key);
  });

  it('is absent from the table of exchange', async () => {
    const { tableWords } = await import('../i18n/exchangeTable');
    const { service } = world();
    screen = await open(service);
    await press(tableWords.en.open);
    expect(labels()).not.toContain(en.key);
  });
});

describe('the confirmation', () => {
  it('says what happens, starts on Cancel and signs the state that was read', async () => {
    const { service } = world();
    screen = await open(service);
    await press(en.key);
    expect(screen.focused().textContent).toBe(meetingWords.en.cancel);
    for (const line of [...en.lines, en.opposite(2), en.beyond]) expect(text()).toContain(line);
    expect(text().indexOf('Sentinel')).toBeLessThan(text().indexOf('Packhorse'));
    expect(text()).not.toContain(en.voids);
    expect(text()).not.toContain(en.ally);
    expect(sent()).toEqual([]);
    await screen.speak('fr');
    for (const line of fr.lines) expect(text()).toContain(line);
    await screen.speak('en');
    await press(en.confirm);
    expect(sent()).toEqual([{ kind: 'attack', id: 'meeting', revision: 4, review: 'a'.repeat(64) }]);
    expect(text()).toContain(en.struck);
    await press(en.battle);
    expect(setView).toHaveBeenCalledWith({ kind: 'combat', tab: 'battles', battleId: 'battle' });
  });

  it('names what the attack costs its own captain', async () => {
    const { service, state } = world();
    state.reading = { ...state.reading, voids: true, ally: true, opposite: 1 };
    screen = await open(service);
    await press(en.key);
    for (const line of [en.voids, en.ally, en.opposite(1)]) expect(text()).toContain(line);
  });

  it('shows a refusal in place of the reading and signs again only what is read again', async () => {
    const { service, state } = world();
    screen = await open(service);
    await press(en.key);
    state.refusal = { error: 'not_available', message: 'The situation at the meeting has changed.' };
    await press(en.confirm);
    expect(labels()).not.toContain(en.confirm);
    expect(screen.all('[role="alert"]')).toHaveLength(1);
    expect(text()).not.toContain('Sentinel');
    state.refusal = undefined;
    state.reading = { ...state.reading, review: 'b'.repeat(64) };
    await press(meetingWords.en.retry);
    await press(en.confirm);
    expect(sent().at(-1)).toMatchObject({ review: 'b'.repeat(64) });
  });

  it('gives the reason of a refusal before any confirmation', async () => {
    const { service, state } = world();
    state.refusal = { error: 'not_available', message: 'None of your ships here can fire.' };
    screen = await open(service);
    await press(en.key);
    expect(screen.all('[role="alert"]')).toHaveLength(1);
    expect(labels()).not.toContain(en.confirm);
    expect(sent()).toEqual([]);
  });
});

describe('the captain attacked', () => {
  it('reads the plate alone, without the terms of a meeting that is over', async () => {
    const { service, state, struck } = world();
    screen = await open(service);
    expect(text()).toContain(meetingWords.en.closes);
    expect(text().split(meetingWords.en.closes).length).toBe(2);
    state.card = struck(false);
    await screen.wait(2600);
    expect(text()).toContain(en.by('Bob'));
    for (const word of [meetingWords.en.point, meetingWords.en.date, meetingWords.en.closes, meetingWords.en.intro]) {
      expect(text()).not.toContain(word);
    }
  });

  it.each(['window', 'confirmation', 'table'])('reads at once who struck and that its commander is safe, from the %s', async from => {
    const { tableWords } = await import('../i18n/exchangeTable');
    const { service, state, struck } = world();
    screen = await open(service);
    if (from === 'confirmation') await press(meetingWords.en.return);
    if (from === 'table') await press(tableWords.en.open);
    state.card = struck(false);
    await screen.wait(5200);
    expect(screen.all('[role="alert"]').map(a => a.textContent).join()).toContain(en.by('Bob'));
    expect(text()).toContain(en.safe);
    await press(en.battle);
    expect(setView).toHaveBeenCalledWith({ kind: 'combat', tab: 'battles', battleId: 'battle' });
  });

  it('opens the reports once no ship of the captain is left there', async () => {
    const { service, state, struck } = world();
    const card = struck(false);
    state.card = { ...card, passage: 'home', attack: { ...card.attack!, open: false, home: null } };
    screen = await open(service);
    expect(text()).toContain(en.landed);
    await press(en.reports);
    expect(setView).toHaveBeenCalledWith({ kind: 'combat', tab: 'reports' });
    // The next meeting can be proposed from here, and nothing closes that form.
    await press(meetingWords.en.propose);
    expect(screen.all('button').some(b => b.textContent === meetingWords.en.cancel)).toBe(true);
  });

  it('keeps the message in both languages', async () => {
    screen = await mountScreen(<AttackSlip attack={{ battle: 'battle', open: true }} mine={false} author="Bob" />, () => undefined);
    expect(document.body.textContent).toContain(en.by('Bob'));
    await screen.speak('fr');
    expect(document.body.textContent).toContain(fr.by('Bob'));
  });
});

describe('the first shield of an account', () => {
  it('is announced on the card until the fleet docks', async () => {
    const { service, state, together } = world();
    state.card = { ...together, passage: 'ready', presence: [], unshielded: true };
    screen = await open(service);
    expect(text()).toContain(en.shield);
    state.card = { ...together, unshielded: true };
    await screen.wait(2600);
    expect(text()).not.toContain(en.shield);
  });

  it('is announced in the review of the departure', async () => {
    const { service, state, together } = world();
    const now = gameNow(), home = { id: 'site', name: 'Faro', x: 10, y: 8, helped: true };
    state.card = { ...together, passage: 'ready', presence: [] };
    screen = await open(r => r.path === path + '/fleet'
      ? { body: { home, circles: [], ships: [{ id: 'anchor', commander: true, category: 'personal', size: null, name: 'Alta' }] } }
      : r.path === path + '/review' ? { body: { home, now, arrival: now + 1000, review: 'signature', stops: 0, bills: [], unshielded: true } }
        : service(r));
    await press(meetingWords.en.depart);
    expect(text()).toContain(en.shield);
  });
});
