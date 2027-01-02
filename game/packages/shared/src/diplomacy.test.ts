/** @verifies docs/BACKLOG.md#O5-23 | docs/DESIGN_GUIDE.md §3.4.1 */
/** @verifies docs/BACKLOG.md#O3 | docs/DIPLOMACY.md §1–§6 | docs/DESIGN_GUIDE.md §3.2/§4.1/§5.1/§6/§8/§15 | docs/MANUAL_PLAN.md §5. */
import { describe, expect, it } from 'vitest';
import {
  GOVERNANCE_PRIVILEGE_CAP, NEIGHBOUR_PC, diplomaticAllowance, discountedUnlockCost,
  governancePrivileges, permitsVisit, researchCostFactor, validReportPrice, type PortVisit,
} from './diplomacy.js';
import { canAcceptLanding, type DockedHull } from './docks.js';
import { illnessDeltaV2 } from './popv2.js';
import { SERVICE_FLOOR } from './serviceCrew.js';
import { EXCHANGE_MAX_T, EXCHANGE_MIN_T } from './exchange.js';
import type { Archetype } from './types.js';

describe('O3 · known worlds, contacts and rights', () => {
  const ordinary: PortVisit = {
    policies: ['self'], ally: false, excluded: false, directDistancePc: null,
    neutralGround: false, sanctuary: false, combatGrant: false, category: 'cargo', size: 's',
  };
  const admitted = (options: Partial<PortVisit>) => permitsVisit({ ...ordinary, ...options });

  it('distinguishes known allies from a direct flight from a neighbouring planet', () => {
    expect(admitted({ ally: true })).toBe(false);
    expect(admitted({ policies: ['friends'], directDistancePc: 1 })).toBe(false);
    expect(admitted({ policies: ['self', 'friends'], ally: true })).toBe(true);
    for (const distance of [null, -1, NEIGHBOUR_PC + 0.0001, NaN]) {
      expect(admitted({ policies: ['neighbours'], ally: true, directDistancePc: distance })).toBe(false);
    }
    for (const distance of [1, NEIGHBOUR_PC]) {
      expect(admitted({ policies: ['self', 'neighbours'], directDistancePc: distance })).toBe(true);
    }
    expect(admitted({ policies: ['everyone'], excluded: true, ally: true })).toBe(false);
  });

  it('respects neutral ground, sovereign travel and automated probes', () => {
    for (const category of ['cargo', 'civil']) {
      expect(admitted({ category, neutralGround: true })).toBe(true);
      expect(admitted({ category, neutralGround: true, excluded: true })).toBe(false);
      expect(admitted({ category, neutralGround: true, policies: [] })).toBe(false);
    }
    expect(admitted({ category: 'personal', policies: ['everyone'], neutralGround: true })).toBe(false);
    expect(admitted({ category: 'personal', policies: [], ally: true })).toBe(true);
    expect(admitted({ category: 'personal', ally: true, excluded: true })).toBe(false);
    expect(admitted({ category: 'probe', policies: ['everyone'], ally: true })).toBe(false);
  });

  it('always requires a combat clearance inside sanctuary, in addition to ordinary berth rules', () => {
    const light = { category: 'combat', size: 's', policies: [] };
    const medium = { category: 'combat', size: 'm', ally: true, sanctuary: true };
    expect(admitted(light)).toBe(true);
    expect(admitted({ ...light, sanctuary: true, ally: true })).toBe(false);
    expect(admitted({ ...light, sanctuary: true, combatGrant: true })).toBe(true);
    expect(admitted({ ...light, sanctuary: true, combatGrant: true, excluded: true })).toBe(false);
    expect(admitted({ ...medium, policies: ['everyone'] })).toBe(false);
    expect(admitted({ ...medium, combatGrant: true })).toBe(false);
    expect(admitted({ ...medium, policies: ['friends'], combatGrant: true })).toBe(true);
    expect(admitted({ ...medium, policies: ['everyone'], combatGrant: true, size: 'l' })).toBe(false);
  });

  it('assigns the smallest reserved docks to the right visitor class with larger docks as overflow', () => {
    const one = [{ level: 1, reservedForSelf: 1, reservedForAllies: 1 }];
    const two = [{ level: 2, reservedForSelf: 1, reservedForAllies: 1 }];
    const owner: DockedHull = { size: 's', isOwner: true };
    const visitor: DockedHull = { size: 's', isOwner: false };
    const ally: DockedHull = { ...visitor, isAlly: true };
    expect(canAcceptLanding(one, [], visitor).ok).toBe(false);
    expect(canAcceptLanding(one, [], ally).ok).toBe(true);
    expect(canAcceptLanding(one, [ally], ally).ok).toBe(false);
    expect(canAcceptLanding(one, [ally], owner).ok).toBe(true);
    expect(canAcceptLanding(one, [ally, owner], owner).ok).toBe(false);
    expect(canAcceptLanding(two, [visitor], visitor)).toMatchObject({
      ok: true, visitorPool: { s: 0, m: 2, l: 0 },
    });
    expect(canAcceptLanding(two, [visitor, visitor], visitor).ok).toBe(false);
    expect(canAcceptLanding(two, [visitor, visitor], ally).ok).toBe(true);
    expect(canAcceptLanding(two, [visitor, visitor, ally], owner).ok).toBe(true);
    const mid: DockedHull = { ...visitor, size: 'm' };
    expect(canAcceptLanding(two, [mid, mid], { ...mid, isAlly: true }).ok).toBe(false);
  });
});

