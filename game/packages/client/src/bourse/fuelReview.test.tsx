/** @verifies docs/BACKLOG.md#O3-8 | docs/EXCHANGE.md §11.7 | docs/DESIGN_SYSTEM_APP.md §14.132 | docs/DAT.md §14.133 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { BourseDesk, BourseFuelQuote, BourseOptionReceipt, BourseReceipt } from '@atg/shared';
import { mountScreen, type LiveScreen, type Request } from '../testkit/liveScreen';
import { bourseApi } from './api';
import { Approval } from './Approval';
import { copy } from './copy';
import { DeskContext, type Context, type Review } from './instruments';
import { formats, type Language } from './market';
import { OptionReview } from './OptionReview';
import type { OptionDraft } from './options';

vi.mock('../audio/useAudio', () => ({ useAudio: () => ({ manager: { exchange() {} } }) }));
vi.mock('./CargoMonitor', () => ({ CargoMonitor: () => null }));

const date = '2030-01-01T12:00:00Z';
const place = { bodyId: 'o', name: 'Ornev', open: true, own: false, suspended: false, canOpen: false, x: 1, y: 3 };
const depot = { bodyId: 'd', name: 'Dawn', stock: { ore: 6000 }, free: { ore: 4000 }, sharePct: {},
  keeps: { oxygen: false, silicon: false } };
const trip = { id: 't', from: { bodyId: 'd', name: 'Dawn' }, to: { bodyId: 'o', name: 'Ornev' }, resource: 'water',
  mT: 2500, dueAt: date, containers: 3, atDestination: false, status: 'ready' as const, shipId: null, reward: null, mine: true };
const desk: BourseDesk = {
  places: [place], positions: [], orders: [], options: [], trips: [trip], carrierOffers: [], depots: [depot], ships: [],
  serverNow: '2026-12-26T12:00:00Z', timeScale: 1,
};

/** Ten tonnes are asked, the depot may give four of them. */
const quote = (roomHotMt = 1000): BourseFuelQuote => ({ missingMt: 6000, costs: [
  { resource: 'fuel_cold', rate: 0.5, mT: 3000, roomMt: 8000 },
  { resource: 'fuel_hot', rate: 0.5, mT: 3000, roomMt: roomHotMt },
] });
const paid = [{ resource: 'ore', principalMt: 4000, bondMt: 0 }, { resource: 'fuel_cold', principalMt: 3000, bondMt: 0 }];

let screen: LiveScreen | undefined;
afterEach(async () => { await screen?.close(); screen = undefined; });

function market(lang: Language): Context {
  return { api: bourseApi('viewer'), desk, lang, f: formats(lang), t: copy[lang], revision: 0,
    refresh: () => {}, review: () => {} };
}
/** A browser marks the radio before the click event reaches the page. */
const choose = (at: number) => {
  const field = screen!.all('.fuel-tender input')[at]!;
  Object.getOwnPropertyDescriptor(Object.getPrototypeOf(field), 'checked')!.set!.call(field, true);
  return screen!.press(field);
};
const fuelOf = (r: Request) => (r.body as { fuel?: { resource: string; maxT: number } }).fuel;
/** The last reading that sizes a payment: other panels read on their own. */
const lastPreview = () => screen!.requests.filter((r) => r.path.endsWith('/preview')).at(-1)!;

describe('an immediate order whose depot is short', () => {
  const item: Review = { kind: 'order', place, ticket: {
    bodyId: 'o', give: 'ore', get: 'water', mT: 10000, price: 1000000, hours: 0, depot: { kind: 'world', bodyId: 'd' },
  } };
  const terms: BourseReceipt = { maturityAt: null, ok: true, refusal: null, missingMt: null, lockMt: 10000, bondMt: 0,
    feeMt: 0, fills: [{ price: 1000000, mT: 10000 }], restingMt: 0, dueAt: date, protection: null };
  const service = (r: Request) => {
    const receipt: BourseReceipt = fuelOf(r) ? { ...terms, paid, fuel: quote() }
      // The refusal counts the bond with the goods: the plate states that figure.
      : { ...terms, ok: false, refusal: 'share_cap', missingMt: 6600, fuel: quote() };
    if (r.path.endsWith('/bourse/preview')) return { body: receipt };
    if (r.path.endsWith('/bourse/order')) return { body: { orderId: null, receipt } };
    return undefined;
  };
  const mount = async (lang: Language = 'en') => screen = await mountScreen(
    <DeskContext.Provider value={market(lang)}><Approval item={item} close={() => {}} /></DeskContext.Provider>,
    service, lang);
  const sign = () => screen!.find('button', copy.en.sign);

  it('shows the missing part, chooses nothing and holds the signature', async () => {
    await mount();
    const plate = screen!.all('.fuel-tender')[0]!.textContent;
    expect(plate).toContain('Missing · 6.6 T');
    expect(screen!.all('.fuel-tender dl')).toHaveLength(0);
    expect(sign().disabled).toBe(true);
    expect(screen!.all('[role="status"]').map((e) => e.textContent).join()).toContain('Choose a type of fuel');
    // One preview, without any signature in fuel.
    expect(screen!.requests.filter((r) => r.path.endsWith('/preview')).map(fuelOf)).toEqual([undefined]);
  });

  it('reads the terms of the chosen type, then signs at most 2 % above its cost', async () => {
    await mount();
    await choose(0);
    expect(fuelOf(lastPreview())).toEqual({ resource: 'fuel_cold', maxT: 3.06 });
    expect(screen!.all('.fuel-tender dl')[0]!.textContent).toContain('From the stock3 T');
    expect(screen!.all('.fuel-tender dl')[0]!.textContent).toContain('Most taken in fuel3.06 T');
    const cover = screen!.all('.b4-facts')[1]!.textContent;
    expect(cover).toContain('4 T Ore + 3 T Cold');
    expect(sign().disabled).toBe(false);
    await screen!.press(sign());
    expect(fuelOf(screen!.orders().find((r) => r.path.endsWith('/bourse/order'))!))
      .toEqual({ resource: 'fuel_cold', maxT: 3.06 });
  });

  it('keeps a type that the depot cannot give in the list, and says how much is missing', async () => {
    await mount('fr');
    expect(screen!.all('.fuel-tender svg').filter((mark) => mark.getAttribute('aria-label') === 'Insuffisant'))
      .toHaveLength(1);
    await choose(1);
    expect(screen!.find('button', copy.fr.sign).disabled).toBe(true);
    expect(screen!.all('[role="status"]').map((e) => e.textContent).join()).toContain('Ce dépôt ne peut pas donner 2 T');
    expect(screen!.requests.filter((r) => r.path.endsWith('/preview'))).toHaveLength(1);
  });
});

