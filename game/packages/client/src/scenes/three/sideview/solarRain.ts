/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.244 | docs/DESIGN_SYSTEM_APP.md §14.247 | docs/ANIMATION.md §44 | docs/MANUAL_PLAN.md §10.221 */
import * as T from 'three';
import type { SolarFacts } from '../../../interior/solar';
import { BOX, caseAt, GROUND, STAND } from './generatorPlant';
import { ofTheSky, weather } from './openAir';
import { GLASS, TABLE, UNIT, type Field } from './solarPlan';
import { chance } from './streaks';

/** The three local coordinates of a vertical line are affine in height.
 * Clip that line against the six faces of a leaf. Expand by the projection
 * of the drop's width as well, including the narrow edges of a raised leaf. */
export function shelter(f: Field) {
  const inverse = new T.Matrix4(), a = inverse.elements;
  const slabs = f.leaves.map(l => [l.x, (GLASS + TABLE - .019 * UNIT) / 2, l.z, l.width / 2, (GLASS - TABLE + .019 * UNIT) / 2, l.depth / 2]);
  slabs.push([0, TABLE - .48, 0, (f.level === 1 ? .455 : .63) * UNIT / 2, .37, .42]);
  if (f.level === 3) slabs.push([0, TABLE - .48, 0, .45, .37, .687 * UNIT / 2]);
  function over(x: number, z: number, dx = 0, dz = 0) {
    const u = x - f.x, v = z - f.z;
    let roof = GROUND;
    if (Math.abs(u) < 1.94 + dx && Math.abs(v) < 1.94 + dz) roof = f.pivot + 1.2;
    else if (Math.abs(u) <= 4.93 + dx && Math.abs(v) <= 4.3 + dz) roof += f.level > 1 ? 4.98 : 1.4;
    if (Math.abs(Math.abs(u) - .178 * UNIT) <= 1.2 + dx && Math.abs(v + .206 * UNIT) <= 1.2 + dz) roof = GROUND + 2.8;
    if (u > caseAt(f.level - 1) - BOX.w / 2 - dx && u < BOX.x + BOX.w / 2 + 1.1 + dx && Math.abs(z - BOX.z) <= BOX.d / 2 + 1.1 + dz)
      roof = Math.max(roof, GROUND + BOX.foot + BOX.h);
    if (Math.abs(z - STAND.z) <= .51 + dz && Math.abs(u) <= 4.3 + dx) roof = Math.max(roof, GROUND + 2.04);
    if (Math.abs(u) > f.reach + dx || Math.abs(v) > f.reach + dz) return roof;
    leaves: for (const slab of slabs) {
      let lo = -f.reach, hi = f.reach;
      for (let j = 0; j < 3; j++) {
        const c = a[j]! * u + a[j + 8]! * v - slab[j]!, m = a[j + 4]!;
        const r = slab[j + 3]! + Math.abs(a[j]!) * dx + Math.abs(a[j + 8]!) * dz;
        if (Math.abs(m) < 1e-8) { if (Math.abs(c) > r) continue leaves; }
        else {
          const t = -c / m, edge = Math.abs(r / m);
          hi = Math.min(hi, t + edge); lo = Math.max(lo, t - edge);
          if (hi < lo) continue leaves;
        }
      }
      roof = Math.max(roof, f.pivot + hi);
    }
    return roof;
  }
  return { over, turn(q: T.Quaternion) { inverse.makeRotationFromQuaternion(q).transpose(); } };
}

/** A thin run down the actual upper surface. When the table lies flat
 * the edge channels drain towards the outboard side of each leaf. */
export function runoff(f: Field, joint: T.Quaternion) {
  const roof = shelter(f);
  const fall = weather(f.room, roof.over, { floor: GROUND, top: f.room.height + 2 });
  const drops = ofTheSky(new T.InstancedMesh(new T.SphereGeometry(1, 5, 3),
    new T.MeshBasicMaterial({ color: 0xc1eeff, transparent: true, opacity: .8, depthWrite: false }), 16 * f.leaves.length));
  drops.frustumCulled = false; drops.name = 'Runoff';
  const m = new T.Matrix4(), none = new T.Matrix4().makeScale(0, 0, 0), p = new T.Vector3(), down = new T.Vector3(), inv = new T.Quaternion();
  let active: SolarFacts['outside']['fall'] = null, seconds = 0, drift = 0;
  function pose(dt: number, wind: number) {
    if (!active) return;
    seconds += dt; drift += dt * wind;
    roof.turn(joint); fall.pose(seconds, drift);
    if (!drops.visible) return;
    down.set(0, -1, 0).applyQuaternion(inv.copy(joint).invert());
    const d = Math.hypot(down.x, down.z), snow = active.kind === 'snow';
    for (let i = 0; i < drops.count; i++) {
      const l = f.leaves[i % f.leaves.length]!;
      const u = d > .035 ? down.x / d : Math.sign(l.x || l.z), v = d > .035 ? down.z / d : 0;
      const x = (chance(i, 2) - .5) * (l.width - .36), z = (chance(i, 3) - .5) * (l.depth - .36);
      const edge = Math.min(u === 0 ? Infinity : (Math.sign(u) * l.width / 2 - x) / u,
        v === 0 ? Infinity : (Math.sign(v) * l.depth / 2 - z) / v);
      const t = (chance(i, 6) + seconds * (snow ? .29 : .58) * (.63 + d * .48)) % 1;
      const run = (edge + .17) * Math.min(1, t / .8);
      p.set(l.x + x + run * u, GLASS + .05, l.z + z + run * v).applyQuaternion(joint);
      const r = snow ? .042 : .027;
      const px = f.x + p.x, py = f.pivot + p.y - 16 * Math.max(0, t - .8) ** 2, pz = f.z + p.z;
      // On a steep table the next leaf can be directly below the lip.
      // End that free fall on contact, just as for drops from the sky.
      const caught = t > .8 && py - r <= roof.over(px, pz, r, r);
      drops.setMatrixAt(i, caught ? none : m.makeScale(r, r, r).setPosition(px, py, pz));
    }
    drops.instanceMatrix.needsUpdate = true;
  }
  return { fall: fall.group, drops, pose, read(next: typeof active) {
    active = next;
    drops.visible = !!next && next.kind !== 'dust';
    drops.count = drops.visible ? Math.ceil(next!.strength * 16) * f.leaves.length : 0;
    drops.material.color.setHex(next?.kind === 'snow' ? 0xf6faff : 0x9fd9ff);
    roof.turn(joint); fall.read(next, seconds, drift); pose(0, 0);
  } };
}
