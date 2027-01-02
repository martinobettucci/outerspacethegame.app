/** @spec docs/BACKLOG.md#O2-22 | docs/BACKLOG.md#O1-115 | docs/FLIGHT.md §19.1 | docs/DESIGN_SYSTEM_APP.md §14.37 | docs/MANUAL_PLAN.md §10.16 */
/** @verifies docs/BACKLOG.md#O2-22 | docs/BACKLOG.md#O1-115 | docs/FLIGHT.md §19.1 | docs/DESIGN_SYSTEM_APP.md §14.37 | docs/MANUAL_PLAN.md §10.16 */
/** The winch says the largest load for the way home in the same kilograms as its hold. */
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import type { GalaxyBody, ShipView } from '../api';
import { LanguageScope } from '../i18n/session';
import { hull } from '../testkit/fixtures';
import { NoxStation } from './NoxStation';
import { returnGauge } from './returnGauge';

vi.mock('./RecoveryWatch', () => ({ Display: () => null }));

const home = { id: 'zemi', name: 'Zemi', x: 54.409, y: 0, owned: true, annihilated: false, bodyType: 'planet', climate: 'temperate' } as GalaxyBody;
// The large hauler of returnGauge.test.ts: 24 t of free hold, 8 t it can bring home.
const ship = hull({
  status: 'hovering', x: 0, y: 0, hoverBodyId: 'aldoth', noxSource: { id: 'aldoth', name: 'Aldoth' }, noxWork: null, harvestRig: true,
  hullSize: 'l', engineType: 'hot', fuel: { hot: 81.9886 }, fuelRatePerDay: -0.8, crewPeople: { human: 8, forged: 0, vess: 0 },
  survival: { food_2: 2.9, water: 2.9, oxygen: 1.75 }, cargo: {}, itemCargo: [], vehicleContainers: 0, containers: 24,
  upgrades: {}, accessories: ['metamorphic_hull', 'harvest_rig'], followShipId: null,
} as unknown as Partial<ShipView>);

describe.each([['en', 'Return limit · 8,000 kg'], ['fr', 'Limite de retour · 8 000 kg']] as const)('the winch, %s', (lang, key) => {
  it('gives the return limit in kilograms, as the hold beside it', () => {
    expect(returnGauge(ship, [home], 1, Date.now())?.maxKg).toBe(8000);
    const read = renderToStaticMarkup(
      <LanguageScope lang={lang}><NoxStation ship={ship} bodies={[home]} refresh={async () => {}} notice={() => {}} /></LanguageScope>,
    ).replace(/<[^>]+>/g, '|').replace(/[\u00a0\u202f]/g, ' ');
    expect(read.split('|')).toContain(key);
  });
});
