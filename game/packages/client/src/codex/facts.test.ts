/** @verifies docs/BACKLOG.md#O4-26 | docs/GAME_BOOK.md §22 | docs/FLIGHT.md §21 | docs/DESIGN_SYSTEM_APP.md §14.195 | docs/MANUAL_PLAN.md §10.173 */
/** @spec docs/BACKLOG.md#O5-38 | docs/DAT.md §14.173 | docs/DESIGN_SYSTEM_APP.md §14.174 | docs/MANUAL_PLAN.md §10.152 */
/** @verifies docs/BACKLOG.md#O5-38 | docs/DESIGN_GUIDE.md §3.4.1 | docs/DAT.md §14.173 | docs/DESIGN_SYSTEM_APP.md §14.174 */
/** @verifies docs/BACKLOG.md#O2-52 | docs/FLIGHT.md §20 | docs/MANUAL_PLAN.md §10.126 */
/** @verifies docs/BACKLOG.md#O1-81 | docs/MANUAL_PLAN.md §10.120 */
/** @verifies docs/BACKLOG.md#O1-77 | docs/MANUAL_PLAN.md §§5/10.111 */
/** @verifies docs/BACKLOG.md#O6-49 | docs/DESIGN_GUIDE.md §12 | docs/MANUAL_PLAN.md §10.87 */
/** @verifies docs/BACKLOG.md#O2-46 | docs/GAME_BOOK.md §14 | docs/MANUAL_PLAN.md §10.99 */
/** @spec docs/BACKLOG.md#O2-46 | docs/GAME_BOOK.md §14 | docs/DESIGN_GUIDE.md §8.1 | docs/DESIGN_SYSTEM_APP.md §14.118 | docs/MANUAL_PLAN.md §3/5/10.99 */
/** @verifies docs/BACKLOG.md#O1-53 | docs/MANUAL_PLAN.md §§5/6/10.89 */
/** @verifies docs/BACKLOG.md#O1-67 | docs/GAME_BOOK.md §22 | docs/MANUAL_PLAN.md §§5, 10.82 */
/** @verifies docs/BACKLOG.md#O2-38 | docs/DESIGN_GUIDE.md §4.2/§8.8 | docs/DESIGN_SYSTEM_APP.md §14.106 | docs/MANUAL_PLAN.md §10.90 */
/** @verifies docs/BACKLOG.md#O1-65 | docs/GAME_BOOK.md §4 | docs/MANUAL_PLAN.md §5/10.79 */
/** @verifies docs/BACKLOG.md#O2-30 | docs/DESIGN_GUIDE.md §8.3 | docs/BALANCE_LOG.md Round 26 | docs/MANUAL_PLAN.md §5 */
/** @verifies docs/BACKLOG.md#O2-29 | docs/DESIGN_GUIDE.md §8.3 | docs/BALANCE_LOG.md Round 25 | docs/MANUAL_PLAN.md §5 */
/** @verifies docs/BACKLOG.md#O2-37 | docs/BACKLOG.md#O3-5 | docs/GAME_BOOK.md §9/14/19 | docs/DIPLOMACY.md §4 | docs/MANUAL_PLAN.md §5, §10.87 */
/** @verifies docs/BACKLOG.md#O2-25 | docs/FLIGHT.md §8/20 | docs/MANUAL_PLAN.md §5 */
/** @verifies docs/BACKLOG.md#O1-39 | docs/DESIGN_GUIDE.md §17 | docs/MANUAL_PLAN.md §2/§5/§10.59 */
/** @verifies docs/BACKLOG.md#O2-28 | docs/GEAR_CATALOG.md §4.1 | docs/GAME_BOOK.md §14 | docs/DESIGN_GUIDE.md §8.2 | docs/FLIGHT.md §12 | docs/DESIGN_SYSTEM.md §6/9 | docs/DESIGN_SYSTEM_APP.md §5.1/14.6 | docs/MANUAL_PLAN.md §5 */
/** @verifies docs/BACKLOG.md#O6-27 | docs/BACKLOG.md §P2 “Fungible storage” and “Efficiency engine” | docs/DESIGN_GUIDE.md §3.3b/§3.4 | docs/DAT.md §14 | docs/DESIGN_SYSTEM_APP.md §5/§8/§14.3 | docs/MANUAL_PLAN.md §5/§6 */
/** @verifies docs/BACKLOG.md#O2-21 | docs/FLIGHT.md §19 | docs/GAME_BOOK.md §3/8/22/24/27 | docs/DESIGN_GUIDE.md §8.8 | docs/DAT.md §14.18 | docs/SCHEMA.md §080 | docs/ANIMATION.md §5.1 | docs/DESIGN_SYSTEM_APP.md §14.36 | docs/MANUAL_PLAN.md §10.15 */
import {ITEMS, RECIPES, NOX_PULL_T, NOX_PULL_HOURS,CLIMATE_WEAR_RATIO_PER_DAY} from '@atg/shared'
/** @verifies docs/BACKLOG.md#O2-19 | docs/FLIGHT.md §17 | docs/GAME_BOOK.md §21/§22 | docs/ANIMATION.md §2 | docs/DESIGN_SYSTEM_APP.md §14.34 | docs/DAT.md §14.16 | docs/MANUAL_PLAN.md §10.13 */
/** @verifies docs/BACKLOG.md#O2-17 | docs/FLEET_INSTRUCTIONS.md §1–8.1 | docs/SCHEMA.md §078/078.1 | docs/GAME_BOOK.md §15 | docs/DESIGN_GUIDE.md §17 | docs/DAT.md §14.14.2 | docs/DESIGN_SYSTEM_APP.md §14.33.2 | docs/MANUAL_PLAN.md §10.11.2 */
/** @spec docs/BACKLOG.md#O2-17 | docs/FLEET_INSTRUCTIONS.md §1–8.1 | docs/SCHEMA.md §078/078.1 | docs/GAME_BOOK.md §15 | docs/DESIGN_GUIDE.md §17 | docs/DAT.md §14.14.2 | docs/DESIGN_SYSTEM_APP.md §14.33.2 | docs/MANUAL_PLAN.md §10.11.2 */
import { MAX_PROGRAMME_POINTS, MIN_PROGRAMME_POINTS, MAX_PROGRAMME_DAYS, safetyChecks } from '@atg/shared';
/** @verifies docs/BACKLOG.md#O2 | docs/FLIGHT.md §12/§13 | docs/GAME_BOOK.md §6/22 | docs/DESIGN_GUIDE.md §3.5/8.8/10.4 | docs/DESIGN_SYSTEM_APP.md §14.13/14.28–14.29 | docs/MANUAL_PLAN.md §10.7 | docs/OVERHAUL.md §O6.16 */
/** @verifies docs/BACKLOG.md#O2 | docs/FLIGHT.md §13 | docs/DESIGN_GUIDE.md §8.1 | docs/GAME_BOOK.md §12 | docs/MANUAL_PLAN.md §4 */
/** @verifies docs/BACKLOG.md#O2 | docs/FLIGHT.md §9–11 | docs/GAME_BOOK.md §6/§7/§14 | docs/DESIGN_GUIDE.md §3.5 | docs/DAT.md §12 */
/** @verifies docs/BACKLOG.md#O2 | docs/FLIGHT.md §1–8 | docs/GAME_BOOK.md §12/§19 | docs/DAT.md §12 */
/** @verifies docs/BACKLOG.md#O6 | docs/OVERHAUL.md §O6.1–3 | docs/DAT.md §14 | docs/GAME_BOOK.md §15 | docs/DESIGN_GUIDE.md §1/§19 */
/** @verifies This test file verifies: docs/BACKLOG.md §P2.codex; docs/MANUAL_PLAN.md §2–§7. */
/**
 * Anti-drift guard (docs/MANUAL_PLAN.md §2 / §7): every Codex fact must equal
 * its live `@atg/shared` source constant. If a future edit replaces an import
 * with a literal, or a balance change moves a constant, this test fails —
 * forcing the manual and the simulation back into agreement.
 *
 * Pure module test (no DOM): the client has vitest only, no testing-library.
 */
