/** @verifies docs/BACKLOG.md §P0.4 | docs/BACKLOG.md#O6-26 | docs/GAME_BOOK.md §19/§22/§27 | docs/DESIGN_GUIDE.md §2.2b/§8.3 | docs/FLIGHT.md §8/§12/§16/§19 */
import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { departure, dist, fitFor, pocket, rolls, scopePc, shared, sum } from './rules.mjs';
import { basic, fitted, long, maximumMatching, minimal, policies, reach, seedName, simulate } from './campaign.mjs';
import { around, join, observe, universe, visible } from './pockets.mjs';
import { cycle, extract, geology, noxRun, pickupPc, withdrawn } from './extraction.mjs';
import { launch, scoutDay, survey } from './scouting.mjs';
import { cases, dominance, forecast, fuels, profiles, sets } from './flight.mjs';
import { neighbour, recoverable } from './supply.mjs';

const close = (x, y, tolerance = 1e-8) => assert(Math.abs(x - y) < tolerance, x + ' != ' + y);
const empty = k => profiles(k).find(p => p.name === 'empty');
const compiler = async () => (await import(pathToFileURL(
  resolve('game/packages/shared/node_modules/typescript/lib/typescript.js')))).default;

test('local shared runtime matches the TypeScript sources used by the studies', async () => {
  const root = resolve('game/packages/shared');
  const ts = await compiler();
  for (const mod of ['constants', 'ships', 'formulas', 'techtree', 'flight', 'passives', 'intel',
    'colonization', 'items', 'popv2', 'buildings', 'stars', 'wear', 'junk', 'governance', 'combat',
    'nox', 'recipes', 'resources', 'rng', 'registry/charterOffice', 'registry/worldCharter', 'conversions']) {
    const src = readFileSync(resolve(root, 'src/' + mod + '.ts'), 'utf8');
    const js = ts.transpileModule(src, { compilerOptions: {
      target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext, sourceMap: true,
    }, fileName: mod + '.ts' }).outputText;
    assert(js === readFileSync(resolve(root, 'dist/' + mod + '.js'), 'utf8'), 'Stale build: ' + mod);
  }
});

test('server literals and placement contract still agree with the pure port', () => {
  const spawn = readFileSync('game/packages/server/src/gen/spawn.ts', 'utf8');
  for (const text of ['attempt < ' + pocket.centerTrials, 'attempt > ' + (pocket.nearTrials - 2),
    'uniform(' + pocket.innerPc + ', POCKET_WILD_MAX_PC)',
    'starNovaPc + ' + pocket.companionMinPc + ', starNovaPc + ' + pocket.companionMaxPc,
    'isPointVisibleToAnyPlayer = pointInSight', 'craft.some(crowds)', 'olderStars.every',
    'starThreatensStarter(client, x, y, bonusStar.rNova)']) assert(spawn.includes(text), text);
  assert.equal(rolls.BONUS_PLACEMENT_ATTEMPTS, 8);
  assert.equal(rolls.BONUS_CENTROID_FALLBACK_N, 50);
  assert.equal(shared.minimumEmbarkation(), 211);
  assert.equal(shared.COLONY_ESTABLISH_HOURS, 72);
  assert.equal(shared.containersUsedTotal({ water: 1 }, [shared.COLONIZER_ITEM_KEY]), 2);
  assert(basic.range < pocket.POCKET_MIN_ISOLATION_PC);
  assert(minimal.range > pocket.POCKET_MIN_ISOLATION_PC && minimal.range < pocket.POCKET_NEIGHBOR_MAX_PC);
  assert(fitted.range > scopePc(3) && fitted.range > long.range && fitted.range < rolls.BONUS_MIN_PC);
});

