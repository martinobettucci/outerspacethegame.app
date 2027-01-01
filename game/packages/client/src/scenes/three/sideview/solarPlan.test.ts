/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.244 | docs/DESIGN_SYSTEM_APP.md §14.247 | docs/ANIMATION.md §44 | docs/MANUAL_PLAN.md §10.221 */
/** @verifies docs/BACKLOG.md#O1-59 | docs/DAT.md §14.244 | docs/DESIGN_SYSTEM_APP.md §14.247 | docs/ANIMATION.md §44 | docs/MANUAL_PLAN.md §10.221 */
import * as T from 'three';
import { describe, expect, it } from 'vitest';
import { skyAxes } from '../architecture/skyDrive';
import { assembly } from '../architecture/solarField';
import { Atelier, paint } from '../atelier';
import { DIAL, needle } from './generatorCurrent';
import { escarpment, roadside } from './generatorLand';
import { AXLE_Z, blades, cableGallery, converter, fanAt, feeds, mastFoot, OUTLET, SEAT } from './generatorPlant';
import { Kit } from './kit';
import { recipes } from './matter';
import { GEAR_Y, GEAR_Z, pinion, tower } from './solarMast';
import { sampleSun, sampleSolar, solarRepair } from './sampleSolar';
import { APPEARANCE, field, GROUND, poseFor, UNIT } from './solarPlan';
import { foundation, path, service, VANE } from './solarShell';
import { solarTable } from './solarTable';

const levels = [1, 2, 3] as const;
describe('from the exterior joint to the service path', () => {
  it.each(levels)('matches each leaf and the joint of level %i', level => {
    const plan = field(level), outside = assembly(level, new Atelier());
    expect(UNIT).toBe(26);
    expect(plan.pivot - GROUND).toBeCloseTo((outside.position.y - .1085) * UNIT);
    expect(plan.leaves).toHaveLength(level * 2);
    // Inspect the actual corners of each separate glazed slab. No silhouette
    // inferred from a portrait or from the bounding sphere of the whole table.
    const corners: T.Vector3[] = [];
    outside.traverse(o => {
      if (!(o instanceof T.Mesh)) return;
      const p = o.geometry.getAttribute('position');
      for (let i = 0; i < p.count; i++) corners.push(new T.Vector3().fromBufferAttribute(p, i).multiplyScalar(UNIT));
    });
    const mounted = new T.Group();
    const parts = solarTable(plan).geometries();
    for (const [, g] of parts) mounted.add(new T.Mesh(g));
    // An intact collector has no chipped paint on its blue faces.
    expect(parts.some(([name]) => name === 'silicon')).toBe(true);
    expect(recipes.silicon.chip).toBe(0);
    expect(recipes.silicon.rough).toBeLessThan(recipes.paint.rough);
    const box = new T.Box3().setFromObject(mounted, true);
    for (const leaf of plan.leaves) for (const i of [-1, 1]) for (const j of [-1, 1]) {
      const v = new T.Vector3(leaf.x + i * leaf.width / 2, (.087 + .0095) * UNIT, leaf.z + j * leaf.depth / 2);
      expect(corners.some(c => c.distanceTo(v) < .001)).toBe(true);
      expect(box.clone().expandByScalar(.001).containsPoint(v)).toBe(true);
    }
    const model = new T.Box3().setFromPoints(corners);
    for (const end of ['min', 'max'] as const) for (const axis of ['x', 'z'] as const)
      expect(box[end][axis]).toBeCloseTo(model[end][axis], 2);
  });
  it('points to the same sun as the colony, including the last degrees and the storm berth', () => {
    const f = sampleSolar(3).solar!, sun = new T.Quaternion(), turn = new T.Quaternion(), up = new T.Vector3(0, 1, 0);
    for (let i = 0; i <= 1440; i++) {
      const sky = { ...f.sky!, sun: sampleSun(i / 60) };
      skyAxes({ table: sun, pitches: [] })(0, sky, 1, false);
      poseFor(turn, sky);
      expect(turn.angleTo(sun.premultiply(APPEARANCE))).toBeLessThan(1e-6);
      if (sky.sun.height >= .1)
        expect(up.clone().applyQuaternion(turn).distanceTo(new T.Vector3().copy(sky.sun).applyQuaternion(APPEARANCE))).toBeLessThan(1e-6);
    }
    for (const weather of ['thunderstorm', 'sandstorm', 'blizzard'] as const)
      expect(poseFor(turn, { ...f.sky!, weather }).angleTo(APPEARANCE)).toBeLessThan(1e-6);
  });
});