import { describe, expect, it } from 'vitest';
/** @verifies docs/BACKLOG.md#O2-26 | docs/FLIGHT.md §21 | docs/GAME_BOOK.md §22 | docs/MANUAL_PLAN.md §5 */
import {
  BUILDINGS,
  GEAR, HULLS, containerBonus, fittedContainers,
  SERVICE_DISTANCE_PC,
  PEOPLE_NEEDS,
  STARTER_ALLOWANCE_DAYS,
  MIN_FLIGHT_PC, PROBE_SCAN_PC, SHIP_SCAN_PC,
  GAME_DAY_SECONDS,
  WORKS_SHARES,
  HAZARD_RADIUS_PC, HULL_WEAR_FLOOR_HP, HULL_WEAR_FRACTION_PER_DAY,
  JUNK_HIT_HP_PER_T, JUNK_HIT_MAX_HP, JUNK_DECAY_KEEP_PER_DAY, JUNK_FIELD_EPSILON_T, JUNK_LAST_POINT_DAYS, junkWearMost,
  HARVEST_D_SAFE_PC,HARVEST_D_MAX_PC,
  PROBE,
  FUEL_TRANSFER_RADIUS_PC,
  MIN_CREW,
  COLONY_MIN_SETTLERS,
  COLONY_SEED_STOCK,
  HOME_RESERVE_WARNING_DAYS,
  SETTLER_TRIP_RISK_BASE,
  CLAIM_HOURS, CLAIM_RADIUS_PC, JUNK_CELL_PC, JUNK_SCOOP_T, JUNK_SCOOP_COOLDOWN_HOURS,
  COLONY_ESTABLISH_HOURS,
  COLONY_GRACE_DAYS,
  minimumEmbarkation,
  TRACE_MINING_T_PER_DAY,
  EFFICIENCY_FLOOR,
  industryEfficiency,
  EFFICIENCY_MU,
  UNIT_UPKEEP_CELLS_PER_DAY,
  STORAGE_BRAKE_START,
  STORAGE_EDGE_FRACTIONS,
  storageBrake,
  CHILD_DAYS,
  ACTIVE_DAYS,
  SENIOR_DAYS,
  NATALITY_BY_RESIDENTIAL,
  RATION_CS,
  MEDICINE_AGE_WEIGHTS,
  OXYGEN_PER_1000_PER_DAY,
  POP_NEEDS_PER_1000_PER_DAY,
  CLOCK_DAYS,
  CLINIC_REDUCTION,
  OVERCAP_DEATHS_COEF,
  UNEMP_TOLERANCE,
  UNEMP_GRACE_DAYS,
  STARTER_POP,
  UNINSTALL_HOURS,
  DISASSEMBLE_REFUND_FRACTION,
  ENHANCED_FABRICATOR_LEVEL,
  ENHANCED_RATE_MULT,
  CONVERSIONS,
  type BatchDef,
  RUN_PCT_STEP,
  LOAD_SPEED_PENALTY,
  LOAD_BURN_PENALTY,
  UPGRADE_EFFECTS,
  ENGINE_TRAVEL,
  CRUSADER,
  BUILD_FUEL_FRACTION,
  CRUSADER_UNIT_HOURS,
  crusaderVehicleCapacity,
  crusaderDocks,
  itemCapacity,
} from '@atg/shared';
import { CODEX_FACTS, count, days, pct, perDay } from './facts.ts';
import * as shared from '@atg/shared';

