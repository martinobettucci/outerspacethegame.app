/** @spec docs/BACKLOG.md#O3-9 | docs/EXCHANGE.md §§11.4, 11.7, 12 | docs/DESIGN_GUIDE.md §3.5 | docs/DAT.md §14.162 | docs/MANUAL_PLAN.md §10.142 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.164 */
/** @verifies docs/BACKLOG.md#O3-9 | docs/EXCHANGE.md §§11.4, 11.7, 12 | docs/DESIGN_GUIDE.md §3.5 | docs/DAT.md §14.162 | docs/MANUAL_PLAN.md §10.142 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.164 */
import { useState } from 'react';
import { afterEach, describe, expect, it } from 'vitest';
import { ALL_RESOURCE_IDS, type FuelRates } from '@atg/shared';
import { AutoOrders } from '../exchange/AutoOrders';
import type { Decision } from '../exchange/desk';
import { PassageDesk, type CircuitOrder } from '../programmes/PassageDesk';
import { fuelLimitLabels } from '../i18n/fuelLimitLabels';
import { mountScreen, type Found, type LiveScreen } from '../testkit/liveScreen';
import { editLimits, FuelFields, readLimits } from './FuelFields';
import { FuelTender } from './FuelTender';
import { useFuelTender } from './tender';

const rates = Object.fromEntries(ALL_RESOURCE_IDS.map(id =>
  [id, { fuel_cold: 29, fuel_hot: 30, fuel_gas: 31 }])) as FuelRates;
const guard = { limits: { maxFuelT: 25, reserveU: 40 }, byLoadU: [3, 5, 6], reserveU: 3 };
const ship = { id: 'one', name: 'Sloop', autoTrade: [{ resource: 'ore' as const, belowT: 1, buyT: 2 }],
  tankFuel: 'cold', fuelLimits: guard.limits };
let screen: LiveScreen | undefined;
afterEach(async () => { await screen?.close(); screen = undefined; });

async function mark(view: LiveScreen, field: Found) {
  Object.getOwnPropertyDescriptor(Object.getPrototypeOf(field), 'checked')!.set!.call(field, true);
  await view.press(field);
}

function Bill({ delayed }: { delayed?: boolean }) {
  const [amount, setAmount] = useState('1');
  const tender = useFuelTender({ bodyId: 'site', resource: 'ore', dueT: Number(amount),
    keptBy: delayed ? ship.id : undefined,
    purse: { shipId: ship.id, cargo: {}, tank: { fuel: 'fuel_cold', units: 60 } } });
  return <>
    <input className="quantity" value={amount} onChange={event => setAmount(event.target.value)} />
    <FuelTender tender={tender} />
    <output>{JSON.stringify(tender.signature) || tender.reason}</output>
  </>;
}

const service = ({ path }: { path: string }) => path.endsWith('fuel-limits') ? { body: guard }
  : { body: { bodyId: 'site', rates, guard: path.includes('?') ? guard : undefined } };

