/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§16–18, 28–29, 32 | docs/ANIMATION.md §31 | docs/DAT.md §14.215 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.226 | docs/MANUAL_PLAN.md §10.204 | docs/AUDIO_PLAN.md §20 */
/** @verifies docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§16–18, 28–29, 32 | docs/ANIMATION.md §31 | docs/DAT.md §14.215 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.226 | docs/MANUAL_PLAN.md §10.204 | docs/AUDIO_PLAN.md §20 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { it } from 'node:test';
import {
  BASE_STORAGE_ALLOWANCE_T, BUILDINGS, CLIMATE_CRYSTAL, EFFICIENCY_MU, EFFICIENCY_SIGMA_UNDER,
  HABITAT, ROLE_TO_ARCHETYPE, STABLE_PYRAMID, STARTER_POP, TECH_NODES, TERRAFORM_HOURS, WORK_CREWS,
  crewNeeded, effectiveMask, jobsOptimal, landLevelLimit, landUpkeep, planetTechAvailability, serviceRate,
  toGrams, type BuildingKey, type NpcRole, type PlanetSize, type TechNodeKey,
} from '@atg/shared';
import { civicVisits, raisedDistrict } from '../client/studies/yard/civicTargets.ts';

const source = (name: string) => readFileSync(new URL(name,import.meta.url),'utf8');
const book = JSON.parse(source('./campaign.json')).played['civicMoves.play.ts'];
const world = source('./proof/civicMoves.sql'), orders = source('./proof/civicRunning.sql');
const sites = Array.from(world.matchAll(/\((\w+),'([a-z_]+)',([123]),(\d+|NULL),(\d+)\)/g),
  ([,host,key,level,plot,crew]) => ({ host, key: key as BuildingKey, level: Number(level),
    plot: plot === 'NULL' ? null : Number(plot), crew: Number(crew) }));
const stock = new Map(Array.from(world.matchAll(/\((\w+),'([a-z_]+)',(\d+)\)/g),
  ([,host,good,qty]) => [host + '/' + good, Number(qty)] as const));

it('keeps the six fresh visits separate from both service clocks', () => {
  assert.deepEqual(book.prepare, { database: 'migrated', seed: true });
  assert.equal(book.env, undefined);
  assert.deepEqual(book.views.map((v: { grep: string }) => v.grep).sort(),
    ['phone en','phone fr','small en','small fr','wide en','wide fr']);
  assert.deepEqual(book.sql,['proof/civicMoves.sql','proof/civicRunning.sql']);
  assert.equal(book.timeScale,Number(/hour_ms integer := 3600000 \/ (\d+)/.exec(orders)?.[1]));
  for (const sql of [world,orders]) assert.ok(sql.includes("current_database() NOT LIKE 'atg\\_dev\\_proof\\_%'"));
  assert.doesNotMatch(world,/INSERT INTO (works|orbital_projects|terraform_cycles)\b/i);
  assert.match(orders,/IF EXISTS \(SELECT FROM works/);
});

it('licenses each site and the raised district on the right world, with enough adult workers', () => {
  const others = Array.from(world.matchAll(/\('([A-Z]\w+)','([^']+)','([sml])','(\w+)'\)/g),
    ([,name,seed,size,role]) => ({ name, seed, size: size as PlanetSize, politics: ROLE_TO_ARCHETYPE[role as NpcRole] }));
  const home = /SET name='([^']+)', seed='([^']+)', size='([sml])'/.exec(world)!;
  const colonies = [{ name: home[1], seed: home[2], size: home[3] as PlanetSize, politics: 'diplomatic' as const }, ...others];
  assert.equal(colonies.length,4);
  assert.match(world,/SET politics='diplomatic'/);
  assert.equal(sites.length,civicVisits.length);
  const names: Record<string,string> = { district: home[1]! };
  for (const [,title,host] of world.matchAll(/WHEN '(\w+)' THEN (\w+) := target/g)) names[host!] = title!;
  for (const { name, seed, size, politics } of colonies) {
    assert.ok(seed && name && politics);
    const plan = planetTechAvailability(seed), allowed = effectiveMask([politics]);
    const placed = sites.filter(s => names[s.host!] === name);
    const host = placed[0]!.host;
    const learned = new RegExp('SELECT ' + host + ', unnest\\(ARRAY\\[([^\\]]+)').exec(world)![1]!
      .replaceAll("'",'').split(',') as TechNodeKey[];
    for (const k of learned) {
      assert.ok(allowed.has(k) && plan.available.has(k), k);
      assert.ok(TECH_NODES[k].prerequisites.every(node => learned.includes(node)), k);
    }
    const route = civicVisits.filter(v => v.world === name);
    assert.deepEqual(placed.map(p => p.key), route.map(v => v.key));
    for (const [i,{ key, level, plot, crew }] of placed.entries()) {
      const expected = route[i]!;
      assert.equal(i,expected.plot);
      assert.equal(level,expected.level);
      assert.ok(learned.includes(key));
      assert.ok(plan.maxLevel.get(key)! >= (key === raisedDistrict.key ? raisedDistrict.level : level));
      if (key === 'artificial_land') {
        assert.equal(landLevelLimit({ size, climate: 'temperate', artificial: false }),level);
        assert.equal(plot,null);
        assert.equal(crew,0);
        assert.ok(stock.get(host + '/fuel_cells')! > landUpkeep(level) * 3);
      } else {
        assert.equal(plot,i);
        assert.ok(crew > 0);
      }
    }
    const workers = placed.reduce((n,s) => n+s.crew,0) + (name === raisedDistrict.world ? WORK_CREWS[1] : 0);
    assert.ok(workers < STARTER_POP * STABLE_PYRAMID.actives);
    const goods = Array.from(stock).filter(([id]) => id.startsWith(host + '/'));
    assert.ok(goods.reduce((t,[,n]) => t+n,140) <= BASE_STORAGE_ALLOWANCE_T[size]);
  }
});

it('prices the level change and first interval of the two live projects from the catalogue', () => {
  for (const [good,qty] of Object.entries(BUILDINGS.diplomatic_district.levelUpCost[0]!))
    assert.ok(stock.get('district/' + good)! >= qty,good);
  const { steel, cells, crystal, cores } = HABITAT.price;
  const price = toGrams({ steel_h: steel, fuel_cells: cells, [CLIMATE_CRYSTAL.temperate]: crystal });
  assert.deepEqual(JSON.parse(/'(\{"steel_h":[^']+\})'/.exec(orders)![1]!),price);
  assert.ok(orders.includes([steel,cells,crystal,cores].join(',')));
  assert.ok(orders.includes("'cores'," + cores + ",'mounted','[]'"));
  assert.ok(orders.includes('ceil(hull_ms/' + cores + '.0)'));
  assert.ok(orders.includes('ceil(' + TERRAFORM_HOURS + '*hour_ms'));
  assert.ok(orders.includes('ceil(' + HABITAT.buildingDays + '*24::bigint*hour_ms'));
  const visitMs = 2_100_000;
  for (const key of ['terraformer','artificial_planet_yard'] as const) {
    const { crew } = sites.find(s => s.key === key)!;
    const rate = serviceRate(crew,crewNeeded(key,3,STARTER_POP));
    const optimum = jobsOptimal(key,3,STARTER_POP);
    assert.ok(orders.includes('(' + crew + '.0/' + optimum + '-' + EFFICIENCY_MU + ')/' + EFFICIENCY_SIGMA_UNDER));
    const hours = key === 'terraformer' ? TERRAFORM_HOURS : HABITAT.buildingDays*24;
    const duration = Math.ceil(hours * 3_600_000 / book.timeScale / rate);
    if (key === 'terraformer') assert.ok(duration > visitMs);
    else {
      assert.ok(duration / cores > visitMs);
      for (const [good,grams] of Object.entries(price))
        assert.ok(stock.get('yard/' + good)! * 1_000_000 > grams * visitMs / duration,good);
    }
  }
});
