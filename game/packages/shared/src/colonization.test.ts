/** @verifies docs/BACKLOG.md#O2 | docs/FLIGHT.md §1–9 | docs/GAME_BOOK.md §12/§19 | docs/DAT.md §12 */
/** @verifies This test file verifies: docs/BACKLOG.md §P3 “Settlers & colonization”; docs/GAME_BOOK.md §12/§19; docs/DESIGN_GUIDE.md §3.2-v2/§12. */
/**
 * Unitaires colonisation (chunk N) — DG §3.2 (péage déterministe,
 * accumulateur fractionnaire), §10.3 (grâce 14 j), §8.6 (Civil M/L),
 * GB §3 (poison unbuildable).
 */
import { describe, expect, it } from 'vitest';
import {
  allocateSettlerDeaths,
  apportionResidents,
  arrivalMargin,
  minimumEmbarkation,
  canColonizeBody,
  canSettleWithHull,
  colonyGraceUntilMs,
  COLONIZER_ITEM_KEY,
  colonizerCost,
  hullCarriesColonizer,
  isInColonyGrace,
  SETTLER_DRAW_DIVISOR,
  SETTLER_TRIP_RISK_BASE,
  settlerManifestTotal,
  settlerLosses,
  settlerTripRisk,
} from './colonization.js';

describe('manifest and pilot before a first colony', () => {
  it('keeps the normal margin even when a pilot reduces the expected loss', () => {
    expect(minimumEmbarkation()).toBe(211);
    expect(arrivalMargin(200)).toMatchObject({ low: 190, safe: false });
    expect(arrivalMargin(211)).toMatchObject({ low: 200, safe: true });
    expect(arrivalMargin(210)).toMatchObject({ low: 199, safe: false });
    expect(arrivalMargin(200, 0)).toEqual({
      low: 200,
      safe: true,
      pilotTarget: 200,
      risk: 0,
      target: 211,
    });
    expect(arrivalMargin(207, 0.03)).toMatchObject({ low: 200, safe: true, pilotTarget: 207 });
    for (let i = 0; i <= 500; i++) {
      const risk = i / 10000;
      const n = minimumEmbarkation(risk);
      expect(arrivalMargin(n, risk).low).toBeGreaterThanOrEqual(200);
      expect(arrivalMargin(n - 1, risk).low).toBeLessThan(200);
    }
  });
  it('limits each group to whole people on the departure world', () => {
    const pyramid = { children: 13.9, actives: 296.05, seniors: 18.8 };
    for (let n = 0; n < 340; n++) {
      const result = apportionResidents(pyramid, n);
      expect(settlerManifestTotal(result)).toBe(Math.min(n, 327));
      for (const key of ['children', 'actives', 'seniors'] as const) {
        expect(result[key]).toBeLessThanOrEqual(pyramid[key]);
        expect(Number.isInteger(result[key])).toBe(true);
      }
    }
  });
});

describe('hullCarriesColonizer (réforme anti-soft-lock 2026-07-24, GB §19.3)', () => {
  it('détecte un colonisateur en soute, sinon refuse', () => {
    expect(hullCarriesColonizer([COLONIZER_ITEM_KEY])).toBe(true);
    expect(hullCarriesColonizer(['harvest_rig', COLONIZER_ITEM_KEY])).toBe(true);
    expect(hullCarriesColonizer(['harvest_rig'])).toBe(false);
    expect(hullCarriesColonizer([])).toBe(false);
    expect(hullCarriesColonizer(null)).toBe(false);
    expect(hullCarriesColonizer(undefined)).toBe(false);
  });
});

describe('settlerTripRisk (DG §3.2)', () => {
  it('base 5 % [TUNE] ; chaque tirage de pilote compte pour un sixième', () => {
    expect(SETTLER_DRAW_DIVISOR).toBe(6);
    expect(settlerTripRisk([])).toBeCloseTo(0.05, 10);
    expect(settlerTripRisk([0.02])).toBeCloseTo(0.05 - 0.02 / 6, 10);
    expect(settlerTripRisk([-1])).toBeCloseTo(SETTLER_TRIP_RISK_BASE, 10);
  });

  it('un commun laisse 4,7 à 4 %, un légendaire 3,3 à 0 %', () => {
    expect(settlerTripRisk([0.02])).toBeCloseTo(0.047, 3);
    expect(settlerTripRisk([0.06])).toBeCloseTo(0.04, 10);
    expect(settlerTripRisk([0.1])).toBeCloseTo(0.033, 3);
    expect(settlerTripRisk([0.3])).toBe(0);
  });

  it('les pilotes s’ajoutent, plancher 0', () => {
    expect(settlerTripRisk([0.06, 0.12])).toBeCloseTo(0.05 - 0.18 / 6, 10);
    expect(settlerTripRisk([0.18, 0.12])).toBe(0);
    expect(settlerTripRisk([0.3, 0.3])).toBe(0);
  });
});

