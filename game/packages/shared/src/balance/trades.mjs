/** @spec docs/BACKLOG.md#O5-38 | docs/DESIGN_GUIDE.md §3.4.1 | docs/DAT.md §14.173 */
/** @verifies docs/BACKLOG.md#O5-38 | docs/DESIGN_GUIDE.md §3.4.1 | docs/DAT.md §14.173 | docs/DESIGN_SYSTEM_APP.md §14.174 */
/** @spec docs/BACKLOG.md#O2-54 | docs/DESIGN_GUIDE.md §§4.2, 4.4, 6.0 | docs/DAT.md §14.159 */
/** @verifies docs/BACKLOG.md#O2-54 | docs/DESIGN_GUIDE.md §§4.2, 4.4, 6.0 | docs/DAT.md §14.159 */
/** @spec docs/BACKLOG.md#O2-48 | docs/BALANCE_LOG.md Rounds 50, 70 */
import assert from 'node:assert/strict';
import {
  BUILDINGS, BUILD_HOURS_BY_LEVEL, EFFICIENCY_MU, FINE_FOOD, FOODS, SCHOOL, STARTER_POP, SeededStream, TECH_NODES,
  advanceSchool, advanceWorks, industryEfficiency, jobsOptimal, keptForPeople, mealDays, planetTechAvailability,
  residentNeeds, residentTotals, residentsOf, resolveCost, settleShift, starterProvisions, starterResidents,
  tradeFactor, tradeTotal, usedGrams, workDone,
} from '../../dist/index.js';
import { DAY_MS, STUDY_SEED, starterWorld } from '../../dist/balance/starterWorld.js';

const DAYS = 60;
const goods = [...FOODS, 'fuel_cells'];
const lines = ['extract:ore', 'food_1', 'steel_l', 'cells_from_cold'];
const portfolio = [10, 65, 20, 5];
const all = { civilian: 0, engineer: 100, medic: 0, official: 0, soldier: 0 };
const equal = { civilian: 20, engineer: 20, medic: 20, official: 20, soldier: 20 };
const fixed = (number) => Number(number.toFixed(3));
const draw = (sum, work) => {
  const grams = usedGrams(work);
  for (const good of goods) if (grams[good]) sum[good] = (sum[good] ?? 0) + grams[good];
};
const kg = (grams) => Object.fromEntries(Object.entries(grams).map(([k, g]) => [k, g / 1000]));
const spread = (values) => {
  const v = [...values].sort((a, b) => a - b);
  return [v[0], v[Math.floor(v.length / 2)], v.at(-1)].map(fixed);
};

/** Use the primary grant, the independent stream of peoples of gen/spawn.ts
 * and only sites that this captain can actually study. No mined supplies. */
function opening(index, farm) {
  const world = starterWorld(index);
  const { available } = planetTechAvailability(world.seed);
  if (!available.has('residential') || (farm && !available.has('farm'))) return;
  const stream = new SeededStream(STUDY_SEED, 'starter-peoples:captain-' + index + ':0');
  const residents = starterResidents(world.pyramid, (lo, hi) => stream.uniform(lo, hi));
  const { food_1: food, water, oxygen, ...materials } = world.stock;
  const stock = { ...materials, ...starterProvisions(residents, { food, water, oxygen }) };
  for (const key of farm ? ['residential', 'farm'] : ['residential']) {
    for (const price of [TECH_NODES[key].unlockCost, BUILDINGS[key].placementCost]) {
      for (const [k, t] of Object.entries(resolveCost(price, 'temperate'))) {
        stock[k] = (stock[k] ?? 0) - t;
        if (stock[k] < 0) return;
      }
    }
  }
  if (farm && stock.carbon <= 0) return;
  return { world, index, residents, stock, farm };
}

/** A fixed census as in Round 50. Pay the sites out of the grant. Serve
 * residents during construction. Run the farm at full throttle until an
 * ingredient runs out, including the fraction of a shift that it lasts. */
