/** @spec docs/BACKLOG.md#O1-107 | docs/BACKLOG.md#O5-39 | docs/DAT.md §14.180 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.190 | docs/MANUAL_PLAN.md §10.168 */
/** @verifies docs/BACKLOG.md#O1-116 | docs/BACKLOG.md#O1-107 | docs/BACKLOG.md#O5-39 | docs/DAT.md §14.180 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.190 | docs/MANUAL_PLAN.md §10.168 */
/** @spec docs/BACKLOG.md#O5-39 | docs/GAME_BOOK.md §10 | docs/DESIGN_GUIDE.md §3.2-v2 n | docs/DAT.md §14.180 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.180 | docs/MANUAL_PLAN.md §10.157 */
/** @verifies docs/BACKLOG.md#O5-39 | docs/GAME_BOOK.md §10 | docs/DESIGN_GUIDE.md §3.2-v2 n | docs/DAT.md §14.180 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.180 | docs/MANUAL_PLAN.md §10.157 */
import { emptyResidents } from '@atg/shared';
import { expect, it, vi } from 'vitest';
import type { GalaxyBody, ShipView } from '../api';
import { mountScreen } from '../testkit/liveScreen';
import { SettlementPanel } from './SettlementPanel';

vi.mock('../state', () => ({ useAppState: () => ({ me: null }) }));

it('lists the two states of Forged passengers, outside the ages of the living', async () => {
  const settlerPeoples = emptyResidents();
  settlerPeoples.human = { children: 2, actives: 5, seniors: 3 };
  settlerPeoples.forged = { children: 0, actives: 22, seniors: 32 };
  const ship = { id: 'taxi', status: 'idle', hullCategory: 'cargo', hullSize: 's',
    cargo: {}, itemCargo: [], vehicleContainers: 0, containers: 20, settlers: 64, settlersPax: 80,
    settlerManifest: { children: 2, actives: 27, seniors: 35 }, settlerPeoples } as unknown as ShipView;
  const screen = await mountScreen(lang => <SettlementPanel lang={lang} ship={ship} bodies={[]} fleet={[ship]}
    released={() => {}} refresh={async () => {}} feedback={() => {}} />);
  try {
    expect(screen.find('.people-flow').textContent).toMatch(/Humans 10k2k Children5k Adults3k Seniors.*Forged 54k22k In service32k Worn out/);
    await screen.speak('fr');
    expect(screen.find('.people-flow').textContent).toMatch(/Forgés 54k22k En service32k Usés/);
    expect(screen.requests).toEqual([]);
  } finally { await screen.close(); }
});

it('separates the Forged at the port from those aboard and offers only service and wear', async () => {
  const counts = emptyResidents(), passengers = emptyResidents();
  counts.forged = { children: 0, actives: 28, seniors: 26 };
  passengers.forged = { children: 0, actives: 3, seniors: 1 };
  const home = { id: 'home', owned: true, colony: { port: true }, population: 54,
    peoples: { counts, boardable: counts }, embarkable: counts.forged };
  const ship = { id: 'taxi', status: 'docked', dockedBodyId: home.id, hullCategory: 'cargo', hullSize: 's',
    cargo: {}, itemCargo: [], vehicleContainers: 0, containers: 20, settlers: 4, settlersPax: 80,
    settlerManifest: passengers.forged, settlerPeoples: passengers } as unknown as ShipView;
  const screen = await mountScreen(lang => <SettlementPanel lang={lang} ship={ship}
    bodies={[home as unknown as GalaxyBody]} fleet={[ship]} released={() => {}} refresh={async () => {}} feedback={() => {}} />,
  r => r.path === '/planets/home' ? { body: home } : undefined);
  try {
    expect(screen.find('.people-flow').textContent).toMatch(/Forged 4k3k In service1k Worn out/);
    // The port gives what it holds beside each field, and nowhere else.
    expect(screen.find('.passenger-ages').textContent).toMatch(/In service.*28k home.*Worn out.*26k home/);
    expect(screen.find('.passenger-office').textContent.match(/28k|26k/g)).toHaveLength(2);
    expect(screen.all('.passenger-ages input').map(el => el.getAttribute('aria-label'))).toEqual([
      expect.stringContaining('In service'), expect.stringContaining('Worn out'),
    ]);
    await screen.speak('fr');
    expect(screen.find('.passenger-ages').textContent).toMatch(/En service.*28k.*Usés.*26k/);
    expect(screen.all('.passenger-ages input')).toHaveLength(2);
    expect(screen.orders()).toEqual([]);
  } finally { await screen.close(); }
});

it('leaves the days of a founding to the head of the ship panel', async () => {
  const ship = { id: 'ark', status: 'colonizing', establishesAt: '2099-01-01T00:00:00.000Z', hullCategory: 'civil', hullSize: 'm',
    cargo: {}, itemCargo: [], vehicleContainers: 0, containers: 20, settlers: 0, settlersPax: 80,
    settlerManifest: { children: 0, actives: 0, seniors: 0 }, settlerPeoples: emptyResidents() } as unknown as ShipView;
  const screen = await mountScreen(lang => <SettlementPanel lang={lang} ship={ship} bodies={[]} fleet={[ship]}
    released={() => {}} refresh={async () => {}} feedback={() => {}} />);
  try {
    expect(screen.all('.passenger-office')).toHaveLength(1);
    expect(screen.all('[role="timer"]')).toHaveLength(0);
  } finally { await screen.close(); }
});
