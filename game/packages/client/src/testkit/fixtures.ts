/** @spec docs/BACKLOG.md#O2-38 | docs/DAT.md §14.90 */
/** @spec docs/BACKLOG.md#O1-49 | docs/DESIGN_SYSTEM_APP.md §14.85 | docs/DAT.md §14.65 */
/** @verifies docs/BACKLOG.md#O1-49 | docs/DAT.md §14.65 */
import type { GalaxyBody, Me, ShipView } from '../api';

/** One stopped, fuelled and crewed cargo hull. Each test changes only what it needs. */
export const hull = (changes: Partial<ShipView> = {}) =>
  ({
    id: '11111111-1111-4111-8111-111111111111', name: 'Brave Loutre', hullCategory: 'cargo', hullSize: 'm', status: 'idle', x: 10, y: 10,
    dockedBodyId: null, hoverBodyId: null, cargo: {}, containers: 8, settlers: 0,
    settlerManifest: { children: 0, actives: 0, seniors: 0 }, settlersPax: 0, passengerRisk: 0, mixedOrigin: false,
    establishesAt: null, retrievesAt: null, autoTrade: [], probeLevel: 0, harvestRig: false, harvestingStarId: null,
    hull: { hp: 100, maxHp: 100, wearPerDay: 0 }, shields: { hot: false, cold: false, radio: false },
    morphingShield: null, morphCompletesAt: null, accessories: [], upgrades: {}, conversions: {}, installingItem: null,
    installCompletesAt: null, itemCargo: [], vehicleContainers: 0, followShipId: null, crusader: null,
    junkCollector: false, claimRig: false, claimingTargetId: null, claimsAt: null, fuelOrder: ['cold', 'hot', 'gas'],
    fuel: { cold: 10, hot: 0, gas: 0 }, fuelType: 'cold', engineType: 'cold', transfer: null, anchoredProbeId: null,
    fuelRatePerDay: 0, fuelAsOf: null, tankU: 100, crewCount: 5, crewPeople: { human: 5, forged: 0, vess: 0 },
    survival: { food: 1, cultured: 0, water: 1, oxygen: 1, cells: 0, silicon: 0, standby: false, watch: { human: 5, forged: 0, vess: 0 } },
    fleeArmed: false, mission: null, ...changes,
  }) as unknown as ShipView;

export const sun = (changes: Partial<GalaxyBody> = {}) =>
  ({
    id: 'sun-1', name: 'Ryne Alpha', bodyType: 'star', x: 10.5, y: 10, owned: false, ownerId: null, ownerName: null,
    starFuelType: 'cold', starFieldPc: 1, quality: null, isStarter: false, ...changes,
  }) as unknown as GalaxyBody;

export const pilot = { timeScale: 1, player: { id: 'pilot-1', displayName: 'Loutre', politics: 'industrialist' }, planets: [] } as
  unknown as Me;

/** @spec docs/BACKLOG.md#O5-28 | docs/DAT.md §14.143. The store that the works of
 * a test world read: its own stock, one real day for a game day. */
export const withStore = <W extends { stock: Readonly<Record<string, { amount: number; ratePerDay: number }>> }>(world: W, over: object = {}): W =>
  Object.defineProperty(world, 'worksStore', {
    enumerable: true, configurable: true,
    get(this: W) {
      const read = (key: 'amount' | 'ratePerDay') => Object.fromEntries(Object.entries(this.stock).map(([good, line]) => [good, line[key]]));
      return { stock: read('amount'), base: read('ratePerDay'), kept: {}, queue: [], dayMs: 86_400_000, ...over };
    },
  });