describe('settlerLosses — « no free sub-20 cohorts » (accumulateur par route)', () => {
  it("cohorte sous le seuil : 0 mort mais le report S'ACCUMULE", () => {
    const first = settlerLosses(10, 0.05, 0);
    expect(first.deaths).toBe(0);
    expect(first.carryOut).toBeCloseTo(0.5, 10);
    const second = settlerLosses(10, 0.05, first.carryOut);
    expect(second.deaths).toBe(1); // 0,5 + 0,5 = 1 mort — le péage se paie
    expect(second.carryOut).toBeCloseTo(0, 10);
  });

  it('cohorte pleine : partie entière en morts, reste en report', () => {
    const r = settlerLosses(300, 0.05, 0.3);
    expect(r.deaths).toBe(15); // 15,0 + 0,3 = 15,3
    expect(r.carryOut).toBeCloseTo(0.3, 10);
  });

  it('les morts ne dépassent jamais la cohorte', () => {
    expect(settlerLosses(3, 1, 10).deaths).toBe(3);
  });
});

describe('allocateSettlerDeaths — manifeste C/A/S déterministe (BD)', () => {
  it('ventile au plus fort reste avec départage C→A→S', () => {
    const deaths = allocateSettlerDeaths({ children: 60, actives: 180, seniors: 60 }, 9);
    expect(deaths).toEqual({ children: 2, actives: 5, seniors: 2 });
    expect(settlerManifestTotal(deaths)).toBe(9);
  });

  it('conserve les bornes pour zéro et un péage supérieur au total', () => {
    expect(allocateSettlerDeaths({ children: 0, actives: 0, seniors: 0 }, 4)).toEqual({
      children: 0,
      actives: 0,
      seniors: 0,
    });
    expect(allocateSettlerDeaths({ children: 1, actives: 2, seniors: 0 }, 99)).toEqual({
      children: 1,
      actives: 2,
      seniors: 0,
    });
    expect(allocateSettlerDeaths({ children: 1, actives: 1, seniors: 1 }, 1)).toEqual({
      children: 1,
      actives: 0,
      seniors: 0,
    });
  });
});

describe('grâce colonie (DG §10.3)', () => {
  it('14 jours après colonized_at, puis expire (échelle 1 = temps réel)', () => {
    const t0 = 1_000_000;
    expect(colonyGraceUntilMs(t0)).toBe(t0 + 14 * 24 * 3600 * 1000);
    expect(isInColonyGrace(t0, t0 + 1)).toBe(true);
    expect(isInColonyGrace(t0, colonyGraceUntilMs(t0))).toBe(false);
  });

  it('horloge de jeu unifiée : la grâce se compresse par timeScale (DG §1)', () => {
    const t0 = 1_000_000;
    const DAY = 24 * 3600 * 1000;
    // Échelle 3600 : 14 jours-JEU = 14 jours réels / 3600.
    expect(colonyGraceUntilMs(t0, 3600)).toBeCloseTo(t0 + (14 * DAY) / 3600, 6);
    // Juste avant l'échéance réelle compressée : encore en grâce.
    const until = colonyGraceUntilMs(t0, 3600);
    expect(isInColonyGrace(t0, until - 1, 3600)).toBe(true);
    expect(isInColonyGrace(t0, until, 3600)).toBe(false);
    // À échelle 3600, une colonie de 1 jour réel a DÉJÀ dépassé la grâce
    // (14 j-jeu ≈ 336 s réelles), contrairement à l'échelle 1.
    expect(isInColonyGrace(t0, t0 + DAY, 3600)).toBe(false);
    expect(isInColonyGrace(t0, t0 + DAY, 1)).toBe(true);
  });
});

describe('éligibilités pures', () => {
  it('corps : planète sauvage non-poison seulement (GB §3)', () => {
    expect(canColonizeBody({ bodyType: 'planet', ownerId: null, climate: 'cold' }).ok).toBe(true);
    expect(canColonizeBody({ bodyType: 'star', ownerId: null, climate: null }).ok).toBe(false);
    expect(canColonizeBody({ bodyType: 'planet', ownerId: 'x', climate: 'cold' }).reason).toBe('owned');
    expect(
      canColonizeBody({
        bodyType: 'planet',
        ownerId: null,
        climate: 'cold',
        annihilated: true,
      }).reason,
    ).toBe('annihilated');
    expect(canColonizeBody({ bodyType: 'planet', ownerId: null, climate: 'poison' }).reason).toBe(
      'poison_unbuildable',
    );
  });

  it('coque : Civil M/L uniquement (DG §8.6)', () => {
    expect(canSettleWithHull({ category: 'civil', size: 'm' })).toBe(true);
    expect(canSettleWithHull({ category: 'civil', size: 'l' })).toBe(true);
    expect(canSettleWithHull({ category: 'civil', size: 's' })).toBe(false);
    expect(canSettleWithHull({ category: 'cargo', size: 'm' })).toBe(false);
  });
});

describe('Settler equipment deposit quote', () => {
  it('uses the largest two local basic deposits, in stable order at equal size', () => {
    expect(colonizerCost({ silicon: 12, uranium: 100, carbon: 12, crystal_nox: 9999 })).toEqual({
      uranium: 200,
      carbon: 100,
    });
    expect(colonizerCost({ ore: 1, silicon: 5 })).toEqual({ silicon: 200, ore: 100 });
  });
  it('falls back to distinct materials for one vein, no veins or unusable quantities', () => {
    expect(colonizerCost({})).toEqual({ ore: 200, silicon: 100 });
    expect(colonizerCost({ ore: 10 })).toEqual({ ore: 200, silicon: 100 });
    expect(colonizerCost({ oxygen: 3, uranium: 0, carbon: -3 })).toEqual({ oxygen: 200, ore: 100 });
  });
});
