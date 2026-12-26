/** @verifies docs/BACKLOG.md#O2-39 | docs/DESIGN_GUIDE.md §3.2-v2/§4.2 | docs/DAT.md §14.98 */
/** @verifies This test file verifies: docs/BACKLOG.md §P2 “Industry”/“Efficiency engine” and §P2.pop; docs/GAME_BOOK.md §9/§10; docs/DESIGN_GUIDE.md §3.2-v2/§3.3/§3.4/§6. */
import { describe, expect, it } from 'vitest';
import { emptyResidents,
  efficiency,
  hasFullMedicineSupply,
  TRACE_MINING_T_PER_DAY,
} from '@atg/shared';
import type { SiliconLane } from '@atg/shared';
import { computeRates, type IndustryState, type RatesInput } from '../../src/sim/production.js';

const base = (over: Partial<RatesInput> = {}): RatesInput => ({
  planetMultiplier: 1,
  population: 0,
  storageCapT: 1_000,
  stocks: {},
  deposits: {},
  industries: [],
  ...over,
});

const mine = (workforce = 35): RatesInput['industries'][number] => ({
  buildingId: 'mine-1',
  key: 'mine',
  level: 1,
  recipe: 'extract:ore',
  baseBatchesPerDay: 10,
  workforce, // optimal L1 = 50 ⇒ u = 0.7 ⇒ E = 1
  runPct: 100,
});

const smelter = (): RatesInput['industries'][number] => ({
  buildingId: 'smelter-1',
  key: 'smelter',
  level: 1,
  recipe: 'steel_l',
  baseBatchesPerDay: 10,
  workforce: 35,
  runPct: 100,
});

const lab = (runPct = 100): RatesInput['industries'][number] => ({
  buildingId: 'lab-1',
  key: 'lab',
  level: 1,
  recipe: 'med_1',
  baseBatchesPerDay: 10,
  workforce: 28, // optimum 40, u = 0,7 ⇒ E = 1 à popScale = 1
  runPct,
});

describe('computeRates — extraction (DG §3.3)', () => {
  it('mine au point idéal : 10 T/jour vers le stock, −10 T/jour au gisement', () => {
    const r = computeRates(
      base({ deposits: { ore: 5_000 }, industries: [mine()] }),
    );
    expect(r.stockRates.ore).toBeCloseTo(10, 6);
    expect(r.depositRates.ore).toBeCloseTo(-10, 6);
    expect(r.industries[0]!.limiting).toBe('ok');
  });

  it('workforce sous-assignée : débit × E(u), facteur « understaffed »', () => {
    const r = computeRates(
      base({ deposits: { ore: 5_000 }, industries: [mine(5)] }),
    );
    expect(r.stockRates.ore).toBeCloseTo(10 * efficiency(5 / 50), 6);
    expect(r.industries[0]!.limiting).toBe('understaffed');
  });

  it('gisement à sec : extracteur arrêté pour toujours', () => {
    const r = computeRates(
      base({ deposits: { ore: 0 }, industries: [mine()] }),
    );
    expect(r.stockRates.ore ?? 0).toBe(0);
    expect(r.industries[0]!.limiting).toBe('deposit_dry');
  });

  it('minage de trace (aucun gisement) : 2 T/jour plat, EXEMPT d\'efficacité', () => {
    const r = computeRates(base({ industries: [mine(0)] }));
    // workforce 0 ⇒ E ≈ plancher, mais la trace est exempte : 2 T/jour.
    expect(r.stockRates.ore).toBeCloseTo(TRACE_MINING_T_PER_DAY, 6);
  });

  it('monde sauvage : même le minage de trace reste à zéro', () => {
    const r = computeRates(base({ planetMultiplier: 0, industries: [mine(0)] }));
    expect(r.stockRates.ore ?? 0).toBe(0);
  });

  it('runPct throttle délibéré (canon GB §9)', () => {
    const throttled = { ...mine(), runPct: 40 };
    const r = computeRates(
      base({ deposits: { ore: 5_000 }, industries: [throttled] }),
    );
    expect(r.stockRates.ore).toBeCloseTo(4, 6);
  });
});

