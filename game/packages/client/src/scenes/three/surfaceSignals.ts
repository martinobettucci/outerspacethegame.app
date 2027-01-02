/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§02, 03 | docs/ANIMATION.md §23 | docs/DAT.md §14.168 | docs/DESIGN_SYSTEM_APP.md §14.169 | docs/MANUAL_PLAN.md §10.148 */
/** @spec docs/BACKLOG.md#O1-91 | docs/MOVEMENTS.md §01 | docs/ANIMATION.md §21 | docs/DAT.md §14.165 | docs/DESIGN_SYSTEM_APP.md §§14.143, 14.144, 14.167 | docs/MANUAL_PLAN.md §10.145 */
/** @spec docs/BACKLOG.md#O5-36 | docs/DAT.md §14.157 | docs/DESIGN_GUIDE.md §4.1 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.161 | docs/MANUAL_PLAN.md §10.138 */
/** @spec docs/BACKLOG.md#O5-34 | docs/DAT.md §14.153 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.138, 14.157 | docs/MOVEMENTS.md §02 | docs/ANIMATION.md §8 | docs/ASSET_PIPELINE.md §10.9 | docs/AUDIO_PLAN.md §14 | docs/MANUAL_PLAN.md §10.134 */
/** @spec docs/BACKLOG.md#O5-30 | docs/BACKLOG.md#O5-31 | docs/DESIGN_GUIDE.md §§6.1–6.3 */
/** @spec docs/BACKLOG.md#O1-95 | docs/DESIGN_SYSTEM_APP.md §14.145 | docs/ANIMATION.md §20 | docs/DAT.md §14.146 (plot marks at night, pollen in the wind) */
/** @spec docs/BACKLOG.md#O1-81 | docs/DESIGN_SYSTEM_APP.md §14.138 | docs/DAT.md §14.142 */
/** @spec docs/BACKLOG.md#O4-15 | docs/COMBAT.md §26 | docs/ANIMATION.md §13 | docs/DESIGN_SYSTEM_APP.md §14.75 | docs/MANUAL_PLAN.md §10.54 | docs/DAT.md §14.55 */
/** @spec docs/BACKLOG.md#O1 | docs/BACKLOG.md#O4 | docs/ANIMATION.md §1–§4 | docs/ASSET_PIPELINE.md §10.6 | docs/DESIGN_SYSTEM_APP.md §14.14 | docs/OVERHAUL.md §O6.9 | docs/MANUAL_PLAN.md §10 */
/** @spec docs/BACKLOG.md#O1 | docs/OVERHAUL.md §O1.1–O1.2/§O6.9 | docs/ASSET_PIPELINE.md §10.6 | docs/DESIGN_SYSTEM_APP.md §14.14 | docs/GAME_BOOK.md §17/26 | docs/MANUAL_PLAN.md §10 */
/** @spec docs/BACKLOG.md#O1 | docs/GAME_BOOK.md §17/26 | docs/ASSET_PIPELINE.md §10 | docs/DAT.md §12 | docs/DESIGN_SYSTEM.md §7/9 | docs/DESIGN_SYSTEM_APP.md §14 | docs/MANUAL_PLAN.md §10 */
import * as T from 'three';
import { siteLamps } from './sky/siteLamps';
import type { SkyPicture } from '@atg/shared';
import { machineMotion } from './architecture/motionPlan';
import { BuildingDrive, type DriveFrame, type LineSupply } from './architecture/buildingDrive';
import { skyDrive } from './architecture/skyDrive';
import type { Machines } from './works/stages';
import { halo, randomFrom, seedOf, TAU } from './atelier';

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
  /** `night` raises the marks as the ground darkens. */
  function paint(free: boolean, focus: boolean, selecting: boolean, clock: number, night = 0) {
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
      .multiplyScalar(focus ? 2.45 : ready ? 1.56 : 1 + 0.4 * night);
    white.opacity = focus || ready ? 1 : free ? 0.62 + 0.36 * night : 0.25 + 0.25 * night;
    rail.material.opacity = focus ? 0.96 : ready ? 0.72 : free ? 0.22 + 0.2 * night : 0.1;
  }
  return { frame, paint };
}