describe('O3 · sovereign benefits', () => {
  const values = (archetype: Archetype, key: keyof ReturnType<typeof governancePrivileges>) =>
    [0, 1, 2, GOVERNANCE_PRIVILEGE_CAP, GOVERNANCE_PRIVILEGE_CAP + 2].map((n) =>
      governancePrivileges(Array.from({ length: n }, () => archetype))[key]);

  it('caps the benefit of each profession independently of unrelated voices', () => {
    expect(values('industrialist', 'industrialDuration')).toEqual([1, 0.75, 0.6, 0.5, 0.5]);
    expect(values('civic', 'illnessDecay')).toEqual([1, 2, 2.5, 3, 3]);
    expect(values('civic', 'settlerRisk')).toEqual([1, 1 / 2, 1 / 3, 1 / 4, 1 / 4]);
    expect(values('civic', 'landingWear')).toEqual([0.01, 0, 0, 0, 0]);
    expect(values('militarist', 'militaryInterval')).toEqual([1, 1, 0.85, 0.75, 0.75]);
    expect(values('mercantile', 'mercantileLimit')).toEqual([1, 1, 1.5, 2, 2]);
    expect(values('scientific', 'scientificDiscount')).toEqual([0, 0, 0.05, 0.1, 0.1]);
    expect(values('diplomatic', 'extraPings')).toEqual([0, 0, 10, 20, 20]);
    expect(values('diplomatic', 'extraShares')).toEqual([0, 0, 2, 4, 4]);
    expect(governancePrivileges(['militarist', 'civic', 'industrialist', 'diplomatic'])).toMatchObject({
      militaryEnabled: false, instantRetool: false, neutralGround: true, illnessDecay: 2,
    });
    expect(governancePrivileges(['militarist']).militaryEnabled).toBe(true);
    expect(governancePrivileges(['industrialist']).instantRetool).toBe(true);
  });

  it('accelerates only the recovery term in the illness curve', () => {
    const civic = governancePrivileges(['civic', 'civic']);
    expect(illnessDeltaV2(0, 0.8, false, civic.illnessDecay)).toBeCloseTo(-0.1);
    expect(illnessDeltaV2(0.1, 0.8, true, civic.illnessDecay) -
      illnessDeltaV2(0.1, 0.8, true)).toBeCloseTo(-0.06);
  });

  it('adds the existing district levels and extra diplomatic voices to the base allowance', () => {
    expect(diplomaticAllowance(0, 0)).toEqual({ maxPings: 20, maxShares: 2 });
    expect(diplomaticAllowance(3, 2)).toEqual({ maxPings: 70, maxShares: 12 });
    expect(diplomaticAllowance(6, 4)).toEqual({ maxPings: 120, maxShares: 22 });
  });

  it('multiplies research discounts, caps them once, then rounds the paid bundle upwards', () => {
    const rate = researchCostFactor(['scientific', 'scientific'], 2, 0.15);
    expect(rate).toBeCloseTo(0.8 * 0.95 * 0.85);
    expect(discountedUnlockCost({ ore: 1, crystal_any: 12, silicon: 250 }, rate))
      .toEqual({ ore: 0.65, crystal_any: 7.76, silicon: 161.5 });
    expect(researchCostFactor(['scientific', 'scientific', 'scientific'], 3, 0.5)).toBe(0.5);
    expect(discountedUnlockCost({ ore: 7 }, 0.01)).toEqual({ ore: 3.5 });
    expect(discountedUnlockCost({ ore: 7 }, 1.25)).toEqual({ ore: 7 });
  });

  it('keeps the share of a research level that a short crew leaves', () => {
    // Level 3 at 0.99, level 1 at 0.998: the discount follows, it does not drop a level.
    expect(researchCostFactor([], 3 * 0.99)).toBeCloseTo(1 - 0.297, 12);
    expect(researchCostFactor([], 0.998)).toBeCloseTo(1 - 0.0998, 12);
    expect(researchCostFactor([], 3 * SERVICE_FLOOR)).toBeCloseTo(1 - 0.3 * SERVICE_FLOOR, 12);
    expect(discountedUnlockCost({ ore: 1000 }, researchCostFactor([], 3 * 0.99))).toEqual({ ore: 703 });
    expect(researchCostFactor([], 4)).toBe(researchCostFactor([], 3));
    expect(researchCostFactor([], -1)).toBe(1);
  });

  it('keeps scan prices finite, positive and expressible as cargo', () => {
    for (const n of [EXCHANGE_MIN_T, 0.1, 1.234567, EXCHANGE_MAX_T]) expect(validReportPrice(n)).toBe(true);
    for (const n of [0, -1, NaN, Infinity, EXCHANGE_MIN_T / 2, 1.1234567, EXCHANGE_MAX_T + 1]) {
      expect(validReportPrice(n)).toBe(false);
    }
  });
});