it('joins the leads to the mast foot and both cables to their rack sockets', () => {
  const k = new Kit(), fittings = new T.Group();
  mastFoot(k, paint.cobalt);
  cableGallery(k, -10, 10);
  for (const [, g] of k.geometries()) fittings.add(new T.Mesh(g));
  // Unlike a rounded contact volume, a tube ends at its last ring.
  // Look through each join for the outer wall of the steel socket.
  for (const s of [-1, 1]) {
    const ray = new T.Raycaster(new T.Vector3(s * .076 * UNIT, GROUND + 3, AXLE_Z + 3.625), new T.Vector3(0, -1, 0), 0, 2.4);
    expect.soft(ray.intersectObject(fittings), 'mast lead ' + s).not.toHaveLength(0);
  }
  for (const y of feeds) {
    const ray = new T.Raycaster(new T.Vector3(OUTLET - .08, y, 0), new T.Vector3(0, 0, -1), 0, .47);
    expect.soft(ray.intersectObject(fittings), 'rack socket at ' + y).not.toHaveLength(0);
  }
});

it('seats each turning hub against its fixed shaft and terminates the four downleads', () => {
  const f = field(3), k = new Kit(), fittings = new T.Group();
  tower(k, f);
  path(k, 3, sampleSolar(3).solar!);
  for (let i = 0; i < 3; i++) converter(k, i, paint.cobalt);
  for (const [, g] of k.geometries()) fittings.add(new T.Mesh(g));
  const nextTo = (name: string, hub: Kit, at: readonly [number, number, number]) => {
    const wheel = new T.Group();
    for (const [, g] of hub.geometries()) wheel.add(new T.Mesh(g));
    const ray = new T.Raycaster(new T.Vector3(...at), new T.Vector3(0, 0, -1));
    expect.soft(ray.intersectObject(fittings)[0]!.distance, name).toBeCloseTo(-new T.Box3().setFromObject(wheel, true).min.z, 4);
  };
  nextTo('pinion', pinion(), [0, f.pivot + GEAR_Y, f.z + GEAR_Z]);
  nextTo('meter', needle(), DIAL);
  for (let i = 0; i < 3; i++) nextTo('fan ' + i, blades(), fanAt(i));
  for (let i = 0; i < 4; i++) {
    const at = new T.Vector3(-.7 + i * .17, GROUND + SEAT + .03, AXLE_Z + 2.71);
    const ray = new T.Raycaster(at, new T.Vector3(0, 0, -1), 0, .2);
    expect.soft(ray.intersectObject(fittings), 'downlead ' + i).not.toHaveLength(0);
  }
});

/** A continuous clearance check, independent of the watch interval.
 * For a sun below .1, bound angle * smoothstep on each interval by
 * its decreasing and increasing factors at opposite ends. For higher
 * suns the angle only falls. Spherical interpolation between any two
 * such quaternions remains inside the same cap around the flat pose. */
const minUp = .095;
it('bounds the maximum tilt even within the last tenth above the horizon', () => {
  for (let i = 0; i < 100; i++) {
    const t = (i + 1) / 100;
    const angle = Math.acos(i / 1000) * t * t * (3 - 2 * t);
    expect(Math.cos(angle)).toBeGreaterThan(minUp);
  }
  expect(Math.cos(Math.acos(.1))).toBeGreaterThan(minUp);
});

function triangles(k: Kit, visit: (t: T.Triangle) => void) {
  const t = new T.Triangle();
  for (const [, g] of k.geometries()) {
    const p = g.getAttribute('position');
    for (let i = 0; i < p.count; i += 3) {
      t.a.fromBufferAttribute(p, i); t.b.fromBufferAttribute(p, i + 1); t.c.fromBufferAttribute(p, i + 2);
      visit(t);
    }
    g.dispose();
  }
}

it.each(levels)('seats the loose stones on the same grade as the slopes at level %i', level => {
  const { room, x } = field(level), k = new Kit();
  roadside(k, room, x);
  let high = -Infinity;
  triangles(k, t => {
    for (const v of [t.a, t.b, t.c]) if (v.z > -room.depth) high = Math.max(high, v.y);
  });
  // The yard is raised to grade once, with its stones and slopes.
  expect.soft(high).toBeGreaterThan(.1);
  expect.soft(high).toBeLessThan(.7);
  const land = escarpment(room, x);
  land.computeBoundingBox();
  expect.soft(land.boundingBox!.max.z).toBeCloseTo(0);
  expect.soft(land.boundingBox!.min.z).toBeCloseTo(-room.depth - 74);
  const p = land.getAttribute('position');
  let edge = -Infinity, front = -Infinity;
  for (let i = 0; i < p.count; i++) {
    if (Math.abs(p.getZ(i) + room.depth) < .001) edge = Math.max(edge, p.getY(i));
    if (Math.abs(p.getZ(i)) < .001) front = Math.max(front, p.getY(i));
  }
  expect(edge).toBeGreaterThan(-.02);
  expect(edge).toBeLessThan(0);
  expect(front).toBeCloseTo(edge);
  land.dispose();
});