export function utilitySignals(model: T.Group, b: { id: string; status: string } & LineSupply, working: boolean) {
  const process = machineMotion(model);
  // A new return bend can arrive during braking. Seat the replacement
  // geometry on the current bearings, even when it starts up cold.
  if (!process && b.status === 'retooling') return () => {};
  const pulse = halo(
    b.status === 'demolishing' ? 0xfe4a28 : process || b.status === 'active' ? 0x83deff : 0xff9f24,
    0.46,
    0.5,
  );
  pulse.position.set(0.366, 0.112, 0.36);
  model.add(pulse);
  const active = working && b.status === 'active';
  const base = (seedOf(b.id) % 1388) * 0.005;
  const motor = model.getObjectByName('pivot');
  let studyLights: ReturnType<typeof siteLamps> | undefined;
  const drive = model.userData.skyMachine ? skyDrive(model) : undefined;
  // A standalone study has no shared world or listener.
  let local: BuildingDrive | undefined;
  // Welding under the crane, where the last load was laid. Bare ground has none.
  const site = model.userData.machines as Machines | undefined, joint = site?.crane;
  const hub =
    !process && working && b.status !== 'active' && b.status !== 'demolishing' && (!site || joint)
      ? halo(0xff9e32, joint ? 0.15 : 0.36, 0.91)
      : undefined;
  if (hub) model.add(hub);
  if (hub && joint) {
    const { yaw, out, top } = joint.place;
    hub.position.set(joint.x + Math.cos(yaw) * out, top + 0.012, joint.z - Math.sin(yaw) * out);
  }
  const paired = !process || model.name.startsWith('waterworks');
  const atlas = paired ? halo(0xffdea6, 0.68, 0.44) : undefined;
  if (atlas) {
    atlas.position.set(0, 0.092, 0.402);
    model.add(atlas);
  } else pulse.position.set(0, .068, .459);
  if (atlas && process) {
    pulse.position.set(.366, .155, .332);
    atlas.position.set(0, .5, .046);
  }
  if ((drive || process) && !active) {
    pulse.visible = false;
    if (atlas) atlas.visible = false;
  }
  return (time: number, sky?: SkyPicture, still = false, load = working ? 1 : 0, reading?: DriveFrame) => {
    if (process) {
      const frame = reading ?? (local ??= new BuildingDrive(seedOf(b.id) / 4294967296))
        .sample(time, b.status === 'active' ? load : 0, still, b);
      process(frame, sky?.wind.speed ?? 0, still);
      if (!reading) (studyLights ??= siteLamps(model))(Math.max(0, -(sky?.sun.height ?? 0)), frame.activity);
      pulse.visible = frame.activity > 0;
      if (atlas) atlas.visible = pulse.visible;
      pulse.material.opacity = .24 * frame.activity;
      if (atlas) atlas.material.opacity = .29 * frame.activity;
      return;
    }
    // A brake holds the bearings. Keep the rig and update its lights in place.
    const live = drive ? b.status === 'active' && load > 0 : active;
    if (drive) {
      pulse.visible = atlas!.visible = live;
      if (sky) drive(time, sky, live ? load : 0, still);
    }
    const t = time + base;
    if (motor)
      motor.rotation[motor.userData.axis as 'z' | 'y'] = active ? motor.userData.angularSpeed * t : 0;
    pulse.material.opacity = drive && still ? .19 : working || drive ? 0.075 + 0.45 * Math.max(0, Math.sin(t * 2.7)) ** 7 : 0.025;
    if (hub && joint) hub.material.opacity = 0.7 * Math.max(0, Math.sin(t * 1.7)) ** 3;
    else if (hub)
      hub.position.set(0.401, 0.235 + 0.45 * (0.5 + 0.5 * Math.sin(5.1 * t)), 0.401 * Math.sin(t * 3));
    atlas!.material.opacity = drive && still ? .28 : live ? 0.28 + 0.13 * Math.cos(t * 2.2) : 0.035;
  };
}

export function pollen(seed: number) {
  const rng = randomFrom(seed);
  const n = 190,
    position = new T.BufferAttribute(new Float32Array(3 * n), 3);
  const initial = Array.from({ length: n }, () => [rng() * 14, rng() * 5, rng() * 14, rng()] as const);
  const geo = new T.BufferGeometry();
  geo.setAttribute('position', position);
  const points = new T.Points(
    geo,
    new T.PointsMaterial({
      color: 0xffedb5,
      size: 1.55,
      transparent: true,
      opacity: 0.39,
      depthWrite: false,
      blending: T.AdditiveBlending,
      sizeAttenuation: false,
    }),
  );
  points.frustumCulled = false;
  function tick(time: number) {
    for (let i = 0; i < n; i++) {
      const [x, y, z, t] = initial[i]!;
      const ax = x + (t + 0.33) * time * 0.18,
        az = z + 0.19 * Math.sin(t * TAU + time);
      position.setXYZ(
        i,
        (ax % 14) - 7,
        ((((y + time * (t + 0.3) * 0.091) % 5) + 5) % 5) - 0.23,
        (az % 14) - 7,
      );
    }
    position.needsUpdate = true;
  }
  return {
    root: points,
    tick,
    /** Share of the grains in the air, the wind that carries them and the light on them. */
    set(amount: number, heading: number, light: number) {
      points.material.opacity = 0.39 * amount * light;
      points.visible = amount > 0.01;
      points.rotation.y = -heading;
    },
  };
}
