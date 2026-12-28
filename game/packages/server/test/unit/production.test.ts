/** @spec docs/BACKLOG.md#O5-38 | docs/DESIGN_GUIDE.md §3.4.1 | docs/DAT.md §14.173 */
/** @verifies docs/BACKLOG.md#O5-38 | docs/DESIGN_GUIDE.md §3.4.1 | docs/DAT.md §14.173 | docs/DESIGN_SYSTEM_APP.md §14.174 */
/** @spec docs/BACKLOG.md#O5-33 | docs/DESIGN_GUIDE.md §3.2-v2 n | docs/DAT.md §14.98 | docs/SCHEMA.md §120 */
/** @verifies docs/BACKLOG.md#O5-33 | docs/DESIGN_GUIDE.md §3.2-v2 n | docs/DAT.md §14.98 | docs/SCHEMA.md §120 */
/** @verifies docs/BACKLOG.md#O5-27 | docs/DESIGN_GUIDE.md §3.2-v2/§4.2/§5.1 | docs/DAT.md §14.98 */
/** @verifies docs/BACKLOG.md#O2-39 | docs/DESIGN_GUIDE.md §3.2-v2/§4.2 | docs/DAT.md §14.98 */
/** @verifies This test file verifies: docs/BACKLOG.md §P2 “Industry”/“Efficiency engine” and §P2.pop; docs/GAME_BOOK.md §9/§10; docs/DESIGN_GUIDE.md §3.2-v2/§3.3/§3.4/§6. */
import { describe, expect, it } from 'vitest';
import { emptyResidents,
  efficiency, EFFICIENCY_MU, jobsOptimal,
  FOOD_VALUE,
  hasFullMedicineSupply,
  TRACE_MINING_T_PER_DAY,
} from '@atg/shared';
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

  it('needs a hand even for traces, then gives the full flat rate', () => {
    const trace = (n: number) => computeRates(base({ industries: [mine(n)] }));
    expect(trace(0).stockRates.ore).toBe(0);
    expect(trace(0).industries[0]!.limiting).toBe('no_team');
    for (const n of [1, 35, 100]) expect(trace(n).stockRates.ore).toBe(TRACE_MINING_T_PER_DAY);
  });

  it('monde sauvage : même le minage de trace reste à zéro', () => {
    const r = computeRates(base({ planetMultiplier: 0, industries: [mine(1)] }));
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

  it('serves each people its own fine food first', () => {
    const r = world({ food_1: 10, food_2: 10, food_3: 10, water: 10, oxygen: 10, fuel_cells: 10 }, true);
    expect(r.stockRates.food_1 ?? 0).toBeCloseTo(0, 9);
    expect(r.stockRates.food_2).toBeCloseTo(-0.22, 9);
    expect(r.stockRates.food_3).toBeCloseTo(-0.08, 9);
    // 220 human rations, 100 Vess rations, coolant of 1000 chassis in service.
    expect(r.stockRates.water).toBeCloseTo(-(0.22 + 0.08 + 0.3), 9);
    expect(r.stockRates.oxygen).toBeCloseTo(-(0.132 + 0.03), 9);
    expect(r.stockRates.fuel_cells).toBeCloseTo(-0.25, 9);
    expect(r.forgedAwake).toBe(1);
  });

  it('gives the staple rations to both, each at their value, and no silicon to the Vess', () => {
    const r = world({ food_1: 10, water: 10 });
    expect(r.stockRates.food_1).toBeCloseTo(-(0.22 + 0.08) / FOOD_VALUE.food_1.human, 9);
    expect(r.eaten.vess.food_1).toBeCloseTo(0.08 / FOOD_VALUE.food_1.vess, 9);
    expect(r.popConsumption.meals).toEqual({ human: expect.closeTo(0.22, 9), vess: expect.closeTo(0.08, 9) });
    expect(world({ food_1: 10, water: 10, silicon: 1 }).stockRates.silicon ?? 0).toBe(0);
  });

  it('feeds a people with the fine food of the other at half its value', () => {
    const r = world({ food_3: 10, water: 10 });
    expect(r.eaten.human.food_3).toBeCloseTo(0.22 / FOOD_VALUE.food_3.human, 9);
    expect(r.eaten.vess.food_3).toBeCloseTo(0.08, 9);
    expect(r.popConsumption.food).toBeCloseTo(r.popNeeds.food, 9);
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
  // Set a real peak shift at each population to preserve the requested flow before sharing.
  const plant = (id: string, key: string, recipe: string, perDay: number, population = 3000): IndustryState =>
    ({ buildingId: id, key, level: 1, recipe, baseBatchesPerDay: perDay,
      workforce: EFFICIENCY_MU * jobsOptimal(key, 1, population), runPct: 100 });
  const dry = (arrivals: number, silicon = 0) => computeRates(base({
    population: 3000, residents: colony,
    stocks: { carbon: 100, water: 100, crystal_hot: 100, food_1: 100, fuel_cells: 100, silicon },
    deposits: { silicon: 1e6 },
    industries: [plant('mine', 'mine', 'extract:silicon', arrivals),
      plant('farm', 'farm', 'food_3', 2), plant('cells', 'refinery', 'cells_from_hot', 5)],
  }));
  const batches = (r: ReturnType<typeof computeRates>, id: string) => r.industries.find((i) => i.buildingId === id)!.effBatchesPerDay;

  it('shares the remainder after parts and feeds the Vess even when silicon runs out', () => {
    const r = dry(1.2);
    expect(r.maintained).toBeCloseTo(1, 9);
    const fraction = (1.2 - r.popNeeds.parts) / (2 + 5);
    expect(batches(r, 'farm')).toBeCloseTo(2 * fraction, 9);
    expect(batches(r, 'cells')).toBeCloseTo(5 * fraction, 9);
    expect(r.stockRates.silicon).toBeCloseTo(0, 9);
    for (const result of [r, dry(0.1)])
      expect(result.popConsumption.meals.vess).toBeCloseTo(result.popNeeds.meals.vess, 9);
  });

  it('keeps no silicon aside for the meals of the Vess', () => {
    const crumb = dry(0, 0.01), none = dry(0);
    expect(batches(crumb, 'cells')).toBeCloseTo(5, 6);
    expect(batches(none, 'cells')).toBe(0);
    expect(none.industries.find((i) => i.buildingId === 'cells')!.limiting).toBe('input:silicon');
    expect(none.maintained).toBe(0);
    expect(none.popConsumption.meals.vess).toBeCloseTo(none.popNeeds.meals.vess, 9);
  });

  it('shares silicon between industries as before on a world of humans', () => {
    const r = computeRates(base({ population: 100, stocks: { carbon: 100, water: 100, crystal_hot: 100, food_1: 100 },
      deposits: { silicon: 1e6 },
      industries: [plant('mine', 'mine', 'extract:silicon', 3.5, 100),
        plant('farm', 'farm', 'food_3', 2, 100), plant('cells', 'refinery', 'cells_from_hot', 5, 100)] }));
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
  it('10 000 habitants : 10 T de vrais repas + 10 T eau + 1 T médecine optionnelle par jour', () => {
    const r = computeRates(
      base({
        population: 10_000,
        stocks: { food_1: 100, water: 100, med_1: 10 },
      }),
    );
    expect(r.stockRates.food_1).toBeCloseTo(-10 / FOOD_VALUE.food_1.human, 6);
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

  it('les Humains mangent leur nourriture fine avant les rations de base', () => {
    const r = computeRates(
      base({ population: 10_000, stocks: { food_1: 4, food_2: 100, water: 50 } }),
    );
    expect(r.stockRates.food_2).toBeCloseTo(-10, 6);
    expect(r.stockRates.food_1 ?? 0).toBeCloseTo(0, 6);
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
