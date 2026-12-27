/** @spec docs/BACKLOG.md#O3-10 | docs/EXCHANGE.md §§11–12 | docs/DAT.md §14.152 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.124, 14.142, 14.156 | docs/MANUAL_PLAN.md §10.133 */
/** @verifies docs/BACKLOG.md#O3-10 | docs/EXCHANGE.md §§11–12 | docs/DAT.md §14.152 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.124, 14.142, 14.156 | docs/MANUAL_PLAN.md §10.133 */
import { afterEach, describe, expect, it } from 'vitest';
import { PORT_SERVICES, type PortBoard, type PortOrder, type PortReceipt } from '@atg/shared';
import { hull } from '../testkit/fixtures';
import { mountScreen, type LiveScreen, type Request } from '../testkit/liveScreen';
import { PortKey } from './PortServices';

const names = { en: { open: 'Port services', sign: 'Sign the order', cancel: 'Cancel', receipt: 'Receipt',
  left: 'Left in the hold', reading: 'Last 30 game days' },
  fr: { open: 'Services du port', sign: 'Signer la commande', cancel: 'Annuler', receipt: 'Reçu',
    left: 'Reste en cale', reading: 'Les 30 derniers jours de jeu' } };
const visitor = hull({ hoverBodyId: 'site', status: 'hovering', cargo: { ore: 3 } });
const prices = Object.fromEntries(PORT_SERVICES.map(service => [service, {
  resource: 'ore', unitT: service === 'landing' ? 2 : 1,
}])) as PortBoard['prices'];
const board: PortBoard = { bodyId: 'site', hostId: 'host', name: 'Sillage', ally: false, excluded: false,
  canRepair: true, parking: false, prices, dwellHours: 72, rates: { ore: { fuel_cold: 2, fuel_hot: 3, fuel_gas: 4 } } };
const settings = Object.fromEntries(PORT_SERVICES.map(service =>
  [service, { mode: 'fixed', ally: 'same' }])) as NonNullable<PortBoard['management']>['settings'];
const own: PortBoard = { ...board, rates: undefined, management: { proposed: prices, settings,
  reserves: { steel_l: 4.5 }, reading: { repair: { earned: { ore: 5 }, used: { steel_l: 0.5 } } } } };

let screen: LiveScreen | undefined;
afterEach(async () => { await screen?.close(); screen = undefined; });
function stand(response: PortBoard, ships = [visitor]) {
  return ({ path, method, body }: Request) => {
    if (path === '/fleet') return { body: { ships } };
    if (path.endsWith('port-receipts')) return { body: [] };
    if (path.startsWith('/bodies/')) return { body: response };
    if (method === 'POST') {
      const order = body as PortOrder;
      return { body: order.lines.map((line, i): PortReceipt => ({
        id: 'ticket-' + i, ref: order.ref, bodyId: response.bodyId, port: response.name, payerId: order.payerId,
        shipId: ships[0]!.id, line, at: '2026-12-27T00:00:00Z', state: 'done',
        paid: { ore: line.price.unitT }, fromTankT: 0, delivered: line.quantity, returned: {},
      })) };
    }
  };
}
async function chooseFuel(view: LiveScreen, i: number) {
  const radio = view.all('.fuel-tender input')[i]!;
  Object.getOwnPropertyDescriptor(Object.getPrototypeOf(radio), 'checked')!.set!.call(radio, true);
  await view.press(radio);
}