describe('computeRates — industrie à recette & point fixe des intrants', () => {
  it('smelter alimenté par le stock : consomme 2 ore + 1 carbon par lot', () => {
    const r = computeRates(
      base({
        stocks: { ore: 300, carbon: 200 },
        industries: [smelter()],
      }),
    );
    expect(r.stockRates.steel_l).toBeCloseTo(10, 6);
    expect(r.stockRates.ore).toBeCloseTo(-20, 6);
    expect(r.stockRates.carbon).toBeCloseTo(-10, 6);
  });

  it('intrant à sec sans arrivage : industrie à l\'arrêt, facteur input:<res>', () => {
    const r = computeRates(base({ industries: [smelter()] }));
    expect(r.stockRates.steel_l ?? 0).toBeCloseTo(0, 6);
    expect(r.industries[0]!.limiting).toBe('input:ore');
  });

  it('intrant à sec MAIS alimenté en flux : cadence limitée au ratio d\'arrivage', () => {
    // Mine 10 T/jour d'ore ; smelter demande 20 T/jour ⇒ moitié de cadence.
    const r = computeRates(
      base({
        stocks: { carbon: 500 },
        deposits: { ore: 5_000 },
        industries: [mine(), smelter()],
      }),
    );
    expect(r.industries[1]!.effBatchesPerDay).toBeCloseTo(5, 4);
    expect(r.stockRates.steel_l).toBeCloseTo(5, 4);
    // L'ore entre à 10 et ressort à 10 (2 × 5 lots) : net ≈ 0.
    expect(Math.abs(r.stockRates.ore ?? 0)).toBeLessThan(1e-6);
    expect(r.industries[1]!.limiting).toBe('input:ore');
  });
});

describe('computeRates — frein de stockage §3.3b', () => {
  it('u ≤ 0.7 : jamais de frein (le stock bas n\'est pas puni)', () => {
    const r = computeRates(
      base({
        stocks: { ore: 100 },
        deposits: { ore: 5_000 },
        industries: [mine()],
        storageCapT: 1_000,
      }),
    );
    expect(r.stockRates.ore).toBeCloseTo(10, 6);
  });

  it('0.7 < u < 1 : branche droite de E(u), facteur storage_brake', () => {
    const r = computeRates(
      base({
        stocks: { ore: 850 },
        deposits: { ore: 5_000 },
        industries: [mine()],
        storageCapT: 1_000,
      }),
    );
    expect(r.stockRates.ore).toBeLessThan(10);
    expect(r.stockRates.ore).toBeGreaterThan(0);
    expect(r.industries[0]!.limiting).toBe('storage_brake');
  });

  it('u ≥ 1 : HALT de la production (storage_full)', () => {
    const r = computeRates(
      base({
        stocks: { ore: 1_000 },
        deposits: { ore: 5_000 },
        industries: [mine()],
        storageCapT: 1_000,
      }),
    );
    expect(r.stockRates.ore ?? 0).toBe(0);
    expect(r.industries[0]!.limiting).toBe('storage_full');
  });
});

const humans = (children: number, actives: number, seniors: number) =>
  ({ ...emptyResidents(), human: { children, actives, seniors } });

