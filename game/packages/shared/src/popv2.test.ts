/** @verifies docs/BACKLOG.md#O5-40 | docs/DESIGN_GUIDE.md §6.4 */
/** @spec docs/BACKLOG.md#O5-30 | docs/BACKLOG.md#O5-31 | docs/DESIGN_GUIDE.md §§6.1–6.3 */
/** @verifies docs/BACKLOG.md#O5-30 | docs/BACKLOG.md#O5-31 | docs/DESIGN_GUIDE.md §§6.1–6.3 */
/** @verifies docs/BACKLOG.md#O6 | docs/OVERHAUL.md §O6.2–§O6.5 | docs/DAT.md §14 | docs/GAME_BOOK.md §15/§22 | docs/DESIGN_GUIDE.md §1/§3.2/§10.4 */
/** @verifies This test file verifies: docs/BACKLOG.md §P2.pop; docs/POP_V2_PLAN.md §BA–§BD; docs/GAME_BOOK.md §10; docs/DESIGN_GUIDE.md §3.2-v2. */
/**
 * Population v2 — règles pures (DG §3.2-v2, Round 9 / guide v0.10).
 */
import { describe, expect, it } from 'vitest';
import {
  agingFlows,
  applyDeaths,
  breathesFromStock,
  CLOCK_DAYS,
  clockDeaths,
  growthModulator,
  lifeModulator,
  NATALITY_BY_RESIDENTIAL,
  normalizeDemographicCounters,
  overcapDeathsPerDay,
  illnessDeltaV2,
  illnessDeathsPerDay,
  effectiveIllness,
  hasFullMedicineSupply,
  MEDICINE_AGE_WEIGHTS,
  medicineWeightedHeads,
  STABLE_PYRAMID,
  stableSplit,
  weightedHeads,
} from './popv2.js';

describe('compteurs démographiques observables (BD)', () => {
  it('normalise les JSON anciens, incomplets ou invalides sans valeur négative', () => {
    expect(
      normalizeDemographicCounters({
        deaths: { children: 3, actives: -2 },
        exodus: { seniors: '7' },
      }),
    ).toEqual({
      deaths: { children: 3, actives: 0, seniors: 0 },
      exodus: { children: 0, actives: 0, seniors: 7 },
    });
    expect(normalizeDemographicCounters(null)).toEqual({
      deaths: { children: 0, actives: 0, seniors: 0 },
      exodus: { children: 0, actives: 0, seniors: 0 },
    });
  });
});

describe('démographie v2 — pyramide & vieillissement (§a)', () => {
  it('la pyramide stationnaire découle des époques 20/60/30 (ancre 4)', () => {
    expect(STABLE_PYRAMID.children).toBeCloseTo(0.1818, 3);
    expect(STABLE_PYRAMID.actives).toBeCloseTo(0.5455, 3);
    expect(STABLE_PYRAMID.seniors).toBeCloseTo(0.2727, 3);
  });

  it('stableSplit conserve le total', () => {
    const p = stableSplit(350);
    expect(p.children + p.actives + p.seniors).toBeCloseTo(350, 9);
  });

  it('à la pyramide stationnaire, les flux se compensent (hors natalité)', () => {
    const p = stableSplit(1000);
    const f = agingFlows(p, 1);
    // C→A = A→S = S→† : la pyramide est un point fixe du vieillissement.
    expect(f.toActives).toBeCloseTo(f.toSeniors, 6);
    expect(f.toSeniors).toBeCloseTo(f.seniorDeaths, 6);
  });
});

