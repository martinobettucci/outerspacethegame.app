/** @spec docs/BACKLOG.md#O6-95 | docs/DAT.md §14.198 */
/** @verifies docs/BACKLOG.md#O6-95 | docs/DAT.md §14.198 */
import { describe, expect, it, vi } from 'vitest';

const steps: string[] = [];
let now = 1_000;

vi.mock('../../src/db/proofIndustry.js', () => ({
  LOCAL_CAREER_PASSWORD: 'local',
  careers: { commerce: {} },
  beginLocalCareer: async () => ({
    playerId: 'host', bodyId: 'port', spawn: { starterPlanetId: 'port' },
    get nowMs() { return now; },
    tick: async (until: number) => { steps.push(`tick ${now = Math.max(now, until)}`); },
    arrived: () => { steps.push(`arrived ${now}`); },
  }),
}));
vi.mock('../../src/services/players.js', () => ({
  registerPlayer: async (_pool: unknown, who: { displayName: string }) => ({
    playerId: who.displayName,
    spawn: { starterPlanetId: who.displayName, personalShipId: who.displayName },
  }),
}));
vi.mock('../../src/services/planets.js', () => ({ placeBuilding: async () => ({}) }));
vi.mock('../../src/db/finishWorks.js', () => ({ plannedEnd: () => 2_000 }));
vi.mock('../../src/services/world.js', () => ({
  visibleBodies: async () => [{ id: 'port' }, { ownerId: 'Outbound' }, { ownerId: 'Mailboat' }],
}));
vi.mock('../../src/services/diplomacyAccess.js', () => ({ configureAccess: async () => {} }));
vi.mock('../../src/services/ships.js', () => ({
  moveShip: async () => ({ arrivesAt: new Date(5_000), distancePc: 1, fuelBurned: 1 }),
}));
vi.mock('../../src/bourse/readings.js', () => ({
  bourseDesk: async () => ({ places: [], options: [], orders: [], positions: [], depots: [] }),
}));

const { seedClearing } = await import('../../src/db/clearingProof.js');

describe('the clearing house career', () => {
  it('only waits once its visitors have landed, which its margin measures', async () => {
    const log = vi.spyOn(console, 'info').mockImplementation(() => {});
    await seedClearing({ query: async () => ({ rowCount: 1 }) } as never);
    log.mockRestore();
    expect(steps.indexOf('arrived 5000')).toBe(steps.indexOf('tick 5000') + 1);
  });
});