describe('computeRates — a world of three peoples (O2.39)', () => {
  const group = {
    human: { children: 100, actives: 100, seniors: 100 },
    forged: { children: 0, actives: 1000, seniors: 50 },
    vess: { children: 50, actives: 70, seniors: 0 },
  };
  const world = (stocks: Record<string, number>, breathesOxygen = false) =>
    computeRates(base({ population: 1470, residents: group, breathesOxygen, stocks }));

  it('serves each people its own table', () => {
    const r = world({ food_1: 10, food_3: 10, water: 10, oxygen: 10, fuel_cells: 10 }, true);
    expect(r.stockRates.food_1).toBeCloseTo(-0.22, 9);
    expect(r.stockRates.food_3).toBeCloseTo(-0.08, 9);
    // 220 human rations, 100 Vess rations, coolant of 1000 chassis in service.
    expect(r.stockRates.water).toBeCloseTo(-(0.22 + 0.08 + 0.3), 9);
    expect(r.stockRates.oxygen).toBeCloseTo(-(0.132 + 0.03), 9);
    expect(r.stockRates.fuel_cells).toBeCloseTo(-0.25, 9);
    expect(r).toMatchObject({ forgedAwake: 1, vessEmergency: 0 });
  });

  it('tells the cultured meals eaten by others than the Vess', () => {
    expect(world({ food_3: 10, water: 10 }).culturedByOthers).toBeCloseTo(0.22, 9);
    expect(world({ food_1: 10, food_3: 10, water: 10 }).culturedByOthers).toBe(0);
  });

  it('puts the Vess on ordinary food and silicon, and nobody else', () => {
    const r = world({ food_1: 10, water: 10, fuel_cells: 10, silicon: 1 });
    expect(r.vessEmergency).toBeCloseTo(1, 9);
    expect(r.stockRates.food_1).toBeCloseTo(-(0.22 + 0.1), 9);
    expect(r.stockRates.silicon).toBeCloseTo(-(0.01 + 0.4), 9); // emergency meals, then spare parts
    expect(r.popConsumption.cultured).toBeCloseTo(r.popNeeds.cultured, 9);
  });

  it('leaves the Vess without a meal when the silicon is out, and the humans fed', () => {
    const r = world({ food_1: 10, water: 10, fuel_cells: 10 });
    expect(r.popConsumption.cultured).toBe(0);
    expect(r.popConsumption.food).toBeCloseTo(0.22, 9);
  });

  it('puts the Forged on standby without cells or without coolant', () => {
    expect(world({ food_1: 1, food_3: 1, water: 1 }).forgedAwake).toBe(0);
    const dry = world({ food_1: 1, food_3: 1, fuel_cells: 1 });
    expect(dry.forgedAwake).toBe(0);
    expect(dry.stockRates.fuel_cells ?? 0).toBe(0);
  });
});