test('founding star safety, owned anchors, hidden bonus geometry, centroid and geology', () => {
  const u = universe(seedName(200, 3));
  let extras = 0;
  for (let i = 0; i < 200; i++) {
    const from = u.worlds.length, before = u.owned.length;
    const centroid = before < rolls.BONUS_CENTROID_FALLBACK_N ? null : {
      x: sum(u.owned.map(b => b.x)) / before, y: sum(u.owned.map(b => b.y)) / before };
    const pilot = join(u, 0), home = pilot.bases[0];
    extras += pilot.bases.length - 1;
    close(dist(home, pilot.star), pocket.POCKET_STAR_MAX_PC);
    if (i) {
      const nearest = Math.min(...u.owned.slice(0, before).map(b => dist(home, b)));
      assert(nearest >= pocket.POCKET_MIN_ISOLATION_PC && nearest <= pocket.POCKET_NEIGHBOR_MAX_PC);
    }
    for (const w of u.worlds.slice(from)) {
      assert.equal(w.eligible, w.climate !== 'poison');
      if (w.climate === 'poison') assert(w.deposits[shared.NOX_MATERIAL] > 0 && !w.ruins.length);
      if (w.kind !== 'bonus') continue;
      assert(!visible(u, w) && !w.located);
      const pc = dist(home, w);
      assert(pc >= rolls.BONUS_MIN_PC && pc <= rolls.BONUS_MAX_PC);
      close(w.rho, centroid ? rolls.bonusRhoEffFromCentroid(dist(w, centroid)) : rolls.bonusRhoEffFromPocket(pc));
      assert(w.ruins.every(r => r.tileIndex >= 2 && r.key !== 'stargate_yard'));
      close(w.initial, sum(rolls.rollBonusPlanet(w.seed, w.rho).deposits.map(d => d.initialT)));
    }
  }
  assert(extras > 0);
  for (const w of u.owned) for (const s of u.stars) assert(dist(w, s) + 1e-8 >= s.rNova);
});

test('bonus candidates match the isolated server function including silent skips', async t => {
  // Extract only this pure function. Importing the service would load the
  // game runtime, which has no place in an offline qualification.
  const src = readFileSync('game/packages/server/src/gen/spawn.ts', 'utf8');
  const ts = await compiler();
  const file = ts.createSourceFile('spawn.ts', src, ts.ScriptTarget.ES2022);
  const fn = file.statements.find(s => ts.isFunctionDeclaration(s) && s.name?.text === 'placeBonusCandidate');
  assert(fn);
  const compiled = ts.transpileModule(fn.getText(file), { compilerOptions: {
    target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext,
  } }).outputText;
  const url = pathToFileURL(resolve('game/packages/server/src/gen/rolls.ts')).href;
  const names = 'BONUS_MIN_PC, BONUS_MAX_PC, BONUS_PLACEMENT_ATTEMPTS, bonusStarChance';
  const unit = 'import { ' + names + ' } from ' + JSON.stringify(url) + ';\n' + compiled;
  const { placeBonusCandidate } = await import('data:text/javascript;base64,' + Buffer.from(unit).toString('base64'));

  let checked = 0, paired = 0, skipped = 0;
  for (const n of [10, 50, 200]) {
    const u = universe(seedName(n, 0));
    for (let i = 0; i < n; i++) {
      // Cover the distant belt for one birth, leaving its centre clear.
      if (n === 10 && i === 1) {
        const a = u.owned[0];
        for (let x = -4500; x <= 4500; x += 300) for (let y = -4500; y <= 4500; y += 300) {
          if (Math.hypot(x, y) >= 400) u.probes.push({ x: a.x + x, y: a.y + y });
        }
      } else u.probes = [];
      const before = u.owned.length, first = u.stars.length, from = u.worlds.length;
      const origin = before < rolls.BONUS_CENTROID_FALLBACK_N ? null : {
        x: sum(u.owned.map(b => b.x)) / before, y: sum(u.owned.map(b => b.y)) / before };
      const player = join(u, 0), center = player.bases[0], k = player.id;
      const count = new shared.SeededStream(u.seed, 'bonus-count:' + k)
        .int(rolls.BONUS_COUNT_MIN, rolls.BONUS_COUNT_MAX);
      const planets = u.worlds.slice(from).filter(w => w.kind === 'bonus');
      const stars = u.stars.slice(first + 1);
      const sight = async (x, y) => u.owned.some(b => dist(b, { x, y }) <= scopePc(b.level)) ||
        u.probes.some(p => dist(p, { x, y }) <= scopePc(1));
      const richness = (x, y) => origin ? rolls.bonusRhoEffFromCentroid(dist({ x, y }, origin))
        : rolls.bonusRhoEffFromPocket(dist({ x, y }, center));
      for (let j = 0; j < count; j++) {
        const key = k + ':' + j, s = rolls.rollStar(u.seed + ':bonusstar:' + key);
        const unsafe = async (x, y) => u.owned.some(b => b.kind === 'starter' && dist(b, { x, y }) < s.rNova);
        const spot = await placeBonusCandidate(new shared.SeededStream(u.seed, 'bonus-place:' + key),
          center, sight, richness, s.rNova, unsafe);
        checked++;
        if (!spot) { skipped++; continue; }
        const w = planets.shift();
        assert.equal(w.seed, u.seed + ':bonus:' + key);
        assert.deepEqual([w.x, w.y, w.rho], [spot.x, spot.y, spot.rho]);
        if (spot.hasStar) {
          const star = stars.shift();
          assert.deepEqual([star.x, star.y, star.fuelType], [spot.starX, spot.starY, s.fuelType]);
          paired++;
        }
      }
      assert.equal(planets.length + stars.length, 0);
    }
  }
  assert(checked >= 260 && paired > 0 && skipped > 0);
  t.diagnostic(checked + ' candidates, ' + paired + ' stellar companions, ' + skipped + ' silent skips');
});