describe('CODEX_FACTS binds live @atg/shared constants (anti-drift)', () => {
  it('simulation clock', () => {
    expect(CODEX_FACTS.daySeconds).toBe(GAME_DAY_SECONDS);
    expect(CODEX_FACTS.worksShares).toEqual({ structure: 100 * WORKS_SHARES.structure, semi: 100 * WORKS_SHARES.semi });
  });

  it('the wear and the thinning of debris come from the rule itself', () => {
    const { wearMost, thinning } = CODEX_FACTS.flight.hazards.debris;
    expect(wearMost).toBeCloseTo(junkWearMost(), 12);
    expect(thinning).toBeCloseTo(100 * (1 - JUNK_DECAY_KEEP_PER_DAY), 12);
  });

  it('crew, exploration and settlement', () => {
    expect(CODEX_FACTS.flight).toEqual({
      minimum: MIN_FLIGHT_PC,
      hazards: {
        radius: HAZARD_RADIUS_PC, floor: HULL_WEAR_FLOOR_HP, percent: HULL_WEAR_FRACTION_PER_DAY * 100,
        cell: JUNK_CELL_PC,
        debris: { perTonne: JUNK_HIT_HP_PER_T, most: JUNK_HIT_MAX_HP, wearMost: 0.15,
          thinning: 1.5, gone: JUNK_FIELD_EPSILON_T, lastPointDays: JUNK_LAST_POINT_DAYS },
      },
      engines: ENGINE_TRAVEL,
      primer: { ...(CONVERSIONS.jump_primer as BatchDef).charge, enhancedDurationMult: 4.5 },
      trip: {
        pc: 24, burn: 24 * shared.HULLS.cargo_s.burnUPerPc * ENGINE_TRAVEL.cold.burn,
        halfway: 12 * shared.HULLS.cargo_s.burnUPerPc * ENGINE_TRAVEL.cold.burn,
      },
    nox:{tonnes:NOX_PULL_T,hours:NOX_PULL_HOURS,wear:CLIMATE_WEAR_RATIO_PER_DAY,recipe:RECIPES.cells_from_nox},
      crew: MIN_CREW,
      programmes:{min: MIN_PROGRAMME_POINTS, max: MAX_PROGRAMME_POINTS, days: MAX_PROGRAMME_DAYS, checks:safetyChecks.MAX_CHECKS},
      scoopDistance: PROBE.scoopRangePc,
      heat:HARVEST_D_SAFE_PC,workRange:HARVEST_D_MAX_PC,
      scoopCost: PROBE.scoopHullDamage,
      tankerDistance: FUEL_TRANSFER_RADIUS_PC,
      flow: PROBE.transferUPerHour,
      minSettlers: COLONY_MIN_SETTLERS,
      founding: { food: COLONY_SEED_STOCK.food_2, water: COLONY_SEED_STOCK.water, oxygen: COLONY_SEED_STOCK.oxygen },
      crossingRisk: SETTLER_TRIP_RISK_BASE,
      settleHours: COLONY_ESTABLISH_HOURS,
      homeReserveDays: HOME_RESERVE_WARNING_DAYS,
      grace: COLONY_GRACE_DAYS,
      rescue:{radius:CLAIM_RADIUS_PC,hours:CLAIM_HOURS,cell:JUNK_CELL_PC,tonnes:JUNK_SCOOP_T,cooldown:JUNK_SCOOP_COOLDOWN_HOURS,collectorLevel:ITEMS.junk_collector.producerMinLevel},
      lineDistance: SERVICE_DISTANCE_PC,
      needs: PEOPLE_NEEDS,
      firstPilotDays: STARTER_ALLOWANCE_DAYS,
      prudentParty: minimumEmbarkation(),
    });
  });
  it('deposits & mining', () => {
    expect(CODEX_FACTS.traceRatePerDay).toBe(TRACE_MINING_T_PER_DAY);
    expect(CODEX_FACTS.firstMineOreT).toBe(BUILDINGS.mine!.placementCost.ore);
    expect(CODEX_FACTS.firstMineOreT).toBeGreaterThan(0);
  });

  it('efficiency & employment', () => {
    expect(CODEX_FACTS.efficiencyPeakU).toBe(EFFICIENCY_MU);
    expect(CODEX_FACTS.efficiencyFloor).toBe(EFFICIENCY_FLOOR);
    expect(CODEX_FACTS.emptyIndustry).toBe(industryEfficiency(0));
    expect(CODEX_FACTS.emptyIndustry).toBeLessThan(CODEX_FACTS.serviceFloor);
    expect(CODEX_FACTS.unitUpkeep).toBe(UNIT_UPKEEP_CELLS_PER_DAY);
    expect(CODEX_FACTS.storageBrakeStart).toBe(STORAGE_BRAKE_START);
    expect(CODEX_FACTS.storageCheck).toBe(STORAGE_EDGE_FRACTIONS[1]);
    expect(CODEX_FACTS.storageCheckFactor).toBe(storageBrake(STORAGE_EDGE_FRACTIONS[1]));
    expect(CODEX_FACTS.storageHalt).toBe(STORAGE_EDGE_FRACTIONS[2]);
    expect(CODEX_FACTS.unempTolerance).toBe(UNEMP_TOLERANCE);
    expect(CODEX_FACTS.unempGraceDays).toBe(UNEMP_GRACE_DAYS);
  });

  it('population', () => {
    expect(CODEX_FACTS.childDays).toBe(CHILD_DAYS);
    expect(CODEX_FACTS.activeDays).toBe(ACTIVE_DAYS);
    expect(CODEX_FACTS.seniorDays).toBe(SENIOR_DAYS);
    expect(CODEX_FACTS.natalityMaxPerActivePerDay).toBe(Math.max(...NATALITY_BY_RESIDENTIAL));
    expect(CODEX_FACTS.inactiveRation).toBe(RATION_CS);
    expect(CODEX_FACTS.oxygenPer1000PerDay).toBe(OXYGEN_PER_1000_PER_DAY);
    expect(CODEX_FACTS.medicineNeedPer1000PerDay).toBe(POP_NEEDS_PER_1000_PER_DAY.medicine);
    expect(CODEX_FACTS.medicineAgeWeights).toEqual(MEDICINE_AGE_WEIGHTS);
    expect(CODEX_FACTS.waterClockDays).toBe(CLOCK_DAYS.water);
    expect(CODEX_FACTS.foodClockDays).toBe(CLOCK_DAYS.food);
    expect(CODEX_FACTS.clinicReductionByLevel).toEqual(CLINIC_REDUCTION);
    expect(CODEX_FACTS.overcapDeathsCoef).toBe(OVERCAP_DEATHS_COEF);
    expect(CODEX_FACTS.starterPop).toBe(STARTER_POP);
  });

  it('sight: what worlds, telescopes, ships and probes see (O1.53)', () => {
    const f = CODEX_FACTS.sight;
    expect(f.colony).toBe(shared.BASE_SKY_PC);
    expect(f.perLevel).toBe(shared.TELESCOPE_SCOPE_PC_PER_LEVEL);
    expect(f.telescopes).toEqual([1, 2, 3].map((level) => ({ level, range: shared.telescopeRangePc(level) })));
    expect(f.ship).toBe(SHIP_SCAN_PC);
    expect(f.probe).toBe(PROBE_SCAN_PC);
    expect(f.probeTelescope).toBe(shared.telescopeRangePc(1));
    expect(f.scienceBonus).toBe(shared.DEEP_SIGHT_BONUS_TIERS);
    expect(f.padStarts).toEqual(PROBE.startsPerDay.pad);
  });

  it('governance: seats, output and grades (O1.53)', () => {
    const f = CODEX_FACTS.governance;
    expect(f.seats).toBe(shared.GOVERNORS_REQUIRED);
    expect(f.understaffed).toBe(shared.GOVERNANCE_UNDERSTAFFED_G);
    expect(f.gradeStep).toBe(shared.GOVERNANCE_RARITY_BONUS_PER_TIER);
    for (const [i, rarity] of (['rare', 'epic', 'legendary'] as const).entries()) {
      const tier = shared.RARITY_TIER_INDEX[rarity];
      expect(f.grades[i]).toBeCloseTo(
        shared.governanceMultiplier({ size: 'm', installedTiers: [tier], personalShipParked: false }).g - 1,
      );
    }
    expect(f.shipSeats).toBe(1);
  });

  it('cargo & the hold', () => {
    expect(CODEX_FACTS.cargoLoadSpeedPenalty).toBe(LOAD_SPEED_PENALTY);
    expect(CODEX_FACTS.cargoLoadBurnPenalty).toBe(LOAD_BURN_PENALTY);
    expect(CODEX_FACTS.cargoUpgradeMult).toEqual(UPGRADE_EFFECTS.cargo.containersMult);
    expect(CODEX_FACTS.cargoGrades).toEqual([GEAR.cargo_l1, GEAR.cargo_l2]);
    for (const { size, counts } of CODEX_FACTS.cargoHolds) {
      const hull = HULLS[`cargo_${size}`];
      expect(counts).toEqual([hull.containers, fittedContainers(hull, [], { cargo: 1 }), fittedContainers(hull, [], { cargo: 2 })]);
    }
    expect(CODEX_FACTS.cargoNets).toEqual([containerBonus(['cargo_netting']), containerBonus(['cargo_netting_enhanced'])]);
  });

  it('ship gear (W9d)', () => {
    expect(CODEX_FACTS.gearUninstallHours).toBe(UNINSTALL_HOURS);
    expect(CODEX_FACTS.gearRefundFraction).toBe(DISASSEMBLE_REFUND_FRACTION);
    expect(CODEX_FACTS.gearEnhancedFabricatorLevel).toBe(ENHANCED_FABRICATOR_LEVEL);
    expect(CODEX_FACTS.gearEnhancedRateMult).toBe(ENHANCED_RATE_MULT);
    expect(CODEX_FACTS.gearRunPctStep).toBe(RUN_PCT_STEP);
  });

  it('crusader (W8e — chapter gated on ownership)', () => {
    expect(CODEX_FACTS.crusaderPopCap).toBe(CRUSADER.popCap);
    expect(CODEX_FACTS.crusaderStockCapT).toBe(CRUSADER.stockCapT);
    expect(CODEX_FACTS.crusaderMigrationFraction).toBe(CRUSADER.migrationFraction);
    expect(CODEX_FACTS.crusaderFixedJobs).toBe(CRUSADER.fixedJobs);
    expect(CODEX_FACTS.crusaderDocksPerSize).toEqual(crusaderDocks());
    expect(CODEX_FACTS.crusaderItemCap).toBe(
      itemCapacity(CRUSADER.infra.warehouses as unknown as number[]),
    );
    expect(CODEX_FACTS.crusaderVehicleCap).toEqual(crusaderVehicleCapacity());
    expect(CODEX_FACTS.crusaderUnitHours).toBe(CRUSADER_UNIT_HOURS);
    expect(CODEX_FACTS.crusaderProbesPerDay).toBe(PROBE.startsPerDay.crusader);
    expect(CODEX_FACTS.crusaderProbeFuel).toBe(PROBE.tankU * BUILD_FUEL_FRACTION);
  });
});

describe('formatters', () => {
  it('pct rounds to whole percent', () => {
    expect(pct(0.07)).toBe('7%');
    expect(pct(0.7)).toBe('70%');
    expect(pct(0.125)).toBe('13%');
  });
  it('days pluralizes', () => {
    expect(days(1)).toBe('1 day');
    expect(days(20)).toBe('20 days');
  });
  it('perDay tags tons', () => {
    expect(perDay(2)).toBe('2 T/day');
  });
  it('count groups thousands', () => {
    expect(count(350)).toBe('350');
    expect(count(2000)).toBe('2,000');
  });
});