describe('computeRates — silicon, parts and teams (O2.39)', () => {
  const colony = { ...emptyResidents(),
    human: { children: 0, actives: 1000, seniors: 0 },
    forged: { children: 0, actives: 1000, seniors: 0 }, vess: { children: 0, actives: 1000, seniors: 0 } };
  // Arrivals of silicon, a farm for the Vess and a cell plant share one shortage.
  const plant = (id: string, key: string, recipe: string, perDay: number): IndustryState =>
    ({ buildingId: id, key, level: 1, recipe, baseBatchesPerDay: perDay, workforce: 0, runPct: 100 });
  const dry = (siliconOrder: readonly SiliconLane[], arrivals: number, silicon = 0) => computeRates(base({
    population: 3000, residents: colony, siliconOrder,
    stocks: { carbon: 100, water: 100, crystal_hot: 100, food_1: 100, fuel_cells: 100, silicon },
    deposits: { silicon: 1e6 },
    industries: [plant('mine', 'mine', 'extract:silicon', arrivals / efficiency(0)),
      plant('farm', 'farm', 'food_3', 2 / efficiency(0)), plant('cells', 'refinery', 'cells_from_hot', 5 / efficiency(0))],
  }));
  const batches = (r: ReturnType<typeof computeRates>, id: string) => r.industries.find((i) => i.buildingId === id)!.effBatchesPerDay;

  it('serves the uses in the order of the owner once only arrivals are left', () => {
    // Needs a day: parts 0.4, meals of the Vess 0.8, then 1.2 of meals to sell and 5 of cells.
    // Before them, 0.1 of emergency meals for the reserve of the Vess.
    const parts = dry(['parts', 'meals', 'fleet'], 1.3);
    expect(parts.maintained).toBeCloseTo(1, 6);
    expect(batches(parts, 'farm')).toBeCloseTo(0.8, 6);
    expect(batches(parts, 'cells')).toBeCloseTo(0, 6);
    expect(parts.vessEmergency).toBe(0);
    expect(parts.stockRates.silicon).toBeCloseTo(0.1, 6);
    const fleet = dry(['fleet', 'meals', 'parts'], 1.3);
    expect(fleet.maintained).toBeCloseTo(0, 6);
    expect(batches(fleet, 'cells')).toBeGreaterThan(0.7);
    // Whatever the order, no Vess goes hungry for a pinch of silicon.
    for (const r of [parts, fleet, dry(['fleet', 'parts', 'meals'], 0.1)])
      expect(r.popConsumption.cultured).toBeCloseTo(r.popNeeds.cultured, 6);
    expect(fleet.stockRates.silicon ?? 0).toBeGreaterThanOrEqual(-1e-9);
  });

  it('stops industry and parts at the reserve of the Vess, and nobody else', () => {
    const above = dry(['parts', 'meals', 'fleet'], 0, 1.01), kept = dry(['parts', 'meals', 'fleet'], 0, 1);
    expect(batches(above, 'cells')).toBeCloseTo(5, 6);
    expect(batches(kept, 'cells')).toBe(0);
    expect(kept.industries.find((i) => i.buildingId === 'cells')!.limiting).toBe('input:silicon');
    expect(kept.maintained).toBe(0);
    expect(kept.vessEmergency).toBe(1);
    expect(kept.stockRates.silicon).toBeCloseTo(-0.1, 9);
  });

  it('shares silicon between industries as before on a world of humans', () => {
    const r = computeRates(base({ population: 100, stocks: { carbon: 100, water: 100, crystal_hot: 100, food_1: 100 },
      deposits: { silicon: 1e6 }, siliconOrder: ['parts', 'meals', 'fleet'],
      industries: [plant('mine', 'mine', 'extract:silicon', 3.5 / efficiency(0)),
        plant('farm', 'farm', 'food_3', 2 / efficiency(0)), plant('cells', 'refinery', 'cells_from_hot', 5 / efficiency(0))] }));
    expect(batches(r, 'farm')).toBeCloseTo(1, 6);
    expect(batches(r, 'cells')).toBeCloseTo(2.5, 6);
  });

  it('gives the differences of a team to its share of the hands only', () => {
    const run = (staffedDays: number | undefined, workforce: number, team = { forged: 0.5, vess: 0.5 }) => computeRates(base({
      population: 100, team, stocks: { carbon: 100, water: 100, silicon: 100 },
      industries: [{ ...plant('farm', 'farm', 'food_3', 10), workforce, staffedDays }] }));
    const settled = run(undefined, 20), human = run(undefined, 20, { forged: 0, vess: 0 });
    expect(batches(settled, 'farm') / batches(human, 'farm')).toBeCloseTo(1.02, 9);
    expect(settled.stockRates.carbon! / batches(settled, 'farm')).toBeCloseTo(-0.97, 9);
    expect(batches(run(0.5, 20), 'farm') / batches(human, 'farm')).toBeCloseTo(0.9, 9);
    expect(run(2, 20).stockRates.carbon! / batches(run(2, 20), 'farm')).toBeCloseTo(-1, 9);
    // Nobody at the post, nothing to add.
    expect(batches(run(undefined, 0), 'farm')).toBe(batches(run(undefined, 0, { forged: 0, vess: 0 }), 'farm'));
  });
});

