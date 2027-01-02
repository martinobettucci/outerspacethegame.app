/** @spec docs/BACKLOG.md §P0.4 | docs/BACKLOG.md#O6-26 | docs/GAME_BOOK.md §3/§4/§19/§22/§27 | docs/DESIGN_GUIDE.md §2.2/§2.2b */
import assert from 'node:assert/strict';
import { dist, polar, pocket, rolls, scopePc, shared, sum } from './rules.mjs';

// Static celestial bodies. Bucket size affects search cost only.
const side = shared.SPATIAL_GRID_CELL_PC * 5;
const bucket = (x, y) => x * 100000 + y;
const cell = x => Math.floor(x / side);

export function universe(seed) {
  return { seed, players: [], owned: [], stars: [], worlds: [], grid: new Map(),
    probes: [], craft: [], voyages: new Set(), skips: 0, candidates: 0,
    blockedSight: 0, blockedNova: 0, blockedCraft: 0, failedJoins: 0,
    unmet: 0, orders: 0, launches: 0 };
}

function insert(u, b) {
  assert([b.x, b.y].every(x => x >= 0 && x < shared.UNIVERSE_SIZE_PC));
  const k = bucket(cell(b.x), cell(b.y));
  if (!u.grid.has(k)) u.grid.set(k, []);
  u.grid.get(k).push(b);
  (b.kind === 'star' ? u.stars : u.worlds).push(b);
  return b;
}

export function around(u, point, pc) {
  const found = [];
  for (let x = cell(point.x - pc); x <= cell(point.x + pc); x++) {
    for (let y = cell(point.y - pc); y <= cell(point.y + pc); y++) {
      const bodies = u.grid.get(bucket(x, y));
      if (!bodies) continue;
      for (const b of bodies) {
        const dx = point.x - b.x, dy = point.y - b.y;
        if (dx * dx + dy * dy <= pc * pc) found.push(b);
      }
    }
  }
  return found;
}

function position(rng, origin, lo, hi) {
  return polar(origin, rng.uniform(lo, hi), rng.uniform(0, 2 * Math.PI));
}

// Only an owned world can anchor the pocket. Away hulls still exclude it.
// The list of craft is sampled at the join boundary, before today's orders.
export function interpolate(a, b, fraction) {
  return { x: a.x + fraction * (b.x - a.x), y: a.y + fraction * (b.y - a.y) };
}
const inside = (a, b, pc) => Math.abs(a.x - b.x) < pc &&
  (a.x - b.x) ** 2 + (a.y - b.y) ** 2 < pc ** 2;

// Pure placement port of gen/spawn.ts. The order of owned assets is insertion
// order. We have no transaction, SQL ordering, clock, account or runtime config.
function centerOf(u, rng) {
  const { POCKET_MIN_ISOLATION_PC: lo, POCKET_NEIGHBOR_MAX_PC: hi } = pocket;
  for (let i = 0; i < pocket.centerTrials; i++) {
    const belt = () => rng.uniform(pocket.BELT_MIN, pocket.BELT_MAX);
    const c = u.owned.length ? position(rng, u.owned[rng.int(0, u.owned.length - 1)], lo, hi)
      : { x: belt(), y: belt() };
    if (around(u, c, lo).some(b => b.owner && dist(c, b) < lo)) continue;
    if (u.probes.some(p => inside(c, p, lo)) || u.craft.some(p => inside(c, p, lo))) {
      u.blockedCraft++;
      continue;
    }
    if (around(u, c, 200).some(b => b.kind === 'star' && dist(c, b) < b.rNova)) continue;
    return c;
  }
  return null; // No writes preceded this failed admission.
}

function near(rng, center, star, older = []) {
  for (let i = 0; i < pocket.nearTrials; i++) {
    const pos = position(rng, center, pocket.innerPc, pocket.POCKET_WILD_MAX_PC);
    if (dist(pos, star) >= star.rNova && older.every(s => dist(pos, s) >= s.rNova)) return pos;
  }
  throw Error('Saturated wild slot');
}

function planet(u, at, kind, seed, roll, rho = 0) {
  const ruins = kind === 'bonus' ? rolls.rollRuins(seed, rho, roll.tiles) : [];
  const eligible = shared.canColonizeBody({ bodyType: 'planet', ownerId: null, climate: roll.climate }).ok;
  const deposits = Object.fromEntries(roll.deposits.map(d => [d.resource, d.initialT]));
  const w = insert(u, { ...at, kind, seed, rho, eligible, size: roll.size, climate: roll.climate,
    tiles: roll.tiles, deposits, initial: sum(Object.values(deposits)), mined: 0, nox: 0,
    ruins, owner: null, pending: false, located: false, inspected: false, level: 0 });
  for (const source of around(u, w, scopePc(3))) {
    if (source.owner && dist(w, source) <= scopePc(source.level)) observe(w, source.tier);
  }
  return w;
}

export function observe(w, tier) {
  if (w.kind === 'star') return;
  w.located = true;
  if (tier >= shared.INTEL_TIER_STRATEGIC) w.inspected = true;
}

