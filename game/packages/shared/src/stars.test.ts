/** @verifies docs/BACKLOG.md#O2-27 | docs/FLIGHT.md §22 | docs/GAME_BOOK.md §4/6/22 | docs/DESIGN_GUIDE.md §8.8/9.2/10.4 | docs/SCHEMA.md §102 | docs/MANUAL_PLAN.md §5/10.7/10.9 */
/** @verifies docs/BACKLOG.md#O2-49 | docs/GAME_BOOK.md §22 | docs/DESIGN_GUIDE.md §2.1 */
/** @verifies This test file verifies: docs/BACKLOG.md §P2 “Universe gen” and §P3 “Star harvest”; docs/GAME_BOOK.md §22; docs/DESIGN_GUIDE.md §2.1/§8.8. */
/** Récolte stellaire (GB §22, DG §8.8) — gradient, flare, bornes. */
import { describe, expect, it } from 'vitest';
import {
  HARVEST_D_MAX_PC,
  HARVEST_D_SAFE_PC,
  HARVEST_R_MAX_U_PER_DAY,
  harvestHullDamagePerDay,
  harvestYieldPerDay,
  starFlareAtMs,
  starIsFlaring,
  STAR_FLARE_MAX_FRACTION,
  STAR_FLARE_MIN_FRACTION,
} from './stars.js';
import { GAME_DAY_SECONDS } from './constants.js';

describe('harvestYieldPerDay — R_max × (1 − d/d_max)²', () => {
  it('au contact : R_max plein ; à d_max et au-delà : nul', () => {
    expect(harvestYieldPerDay(0)).toBe(HARVEST_R_MAX_U_PER_DAY);
    expect(harvestYieldPerDay(HARVEST_D_MAX_PC)).toBe(0);
    expect(harvestYieldPerDay(HARVEST_D_MAX_PC + 3)).toBe(0);
  });

  it('gradient quadratique : à mi-portée, R_max/4 ; monotone décroissant', () => {
    expect(harvestYieldPerDay(HARVEST_D_MAX_PC / 2)).toBeCloseTo(
      HARVEST_R_MAX_U_PER_DAY / 4,
      9,
    );
    expect(harvestYieldPerDay(2)).toBeGreaterThan(harvestYieldPerDay(5));
    expect(harvestYieldPerDay(-1)).toBe(HARVEST_R_MAX_U_PER_DAY); // clamp
  });
});

describe('harvestHullDamagePerDay — le prix de la proximité (préview)', () => {
  it('nul dès d_safe ; maximal au contact ; quadratique entre les deux', () => {
    expect(harvestHullDamagePerDay(HARVEST_D_SAFE_PC)).toBe(0);
    expect(harvestHullDamagePerDay(7)).toBe(0);
    expect(harvestHullDamagePerDay(0)).toBe(80);
    expect(harvestHullDamagePerDay(HARVEST_D_SAFE_PC / 2)).toBeCloseTo(20, 9);
  });
});

describe('starIsFlaring', () => {
  it('warns strictly below the threshold and requires a positive initial stock', () => {
    expect(starIsFlaring(0.051e6, 1e6, 0.05)).toBe(false);
    expect(starIsFlaring(0.05e6, 1e6, 0.05)).toBe(false);
    expect(starIsFlaring(0.05e6 - 0.001, 1e6, 0.05)).toBe(true);
    // The former rule keeps its exact boundary: 3 × .05 is not rounded upwards.
    expect(starIsFlaring(0.15, 3, 0.05)).toBe(false);
    expect(starIsFlaring(0, 1e6, 0.05)).toBe(true);
    expect(starIsFlaring(0, 0, 0.05)).toBe(false);
  });

  it('follows the threshold of the star, at both ends of the range', () => {
    expect([STAR_FLARE_MIN_FRACTION, STAR_FLARE_MAX_FRACTION]).toEqual([0.01, 0.2]);
    for (const share of [STAR_FLARE_MIN_FRACTION, STAR_FLARE_MAX_FRACTION]) {
      expect(starIsFlaring(1e6 * share, 1e6, share)).toBe(false);
      expect(starIsFlaring(1e6 * share - 0.001, 1e6, share)).toBe(true);
    }
    expect(starIsFlaring(0.1e6, 1e6, 0.2)).toBe(true);
    expect(starIsFlaring(0.1e6, 1e6, 0.01)).toBe(false);
  });
});

describe('starFlareAtMs', () => {
  const day = GAME_DAY_SECONDS * 1000;

  it('ignites at the instant the reserve passes the threshold of the star', () => {
    // 1000 u drawn at 100 u a day: 8 days to 20 %, 9.9 days to 1 %.
    for (const [share, days] of [[0.2, 8], [0.01, 9.9]] as const) {
      const at = starFlareAtMs(1000, 1000, share, -100, 5000, 1)!;
      expect(Math.abs(at - (5000 + days * day))).toBeLessThanOrEqual(1);
      expect(starIsFlaring(1000 - 100 * ((at - 5000) / day), 1000, share)).toBe(true);
    }
  });

  it('is immediate below the threshold and absent without a draw', () => {
    expect(starFlareAtMs(100, 1000, 0.2, 0, 7000, 1)).toBe(7000);
    expect(starFlareAtMs(100, 1000, 0.05, 0, 7000, 1)).toBeNull();
    expect(starFlareAtMs(100, 0, 0.2, -1, 7000, 1)).toBeNull();
  });
});
