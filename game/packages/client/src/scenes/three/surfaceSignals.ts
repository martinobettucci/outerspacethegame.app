/** @spec docs/BACKLOG.md#O1 | docs/GAME_BOOK.md §17/26 | docs/ASSET_PIPELINE.md §10 | docs/DAT.md §12 | docs/DESIGN_SYSTEM.md §7/9 | docs/DESIGN_SYSTEM_APP.md §14 | docs/MANUAL_PLAN.md §10 */
import * as T from 'three';
import type { PlanetBuilding } from '../../api';
import { halo, randomFrom, seedOf, TAU } from './atelier';
import type { Climate } from './planetRelief';

/** Instrument marks sit on the terrain, so perspective changes cannot
 * detach them. Field corners stay visible around occupied foundations. */
export function surveySite(x: number, z: number) {
  const anchors: number[] = [];
  for (const a of [-1, 1])
    for (const b of [-1, 1]) {
      const s = 0.466,
        t = 0.292;
      anchors.push(s * a, 0.015, t * b, s * a, 0.015, s * b, s * a, 0.015, s * b, t * a, 0.015, s * b);
    }
  const lines = new T.BufferGeometry();
  lines.setAttribute('position', new T.Float32BufferAttribute(anchors, 3));
  const white = new T.LineBasicMaterial({
    color: 0xb5ffee,
    transparent: true,
    opacity: 0.57,
    depthWrite: false,
  });
  const outline = new T.LineSegments(lines, white);
  const plate = new T.Mesh(
    new T.PlaneGeometry(0.946, 0.946),
    new T.MeshBasicMaterial({ color: 0x061924, transparent: true, opacity: 0.13, depthWrite: false }),
  );
  plate.rotation.x = -Math.PI / 2;
  plate.position.y = 0.007;
  const frame = new T.Group();
  frame.add(plate, outline);
  frame.position.set(x, 0, z);
  const path = new T.BufferGeometry();
  const p = 0.47;
  path.setAttribute(
    'position',
    new T.Float32BufferAttribute([-p, 0.01, -p, p, 0.01, -p, p, 0.01, p, -p, 0.01, p], 3),
  );
  const rail = new T.LineLoop(
    path,
    new T.LineBasicMaterial({ color: 0xe9ffff, transparent: true, opacity: 0.2, depthWrite: false }),
  );
  frame.add(rail);
  function paint(free: boolean, focus: boolean, selecting: boolean, clock: number) {
    const ready = selecting && free;
    plate.material.color.setHex(focus ? (ready ? 0xf9ac23 : 0x42c7e9) : ready ? 0x00b8a7 : 0x00151a);
    plate.material.opacity = focus
      ? 0.47
      : ready
        ? 0.16 + 0.044 * Math.cos(3.47 * clock)
        : free
          ? 0.16
          : 0.37;
    white.color
      .setHex(focus ? 0xffbe5b : ready ? 0x50ffe0 : 0xc2ecf6)
      .multiplyScalar(focus ? 2.45 : ready ? 1.56 : 1);
    white.opacity = focus || ready ? 1 : free ? 0.62 : 0.25;
    rail.material.opacity = focus ? 0.96 : ready ? 0.72 : free ? 0.22 : 0.1;
  }
  return { frame, paint };
}

function mist(color: number, size: number) {
  const sprite = halo(color, size, 0.22);
  sprite.material.blending = T.NormalBlending;
  return sprite;
}

/** Fixed local anchors for machinery. A stalled line emits no exhaust. */
export function utilitySignals(model: T.Group, b: PlanetBuilding) {
  const pulse = halo(
    b.status === 'demolishing' ? 0xfe4a28 : b.status === 'active' ? 0x83deff : 0xff9f24,
    0.46,
    0.5,
  );
  pulse.position.set(0.366, 0.112, 0.36);
  model.add(pulse);
  const active = b.status === 'active' && b.runPct > 0;
  const jets: Array<{ sprite: ReturnType<typeof mist>; x: number; y: number; z: number; phase: number }> =
    [];
  const base = (seedOf(b.id) % 1388) * 0.005;
  if (active && b.key === 'smelter')
    for (let j = 0; j < b.level; j++)
      for (let i = 0; i < 9; i++) {
        const sprite = mist(j % 2 ? 0x83989d : 0x644d43, 0.22);
        jets.push({ sprite, x: 0.26 - 0.14 * j, y: 0.74 + 0.08 * j, z: -0.37, phase: i / 9 + 0.31 * j });
        model.add(sprite);
      }
  const motor = model.getObjectByName('pivot');
  const hub = b.status !== 'active' && b.status !== 'demolishing' ? halo(0xff9e32, 0.36, 0.91) : undefined;
  if (hub) model.add(hub);
  const atlas = halo(0xffdea6, 0.68, 0.44);
  atlas.position.set(0, 0.092, 0.402);
  model.add(atlas);
  return (time: number) => {
    const t = time + base;
    if (motor)
      motor.rotation[motor.userData.axis as 'z' | 'y'] = active ? motor.userData.angularSpeed * t : 0;
    for (const jet of jets) {
      const age = (jet.phase + 0.36 * t) % 1;
      jet.sprite.position.set(
        jet.x - 0.33 * age,
        jet.y + 0.62 * age,
        jet.z + 0.12 * age + 0.025 * Math.cos(t + age * 7),
      );
      jet.sprite.scale.setScalar(0.18 + 0.64 * age);
      jet.sprite.material.opacity = 0.52 * (1 - age);
    }
    pulse.material.opacity = 0.075 + 0.45 * Math.max(0, Math.sin(t * 2.7)) ** 7;
    if (hub)
      hub.position.set(0.401, 0.235 + 0.45 * (0.5 + 0.5 * Math.sin(5.1 * t)), 0.401 * Math.sin(t * 3));
    atlas.material.opacity = active ? 0.28 + 0.13 * Math.cos(t * 2.2) : 0.035;
  };
}

export function weather(climate: Climate, seed: number) {
  const rng = randomFrom(seed);
  const cold = climate === 'cold',
    dry = climate === 'hot';
  const n = cold ? 1140 : 245,
    position = new T.BufferAttribute(new Float32Array(3 * n), 3);
  const initial = Array.from({ length: n }, () => [rng() * 14, rng() * 5, rng() * 14, rng()] as const);
  const geo = new T.BufferGeometry();
  geo.setAttribute('position', position);
  const points = new T.Points(
    geo,
    new T.PointsMaterial({
      color: cold ? 0xd4e8ff : dry ? 0xffab5d : climate === 'poison' ? 0xcdee78 : 0xffedb5,
      size: cold ? 1.82 : 1.55,
      transparent: true,
      opacity: cold ? 0.49 : 0.39,
      depthWrite: false,
      blending: T.AdditiveBlending,
      sizeAttenuation: false,
    }),
  );
  points.frustumCulled = false;
  function tick(time: number) {
    for (let i = 0; i < n; i++) {
      const [x, y, z, t] = initial[i]!;
      const ax = x + (t + 0.33) * time * (dry ? 0.62 : 0.18),
        az = z + 0.19 * Math.sin(t * TAU + time);
      position.setXYZ(
        i,
        (ax % 14) - 7,
        ((((y + (cold ? -1 : 1) * time * (t + 0.3) * (cold ? 0.39 : 0.091)) % 5) + 5) % 5) - 0.23,
        (az % 14) - 7,
      );
    }
    position.needsUpdate = true;
  }
  return { points, tick };
}
