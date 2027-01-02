/** @verifies docs/BACKLOG.md#O5-40 | docs/DESIGN_GUIDE.md §6.4 */
/** @spec docs/BACKLOG.md#O2-51 | docs/DESIGN_GUIDE.md §4.3 | docs/DAT.md §14.155 */
/** @verifies docs/BACKLOG.md#O2-51 | docs/DESIGN_GUIDE.md §4.3 | docs/DAT.md §14.155 */
/** @verifies docs/BALANCE_LOG.md Round 60 | docs/GAME_BOOK.md §12 */
import { describe, expect, it } from 'vitest';
import {
  BUILDINGS, BUILDING_POSTS, FOODS, PEOPLES, ROLE_STAT, SHIP_BUILD_HOURS, UNIT_PRODUCTION_HOURS_BY_DISTRICT_LEVEL,
  buildingBonus, buildingPostSupply, postRecoveryDays, gateBuildHours, governanceMultiplier, governancePrivileges, researchCostFactor, specialityEffects,
  type BuildingKey, type NpcRole, probeBuildCost, serviceRates, siteRate,
} from './index.js';

const person = (role: NpcRole, roll: number) => ({ role, statRolls: { [ROLE_STAT[role]]: roll } });
const keys = Object.keys(BUILDINGS) as BuildingKey[];

describe('a permanent post', () => {
  it('covers the catalogue exactly, including the one right without a quantity', () => {
    expect(Object.keys(BUILDING_POSTS).sort()).toEqual([...keys].sort());
    expect(keys.filter((k) => BUILDING_POSTS[k] === null)).toEqual(['faction_hq', 'solar_field', 'wind_turbine', 'artificial_land']);
    expect(BUILDING_POSTS.spaceport?.roles).toEqual(['engineer', 'pilot']);
  });

  it.each(keys)('%s takes one suitable figure within the limit and nothing from a vacancy', (key) => {
    const post = BUILDING_POSTS[key];
    expect(buildingBonus(key, null)).toBe(0);
    if (post) {
      expect(new Set(post.roles).size).toBe(post.roles.length);
      expect(post.roles.length).toBeGreaterThanOrEqual(1);
      expect(post.roles.length).toBeLessThanOrEqual(3);
      expect(post.effect === 'batches').toBe(!!BUILDINGS[key].batchesPerDayByLevel);
    }
    for (const role of Object.keys(ROLE_STAT) as NpcRole[]) {
      const share = post?.roles.includes(role) ? (['fee', 'studies', 'hails'].includes(post.effect) ? 1 : 0.4) : 0;
      for (const value of [-1, 0, 0.02, 0.12, 0.3, 10, Infinity, NaN]) {
        const bounded = Number.isFinite(value) ? Math.min(0.3, Math.max(0, value)) : 0;
        const bonus = buildingBonus(key, person(role, value));
        expect(bonus).toBeGreaterThanOrEqual(0);
        expect(bonus).toBeLessThanOrEqual(share * 0.3);
        expect(bonus).toBeCloseTo(share * bounded, 12);
      }
      expect(buildingBonus(key, { role, statRolls: {} })).toBe(0);
      expect(buildingBonus(key, person(role, 0.3), false)).toBe(0);
    }
  });

  it('reads the supplies of each people, including alternate food and ambient air', () => {
    for (const people of PEOPLES) {
      expect(buildingPostSupply(people, {}, false)).toBe(false);
      expect(buildingPostSupply(people, { water: 1 }, false)).toBe(false);
      expect(buildingPostSupply(people, { water: 1, fuel_cells: 1 }, true)).toBe(people === 'forged');
      for (const food of FOODS) {
        const stock = { water: 1, [food]: 0.1 };
        expect(buildingPostSupply(people, stock, false)).toBe(people !== 'forged');
        expect(buildingPostSupply(people, stock, true)).toBe(false);
        expect(buildingPostSupply(people, { ...stock, oxygen: 1 }, true)).toBe(people !== 'forged');
      }
    }
  });

  it('waits for all missing supplies and the first usable food without following unrelated slow goods', () => {
    const rates = { ore: 2e-9, water: 4, food_1: 0.01, food_3: 2, oxygen: 0.25, fuel_cells: 0.1 };
    const after = (days: number | null) => days === null ? null : days * 1e9;
    expect(after(postRecoveryDays('human', {}, rates, false))).toBeCloseTo(0.5);
    expect(after(postRecoveryDays('vess', {}, rates, true))).toBeCloseTo(4);
    expect(after(postRecoveryDays('forged', {}, rates, true))).toBeCloseTo(10);
    expect(after(postRecoveryDays('forged', { fuel_cells: 1 }, rates, true))).toBeCloseTo(0.25);
    expect(postRecoveryDays('human', {}, { water: 1, oxygen: 1 }, true)).toBeNull();
    expect(postRecoveryDays('forged', { water: 1 }, { fuel_cells: -1 }, false)).toBeNull();
    expect(postRecoveryDays('vess', { water: 1, food_2: 1 }, rates, false)).toBeNull();
  });

  it('keeps orders on their own site and takes only the strongest shared service', () => {
    const rates = serviceRates([
      { key: 'market', level: 1, workforce: 100, postBonus: 0.1 },
      { key: 'commerce_district', level: 1, workforce: 100, postBonus: 0.12 },
      { key: 'market', level: 1, workforce: 100, postBonus: 0.08 },
      { key: 'shipyard', id: 'a', level: 1, workforce: 10, postBonus: 0.1 },
      { key: 'shipyard', id: 'b', level: 2, workforce: 10 },
    ], { hands: 1, maintained: 1, mix: { forged: 0, vess: 0 }, population: 4000 });
    expect(rates.posts?.limits).toBe(0.12);
    expect(siteRate(rates, 'shipyard', 'a')).toBeCloseTo(siteRate(rates, 'shipyard', 'b') * 1.1);
    expect(siteRate(rates, 'shipyard', 'b')).toBe(siteRate(rates, 'shipyard'));
  });

  it('prices a local gate and a shared gate by the same host service and industrial privilege', () => {
    expect(gateBuildHours(1, 1)).toBe(48);
    expect(gateBuildHours(0.5, 1.12)).toBeCloseTo(24 / 1.12, 9);
  });

  it('cuts the material bill of a probe once, rounding up to the hundredth after the supplements', () => {
    expect(probeBuildCost(1)).toEqual({ ore: 15, silicon: 10 });
    expect(probeBuildCost(2, 0.1)).toEqual({ ore: 31.5, silicon: 18 });
    expect(probeBuildCost(3, 0.0799)).toEqual({ ore: 69.01, silicon: 41.41 });
    expect(probeBuildCost(1, 0.9)).toEqual({ ore: 13.2, silicon: 8.8 });
    expect(probeBuildCost(1, NaN)).toEqual(probeBuildCost(1));
  });

  it('does not present a building holder as a crew member or a governor', () => {
    expect(specialityEffects({ ...person('engineer', 0.24), rarity: 'rare', boundHostType: 'building' })).toEqual([]);
  });
});

