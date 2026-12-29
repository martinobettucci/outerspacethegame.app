/** @spec docs/BACKLOG.md#O6-90 | docs/DAT.md §14.171 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.172 | docs/MANUAL_PLAN.md §10.150 */
/** @verifies docs/BACKLOG.md#O6-90 | docs/DAT.md §14.171 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.172 | docs/MANUAL_PLAN.md §10.150 */
/** @verifies docs/BACKLOG.md#O1-115 | docs/DESIGN_SYSTEM_APP.md §14.204 | docs/MANUAL_PLAN.md §10.182 */
import { afterEach, expect, it, vi } from 'vitest';
import { hull, pilot } from '../testkit/fixtures';
import { mountScreen, type LiveScreen } from '../testkit/liveScreen';
import { FleetScreen } from './FleetScreen';

vi.mock('../state.tsx', () => ({
  useAppState: () => ({ me: pilot, view: { kind: 'galaxy', fleet: true }, setView() {} }),
}));
vi.mock('../audio/useAudio.tsx', () => ({ useAudio: () => ({ manager: { listener: { register() {}, clear() {} } } }) }));
vi.mock('../scenes/three/VesselStage', () => ({ hullPortrait: () => '', VesselStage: () => null }));

let screen: LiveScreen;
afterEach(async () => screen?.close());

it.each([
  ['cold', 'cold engine', 'moteur froid'],
  ['hot', 'hot engine', 'moteur chaud'],
  ['gas', 'gas engine', 'moteur à gaz'],
])('names the %s engine of an unequipped hull when the bridge changes language', async (engineType, en, fr) => {
  screen = await mountScreen((lang) => <FleetScreen lang={lang} />, ({ path }) =>
    path === '/fleet' ? { body: { ships: [hull({ engineType })] } } : undefined);
  const name = () => screen.all('.atg-fleet-actions p')[0]?.textContent;
  expect.soft(name()).toBe(en);
  await screen.speak('fr');
  expect(name()).toBe(fr);
  expect(screen.orders()).toEqual([]);
});

it('writes the crew of a hull once: on its reading, not again on the key that opens the roster', async () => {
  screen = await mountScreen((lang) => <FleetScreen lang={lang} />, ({ path }) =>
    path === '/fleet' ? { body: { ships: [hull()] } } : undefined);
  const key = () => screen.all('.crew-trigger')[0]!;
  expect(key().textContent.trim()).toBe('Crew manifest');
  expect(screen.all('small').map((node) => node.textContent)).toContain('/ 3 aboard');
  await screen.speak('fr');
  expect(key().textContent).not.toMatch(/\d/);
});