describe.each(['en', 'fr'] as const)('service counter in %s', lang => {
  const t = names[lang];
  it('displays the tariff from orbit and signs both lines once, after choosing a fuel', async () => {
    const view = screen = await mountScreen(<PortKey bodyId="site" shipId={visitor.id} />, stand(board), lang);
    await view.press(view.find('button', t.open));
    expect(view.all('[data-port-line]')).toHaveLength(PORT_SERVICES.length);
    expect(view.all('.port-owner')).toHaveLength(0);
    await view.press(view.find('button', lang === 'fr' ? 'Se poser' : 'Land'));
    expect(view.focused().textContent).toBe(t.cancel);
    expect(view.orders()).toHaveLength(0);
    await view.type(view.find('.port-amount'), '2');
    expect(view.all('.fuel-tender input')).toHaveLength(3);
    expect(view.find('button', t.sign).disabled).toBe(true);
    await chooseFuel(view, 0);
    expect(view.find('.port-left').textContent).toContain(t.left);
    expect(view.find('.port-left').textContent).toContain('8 u');
    await view.press(view.find('button', t.sign));
    expect(view.orders()).toHaveLength(1);
    expect(view.orders()[0]!.body).toMatchObject({ bodyId: 'site', hostId: 'host', payerId: visitor.id,
      ally: false, lines: [{ service: 'landing', quantity: 1 }, { service: 'berth', quantity: 2,
        rate: 2, fuel: { resource: 'fuel_cold', maxT: 2 } }] });
    expect(view.find('.port-receipts').textContent).toContain(t.receipt);
  });

  it('separates the reserve and reading of the owner and never turns a blank price into a gift', async () => {
    const view = screen = await mountScreen(<PortKey bodyId="site" />, stand(own), lang);
    await view.press(view.find('button', t.open));
    await view.press(view.find('.port-reading-key'));
    expect(view.find('.port-owner').textContent).toContain(t.reading);
    expect(view.find('.port-owner').textContent).toContain(lang === 'fr' ? '0,5 T' : '0.5 T');
    await view.press(view.find('.port-reserves-key'));
    const amount = view.find('.port-floor');
    await view.type(amount, lang === 'fr' ? '3,5' : '3.5');
    await view.press(view.find('.port-save'));
    expect(view.orders()[0]!.body).toEqual({ reserve: 'steel_l', tons: 3.5 });
    await view.press(view.find('.port-prices-key'));
    await view.press(view.find('[data-port-line="repair"] button'));
    await view.type(view.find('.port-charge'), '');
    expect(view.find('.port-save').disabled).toBe(true);
    await view.type(view.find('.port-charge'), '0');
    expect(view.find('.port-save').disabled).toBe(true);
    await view.type(view.find('.port-charge'), lang === 'fr' ? '2,5' : '2.5');
    await view.type(view.find('.port-ally'), 'half');
    await view.press(view.find('.port-save'));
    expect(view.orders()[1]!.body).toEqual({ service: 'repair', mode: 'fixed', resource: 'ore', unitT: 2.5, ally: 'half' });
  });
});

it('stays on a fresh bill after a refusal without spending again or keeping the old fuel choice', async () => {
  const next = { ...board, prices: { ...prices, landing: { ...prices.landing, unitT: 4 } } };
  let stale = false;
  const view = screen = await mountScreen(<PortKey bodyId="site" shipId={visitor.id} />, req => {
    if (req.method === 'POST') {
      stale = true;
      return { status: 409, body: { error: 'not_available', current: { prices: next.prices, rates: next.rates, ally: false } } };
    }
    return stand(stale ? next : board)(req);
  });
  await view.press(view.find('button', names.en.open));
  await view.press(view.find('button', 'Land'));
  await view.press(view.find('button', names.en.sign));
  expect(view.find('alert').textContent).toMatch(/changed/i);
  expect(view.find('.port-review').textContent).toContain('4 T');
  expect(view.find('button', names.en.sign).disabled).toBe(true);
  await view.press(view.find('button', names.en.cancel));
  expect(view.orders()).toHaveLength(1);
  expect(view.all('.port-review')).toHaveLength(0);
});

