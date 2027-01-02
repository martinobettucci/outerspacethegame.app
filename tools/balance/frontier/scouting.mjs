/** @spec docs/BACKLOG.md §P0.4 | docs/GAME_BOOK.md §4/§19/§22/§27 | docs/DESIGN_GUIDE.md §2.2b/§8.1 | docs/FLIGHT.md §2/§12 */
import { around, observe } from './pockets.mjs';
import { departure, dist, fitFor, pocket, polar, rolls, scopePc, shared } from './rules.mjs';

const { drive } = departure('probe', fitFor('probe'), null);
const onboardPc = scopePc(1);
const reach = pocket.PROBE_SCAN_PC;
const maxField = shared.starFieldRadiusPc(rolls.rollStar('geometry', 'l').rNova);
const idle = shared.probeHoverUPerDay(2);
const deep = shared.intelTierFromSources([], { visible: true, probeOnSite: true });
export const survey = {
  scannerPc: onboardPc, onSitePc: reach, stepPc: drive.speed, reserve: 0.1,
  maxDirectFromStarPc: drive.tank / drive.burnPerPc + reach,
  initialU: drive.tank * shared.BUILD_FUEL_FRACTION, kit: shared.probeBuildCost(2),
};

function inspect(probe, b) {
  observe(b, deep);
  probe.pilot.surveyed.add(b);
}

// Sweep while moving. A silhouette never discloses a building. Only stopped
// probes see the strategic detail within their small on-site radius.
function fly(u, p, dest) {
  const d = dist(p, dest);
  let crossed = 0;
  for (const b of around(u, p, d + Math.max(onboardPc, maxField))) {
    if (b.kind === 'star') {
      crossed += shared.segmentCircleCrossingPc(p.x, p.y, dest.x, dest.y, b.x, b.y,
        shared.starFieldRadiusPc(b.rNova));
    } else {
      if (!b.located && shared.contactFraction(p, dest, b, onboardPc) !== null)
        observe(b, shared.INTEL_TIER_SILHOUETTE);
      if (dist(dest, b) <= reach) inspect(p, b);
    }
  }
  p.hp = Math.max(shared.HULL_WEAR_FLOOR_HP, p.hp -
    crossed / drive.speed * shared.hullWearPerDay(shared.PROBE.maxHp, { starFieldsUnshielded: 1 }));
  p.units -= d * drive.burnPerPc;
  p.x = dest.x;
  p.y = dest.y;
  return d / drive.speed;
}

function scoop(p, star) {
  if (dist(p, star) > shared.PROBE.scoopRangePc || p.hp <= shared.PROBE.scoopHullDamage) return;
  p.hp -= shared.PROBE.scoopHullDamage;
  p.units = drive.tank;
  p.usedStars.add(star);
  // As in services/ships.ts scoopProbeFuel, this operation has no rig ledger debit.
}

function wait(u, p, fraction) {
  if (fraction <= 0) return;
  p.units -= fraction * idle;
  const fields = around(u, p, maxField).filter(b => b.kind === 'star' &&
    dist(b, p) <= shared.starFieldRadiusPc(b.rNova));
  p.hp = Math.max(shared.HULL_WEAR_FLOOR_HP, p.hp - fraction *
    shared.hullWearPerDay(shared.PROBE.maxHp, { starFieldsUnshielded: fields.length }));
}

export function launch(u, pilot) {
  const home = pilot.bases[0];
  const p = { x: home.x, y: home.y, pilot, hp: shared.PROBE.maxHp, units: survey.initialU,
    angle: pilot.phase + pilot.probes++ * Math.PI * (3 - Math.sqrt(5)), usedStars: new Set() };
  const time = fly(u, p, pilot.star);
  scoop(p, pilot.star);
  wait(u, p, 1 - time);
  u.probes.push(p);
  u.launches++;
}

// Deterministic outward rays, one move per day. Detours use current L2 sight
// and that pilot's own previous on-site scans, never a hidden ruin count.
// Intensive scouts may chain additional visible stars until HP prevents it.
export function scoutDay(u, policy) {
  u.probes = u.probes.filter(p => {
    const budget = (p.units - survey.reserve * drive.tank) / drive.burnPerPc;
    if (budget <= 0.5) {
      // Permanently parked. Non-lethal field wear cannot change its sight
      // or trigger another scoop. Only the remaining fuel clock matters.
      p.units -= idle;
      return p.units > 0;
    }
    const visible = around(u, p, Math.min(onboardPc, budget));
    const nearest = options => options.sort((a, b) => dist(a, p) - dist(b, p))[0];
    let aim;
    if (policy.chain && p.units < drive.tank * 0.6 && p.hp > shared.PROBE.scoopHullDamage) {
      aim = nearest(visible.filter(b => b.kind === 'star' && !p.usedStars.has(b)));
    }
    if (!aim) {
      aim = nearest(visible.filter(b => b.eligible && !b.owner && !p.pilot.surveyed.has(b) &&
        dist(p.pilot.bases[0], b) > scopePc(3)));
    }
    const remaining = aim ? dist(p, aim) : Infinity;
    const end = remaining <= drive.speed ? aim
      : polar(p, Math.min(budget, drive.speed), aim ? Math.atan2(aim.y - p.y, aim.x - p.x) : p.angle);
    const time = fly(u, p, end);
    if (aim?.kind === 'star' && dist(p, aim) <= shared.PROBE.scoopRangePc) scoop(p, aim);
    wait(u, p, 1 - time);
    return p.units > 0;
  });
}
