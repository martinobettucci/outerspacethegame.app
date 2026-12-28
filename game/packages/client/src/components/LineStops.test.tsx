/** @spec docs/BACKLOG.md#O2-47 | docs/FLIGHT.md §29 | docs/DESIGN_SYSTEM_APP.md §14.165 */
/** @verifies docs/BACKLOG.md#O2-47 | docs/FLIGHT.md §29 | docs/DESIGN_SYSTEM_APP.md §14.165 | docs/MANUAL_PLAN.md §10.143 */
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, expect, it } from 'vitest';
import { lineReserves, type LineJourney, type LineWorld } from '@atg/shared';
import { hull } from '../testkit/fixtures';
import { mountScreen, type LiveScreen } from '../testkit/liveScreen';
import { OperationsLog } from '../watch/expeditionReadings';
import { LinePanel, StopList, WorldToll } from './LineStops';

const world: LineWorld = { id: 'secret-id', name: 'Antarès', x: 25, y: 1, toll: { resource: 'ore', tons: 2 } };
const line: LineJourney = {
  from: { x: 0, y: 0, name: 'Éole' }, to: { x: 50, y: 0, name: 'Argo' },
  stops: [], arrival: null, free: false,
  held: { ticket: 'ticket', world, until: 10_000, paid: false, extended: false,
    returning: false, together: false, surprise: true, reason: 'toll', onwardFuel: 5, returnFuel: 6 },
};
let screen: LiveScreen | undefined;
afterEach(async () => { await screen?.close(); screen = undefined; });

it.each(['en', 'fr'] as const)('gives every leg the same warning and reads only charted stops in %s', lang => {
  const panel = (stops: LineWorld[]) => renderToStaticMarkup(
    <StopList lang={lang} stops={stops} reserve={lineReserves(4, stops.length, 0.2)} scale={3600} warning/>);
  const empty = panel([]), one = panel([world]);
  expect(empty).not.toContain('Antarès');
  expect(one).toContain('Antarès');
  expect(one).not.toContain('secret-id');
  expect(one).toContain(lang === 'fr' ? 'Minerai' : 'Ore');
  const warning = (html: string) => html.match(/class="line-warning">([^<]+)/)?.[1];
  expect(warning(empty)).toBeTruthy();
  expect(warning(empty)).toEqual(warning(one));
});

it('offers a fuel choice, keeps it through a language change and signs only the missing part', async () => {
  const ship = hull({ line, status: 'hovering', cargo: { ore: 1 } });
  screen = await mountScreen(<LinePanel ship={ship} refresh={async () => {}} />, req =>
    req.path.endsWith('/fuel-limits') ? { body: { limits: {}, byLoadU: [0], reserveU: 0 } } : req.path.endsWith('/fuel-rates') ? { body: { bodyId: world.id,
      rates: { ore: { fuel_cold: 0.5, fuel_hot: 1, fuel_gas: 3 } } } } : { body: { line: null } });
  expect(screen.find('button', /Pay/).disabled).toBe(true);
  const field = screen.all('.fuel-tender input')[0]!;
  Object.getOwnPropertyDescriptor(Object.getPrototypeOf(field), 'checked')!.set!.call(field, true);
  await screen.press(field);
  await screen.speak('fr');
  expect(screen.orders()).toHaveLength(0);
  await screen.press(screen.find('button', /Payer/));
  expect(screen.orders()).toHaveLength(0);
  await screen.press(screen.find('button', /Confirmer.*0|Confirmer.*500/));
  expect(screen.orders()).toEqual([{ method: 'POST', path: '/ships/' + ship.id + '/stop',
    body: { ticket: 'ticket', action: 'pay', price: world.toll, fuel: { resource: 'fuel_cold', maxT: 0.5 } } }]);
});

it('lets the captain reconsider the good and retry a return after refuelling', async () => {
  const ship = hull({ line, status: 'hovering', cargo: { ore: 3 } });
  screen = await mountScreen(<LinePanel ship={ship} refresh={async () => {}} />, () => ({ body: {} }));
  await screen.press(screen.find('button', /Pay.*Ore/));
  await screen.press(screen.find('button', /Cancel payment/));
  expect(screen.orders()).toHaveLength(0);
  await screen.close();
  const stopped = { ...line, held: { ...line.held!, returning: true, reason: 'fuel' as const } };
  screen = await mountScreen(<LinePanel ship={{ ...ship, line: stopped }} refresh={async () => {}} />, () => ({ body: {} }));
  expect(screen.find('span', /Refuel/)).toBeTruthy();
  await screen.press(screen.find('button', /Retry return/));
  expect(screen.orders()[0]?.body).toEqual({ ticket: 'ticket', action: 'return' });
});

it('names the start on refusal and sends no payment', async () => {
  const ship = hull({ line, status: 'hovering', cargo: { ore: 3 } });
  screen = await mountScreen(<LinePanel ship={ship} refresh={async () => {}} />, () => ({ body: {} }), 'fr');
  await screen.press(screen.find('button', /Refuser.*Éole/));
  expect(screen.orders()[0]?.body).toEqual({ ticket: 'ticket', action: 'return' });
});

it('keeps the posted toll distinct from the ability to edit it', () => {
  const shown = (owned: boolean) => renderToStaticMarkup(
    <WorldToll world={{ ...world, lineToll: world.toll, owned }} refresh={() => {}} />);
  expect(shown(false)).toContain('Ore');
  expect(shown(false)).not.toContain('<input');
  expect(shown(true)).toContain('<input');
});

it('opens a French toll in kilograms and accepts only a valid exchange amount', async () => {
  const chart = { id: world.id, owned: true, lineToll: { resource: 'ore' as const, tons: 0.000125 } };
  screen = await mountScreen(<WorldToll world={chart} refresh={() => {}} />, () => ({ body: {} }), 'fr');
  const field = screen.all('input')[0]!;
  expect(field.value).toBe('0,125');
  for (const raw of ['0,0001', '0x10', '1e100', '1000000001', '-1']) {
    await screen.type(field, raw);
    expect(screen.find('button', /Fixer/).disabled).toBe(true);
    expect(field.getAttribute('aria-invalid')).toBe('true');
    expect(screen.find('p', /Indiquez une masse/)).toBeTruthy();
  }
  await screen.type(field, '12,5');
  expect(field.getAttribute('aria-invalid')).toBeNull();
  await screen.press(screen.find('button', /Fixer/));
  expect(screen.orders()).toEqual([{ method: 'POST', path: '/planets/' + chart.id + '/line-toll',
    body: { price: { resource: 'ore', tons: 0.0125 } } }]);
});

it.each(['en', 'fr'] as const)('shows a stopped wing instead of an expired arrival in %s', lang => {
  const panel = renderToStaticMarkup(<OperationsLog lang={lang} data={{
    missions: [{ id: 'm', name: 'Oriel', kind: 'relief', result: 'flying', dueAt: null, startedAt: 10, leg: 1 }],
    contacts: [], wings: [], battles: [], records: [],
  }} now={2000} busy={false} track={() => {}} halt={() => {}} watch={() => {}}/>);
  expect(panel).toContain(lang === 'fr' ? 'En escale' : 'At a stop');
  expect(panel).not.toContain('NaN');
});