it('fills only the stores that a Forged pilot needs in storage, with a different payer at this world', async () => {
  const skiff = hull({ id: 'bought', name: 'Cendre', status: 'warehoused', dockedBodyId: 'site', hullSize: 's',
    crewPeople: { forged: 1, human: 0, vess: 0 }, crewCount: 1, cargo: {},
    survival: { ...visitor.survival, cells: 0, water: 0, standby: true } });
  const view = screen = await mountScreen(<PortKey bodyId="site" shipId={skiff.id} />,
    stand(board, [skiff, visitor, hull({ id: 'far', dockedBodyId: 'distant', status: 'docked' })]));
  await view.press(view.find('button', names.en.open));
  await view.press(view.find('.port-crew'));
  expect(view.all('.port-payer option')).toHaveLength(2);
  await view.type(view.find('.port-payer'), visitor.id);
  await view.press(view.find('button', names.en.sign));
  const order = view.orders()[0]!.body as PortOrder;
  expect(view.orders()[0]!.path).toBe('/ships/bought/port-services');
  expect(order.payerId).toBe(visitor.id);
  expect(order.lines.map(l => l.service).sort()).toEqual(['fuel_cells', 'water']);
  expect(order.lines.every(l => l.quantity > 0)).toBe(true);
});

it('keeps the original counter name on a private receipt when the ship is gone', async () => {
  const view = screen = await mountScreen(<PortKey />, ({ path }) => {
    if (path === '/fleet') return { body: { ships: [] } };
    if (path === '/port-receipts') return { body: [{
      id: 'ticket', ref: 'ref', bodyId: 'site', port: 'Havre', payerId: 'former', shipId: 'former',
      line: { service: 'landing', quantity: 1, price: prices.landing }, at: '2026-12-27T00:00:00Z',
      state: 'done', paid: { ore: 2 }, fromTankT: 0, delivered: 1, returned: {},
    }] };
  }, 'en');
  await view.press(view.find('button', 'Port receipts'));
  expect(view.find('.port-receipts').textContent).toContain('Havre');
  expect(view.find('.port-receipts').textContent).toContain('2 T');
});

it('can read again when the first landing check fails, without placing an order', async () => {
  let failed = false;
  const view = screen = await mountScreen(<PortKey bodyId="site" shipId={visitor.id} shortcut="landing" />, req => {
    if (req.path.startsWith('/bodies/') && !failed) {
      failed = true;
      return { status: 503, body: { error: 'unavailable' } };
    }
    return stand(board)(req);
  }, 'en');
  await view.press(view.find('button', names.en.open));
  await view.press(view.find('button', 'Read again'));
  expect(view.find('.port-review').textContent).toContain('2 T');
  expect(view.orders()).toHaveLength(0);
});

// A single receipt may name two fuels when a fuel is itself the asking good.
it('names what really left the hold and the tank and shows the signed price on a receipt', async () => {
  const view = screen = await mountScreen(<PortKey />, ({ path }) => {
    if (path === '/fleet') return { body: { ships: [visitor] } };
    if (path === '/port-receipts') return { body: [{
      id: 'ticket', ref: 'ref', bodyId: 'site', port: 'Havre', payerId: visitor.id, shipId: visitor.id,
      line: { service: 'repair', quantity: 3, price: { resource: 'ore', unitT: 2 },
        fuel: { resource: 'fuel_cold', maxT: 6 }, rate: 2 },
      at: '2026-12-27T00:00:00Z', state: 'left', paid: { ore: 3, fuel_cold: 6 }, fromTankT: 5,
      delivered: 2, returned: { ore: 1, fuel_cold: 2 },
    }] };
  }, 'en');
  await view.press(view.find('button', 'Port receipts'));
  const detail = (label: string) => view.all('.port-receipts dl > div')
    .find(el => el.querySelector('dt')?.textContent === label)?.querySelector('dd')?.textContent;
  expect(detail('Price')).toContain('2 T');
  expect(detail('From the hold')).toMatch(/3 T .*1 T .*cold/i);
  expect(detail('From the tank')).toMatch(/5 T .*cold/i);
  expect(detail('In Claims')).toMatch(/1 T .*2 T .*cold/i);
  expect(detail('Paid')).toMatch(/3 T .*6 T .*cold/i);
});
