/** @spec docs/BACKLOG.md#O3-9 | docs/EXCHANGE.md §§11.4, 11.7, 12 | docs/DESIGN_GUIDE.md §3.5 | docs/DAT.md §14.162 | docs/MANUAL_PLAN.md §10.142 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.164 */
/** @verifies docs/BACKLOG.md#O3-9 | docs/EXCHANGE.md §§11.4, 11.7, 12 | docs/DESIGN_GUIDE.md §3.5 | docs/DAT.md §14.162 | docs/MANUAL_PLAN.md §10.142 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.164 */
/** @spec docs/BACKLOG.md#O5-29 | docs/DESIGN_GUIDE.md §6.0 | docs/DAT.md §14.164 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.166 | docs/MANUAL_PLAN.md §10.144 */
/** @verifies docs/BACKLOG.md#O5-29 | docs/DESIGN_GUIDE.md §6.0 | docs/DAT.md §14.164 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.166 | docs/MANUAL_PLAN.md §10.144 */
/** @spec docs/BACKLOG.md#O3-13 | docs/EXCHANGE.md §§11.5, 12 | docs/DAT.md §14.158 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.162 | docs/MANUAL_PLAN.md §10.139 */
/** @verifies docs/BACKLOG.md#O3-13 | docs/EXCHANGE.md §§11.5, 12 | docs/DAT.md §14.158 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.162 | docs/MANUAL_PLAN.md §10.139 */
/** @spec docs/BACKLOG.md#O3-10 | docs/EXCHANGE.md §§11–12 | docs/DAT.md §14.152 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.124, 14.142, 14.156 | docs/MANUAL_PLAN.md §10.133 */
/** @verifies docs/BACKLOG.md#O3-10 | docs/EXCHANGE.md §§11–12 | docs/DAT.md §14.152 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.124, 14.142, 14.156 | docs/MANUAL_PLAN.md §10.133 */
import { DurationProvider } from '../hooks/durations';
import { afterEach, describe, expect, it } from 'vitest';
import { portLineDue, PORT_SERVICES, type PortBoard, type PortOrder, type PortReceipt } from '@atg/shared';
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
    if (path.endsWith('/fuel-limits')) return { body: { limits: {}, byLoadU: [0.2, 1, 2], reserveU: 0.2, approachU: 2 } };
    if (path === '/fleet') return { body: { ships } };
    if (path.endsWith('port-receipts')) return { body: [] };
    if (path.startsWith('/bodies/')) return { body: response };
    if (method === 'POST') {
      const order = body as PortOrder;
      return { body: order.lines.map((line, i): PortReceipt => ({
        id: 'ticket-' + i, ref: order.ref, bodyId: response.bodyId, port: response.name, payerId: order.payerId,
        shipId: ships[0]!.id, line, at: '2026-12-27T00:00:00Z', state: 'done',
        paid: { ore: portLineDue(line) }, fromTankT: 0, delivered: line.quantity, returned: {},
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
  it('quotes both metals, warns and still accepts a repair that will wait at the dock', async () => {
    const ship = hull({ status: 'docked', dockedBodyId: 'site', hull: { ...visitor.hull, hp: 80 }, cargo: { ore: 3 } });
    const read = stand({ ...board, repairRate: 0.24 }, [ship]);
    let signed = false, suspended = false;
    const receipt = { id: 'ticket', ref: 'ref', bodyId: 'site', port: 'Havre', payerId: ship.id, shipId: ship.id,
      line: { service: 'repair', quantity: 1, price: prices.repair }, at: '2026-12-27T00:00:00Z', state: 'open',
      paid: { ore: 1 }, fromTankT: 0, delivered: 0, returned: {}, workId: 'repair' };
    const screenKey = <DurationProvider value={3600}><PortKey bodyId="site" shipId={ship.id} /></DurationProvider>;
    const view = screen = await mountScreen(screenKey, req => {
      if (req.path.endsWith('/suspend')) { suspended = true; return { body: { state: 'suspended' } }; }
      if (req.method === 'POST') { signed = true; return { body: [receipt] }; }
      if (signed && req.path.endsWith('port-receipts')) return { body: [receipt] };
      if (signed && req.path === '/fleet') return { body: { ships: [{ ...ship, aboard: { works: [{
        id: 'repair', kind: 'port', subject: { store: 'ship', name: 'workshop' },
        state: suspended ? 'suspended' : 'waiting', doneMs: 0, totalMs: 1000, waitingFor: ['steel_l','steel_h'],
        asOf: receipt.at, price: { steel_l: 0.1 }, taken: {}, returns: {}, perDay: { steel_l: 2.4 },
      }] } }] } };
      return read(req);
    }, lang);
    await view.press(view.find('button', t.open));
    await view.press(view.find('[data-port-line="repair"] button'));
    const price = view.find('[data-part="dock-steel"]');
    expect(price.textContent).toContain(lang === 'fr' ? 'en jeu' : 'in game');
    expect(price.textContent).toContain(lang === 'fr' ? 'en temps réel' : 'real time');
    expect(price.textContent).toContain(lang === 'fr' ? 'par heure' : 'an hour');
    expect(view.all('[data-part="dock-steel"] li')).toHaveLength(2);
    expect(view.find('.works-short-soon').textContent).toMatch(lang === 'fr' ? /acier/i : /steel/i);
    expect(view.orders()).toHaveLength(0);
    await view.press(view.find('button', t.sign));
    expect(view.find('.port-receipts .order-account').textContent).toMatch(lang === 'fr' ? /acier/i : /steel/i);
    const key = view.find('[data-testid=work-toggle]');
    await view.press(key);
    expect(view.orders()[1]!.path).toBe('/ships/' + ship.id + '/works/repair/suspend');
    expect(view.focused()).toBe(key);
    expect(view.find('.works-account').getAttribute('data-state')).toBe('suspended');
  });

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
    expect(view.find('.port-owner').textContent).toMatch(/500\s*kg/);
    await view.press(view.find('.port-reserves-key'));
    const amount = view.find('.port-floor');
    expect(amount.value).toBe('4500');
    await view.type(amount, '1.9999');
    expect(view.find('.port-save').disabled).toBe(true);
    await view.type(amount, lang === 'fr' ? '3,5' : '3.5');
    await view.press(view.find('.port-save'));
    expect(view.orders()[0]!.body).toEqual({ reserve: 'steel_l', tons: 0.0035 });
    await view.press(view.find('.port-prices-key'));
    await view.press(view.find('[data-port-line="repair"] button'));
    await view.type(view.find('.port-charge'), '');
    expect(view.find('.port-save').disabled).toBe(true);
    await view.type(view.find('.port-charge'), '0');
    expect(view.find('.port-save').disabled).toBe(true);
    await view.type(view.find('.port-charge'), lang === 'fr' ? '2,5' : '2.5');
    await view.type(view.find('.port-ally'), 'half');
    await view.press(view.find('.port-save'));
    expect(view.orders()[1]!.body).toEqual({ service: 'repair', mode: 'fixed', resource: 'ore', unitT: 0.0025, ally: 'half' });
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
  expect(view.find('.port-review').textContent).toMatch(/4\sT/);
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
  expect(view.find('.port-receipts').textContent).toMatch(/2\sT/);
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
  expect(view.find('.port-review').textContent).toMatch(/2\sT/);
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
  expect(detail('Price')).toMatch(/2\sT/);
  expect(detail('From the hold')).toMatch(/3\sT .*1\sT .*cold/i);
  expect(detail('From the tank')).toMatch(/5\sT .*cold/i);
  expect(detail('In Claims')).toMatch(/1\sT .*2\sT .*cold/i);
  expect(detail('Paid')).toMatch(/3\sT .*6\sT .*cold/i);
});

describe.each(['en', 'fr'] as const)('kilograms at the counter in %s', lang => {
  const t = names[lang];
  const water = { ...board, prices: { ...board.prices, water: { resource: 'ore' as const, unitT: 0.025 } } };
  const ship = hull({ dockedBodyId: 'site', status: 'docked', cargo: { ore: 1 },
    survival: { ...visitor.survival, water: 0.1459999 } });
  const decimal = (n: string) => lang === 'fr' ? n.replace('.', ',') : n;
  const text = (node: { textContent: string | null }) => node.textContent!.replace(/\s/g, ' ');

  it('scales a provision price only once, including proposal and half price', async () => {
    const view = screen = await mountScreen(<PortKey bodyId="site" />, stand(own), lang);
    await view.press(view.find('button', t.open));
    expect(text(view.find('[data-port-line="water"]'))).toContain('100 kg');
    await view.press(view.find('[data-port-line="water"] button'));
    expect(view.find('.port-charge').value).toBe('100');
    await view.type(view.find('.port-charge'), '0.0001');
    expect(view.find('.port-charge').getAttribute('aria-invalid')).toBe('true');
    expect(view.find('.port-save').disabled).toBe(true);
    await view.type(view.find('.port-charge'), lang === 'fr' ? '2.501' : '2,501');
    await view.type(view.find('.port-ally'), 'half');
    expect(text(view.find('.port-owner'))).toContain(decimal('2.501') + ' kg');
    expect(text(view.find('.port-owner'))).toContain(decimal('1.251') + ' kg');
    await view.press(view.find('.port-save'));
    expect(view.orders()[0]!.body).toEqual({ service: 'water', mode: 'fixed', resource: 'ore', unitT: 0.02501, ally: 'half' });
  });

  it('keeps a legacy gram per tonne when changing the ally terms', async () => {
    const previous = { ...own, prices: { ...prices, water: { ...prices.water, unitT: 1e-6 } } };
    const view = screen = await mountScreen(<PortKey bodyId="site" />, stand(previous), lang);
    await view.press(view.find('button', t.open));
    await view.press(view.find('[data-port-line="water"] button'));
    expect(view.find('.port-charge').value).toBe(decimal('0.0001'));
    await view.type(view.find('.port-ally'), 'half');
    await view.press(view.find('.port-save'));
    expect(view.orders()[0]!.body).toMatchObject({ service: 'water', ally: 'half', unitT: 1e-6 });
  });

  it('requires a whole gram when the owner changes the payment good on an old price', async () => {
    const previous = { ...own, prices: { ...prices, water: { ...prices.water, unitT: 1e-6 } } };
    const view = screen = await mountScreen(<PortKey bodyId="site" />, stand(previous), lang);
    await view.press(view.find('button', t.open));
    await view.press(view.find('[data-port-line="water"] button'));
    await view.type(view.find('.port-resource'), 'carbon');
    expect(view.find('.port-save').disabled).toBe(true);
    await view.type(view.find('.port-charge'), decimal('0.001'));
    await view.press(view.find('.port-save'));
    expect(view.orders()[0]!.body).toMatchObject({ service: 'water', resource: 'carbon', unitT: 0.00001 });
  });

  it('keeps fuel in tank units while quoting and charging kilograms per unit', async () => {
    const pump = { ...board, prices: { ...prices, fuel_cold: { resource: 'ore' as const, unitT: 0.0025 } } };
    const view = screen = await mountScreen(<PortKey bodyId="site" shipId={ship.id} />, stand(pump, [ship]), lang);
    await view.press(view.find('button', t.open));
    expect(text(view.find('[data-port-line="fuel_cold"]'))).toContain(decimal('2.5') + ' kg');
    await view.press(view.find('[data-port-line="fuel_cold"] button'));
    await view.type(view.find('.port-amount'), '2');
    expect(text(view.find('.port-payment'))).toContain('2 u');
    expect(text(view.find('.port-payment'))).toContain('5 kg');
    expect(text(view.find('.port-left'))).toContain('12 u');
    await view.press(view.find('button', t.sign));
    expect(view.orders()[0]!.body).toMatchObject({ lines: [{ service: 'fuel_cold', quantity: 2, price: pump.prices.fuel_cold }] });
    expect(text(view.find('.port-receipts'))).toContain('2 u');
    expect(text(view.find('.port-receipts'))).toContain('5 kg');
  });

  it('sends four kilograms, shows the full charge and reuses the quoted basis on the receipt', async () => {
    const view = screen = await mountScreen(<PortKey bodyId="site" shipId={ship.id} />, stand(water, [ship]), lang);
    await view.press(view.find('button', t.open));
    const offer = text(view.find('[data-port-line="water"]'));
    expect(offer).toContain(decimal('2.5') + ' kg');
    expect(offer).toContain('100 kg');
    await view.press(view.find('[data-port-line="water"] button'));
    const field = view.find('.port-amount');
    await view.type(field, '4,001');
    expect(view.find('button', t.sign).disabled).toBe(true);
    await view.type(field, '3.0001');
    expect(field.getAttribute('aria-invalid')).toBe('true');
    await view.press(view.find('.port-number button'));
    expect(field.value).toBe('4');
    expect(text(view.find('.port-payment'))).toContain(decimal('0.1') + ' kg');
    expect(text(view.find('.port-left'))).toContain(decimal('999.9') + ' kg');
    expect(view.orders()).toHaveLength(0);
    await view.press(view.find('button', t.sign));
    expect(view.orders()[0]!.body).toMatchObject({ lines: [{ service: 'water', quantity: 0.004, price: water.prices.water }] });
    for (const n of ['100', '2.5', '4', '0.1']) expect(text(view.find('.port-receipts'))).toContain(decimal(n) + ' kg');
  });

  it('uses the same mass for a gram order, missing good, chosen fuel and signed maximum', async () => {
    const poor = { ...ship, cargo: {} };
    const view = screen = await mountScreen(<PortKey bodyId="site" shipId={poor.id} />, stand(water, [poor]), lang);
    await view.press(view.find('button', t.open));
    await view.press(view.find('[data-port-line="water"] button'));
    await view.type(view.find('.port-amount'), lang === 'fr' ? '0.001' : '0,001');
    await chooseFuel(view, 0);
    expect(text(view.find('.fuel-tender'))).toContain(decimal('0.000025') + ' kg');
    expect(text(view.find('.port-payment'))).toContain(decimal('0.00005') + ' kg');
    await view.press(view.find('button', t.sign));
    expect(view.orders()[0]!.body).toMatchObject({ lines: [{ service: 'water', quantity: 1e-6,
      fuel: { resource: 'fuel_cold', maxT: 5e-8 } }] });
  });
});

it.each(['en', 'fr'] as const)('checks the second line against the actual remainder and signs only that exception in %s', async lang => {
  const payer = { ...visitor, cargo: {} };
  const t = names[lang];
  const view = screen = await mountScreen(<PortKey bodyId="site" shipId={payer.id} />, req =>
    req.path.endsWith('/fuel-limits') ? { body: { limits: { reserveU: 5 }, byLoadU: [1], reserveU: 1, approachU: 3 } }
      : stand(board, [payer])(req), lang);
  await view.press(view.find('button', t.open));
  await view.press(view.find('button', lang === 'fr' ? 'Se poser' : 'Land'));
  await chooseFuel(view, 0);
  await chooseFuel(view, 3);
  expect(view.find('.port-left').textContent).toContain('4 u');
  expect(view.find('button', t.sign).disabled).toBe(true);
  expect(view.all('.fuel-tender__exception')).toHaveLength(1);
  const allow = view.find('.fuel-tender__exception input');
  Object.getOwnPropertyDescriptor(Object.getPrototypeOf(allow), 'checked')!.set!.call(allow, true);
  await view.press(allow);
  await view.press(view.find('button', t.sign));
  const order = view.orders()[0]!.body as PortOrder;
  expect(order.lines.map(l => l.fuel)).toEqual([
    { resource: 'fuel_cold', maxT: 4 },
    { resource: 'fuel_cold', maxT: 2, cross: { reserveU: 5 } },
  ]);
  expect(view.requests.filter(r => r.path.endsWith('/fuel-limits'))).toHaveLength(1);
});