test('saturated centre refuses the request without adding bodies or retrying under another key', () => {
  const u = universe('admission');
  const a = join(u, 0).bases[0];
  for (let i = 0; i < 16; i++) {
    const angle = 2 * Math.PI * i / 16;
    u.probes.push({ x: a.x + 190 * Math.cos(angle), y: a.y + 190 * Math.sin(angle) });
  }
  const count = () => [u.worlds.length, u.stars.length, u.owned.length, u.players.length, u.candidates];
  const initial = count();
  assert.equal(join(u, 46), null);
  assert.deepEqual(count(), initial);
  assert.equal(u.failedJoins, 1);
  u.probes.length = 0;
  assert.equal(join(u, 47).id, 'pilot-3');
});

test('L2 sky, strategic inspection, ship stop and probe burn have separate boundaries', () => {
  const u = universe('visibility');
  u.probes = [{ x: 0, y: 0 }];
  assert(visible(u, { x: scopePc(1), y: 0 }) && !visible(u, { x: scopePc(1) + 1, y: 0 }));
  u.probes = [];
  u.craft = [{ x: 0, y: 0, stopped: false }];
  assert(!visible(u, { x: 0, y: 0 }));
  u.craft[0].stopped = true;
  assert(visible(u, { x: pocket.SHIP_SCAN_PC, y: 0 }));
  const w = { kind: 'bonus', located: false, inspected: false };
  observe(w, shared.INTEL_TIER_STRATEGIC - 1);
  assert(w.located && !w.inspected);
  observe(w, shared.INTEL_TIER_STRATEGIC);
  assert(w.inspected);
  const p = join(u, 0);
  launch(u, p);
  assert(u.probes[0].units > survey.initialU && u.probes[0].hp < shared.PROBE.maxHp);
  for (let day = 0; day < 365; day++) scoutDay(u, policies.mixed);
  assert.equal(u.probes.length, 0);
});

test('maximum one-world allocation agrees with exhaustive search for every 3 by 3 graph', () => {
  function brute(rows, i = 0, used = 0) {
    if (i === rows.length) return 0;
    const options = rows[i].filter(k => !(used & (1 << k)));
    return Math.max(brute(rows, i + 1, used), ...options.map(k => 1 + brute(rows, i + 1, used | (1 << k))));
  }
  for (let mask = 0; mask < 512; mask++) {
    const rows = [0, 1, 2].map(i => [0, 1, 2].filter(j => mask & (1 << (3 * i + j))));
    assert.equal(maximumMatching(rows), brute(rows));
  }
  const u = universe('claim');
  join(u, 0);
  for (const w of u.worlds) if (!w.owner) w.pending = true;
  assert.equal(reach(u).matchFitted, 0);
});