describe('Round 60, both ends of a draw with the council', () => {
  it.each([
    { high: false, tonnes: 10.6848, hull: 11.904762, unit: 44.92363, price: 84.6 },
    { high: true, tonnes: 12.32, hull: 5.357143, unit: 29.220779, price: 56.7 },
  ])('strongest pair $high', ({ high, tonnes, hull, unit, price }) => {
    const { g } = governanceMultiplier({ size: high ? 'l' : 'm', installedTiers: high ? [5, 5, 5] : [3], personalShipParked: false });
    const roll = high ? 0.3 : 0.02;
    for (const key of ['mine', 'farm'] as const) {
      const rate = g * (1 + buildingBonus(key, person('engineer', roll)));
      expect(rate).toBeLessThan(1.25);
      expect(BUILDINGS[key].batchesPerDayByLevel![0] * rate).toBeCloseTo(tonnes, 6);
    }
    const yard = governancePrivileges(high ? ['industrialist', 'industrialist', 'industrialist'] : ['civic']);
    const district = governancePrivileges(high ? ['militarist', 'militarist', 'militarist'] : ['militarist']);
    expect(SHIP_BUILD_HOURS.s * yard.industrialDuration / (1 + buildingBonus('shipyard', person('pilot', roll)))).toBeCloseTo(hull, 5);
    expect(UNIT_PRODUCTION_HOURS_BY_DISTRICT_LEVEL[0] * district.militaryInterval / g /
      (1 + buildingBonus('military_district', person('soldier', roll)))).toBeCloseTo(unit, 5);
    const study = buildingBonus('research_center', person('scientist', roll));
    expect(100 * researchCostFactor(high ? ['scientific', 'scientific', 'scientific'] : ['scientific'],
      1, Math.max(high ? 0.3 : 0.06, study))).toBeCloseTo(price, 5);
  });
});