function feed({ world, residents, stock, farm }, target) {
  const { actives } = world.pyramid, needs = residentNeeds(residents, false, 0), kept = keptForPeople(needs);
  const opens = BUILD_HOURS_BY_LEVEL[0] / 24;
  const recipe = FINE_FOOD.vess;
  const crew = (key) => Math.round(jobsOptimal(key, 1, STARTER_POP) * EFFICIENCY_MU);
  const bill = {};
  let roll = { target }, work, harvest = 0, trainedBy = 0, batches = 0;
  for (let day = 0; day < DAYS; day++) {
    // At creation there is no school. The first count is one day later.
    if (day > 0) {
      ({ trades: roll, work } = advanceSchool(roll, residents, true, DAY_MS, work));
      if (target && !work && !trainedBy) trainedBy = day;
    }
    const pupils = tradeTotal(roll.training);
    const hands = industryEfficiency(EFFICIENCY_MU * (1 - pupils / actives));
    batches += portfolio.reduce((n, b, i) => n + b * hands * tradeFactor(lines[i], roll.active, actives), 0);
    let elapsed = 0;
    while (elapsed < DAY_MS) {
      const staffedDays = day + elapsed / DAY_MS - opens;
      const active = farm && staffedDays >= 0;
      const posts = active ? [{ buildingId: 'farm', key: 'farm', level: 1, recipe, staffedDays,
        baseBatchesPerDay: BUILDINGS.farm.batchesPerDayByLevel[0] * tradeFactor(recipe, roll.active, actives),
        workforce: crew('farm'), runPct: 100 }] : [];
      const services = staffedDays < 0 ? [] : [{ key: 'residential', level: 1, workforce: crew('residential'), staffedDays }];
      const { rates } = settleShift({
        world: { residents, stocks: stock, population: STARTER_POP, deposits: world.deposits, planetMultiplier: world.g },
        posts, services, actives, assigned: [...posts, ...services].reduce((n, p) => n + p.workforce, 0),
        attending: pupils, storageBaseT: world.cap, depotBonusT: 0, repairs: [],
      });
      assert(rates.popConsumption.food >= needs.food - 1e-8 && rates.popConsumption.water >= needs.water - 1e-8);
      assert.equal(rates.forgedAwake, 1);
      const base = rates.stockRates;
      let step = (staffedDays < 0 ? opens * DAY_MS : DAY_MS) - elapsed;
      for (const [good, rate] of Object.entries(base)) {
        if (rate < -1e-9 && stock[good] > 1e-9) step = Math.min(step, Math.ceil(DAY_MS * stock[good] / -rate));
      }
      assert(step >= 1);
      const result = advanceWorks(work ? [work] : [], { stock, base, kept }, step, DAY_MS);
      assert(!result.turns.some(t => t.turn === 'stopped'));
      stock = result.stock;
      work = result.works[0];
      harvest += (rates.industries[0]?.effBatchesPerDay ?? 0) * step / DAY_MS;
      elapsed += step;
    }
    if (work) { assert(workDone(work)); draw(bill, work); }
  }
  if (target) assert(trainedBy && trainedBy < DAYS);
  if (farm) assert(harvest > 0 && stock.carbon < 1e-6, JSON.stringify({harvest, stock}));
  // No remaining farm inputs. Read the remaining days with the common table.
  const foodDays = DAYS + mealDays(stock, needs.meals);
  const cellDays = DAYS + stock.fuel_cells / needs.cells;
  const waterDays = DAYS + stock.water / needs.water;
  assert(Math.min(foodDays, cellDays, waterDays) >= DAYS);
  return { batches, foodDays, cellDays, waterDays, harvest, trainedBy, bill: kg(bill) };
}

