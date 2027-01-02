/** @spec docs/BACKLOG.md#O2-40 | docs/DESIGN_GUIDE.md §§4.2, 6, 11.4 */
/** @verifies docs/BACKLOG.md#O2-40 | docs/DESIGN_GUIDE.md §§4.2, 6, 11.4 | docs/BALANCE_LOG.md Round 38 */
import { describe, expect, it } from 'vitest';
import {
  MAX_RESEARCH_DISCOUNT, MIN_CREW, PINGS_PER_DAY, ROLE_STAT, SETTLER_TRIP_RISK_BASE,
  SPECIALITY_MAX_ROLL, combatStats, diplomaticAllowance, exchangeHouseFeeBp, researchCostFactor,
  rollPodNpc, settlerTripRisk, specialityEffects, specialityHails, specialityRoll, SeededStream,
  type NpcRole, type Rarity,
} from './index.js';

const roles = Object.keys(ROLE_STAT) as NpcRole[];
const holder = (role: NpcRole, roll: number, rarity: Rarity = 'rare', boundHostType?: string) =>
  ({ role, rarity, boundHostType, statRolls: { [ROLE_STAT[role]]: roll } });

describe('the figure of a card', () => {
  it('reads only the statistic of the role and refuses what no pod can draw', () => {
    for (const role of roles) expect(specialityRoll(role, { [ROLE_STAT[role]]: 0.12 })).toBe(0.12);
    expect(specialityRoll('engineer', { combat_bonus: 0.2 })).toBe(0);
    expect(specialityRoll('engineer', { industry_bonus: 9 })).toBe(SPECIALITY_MAX_ROLL);
    for (const bad of [-1, 'x', null, Infinity, NaN])
      expect(specialityRoll('engineer', { industry_bonus: bad })).toBeLessThanOrEqual(0);
    expect(specialityRoll('pilot', null)).toBe(0);
  });

  it('covers every draw of a pod', () => {
    for (let i = 0; i < 400; i += 1) {
      const npc = rollPodNpc(new SeededStream('speciality', String(i)));
      const roll = npc.statRolls[ROLE_STAT[npc.role]]!;
      expect(specialityRoll(npc.role, npc.statRolls)).toBe(roll);
      expect(specialityEffects(npc).length).toBeGreaterThan(0);
    }
  });

  it('gives a worse and a better draw a different figure, for every role', () => {
    for (const role of roles) {
      const value = (roll: number) => specialityEffects(holder(role, roll, 'common'))[0]!.value;
      expect(value(0.05)).toBeGreaterThan(value(0.02));
    }
  });
});

describe('the place where it works', () => {
  const kinds = (role: NpcRole, rarity: Rarity, host?: string) =>
    specialityEffects(holder(role, 0.1, rarity, host)).map((e) => e.kind);

  it('never announces an office to a person who cannot govern', () => {
    for (const role of roles)
      expect(specialityEffects(holder(role, 0.05, 'uncommon')).some((e) => e.post === 'seat')).toBe(false);
    expect(kinds('merchant', 'rare')).toEqual(['houseFeePaid', 'houseFeeEarned']);
    expect(kinds('soldier', 'rare')).toEqual(['batteryFire', 'groundFire']);
  });

  it('keeps only what the present post gives', () => {
    expect(kinds('merchant', 'rare', 'ship')).toEqual(['houseFeePaid']);
    expect(kinds('merchant', 'rare', 'planet')).toEqual(['houseFeeEarned']);
    expect(kinds('soldier', 'rare', 'planet')).toEqual(['groundFire']);
    expect(kinds('engineer', 'rare', 'planet')).toEqual(['buildTime']);
    expect(kinds('pilot', 'rare', 'planet')).toEqual([]);
  });

  it('gives the pilot the risk really removed, never the draw', () => {
    const value = (roll: number) => specialityEffects(holder('pilot', roll, 'legendary', 'ship'))[0]!.value;
    for (const roll of [0.02, 0.06, 0.18]) {
      expect(value(roll)).toBeCloseTo(roll / 6, 10);
      expect(value(roll)).toBeCloseTo(SETTLER_TRIP_RISK_BASE - settlerTripRisk([roll]), 12);
    }
    expect(value(SPECIALITY_MAX_ROLL)).toBeCloseTo(SETTLER_TRIP_RISK_BASE, 12);
    expect(value(SPECIALITY_MAX_ROLL)).toBeLessThanOrEqual(SETTLER_TRIP_RISK_BASE);
  });
});

describe('the figure as the rules apply it', () => {
  it('turns two points into a hail, one at least', () => {
    expect([0, 0.004, 0.02, 0.12, 0.3].map(specialityHails)).toEqual([0, 1, 1, 6, 15]);
    expect(diplomaticAllowance(0, 0, 6).maxPings).toBe(PINGS_PER_DAY + 6);
    expect(diplomaticAllowance(0, 0, 6).maxShares).toBe(diplomaticAllowance(0, 0).maxShares);
  });

  it('raises the house fee in office and lowers it aboard', () => {
    const base = exchangeHouseFeeBp(0);
    expect(exchangeHouseFeeBp(0, 0.2)).toBeCloseTo(base * 1.2);
    expect(exchangeHouseFeeBp(0, 0, 0.2)).toBeCloseTo(base * 0.8);
    expect(exchangeHouseFeeBp(0, 0, SPECIALITY_MAX_ROLL)).toBeGreaterThan(0);
  });

  it('replaces the grade of a scientist and stays under the cap', () => {
    expect(researchCostFactor(['civic'], 0, 0.12)).toBeCloseTo(0.88);
    expect(researchCostFactor(['civic'], 3, SPECIALITY_MAX_ROLL)).toBeGreaterThanOrEqual(1 - MAX_RESEARCH_DISCOUNT);
  });

  it('strengthens the batteries of a soldier in the air and on the ground', () => {
    const fit = { category: 'combat' as const, size: 'm' as const, crew: MIN_CREW.m, fuel: 50,
      upgrades: {}, anchored: false, externalObs: false };
    const plain = combatStats(fit), led = combatStats({ ...fit, fireBonus: 0.2 });
    expect(led.air).toBeCloseTo(plain.air * 1.2);
    expect(led.ground).toBeCloseTo(plain.ground * 1.2);
    expect(led).toMatchObject({ mitigation: plain.mitigation, speed: plain.speed, rangePc: plain.rangePc });
    expect(combatStats({ ...fit, fuel: 0, fireBonus: 0.2 }).air).toBe(0);
  });
});
