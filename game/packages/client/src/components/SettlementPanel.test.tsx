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
    expect(screen.find('.passenger-list').textContent).toMatch(/2k.*5k.*3k/);
    expect(screen.find('.people-mix').textContent).toMatch(/Forged.*Total 54k.*In service 22k.*Worn out 32k/);
    await screen.speak('fr');
    expect(screen.find('.people-mix').textContent).toMatch(/Forgés.*Total 54k.*En service 22k.*Usés 32k/);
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
    expect(screen.find('.people-mix').textContent).toMatch(/Total 4k.*In service 3k.*Worn out 1k/);
    expect(screen.find('.passenger-office').textContent).toMatch(/Forged at the port.*Total 54k.*In service 28k.*Worn out 26k/);
    expect(screen.all('.passenger-ages input').map(el => el.getAttribute('aria-label'))).toEqual([
      expect.stringContaining('In service'), expect.stringContaining('Worn out'),
    ]);
    await screen.speak('fr');
    expect(screen.find('.passenger-office').textContent).toMatch(/Forgés au port.*Total 54k.*En service 28k.*Usés 26k/);
    expect(screen.all('.passenger-ages input')).toHaveLength(2);
    expect(screen.orders()).toEqual([]);
  } finally { await screen.close(); }
});
