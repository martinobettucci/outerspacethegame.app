/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§24–27 | docs/ANIMATION.md §30 | docs/DAT.md §14.210 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.221 | docs/MANUAL_PLAN.md §10.199 | docs/AUDIO_PLAN.md §19 */
/** @verifies docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§24–27 | docs/ANIMATION.md §30 | docs/DAT.md §14.210 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.221 | docs/MANUAL_PLAN.md §10.199 | docs/AUDIO_PLAN.md §19 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { it } from 'node:test';
import {
  BUILDINGS, BUILDING_LEVELS, CLIMATE_CRYSTAL, GEAR, HULLS, ITEM_PRODUCTION_HOURS_BY_FOUNDRY_LEVEL,
  SHIP_BUILD_HOURS, STARTER_POP, STARGATE_BUILD_HOURS, STARGATE_COST, UNIT_PRODUCTION_HOURS_BY_DISTRICT_LEVEL,
  jobsOptimal, planetTechAvailability, resolveCost, shipBuildCost, toGrams, unitBuildCost,
  type BuildingKey, type CostBundle,
} from '@atg/shared';
import { raisedYard, yardVisits } from '../client/studies/yard/yardTargets.ts';

const source = (file: string) => readFileSync(new URL(file, import.meta.url), 'utf8');
const book = JSON.parse(source('./campaign.json')).played['yardMoves.play.ts'];
const world = source('./proof/yardMoves.sql'), orders = source('./proof/yardRunning.sql');

it('gives each yard visit a fresh pair of worlds and four orders at the film speed', () => {
  assert.deepEqual(book.prepare, { database: 'migrated', seed: true });
  assert.equal(book.env, undefined);
  assert.deepEqual(book.sql, ['proof/yardMoves.sql', 'proof/yardRunning.sql']);
  assert.deepEqual(book.views.map((v: { grep: string }) => v.grep).sort(),
    ['phone en','phone fr','small en','small fr','wide en','wide fr']);
  for (const sql of [world,orders]) assert.ok(sql.includes("current_database() NOT LIKE 'atg\\_dev\\_proof\\_%'"));
  assert.equal(book.timeScale, Number(/hour_ms integer := 3600000 \/ (\d+);/.exec(orders)?.[1]));
  assert.doesNotMatch(world, /INSERT INTO works\b/i);
  assert.match(orders, /IF EXISTS \(SELECT FROM works WHERE body_id=home.id\)/);
  assert.match(world, /'Nacre'.*'yard:nacre:1'/);
  assert.match(orders, /seed='yard:nacre:1'/);
});

it('matches the keyboard targets, crew and learned levels on the actual yard draw', () => {
  const seed = /SET seed='([^']+)'/.exec(world)?.[1];
  assert.ok(seed && orders.includes("b.seed='" + seed + "'"));
  const draw = planetTechAvailability(seed);
  const unlocks = /unnest\(ARRAY\[([^\]]+)\]/.exec(world)?.[1];
  assert.ok(unlocks?.includes("'unit_tank_combined'"));
  const plots = Array.from(world.matchAll(/\('([a-z_]+)',(\d),(\d),(\d+),('\w+'|NULL)\)/g),
    ([, key, level, tile, workforce, recipe]) => ({
      key: key as BuildingKey, level: Number(level), tile: Number(tile), workforce: Number(workforce),
      recipe: recipe === 'NULL' ? null : recipe!.slice(1,-1),
    }));
  assert.deepEqual(plots.slice(yardVisits.length).map(p => p.key), ['warehouse','depot','depot']);
  for (const [i, plot] of plots.entries()) {
    const { key, level, tile, workforce, recipe } = plot;
    const grade = BUILDING_LEVELS.find(n => n === level);
    assert.ok(grade, key);
    assert.equal(tile, i);
    assert.ok(draw.available.has(key) && draw.maxLevel.get(key)! >= level, key);
    assert.ok(unlocks?.includes("'" + key + "'") && workforce > 2, key);
    const visit = yardVisits[i];
    if (!visit) continue;
    assert.deepEqual([key,level,recipe], [visit.key,visit.level,visit.recipe]);
    assert.ok(orders.includes("key='" + key + "' AND level=" + level));
    assert.ok(orders.includes('(' + workforce + '.0/' + jobsOptimal(key, grade, STARTER_POP) + '-'), key);
  }
  assert.ok(draw.maxLevel.get(raisedYard.key)! >= raisedYard.level);
});

it('prices the four filmed orders in grams and funds the extra fitting and raise in the service run', () => {
  const [ship, unit, weapon, gate] = yardVisits.map(v => v.part);
  assert.ok(ship?.kind === 'hull' && unit?.kind === 'unit' && weapon?.kind === 'weapon' && gate?.kind === 'sector');
  const hull = Object.values(HULLS).find(h => h.category === ship.category && h.size === ship.size)!;
  assert.ok(orders.includes("'category','" + ship.category + "','size','" + ship.size + "'"));
  assert.ok(orders.includes("'unitKey','" + unit.key + "','level'," + unit.level));
  assert.ok(orders.includes("'itemKey','" + weapon.key + "','foundry',true"));
  const prices = [shipBuildCost(hull,1), unitBuildCost(unit.key,unit.level), GEAR[weapon.key]!.fabricationCost];
  const hours = [SHIP_BUILD_HOURS[ship.size],
    UNIT_PRODUCTION_HOURS_BY_DISTRICT_LEVEL[yardVisits[1]!.level-1],
    ITEM_PRODUCTION_HOURS_BY_FOUNDRY_LEVEL[yardVisits[2]!.level-1], STARGATE_BUILD_HOURS];
  const filmed = Array.from(orders.matchAll(/'(\{"steel_[hl]":\d+[^']*\})'/g), m => JSON.parse(m[1]!));
  const price = (bundle: CostBundle) => resolveCost(bundle, 'temperate');
  assert.deepEqual(filmed, prices.map(c => toGrams(price(c))));
  const portal = toGrams(price(STARGATE_COST));
  assert.ok(orders.includes("jsonb_build_object('steel_h'," + portal.steel_h + ",'fuel_cells'," + portal.fuel_cells
    + ',stone,' + portal[CLIMATE_CRYSTAL.temperate] + ')'));
  assert.deepEqual(Array.from(orders.matchAll(/(\d+)\*hour_ms/g), m => Number(m[1])), [hours[1],hours[2],hours[0],hours[3]]);
  const stock = new Map(Array.from(world.matchAll(/\(home.id,('(\w+)'|stone),(\d+),0,now\(\)\)/g),
    m => [m[2] ?? CLIMATE_CRYSTAL.temperate, Number(m[3])] as const));
  for (const bundle of [...prices, STARGATE_COST, GEAR.cargo_l1!.fabricationCost, BUILDINGS.shipyard.levelUpCost[0]!])
    for (const [good,qty] of Object.entries(price(bundle))) {
      const remaining = (stock.get(good) ?? 0) - qty;
      assert.ok(remaining >= 0, good);
      stock.set(good, remaining);
    }
});