export function look(u, source, level) {
  source.level = level;
  source.tier = shared.intelTierFromSources(level > 0
    ? [{ telescopeLevel: level, scientificSource: false }] : [], { visible: true, probeOnSite: false });
  for (const b of around(u, source, scopePc(level))) observe(b, source.tier);
}

export function settle(u, player, world, day) {
  assert(world.eligible && !world.owner && world.tiles > 0);
  world.owner = player.id;
  world.since = day;
  world.pending = false;
  player.bases.push(world);
  u.owned.push(world);
  world.inspected = true;
  const inherited = world.ruins.find(r => r.key === 'telescope')?.level ?? 0;
  look(u, world, inherited);
}

// services/world.ts pointInSight. All study probes are L2. A moving or
// establishing Civil hull isolates the next birth without projecting sight.
export function visible(u, point) {
  const covers = (o, r) => Math.abs(point.x - o.x) <= r &&
    (point.x - o.x) ** 2 + (point.y - o.y) ** 2 <= r ** 2;
  return u.owned.some(o => covers(o, scopePc(o.level))) ||
    u.probes.some(p => covers(p, scopePc(1))) ||
    u.craft.some(p => p.stopped && covers(p, pocket.SHIP_SCAN_PC));
}

function bonus(u, key, center, centroid, i) {
  const seed = u.seed + ':bonus:' + key + ':' + i;
  const star = rolls.rollStar(u.seed + ':bonusstar:' + key + ':' + i);
  const rng = new shared.SeededStream(u.seed, 'bonus-place:' + key + ':' + i);
  u.candidates++;
  for (let attempt = 0; attempt < rolls.BONUS_PLACEMENT_ATTEMPTS; attempt++) {
    const at = position(rng, center, rolls.BONUS_MIN_PC, rolls.BONUS_MAX_PC);
    const rho = centroid ? rolls.bonusRhoEffFromCentroid(dist(at, centroid))
      : rolls.bonusRhoEffFromPocket(dist(at, center));
    const companion = rng.float() < rolls.bonusStarChance(rho)
      ? position(rng, at, star.rNova + pocket.companionMinPc, star.rNova + pocket.companionMaxPc)
      : null;
    const points = companion ? [at, companion] : [at];
    if (points.some(p => visible(u, p))) { u.blockedSight++; continue; }
    if (companion && around(u, companion, star.rNova)
      .some(b => b.kind === 'starter' && inside(companion, b, star.rNova))) {
      u.blockedNova++;
      continue;
    }
    planet(u, at, 'bonus', seed, rolls.rollBonusPlanet(seed, rho), rho);
    if (companion) insert(u, { ...companion, ...star, kind: 'star',
      fuelStock: star.fuelStock * (1 + rolls.BONUS_STAR_FUEL_RICH_FACTOR * rho) });
    return;
  }
  u.skips++;
}

export function join(u, day) {
  const key = 'pilot-' + (u.players.length + u.failedJoins + 1);
  const player = { id: key, day, bases: [], surveyed: new Set(), probes: 0,
    phase: shared.seededFloat(u.seed, 'heading:' + key) * 2 * Math.PI,
    priority: shared.seededFloat(u.seed, 'priority:' + key),
    early: shared.seededFloat(u.seed, 'opening:' + key) < 5 / 12 };
  // The study seed stands in for the independent, private luck input. No live IDs.
  const luck = rolls.rollPocketLuck(rolls.pocketLuckStream('study-' + u.seed, key));
  const rng = new shared.SeededStream(u.seed, 'pocket:' + key);
  const center = centerOf(u, rng);
  if (!center) { u.failedJoins++; return null; }
  const older = luck.starters > 1 ? around(u, center, 200).filter(b => b.kind === 'star') : [];
  const centroid = u.owned.length < rolls.BONUS_CENTROID_FALLBACK_N ? null : {
    x: sum(u.owned.map(b => b.x)) / u.owned.length, y: sum(u.owned.map(b => b.y)) / u.owned.length,
  };
  const at = polar(center, pocket.POCKET_STAR_MAX_PC, rng.uniform(0, 2 * Math.PI));
  player.star = insert(u, { ...at, ...rolls.rollStar(u.seed + ':star:' + key, 's'), kind: 'star', natal: player });
  for (let i = 0; i < luck.starters; i++) {
    const seed = u.seed + ':starter:' + key + (i ? ':' + i : '');
    const p = i ? near(rng, center, player.star, older) : center;
    const home = planet(u, p, 'starter', seed, rolls.rollStarterPlanet(seed));
    home.primary = i === 0;
    settle(u, player, home, day);
    rng.uniform(1, 1.3); // Grant draw consumes a position-stream value, never a deposit.
  }
  for (let i = 0; i < luck.wilds; i++) {
    const seed = u.seed + ':wild:' + key + ':' + i;
    planet(u, near(rng, center, player.star), 'wild', seed, rolls.rollPlanet(seed));
  }
  const n = new shared.SeededStream(u.seed, 'bonus-count:' + key)
    .int(rolls.BONUS_COUNT_MIN, rolls.BONUS_COUNT_MAX);
  for (let i = 0; i < n; i++) bonus(u, key, center, centroid, i);
  u.players.push(player);
  return player;
}