test('unowned worlds stay idle and fractional seam exhaustion conserves the original mass', () => {
  const u = universe('mine');
  const home = join(u, 0).bases[0];
  home.deposits.ore = 0.125;
  home.initial = sum(Object.values(home.deposits));
  extract(home, 14, policies.mixed);
  close(home.deposits.ore, 0);
  assert(home.mined > 0.125);
  const data = geology(u, 365, policies.mixed);
  close(data.unminedT + data.minedT, data.initialT);
  assert(u.worlds.filter(w => !w.owner).every(w => !w.mined));
  assert.deepEqual(geology(u, 365, policies.mixed), data);
});

test('gross stellar withdrawals stop at full tank and only poison Nox can be lifted', () => {
  const u = universe(seedName(50, 0));
  for (let i = 0; i < 50; i++) join(u, 0);
  const s = u.players[0].star;
  const policy = policies.mixed;
  assert(readFileSync('game/packages/server/src/gen/rolls.ts', 'utf8')
    .includes('fuelStock: 5e6 * sizeMult * stream.uniform(0.5, 1.5)'));
  const lower = 5e6 * rolls.STAR_SIZE_MULT.s * 0.5;
  assert.equal(Math.ceil(lower / (365 * shared.harvestYieldPerDay(0))), 58);
  assert.equal(Math.ceil(lower / (365 * cycle.gross)), 406);
  assert.equal(shared.harvestHullDamagePerDay(0), 80);
  close(cycle.gross - cycle.net, shared.hoverIdleFuelUPerDay('cargo', 's'));
  close(withdrawn(s, policy.rigStart, policy), 0);
  close(withdrawn(s, policy.rigStart + cycle.travelAndWork, policy), cycle.activeDays * cycle.gross);
  assert.throws(() => withdrawn({ ...s, fuelStock: 1 }, 365, policy), /Starfall/);
  const player = u.players.find(p => around(u, p.bases[0], Math.min(pickupPc, scopePc(0)))
    .some(w => w.climate === 'poison'));
  assert(player);
  noxRun(u, player, 60, (_, action) => action());
  const data = geology(u, 65, policy);
  assert.equal(data.liftedT, shared.HULLS.cargo_s.containers);
  assert(u.worlds.every(w => !w.nox || w.climate === 'poison'));
  close(data.initialT - data.minedT - data.liftedT, data.unminedT, 1e-5);
});

test('same seed, same year with or without intermediate readings', () => {
  const args = { seed: seedName(10, 4), founders: 10, adds: 10, policy: policies.intensive };
  const full = simulate({ ...args, days: [30, 90, 180, 365] }).get(365);
  const end = simulate({ ...args, days: [365] }).get(365);
  for (const key of Object.keys(full)) close(full[key], end[key], 2e-6);
  assert.equal(full.players + full.failedJoins, 20);
});

test('fuel equality permits arrival, crew exhaustion does not, return uses ordinary speed', () => {
  const cargo = empty('cargo_s');
  const leg = (pc, profile = cargo) => forecast('cargo_s', profile, pc, false, 'current', 'cold');
  close(leg(240).arrivalFuel, 0);
  assert(leg(240).outward && !leg(240.001).outward);
  assert(leg(120).returnReady && !leg(120.001).returnReady);
  assert(!forecast('combat_s', empty('combat_s'), 60, false, 'current', 'cold').outward);
  const load = profiles('cargo_s').find(p => p.name === 'one');
  close(leg(178.65, load).burn, 178.65 * 0.25 * (1 + 0.5 / 3));
  close(leg(60, profiles('cargo_s').find(p => p.name === 'quarter')).arrivalFuel, 0);
  const sling = profiles('cargo_s').find(p => p.name === 'sling');
  const boosted = forecast('cargo_s', sling, 100, true, 'economy', 'hot');
  close(boosted.homeDays, boosted.outboundDays * 1.5);
  const { ship, drive } = departure('cargo_s', fitFor('cargo_s'), 'gas');
  ship.fuel = { hot: 60 };
  assert.equal(shared.fuelAndStores(cargo.fit, drive, ship).usable, 0);
});