describe('rations & oxygène (§b)', () => {
  it('têtes pondérées : actifs 1×, enfants/seniors 0,6×', () => {
    expect(
      weightedHeads({ children: 100, actives: 100, seniors: 100 }),
    ).toBeCloseTo(100 + 0.6 * 200, 9);
  });

  it("l'oxygène n'est respiré au stock QUE sur climat hostile", () => {
    expect(breathesFromStock('temperate')).toBe(false);
    expect(breathesFromStock('hot')).toBe(true);
    expect(breathesFromStock('cold')).toBe(true);
    expect(breathesFromStock('poison')).toBe(true);
  });

  it('médicaments : pondération distincte C 1,25× / A 1× / S 1,5×', () => {
    expect(MEDICINE_AGE_WEIGHTS).toEqual({
      children: 1.25,
      actives: 1,
      seniors: 1.5,
    });
    expect(
      medicineWeightedHeads({ children: 100, actives: 100, seniors: 100 }),
    ).toBeCloseTo(375, 9);
    // Pyramide entière du starter seedée en base (64/191/95).
    expect(
      medicineWeightedHeads({ children: 64, actives: 191, seniors: 95 }),
    ).toBeCloseTo(413.5, 9);
  });

  it('médicaments : couverture live complète requise au stock zéro', () => {
    expect(hasFullMedicineSupply(0, 0)).toBe(true);
    expect(hasFullMedicineSupply(0.345, 0.345)).toBe(true);
    expect(hasFullMedicineSupply(0.1, 0.345)).toBe(false);
    expect(hasFullMedicineSupply(0, 0.345)).toBe(false);
  });
});

describe('natalité & modulateur (§c/§d)', () => {
  it('sans residential : natalité NULLE (canon)', () => {
    expect(NATALITY_BY_RESIDENTIAL[0]).toBe(0);
  });

  it('les imports ne nourrissent pas la croissance : déficit local = frein', () => {
    // ρ < 1 (production locale sous le besoin) même avec du stock plein.
    expect(lifeModulator([0.5])).toBe(0.5);
    expect(lifeModulator([1.0])).toBe(1.0);
    expect(lifeModulator([2.0])).toBeCloseTo(1.15, 9);
    // Produit borné au cap.
    expect(lifeModulator([2, 2, 2])).toBeCloseTo(1.5, 9);
  });

  it('M_growth : plancher 0,5 à Ē = 0, 1,0 à Ē = 1 (flux neutres)', () => {
    expect(growthModulator(0, [1])).toBeCloseTo(0.5, 9);
    expect(growthModulator(1, [1])).toBeCloseTo(1.0, 9);
  });
});

describe('sur-capacité & maladie (§h)', () => {
  it('parabole : nulle sous le cap, 0,25·o²·P au-delà', () => {
    expect(overcapDeathsPerDay(1000, 2000)).toBe(0);
    expect(overcapDeathsPerDay(3000, 2000)).toBeCloseTo(0.25 * 0.25 * 3000, 6);
  });

  it('la clinique décale la mortalité de maladie (plancher 0)', () => {
    const none = illnessDeathsPerDay(0.3, 0, 1000);
    const l3 = illnessDeathsPerDay(0.3, 3, 1000);
    expect(none).toBeCloseTo(0.03 * 0.3 * 1000, 9);
    expect(l3).toBe(0); // 0,3 − 0,35 → plancher 0
    expect(effectiveIllness(0.3, 1)).toBeCloseTo(0.2, 9);
    expect(effectiveIllness(0.3, 3)).toBe(0);
  });

  it('la pression de maladie est parabolique en o', () => {
    const d1 = illnessDeltaV2(0.1, 0, false);
    const d2 = illnessDeltaV2(0.2, 0, false);
    expect(d2 / d1).toBeCloseTo(4, 6);
  });
});

