/** @verifies docs/BACKLOG.md#O1-49 | docs/BACKLOG.md §P2 “Fret de véhicules” | docs/VEHICLE_FREIGHT.md | docs/DESIGN_SYSTEM_APP.md §14.85/14.86 | docs/DAT.md §14.65/14.66 */
import { afterEach, expect, it } from 'vitest';
import type { FreightDeck } from '@atg/shared';
import { mountScreen, type LiveScreen, type Request } from '../testkit/liveScreen';
import { FreightNotice, useVehicleFreight } from './VehicleFreight';

const deck: FreightDeck = {
  port: null, carriers: [],
  vehicles: [{
    kind: 'ship', category: 'cargo', id: '123abcde', name: 'First hauler', issuedName: 'hauler', size: 's', hp: 80,
    carrierId: null, blocked: null,
  }],
};
function Desk({ lang }: { lang: 'en' | 'fr' }) {
  const freight = useVehicleFreight('/planets/home/vehicles', lang, async () => {});
  const vehicle = freight.vehicles[0];
  return <>
    <FreightNotice freight={freight} />
    {vehicle && <button type="button" onClick={() => void freight.send('barque', vehicle, {
      bodyId: 'home', vehicleId: vehicle.id, kind: 'ship', direction: 'load',
    })}>go</button>}
  </>;
}

let screen: LiveScreen;
afterEach(() => screen?.close());
const line = () => screen.all('.vf-receipt').map((e) => e.textContent).join('|');
const open = (lang: 'en' | 'fr', reply: { status?: number; body: unknown }) =>
  mountScreen((l) => <Desk lang={l} />, (r: Request) => (r.method === 'GET' ? { body: deck } : reply), lang);

it('repeats a transfer receipt in either language, whichever one it was sent in', async () => {
  screen = await open('fr', { body: { ok: true } });
  await screen.press(screen.find('button', 'go'));
  const french = line();
  expect(french).toContain('Premier cargo · #123abc');
  const place = screen.all('.vf-receipt')[0];
  await screen.speak('en');
  expect(line()).toBe('Loaded · First hauler · #123abc');
  expect(screen.all('.vf-receipt')[0]).toBe(place);
  await screen.speak('fr');
  expect(line()).toBe(french);
  expect(screen.orders()).toHaveLength(1);
});

it('repeats the reason of a refused transfer without sending it again', async () => {
  screen = await open('en', { status: 409, body: { error: 'insufficient_resources' } });
  await screen.press(screen.find('button', 'go'));
  expect(line()).toBe('Insufficient resources. Check available stock.');
  await screen.speak('fr');
  expect(line()).toBe('Ressources insuffisantes. Vérifiez le stock disponible.');
  expect(screen.orders()).toHaveLength(1);
});
