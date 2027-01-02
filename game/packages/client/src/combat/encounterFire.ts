/** @spec docs/BACKLOG.md#O4 | docs/COMBAT.md §2/§3/§4/§7/§8 | docs/OVERHAUL.md §O1 | docs/DESIGN_SYSTEM.md §6/§9 | docs/DESIGN_SYSTEM_APP.md §5/§6/§14 | docs/MANUAL_PLAN.md §6 */
import * as T from 'three';
import { rupture } from './rupture';
import { halo, randomFrom } from '../scenes/three/atelier';
import type { exchangeFrame } from './encounter';

type Frame = ReturnType<typeof exchangeFrame>;

function plasma(color: number, strength: number, opacity: number) {
  return new T.MeshBasicMaterial({
    color: new T.Color(color).multiplyScalar(strength),
    transparent: true,
    opacity,
    depthWrite: false,
    toneMapped: false,
    blending: T.AdditiveBlending,
  });
}

/** One recorded battery, one physical path between its two surfaces.
 * A reciprocal volley gets a second path and the same impact clock. */
export function batteryPath(start: T.Vector3, end: T.Vector3, color: number, seed: number) {
  const root = new T.Group();
  const axis = end.clone().sub(start);
  const length = axis.length();
  axis.normalize();
  const up = new T.Vector3(0, 1, 0);
  const offset = new T.Vector3().crossVectors(up, axis).multiplyScalar(0.086);
  const origin = start.clone().add(offset);
  const hit = end.clone().add(offset);
  const packet = new T.Group();
  const nose = new T.Mesh(new T.SphereGeometry(0.049, 10, 8), plasma(0xffffef, 4, 1));
  const tail = Math.min(0.95, length * 0.52);
  const spine = new T.Mesh(new T.CylinderGeometry(0.036, 0.004, tail, 10), plasma(color, 6, 0.99));
  const jacket = new T.Mesh(new T.CylinderGeometry(0.071, 0.018, tail * 0.94, 10), plasma(color, 3, 0.43));
  spine.position.y = -tail * 0.5;
  jacket.position.y = -tail * 0.47;
  packet.add(spine, jacket, nose, halo(color, 0.86, 0.92));
  packet.quaternion.setFromUnitVectors(up, axis);
  const emitter = halo(color, 1.58, 0.95);
  emitter.position.copy(origin);
  const glow = new T.PointLight(color, 0, 2.88, 1.63);
  const shock = new T.Mesh(new T.TorusGeometry(1, 0.018, 6, 40), plasma(color, 2, 0.56));
  shock.quaternion.setFromUnitVectors(new T.Vector3(0, 0, 1), axis);
  shock.position.copy(hit);
  const cloud = rupture(hit, seed);
  root.add(glow, shock, packet, emitter, cloud.model);

  // The fragment cloud is initialized once, then integrated from the
  // impact instant so a replay and a skipped frame agree at the same age.
  const rng = randomFrom(seed);
  const count = 38;
  const fragments = new T.InstancedMesh(
    new T.OctahedronGeometry(1),
    new T.MeshBasicMaterial({ depthWrite: false, transparent: true }),
    count,
  );
  fragments.frustumCulled = false;
  fragments.instanceMatrix.setUsage(T.DynamicDrawUsage);
  const phase = Array.from({ length: count }, (_, i) => {
    fragments.setColorAt(i, new T.Color(i % 3 === 0 ? 0xffaf54 : i % 2 === 0 ? 0xffeed2 : 0xd67452));
    const direction = new T.Vector3(rng() - 0.5, rng() - 0.5, rng() - 0.5).normalize();
    const velocity = direction.multiplyScalar(0.34 + rng() * 1.67).addScaledVector(axis, -rng() * 0.7);
    return {
      velocity,
      spin: 1 + rng() * 18,
      span: 0.34 + rng() * 0.58,
      size: 0.012 + rng() * 0.033,
      angle: rng() * Math.PI,
    };
  });
  const point = new T.Object3D();
  root.add(fragments);

  function update(frame: Frame, enabled: boolean, lost: boolean) {
    root.visible = enabled && !frame.ended;
    if (!root.visible) return;
    packet.visible = frame.flight;
    packet.position.copy(origin).lerp(hit, frame.progress);
    packet.scale.y = Math.min(1, (length * frame.progress) / Math.max(tail, 0.01));
    emitter.material.opacity = frame.muzzle;
    const power = lost ? 1.52 : 1;
    const age = frame.after;
    const scorch = frame.blast * power;
    cloud.draw(age, lost);
    shock.visible = age >= 0 && age < 0.64;
    shock.scale.setScalar(Math.max(0.01, Math.sqrt(Math.max(0, age)) * 1.12 * power));
    shock.material.opacity = Math.max(0, 1 - 1.6 * age) * 0.64;
    glow.position.copy(frame.muzzle > 0 ? origin : hit);
    glow.intensity = frame.muzzle * 6 + scorch * 11.4;
    fragments.visible = age > 0;
    if (!fragments.visible) return;
    for (const [i, p] of phase.entries()) {
      const elapsed = age / (p.span * power);
      const size = p.size * power * Math.max(0, 1 - elapsed);
      point.position.copy(hit).addScaledVector(p.velocity, age * power);
      point.rotation.set(p.angle + age * p.spin, age * p.spin * 0.83, -p.angle - age * p.spin * 0.53);
      point.scale.set(size, size * 0.74, size * 2.7);
      point.updateMatrix();
      fragments.setMatrixAt(i, point.matrix);
    }
    fragments.instanceMatrix.needsUpdate = true;
    fragments.material.opacity = Math.max(0, 1 - age * 0.68);
  }
  return { root, update };
}