// Even the poorest grant gets a second test with no harvest credited.
let start;
for (const farm of [true, false]) {
  const sample = [];
  for (let i = 0; sample.length < 128 && i < 10_000; i++) {
    const home = opening(i, farm);
    if (!home) continue;
    start ??= home;
    sample.push({ i, plain: feed(home), course: feed(home, all) });
  }
  assert.equal(sample.length, 128);
  if (!farm) assert(sample.some(({ i }) => starterWorld(i).stock.food_1 === 32));
  const summary = (key) => Object.fromEntries(['harvest', 'foodDays', 'cellDays', 'waterDays', 'trainedBy'].map(k =>
    [k, spread(sample.map(s => s[key][k]))]));
  console.log(farm ? 'one farm' : 'without a harvest', sample.length, 'min/median/max', summary('plain'), summary('course'));
}
console.log('opening', start.index, start.world.pyramid, start.residents, start.stock, feed(start, all));

/** Round 50. Keep the four independent production weights of that round.
 * In the first row the actual farm supplies the store. Its harvest is not
 * added to the four weights a second time. Other rows have ample supplies. */
function industry(residents, base, target) {
  const adults = residentTotals(residents).actives;
  const needs = residentNeeds(residents, false, 0), kept = keptForPeople(needs);
  let roll = { target }, work, batches = 0;
  let stock = { food_2: 1000, food_3: 1000, fuel_cells: 1000 };
  const flow = { food_2: -needs.meals.human, food_3: -needs.meals.vess, fuel_cells: -needs.cells };
  const bill = {};
  for (let day = 0; day < DAYS; day++) {
    ({ trades: roll, work } = advanceSchool(roll, residents, true, DAY_MS, work));
    const crew = industryEfficiency(EFFICIENCY_MU * (1 - tradeTotal(roll.training) / adults));
    batches += base.reduce((n, b, i) => n + b * crew * tradeFactor(lines[i], roll.active, adults), 0);
    if (work) {
      const result = advanceWorks([work], { stock, kept, base: flow }, DAY_MS, DAY_MS);
      stock = result.stock;
      work = result.works[0];
      assert(workDone(work));
      draw(bill, work);
    } else for (const [k, n] of Object.entries(flow)) stock[k] += n;
  }
  return { batches, bill: kg(bill) };
}

const adults = actives => ({ children: 0, actives, seniors: 0 });
const human = n => residentsOf(adults(n), {});
const mixed = residentsOf(adults(1200), { forged: adults(300), vess: adults(300) });
const forged = residentsOf(adults(4000), { forged: adults(4000) });
const medium = [55, 20, 15, 10], old = [10, 5, 30, 55];
let common;
for (const [name, run] of [
  ['opening', t => feed(start, t)],
  ['start', t => industry(human(191), portfolio, t)],
  ['medium', t => industry(human(1200), medium, t)],
  ['old', t => industry(human(4000), old, t)],
  ['mixed', t => industry(mixed, medium, t)],
  ['Forged', t => industry(forged, old, t)],
]) {
  const plain = run(), balanced = run(equal);
  assert.equal(plain.batches, DAYS * 100);
  let best = plain, tried = 0;
  const winners = new Set();
  for (let engineer = 0; engineer <= 100; engineer += 10)
    for (let medic = 0; medic <= 100 - engineer; medic += 10)
      for (let official = 0; official <= 100 - engineer - medic; official += 10)
        for (let soldier = 0; soldier <= 100 - engineer - medic - official; soldier += 10) {
          const target = { civilian: 100 - engineer - medic - official - soldier, engineer, medic, official, soldier };
          const trial = run(target);
          tried++;
          if (trial.batches > best.batches + 1e-8) { best = trial; winners.clear(); }
          if (Math.abs(trial.batches - best.batches) <= 1e-8) winners.add([engineer, medic, official, soldier].join('/'));
        }
  common = common ? new Set([...common].filter(t => winners.has(t))) : winners;
  const gain = (best.batches / plain.batches - 1) * 100;
  assert.equal(tried, 1001);
  assert(gain > 2 && gain <= 10);
  console.log(name, tried, plain.batches, fixed(balanced.batches), balanced.bill,
    fixed(best.batches), best.bill, [...winners], fixed(gain), '%');
}
assert.equal(common.size, 0);
console.log('Class', SCHOOL.classPct, '%, kg', SCHOOL.kg);