it.each(levels)('clears the entire mast, bearing, ladder and cables between readings at level %i', level => {
  const f = field(level), mast = new Kit(), origin = new T.Vector3(), near = new T.Vector3();
  mastFoot(mast, paint.cobalt); tower(mast, f);
  // Moving steel lies in the ball, in its short neck, or above the
  // plane at the underside of the arms. Bound the three parts separately.
  let reach = 0, underside = Infinity, neck = 0;
  triangles(solarTable(f), t => {
    const vs = [t.a, t.b, t.c];
    for (const v of vs) reach = Math.max(reach, v.length());
    if (vs.every(v => v.length() <= .044 * UNIT + 1e-6)) return;
    if (vs.every(v => Math.hypot(v.x, v.z) <= .601 && v.y > 0)) {
      for (const v of vs) neck = Math.max(neck, Math.hypot(v.x, v.z));
    } else for (const v of vs) underside = Math.min(underside, v.y);
  });
  expect(reach).toBeLessThanOrEqual(f.reach + .001);
  expect(underside).toBeGreaterThan(1.42);
  // The maximum projection on any reachable table normal is convex
  // below the pivot. Check the vertices, clipping triangles at the
  // bottom of the sweep where the radius alone rules out contact.
  let ball = Infinity, shaft = Infinity, nearest = -Infinity;
  const bound = (v: T.Vector3) => {
    nearest = Math.max(nearest, Math.hypot(v.x, v.z) * Math.sqrt(1 - minUp ** 2) + minUp * v.y);
  };
  triangles(mast, t => {
    const vs = [t.a, t.b, t.c];
    for (const v of vs) { v.y -= f.pivot; v.z -= f.z; }
    if (vs.every(v => v.y < -reach)) return;
    ball = Math.min(ball, t.closestPointToPoint(origin, near).length());
    for (const [i, v] of vs.entries()) {
      shaft = Math.min(shaft, -v.y);
      if (v.y >= -reach) bound(v);
      const w = vs[(i + 1) % 3]!;
      if ((v.y < -reach) !== (w.y < -reach)) bound(near.lerpVectors(v, w, (-reach - v.y) / (w.y - v.y)));
    }
  });
  expect(ball).toBeGreaterThan(.044 * UNIT);
  expect(shaft).toBeGreaterThan(neck);
  expect(nearest).toBeLessThan(underside);
  // The pinion turns in the cut. Neither its radius nor its axial
  // distance from the iron changes as it turns.
  let radius = 0, front = 0;
  triangles(pinion(), t => {
    for (const v of [t.a, t.b, t.c]) {
      radius = Math.max(radius, Math.hypot(v.x, v.y));
      front = Math.max(front, v.z + GEAR_Z);
    }
  });
  expect(GEAR_Y + radius).toBeLessThan(-.044 * UNIT);
  expect(Math.hypot(radius, front)).toBeLessThan(underside);
});

it.each(levels)('keeps the cases, guard and scaffold below even the lowest tip at level %i', level => {
  const f = field(level), apron = new Kit();
  foundation(apron, f);
  for (let i = 0; i < level; i++) converter(apron, i, paint.cobalt);
  const repair = sampleSolar(level, solarRepair(level)).solar!;
  for (const facts of [repair, sampleSolar(level).solar!,
    sampleSolar(level, { patch: { status: 'demolishing' } }).solar!]) {
    path(apron, level, facts);
    service(apron, facts);
  }
  let highest = -Infinity;
  triangles(apron, t => { highest = Math.max(highest, t.a.y, t.b.y, t.c.y); });
  expect(highest).toBeLessThan(f.pivot - f.reach);
  // Even at full wind, the pitch is at most -.1 + .11 radians.
  // Allow the whole length of the sleeve and its widest ring together.
  const sleeve = VANE.y + .215 + (.32 + 5 * .27) * Math.sin(.01);
  expect(sleeve).toBeLessThan(f.pivot - f.reach);
});