describe('horloges de mort (§i)', () => {
  it('canon : eau 3 j, vivres 10 j', () => {
    expect(CLOCK_DAYS.water).toBe(3);
    expect(CLOCK_DAYS.food).toBe(10);
  });

  it('linéaire à échéance FIXE : un tiers par jour, le dernier habitant À l’échéance', () => {
    const DAY = 86_400_000;
    let pop = 900;
    const left: number[] = [];
    for (let day = 0; day <= 3; day++) {
      pop -= clockDeaths(pop, day * DAY, 3 * DAY, 3);
      left.push(Math.round(pop));
    }
    expect(left).toEqual([900, 600, 300, 0]);
  });

  it('une réserve vidée entre deux relevés ne compte que le temps écoulé', () => {
    const DAY = 86_400_000;
    // À sec à 0,6 jour : premier relevé à 1, échéance à 3,6.
    let pop = 900;
    const left = [1, 2, 3].map((day) => (pop -= clockDeaths(pop, day * DAY, 3.6 * DAY, 3)));
    expect(left[0]).toBeCloseTo(780, 6);
    expect(left[1]).toBeCloseTo(480, 6);
    expect(left[2]).toBeCloseTo(180, 6);
    expect(clockDeaths(pop, 3.6 * DAY, 3.6 * DAY, 3)).toBe(pop);
  });

  it('applyDeaths est proportionnel et borné', () => {
    const p = applyDeaths({ children: 10, actives: 20, seniors: 10 }, 20);
    expect(p.children + p.actives + p.seniors).toBeCloseTo(20, 9);
    expect(p.actives / p.children).toBeCloseTo(2, 9);
    const wiped = applyDeaths({ children: 5, actives: 5, seniors: 5 }, 999);
    expect(wiped.children + wiped.actives + wiped.seniors).toBe(0);
  });
});

describe('emploi universel (§e, chunk BB)', () => {
  it('BASE_JOBS est EXHAUSTIF : les 32 bâtiments du catalogue', async () => {
    const { ALL_BUILDING_KEYS } = await import('./buildings.js');
    const { BASE_JOBS } = await import('./popv2.js');
    for (const key of ALL_BUILDING_KEYS) {
      if (key === 'solar_field' || key === 'wind_turbine' || key === 'artificial_land') expect(BASE_JOBS[key], key).toBe(0);
      else expect(BASE_JOBS[key], key).toBeGreaterThan(0);
    }
    expect(Object.keys(BASE_JOBS).sort()).toEqual([...ALL_BUILDING_KEYS].sort());
  });

  it('popScale : plancher 1 (Round 9), √ au-delà de la référence, plafond 2', async () => {
    const { popScale } = await import('./popv2.js');
    expect(popScale(350)).toBe(1);
    expect(popScale(2000)).toBe(1);
    expect(popScale(8000)).toBeCloseTo(2, 9);
    expect(popScale(60000)).toBe(2);
  });

  it("jobsOptimal : l'optimum dérive avec la population (le point qui shifte)", async () => {
    const { jobsOptimal } = await import('./popv2.js');
    expect(jobsOptimal('mine', 1, 350)).toBe(50); // historique préservé
    expect(jobsOptimal('mine', 2, 2000)).toBeCloseTo(120, 9);
    expect(jobsOptimal('mine', 1, 4500)).toBeCloseTo(50 * Math.sqrt(2.25), 6);
  });

  it('chômage : tolérance 7 %, morts γ(τ−7 %)×P', async () => {
    const { unemploymentRate, unemploymentDeathsPerDay } = await import('./popv2.js');
    expect(unemploymentRate(93, 100)).toBeCloseTo(0.07, 9);
    expect(unemploymentDeathsPerDay(0.07, 1000)).toBe(0);
    expect(unemploymentDeathsPerDay(0.57, 1000)).toBeCloseTo(0.02 * 0.5 * 1000, 9);
  });
});

it('charges one day of the same shortage for each elapsed game day aboard and on land',()=>{
  for(const timeScale of [1,60,3600,24000]){
    const day=86400000/timeScale;
    for(const duration of [3,10]){
      let n=3000;
      for(let elapsed=1;elapsed<=duration;elapsed++){
        const d=clockDeaths(n,day*elapsed,day*duration,duration,timeScale);
        expect(d).toBeCloseTo(3000/duration,9);
        n-=d;
      }
      expect(n).toBeCloseTo(0,9);
    }
  }
});