describe('a freight offer whose depot is short', () => {
  const service = (r: Request) => {
    if (r.path.endsWith('/offer/preview')) {
      return { body: fuelOf(r) ? { ok: true, refusal: null, missingMt: null, paid, fuel: quote() }
        : { ok: false, refusal: 'insufficient_stock', missingMt: 6000, fuel: quote() } };
    }
    return r.path.endsWith('/bourse/offer') ? { body: { ok: true } } : undefined;
  };

  it('asks what the depot gives before the confirmation and sends the chosen fuel', async () => {
    screen = await mountScreen(
      <DeskContext.Provider value={market('en')}>
        <Approval item={{ kind: 'offer', trip }} close={() => {}} />
      </DeskContext.Provider>, service);
    const [resource, world] = screen.all('select');
    await screen.type(resource!, 'ore');
    await screen.type(world!, 'd');
    await screen.type(screen.all('input')[0]!, '10');
    await screen.press(screen.find('button', copy.en.check));
    const confirm = () => screen!.find('button', new RegExp('^' + copy.en.confirm));
    expect(confirm().disabled).toBe(true);
    await choose(0);
    // A reward has no bond; the stock of a world drifts, so the margin holds here too.
    expect(screen.all('.b4-facts').map((e) => e.textContent).join()).toContain('4 T Ore + 3 T Cold');
    await screen.press(confirm());
    expect(screen.orders().find((r) => r.path.endsWith('/bourse/offer'))!.body).toEqual({
      tripId: 't', reward: { resource: 'ore', mT: 10000, depotBodyId: 'd' }, fuel: { resource: 'fuel_cold', maxT: 3.06 },
    });
  });
});

describe('an option premium paid from titles', () => {
  const draft: OptionDraft = {
    input: { action: 'buy', bodyId: 'o', optionId: 'p', revision: 1, depot: { kind: 'title' } },
    terms: { kind: 'call', base: 'ore', quote: 'water', mT: 1000, quoteMt: 1000, premium: { resource: 'ore', mT: 10000 },
      resale: false },
    place: 'Ornev',
  } as OptionDraft;
  const bought: BourseOptionReceipt = { ok: true, refusal: null, missingMt: null, optionId: 'p', revision: 1,
    pending: false, expiresAt: date, dueAt: date, lock: { resource: 'ore', principalMt: 10000, bondMt: 0 },
    receive: null, protection: null };
  const service = (r: Request) => {
    const preview: BourseOptionReceipt = fuelOf(r) ? { ...bought, paid, fuel: quote() }
      : { ...bought, ok: false, refusal: 'insufficient_title', missingMt: 6000, fuel: quote() };
    return r.path.endsWith('/option/preview') ? { body: preview }
      : r.path.endsWith('/bourse/option') ? { body: { ...preview, revision: 2 } } : undefined;
  };

  /** Titles of the asked good are held at the place. */
  const titled: BourseDesk = { ...desk, positions: [{ maturityAt: null, bodyId: 'o', place: 'Ornev', resource: 'ore',
    mT: 4000, onSiteMt: 4000, dueAt: null, depotBodyId: null, lockedMt: 0, bondMt: 0 }] };

  it('shows every line that leaves and signs the exact cost of a title', async () => {
    screen = await mountScreen(
      <DeskContext.Provider value={{ ...market('en'), desk: titled }}><OptionReview draft={draft} close={() => {}} /></DeskContext.Provider>,
      service);
    expect(screen.all('.agreement-receipt')).toHaveLength(0);
    await choose(0);
    expect(fuelOf(lastPreview())).toEqual({ resource: 'fuel_cold', maxT: 3 });
    expect(screen.all('.fuel-tender dl')[0]!.textContent).toContain('From the title3 T');
    const sheet = screen.all('.agreement-receipt')[0]!.textContent;
    expect(sheet).toContain('Ore');
    expect(sheet).toContain('Cold');
    // The loss that the warning names is what was really paid.
    expect(screen.all('.agreement-receipt__warning')[0]!.textContent).toMatch(/4\s*T \(Ore\) \+ 3\s*T \(Cold/);
    await screen.press(screen.find('button', /Seal|Sign/));
    expect(fuelOf(screen.orders().find((r) => r.path.endsWith('/bourse/option'))!))
      .toEqual({ resource: 'fuel_cold', maxT: 3 });
  });
});