test('geometric field wear and visibility use time inside the actual chord', () => {
  const leg = (set, fuel, field = true) => forecast('cargo_s', empty('cargo_s'), 100, field, set, fuel);
  const base = leg('current', 'hot');
  close(base.hp, shared.HULLS.cargo_s.armorHp * shared.HULL_WEAR_FRACTION_PER_DAY * 40 / 24);
  close(leg('economy', 'hot').hp, base.hp);
  close(leg('economy', 'gas').hp, base.hp * 0.97 / 1.01);
  close(leg('economy', 'cold', false).hp, 0);
  close(leg('split', 'cold').rimDays, 0);
  assert(leg('split', 'hot').rimDays > 0);
  for (const key of ['probe', 'personal']) {
    const p = profiles(key)[0];
    for (const set of Object.keys(sets)) for (const f of fuels)
      assert.deepEqual(forecast(key, p, 195, true, set, f), forecast(key, p, 195, true, 'current', 'cold'));
  }
});

test('matching natal seller, tanker residue and Pareto ties are explicit', () => {
  assert(neighbour(178.65, 'hot', true, 'current').returned);
  assert(!neighbour(178.65, 'hot', false, 'current').returned);
  assert(!neighbour(240, 'hot', true, 'split').empty && neighbour(240, 'hot', true, 'economy').empty);
  close(recoverable(40, false), 54.5);
  close(recoverable(260, false), 57);
  close(recoverable(261, true), 0);
  const legs = Object.fromEntries(fuels.map(f =>
    [f, forecast('cargo_s', empty('cargo_s'), 100, true, 'current', f)]));
  assert.deepEqual(dominance(legs, fuels, false), { viable: fuels, best: [], frontier: fuels });
  legs.hot.outward = false;
  legs.gas.outward = false;
  assert.deepEqual(dominance(legs, fuels, true).best, ['cold']);
});

test('analytical time plus rig-time boundaries predict every three-way choice', () => {
  const rates = [0, 0.5, 1].map(delta =>
    shared.harvestYieldPerDay(shared.HARVEST_D_SAFE_PC + delta) - shared.hoverIdleFuelUPerDay('cargo', 's'));
  const examples = {};
  for (const set of ['diagonal', 'economy']) {
    const { cold, hot, gas } = sets[set];
    const cross = (a, b) => (1 / b[0] - 1 / a[0]) / (a[1] - b[1]);
    const lower = cross(hot, gas), upper = cross(gas, cold);
    assert(0 < lower && lower < upper);
    let triples = 0;
    for (const { key, profile, pc, field } of cases()) {
      if (!shared.HULLS[key]) continue;
      const base = forecast(key, profile, pc, field, 'current', 'cold');
      const legs = fuels.map(f => forecast(key, profile, pc, field, set, f));
      if (!legs.every(l => l.outward)) continue;
      triples++;
      for (const q of rates) {
        const x = base.speed * base.burnRate / q;
        const prediction = x < lower ? 'hot' : x < upper ? 'gas' : 'cold';
        const days = legs.map(l => l.outboundDays + l.burn / q);
        assert.equal(fuels[days.indexOf(Math.min(...days))], prediction);
        if (set === 'economy' && pc === 100 && !field && q === rates[1] && legs.every(l => l.returnReady))
          examples[key + '/' + profile.name] = prediction;
      }
    }
    assert.equal(triples, 884);
  }
  assert.equal(examples['cargo_s/empty'], 'hot');
  assert.equal(examples['cargo_l/empty'], 'gas');
  assert.equal(examples['cargo_l/full'], 'cold');
});