describe.each(['fr', 'en'] as const)('captain and limits in %s', lang => {
  const t = fuelLimitLabels[lang];

  it('binds the exception to both actual figures and forgets it on a change of bill', async () => {
    const view = screen = await mountScreen(<Bill />, service, lang);
    expect(view.all('.fuel-tender__exception')).toHaveLength(0);
    await mark(view, view.find('input[type=radio]'));
    expect(view.find('output').textContent).toBe(t.confirm);
    const warning = view.find('.fuel-tender__exception');
    expect(warning.textContent).toContain(t.overPrice);
    expect(warning.textContent).toContain(t.overReserve);
    expect(view.find('input[type=checkbox]').checked).toBe(false);
    await mark(view, view.find('input[type=checkbox]'));
    expect(JSON.parse(view.find('output').textContent)).toEqual({ resource: 'fuel_cold', maxT: 29, cross: guard.limits });
    await view.type(view.find('.quantity'), '1.1');
    expect(view.find('output').textContent).toBe(t.confirm);
    await view.type(view.find('.quantity'), '1');
    expect(view.find('input[type=checkbox]').checked).toBe(false);
  });

  it('shows all of the probe tank but spends only the active type', async () => {
    const view = screen = await mountScreen(<Bill />, req => req.path.endsWith('fuel-limits')
      ? { body: { ...guard, limits: { reserveU: 40 }, otherU: 10 } } : service(req), lang);
    await mark(view, view.find('input[type=radio]'));
    expect(view.find('.fuel-tender dl').textContent).toContain('41 u');
    expect(JSON.parse(view.find('output').textContent)).toEqual({ resource: 'fuel_cold', maxT: 29 });
    await view.type(view.find('.quantity'), '2.1');
    expect(view.find('output').textContent).not.toContain('maxT');
    expect(view.all('input[type=checkbox]')).toHaveLength(0);
  });

  it('cannot cross the limits on an offer the host will settle later', async () => {
    const view = screen = await mountScreen(<Bill delayed />, service, lang);
    await mark(view, view.find('input[type=radio]'));
    expect(view.find('output').textContent).toBe(t.delayed);
    expect(view.all('input[type=checkbox]')).toHaveLength(0);
    expect(view.requests.map(r => r.path)).toEqual(['/bodies/site/fuel-rates?shipId=one']);
  });

  it('keeps ship and hover edits separate, shows invalid text and signs only after review', async () => {
    let review: Decision | undefined;
    const view = screen = await mountScreen(<AutoOrders ship={ship} review={next => { review = next; }} />,
      () => ({ body: { ok: true } }), lang);
    const [max, reserve, orderMax, orderReserve] = view.all('.fuel-policy input');
    expect(max!.value).toBe('25');
    await view.type(max!, '-1');
    expect(view.find('button', t.review).disabled).toBe(true);
    expect(view.find('[role=alert]').textContent).toBe(t.invalid);
    await view.type(max!, '29,5');
    await view.type(reserve!, '12.5');
    await view.submit(view.all('form')[0]!);
    expect(view.orders()).toHaveLength(0);
    expect(review!.confirm).toBe(t.save);
    await review!.execute();
    expect(view.orders()[0]).toMatchObject({ path: '/ships/one/fuel-limits', body: { maxFuelT: 29.5, reserveU: 12.5 } });
    await view.type(max!, '25');
    await view.type(reserve!, '40');
    const adopt = view.find('button', t.adopt);
    expect(view.find('.fuel-policy[data-scope=order]').disabled).toBe(true);
    await view.press(adopt);
    expect(view.find('.fuel-policy[data-scope=order]').disabled).toBe(false);
    await view.type(orderMax!, '0');
    await view.type(orderReserve!, '44,5');
    await view.submit(view.all('form')[1]!);
    await review!.execute();
    expect(view.orders()[1]).toMatchObject({ path: '/ships/one/auto-trade', body: { rules: [
      { resource: 'ore', fuelLimits: { maxFuelT: 0, reserveU: 44.5 } },
    ] } });
  });

  it('does not silently sign new fuel terms on editing a previous quantity', async () => {
    let review: Decision | undefined;
    const view = screen = await mountScreen(<AutoOrders ship={ship} review={next => { review = next; }} />,
      () => ({ body: { ok: true } }), lang);
    const amounts = view.all('input[type=number]');
    await view.type(amounts[0]!, '3');
    await view.submit(view.all('form')[1]!);
    await review!.execute();
    expect(view.orders()[0]!.body).toEqual({ rules: [{ resource: 'ore', belowT: 3, buyT: 2 }] });
  });

  it('refuses to sign while the current ship settings are unavailable and can read them again', async () => {
    let retry = false;
    const view = screen = await mountScreen(<Bill />, req =>
      req.path.endsWith('/fuel-limits') && !retry ? { body: { ...guard, byLoadU: [] } } : service(req), lang);
    expect(view.find('[role=alert]').textContent).toContain(t.failed);
    expect(view.all('input[type=radio]')).toHaveLength(0);
    retry = true;
    await view.press(view.find('.fuel-tender__failed button'));
    await mark(view, view.find('input[type=radio]'));
    expect(view.find('output').textContent).toBe(t.confirm);
  });

  it('requires the limits with the rates of a delayed signature and retries the same ship', async () => {
    let retry = false;
    const view = screen = await mountScreen(<Bill delayed />, req =>
      retry ? service(req) : { body: { bodyId: 'site', rates, reserveT: 3 } }, lang);
    expect(view.all('input[type=radio]')).toHaveLength(0);
    expect(view.find('[role=alert]').textContent).toContain(t.failed);
    retry = true;
    await view.press(view.find('.fuel-tender__failed button'));
    await mark(view, view.find('input[type=radio]'));
    expect(view.find('output').textContent).toBe(t.delayed);
    expect(view.requests.map(r => r.path)).toEqual(Array(2).fill('/bodies/site/fuel-rates?shipId=one'));
  });

  it('hands the signed limits to the circuit review and withholds an invalid draft', async () => {
    const seen: CircuitOrder[] = [];
    const view = screen = await mountScreen(<PassageDesk language={lang} busy={false}
      home="North" ports={[{ id: 'south', name: 'South', distance: 18 }]} gates={[]} capacity={4}
      cargo={[{ id: 'ore', name: 'Ore', amount: 4 }, { id: 'carbon', name: 'Carbon', amount: 0 }]}
      shipLimits={guard.limits} onReview={order => seen.push(order)} onCancel={() => {}} />, undefined, lang);
    const field = (name: string) => view.all('input, select').find(e => e.id.endsWith('-' + name))!;
    for (const [name, value] of Object.entries({
      port: 'south', period: '1', outResource: 'ore', outTons: '1', minimum: '1', floor: '0',
      backResource: 'carbon', backTons: '1', maximum: '2',
    })) await view.type(field(name), value);
    await view.submit(view.find('form'));
    expect(seen).toMatchObject([{ fuelLimits: {} }]);
    const [max, reserve] = view.all('.fuel-policy input');
    await view.type(max!, '1001');
    await view.submit(view.find('form'));
    expect(seen).toHaveLength(1);
    expect(view.find('.fuel-policy [role=alert]').textContent).toBe(t.invalid);
    await view.type(max!, '0,75');
    await view.type(reserve!, '46');
    await view.submit(view.find('form'));
    expect(seen[1]?.fuelLimits).toEqual({ maxFuelT: 0.75, reserveU: 46 });
    expect(view.orders()).toHaveLength(0);
  });

  it('shows the stricter combination and can return a circuit to the ship settings', async () => {
    function Circuit() {
      const [draft, change] = useState(() => editLimits({ maxFuelT: 20, reserveU: 8 }));
      return <FuelFields lang={lang} scope="flight" draft={draft} change={change} ship={guard.limits} />;
    }
    const view = screen = await mountScreen(<Circuit />, undefined, lang);
    expect(view.find('[role=status]').textContent).toBe(t.effective('20', '40'));
    await view.press(view.find('button', t.follow));
    expect(view.find('[role=status]').textContent).toBe(t.effective('25', '40'));
  });
});

it('preserves empty fields separately from a zero ceiling and rejects ambiguous quantities', () => {
  expect(readLimits(editLimits())).toEqual({});
  expect(readLimits(editLimits({ maxFuelT: 0 }))).toEqual({ maxFuelT: 0 });
  for (const lang of ['en', 'fr'] as const) {
    const tiny = { maxFuelT: 1.25e-8, reserveU: 7e-7 };
    expect(readLimits(editLimits(tiny, lang))).toEqual(tiny);
  }
  for (const raw of ['1,2.3', '1001', 'Infinity', '-1', '1e3', '0x10']) {
    expect(readLimits({ maxFuelT: raw, reserveU: '' })).toBeNull();
  }
});