describe('computeRates — consommations de population (DG §3.2)', () => {
  it('10 000 habitants : 10 T food + 10 T eau + 1 T médecine optionnelle par jour', () => {
    const r = computeRates(
      base({
        population: 10_000,
        stocks: { food_1: 100, water: 100, med_1: 10 },
      }),
    );
    expect(r.stockRates.food_1).toBeCloseTo(-10, 6);
    expect(r.stockRates.water).toBeCloseTo(-10, 6);
    expect(r.stockRates.med_1).toBeCloseTo(-1, 6);
    expect(r.popConsumption.food).toBeCloseTo(10, 6);
    expect(r.popNeeds.food).toBeCloseTo(10, 6);
  });

  it('sans nourriture ni arrivage : consommation servie nulle (famine → H = 0 au pop_daily)', () => {
    const r = computeRates(base({ population: 10_000, stocks: { water: 100 } }));
    expect(r.popConsumption.food).toBe(0);
    expect(r.popConsumption.water).toBeCloseTo(10, 6);
  });

  it('la nourriture se consomme par familles en cascade (food_1 puis food_2)', () => {
    const r = computeRates(
      base({ population: 10_000, stocks: { food_1: 4, food_2: 100, water: 50 } }),
    );
    // food_1 en stock : puisé d'abord ; le complément vient de food_2.
    expect(r.stockRates.food_1).toBeCloseTo(-10, 6);
    expect((r.stockRates.food_2 ?? 0)).toBeCloseTo(0, 6);
    expect(r.popConsumption.food).toBeCloseTo(10, 6);
  });

  it('sépare les têtes pondérées de survie du burn médical par âge', () => {
    const r = computeRates(
      base({
        population: 300,
        // Rations 0,6/1/0,6 → 220 têtes ; médecine 1,25/1/1,5 → 375 têtes.
        residents: humans(100, 100, 100),
        breathesOxygen: true,
        stocks: { food_1: 10, water: 10, med_1: 10, oxygen: 10 },
      }),
    );
    expect(r.popNeeds.food).toBeCloseTo(0.22, 9);
    expect(r.popNeeds.water).toBeCloseTo(0.22, 9);
    expect(r.popNeeds.oxygen).toBeCloseTo(0.132, 9);
    expect(r.popNeeds.medicine).toBeCloseTo(0.0375, 9);
  });

  it("une réserve médicale positive sert le plein burn jusqu'à son bord exact", () => {
    const r = computeRates(
      base({
        residents: humans(0, 10_000, 0),
        stocks: { med_1: 0.1 },
      }),
    );
    expect(r.popNeeds.medicine).toBe(1);
    expect(r.popConsumption.medicine).toBe(1);
    expect(r.stockRates.med_1).toBe(-1);
    expect(
      hasFullMedicineSupply(r.popConsumption.medicine, r.popNeeds.medicine),
    ).toBe(true);
  });

  it('un lab à stock zéro couvre le burn live et accumule le surplus vendable', () => {
    const r = computeRates(
      base({
        residents: humans(0, 10_000, 0),
        stocks: { water: 100, lithium: 100 },
        industries: [lab()],
      }),
    );
    expect(r.popNeeds.medicine).toBe(1);
    expect(r.popConsumption.medicine).toBe(1);
    expect(r.stockRates.med_1).toBeCloseTo(9, 9);
    expect(
      hasFullMedicineSupply(r.popConsumption.medicine, r.popNeeds.medicine),
    ).toBe(true);
  });

  it('un flux médical partiel est brûlé mais ne donne pas la mitigation', () => {
    const r = computeRates(
      base({
        residents: humans(0, 10_000, 0),
        stocks: { water: 100, lithium: 100 },
        industries: [lab(5)], // 0,5 T/j produite pour 1 T/j nécessaire
      }),
    );
    expect(r.popNeeds.medicine).toBe(1);
    expect(r.popConsumption.medicine).toBeCloseTo(0.5, 9);
    expect(r.stockRates.med_1 ?? 0).toBeCloseTo(0, 9);
    expect(
      hasFullMedicineSupply(r.popConsumption.medicine, r.popNeeds.medicine),
    ).toBe(false);
  });
});

/** @verifies docs/BACKLOG.md#O5-23 */
describe('computeRates — what the Forged on standby lack', () => {
  const forged = { ...emptyResidents(), forged: { children: 0, actives: 1_000, seniors: 0 } };
  const lacks = (stocks: RatesInput['stocks']) => computeRates(base({ population: 1_000, residents: forged, stocks })).forgedLacks;

  it('names cells, water or both, and nothing while they are all awake', () => {
    expect(lacks({ fuel_cells: 100, water: 100 })).toEqual([]);
    expect(lacks({ water: 100 })).toEqual(['fuel_cells']);
    expect(lacks({ fuel_cells: 100 })).toEqual(['water']);
    expect(lacks({})).toEqual(['fuel_cells', 'water']);
  });
});
