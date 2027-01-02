/** @spec docs/BACKLOG.md#O1-92 | docs/MOVEMENTS.md §§H01–H13 | docs/ANIMATION.md §32 | docs/DAT.md §14.221 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.143, 14.144, 14.190, 14.232 | docs/MANUAL_PLAN.md §10.210 | docs/AUDIO_PLAN.md §21 */
/** @spec docs/BACKLOG.md#O1-99 | docs/DESIGN_SYSTEM.md §§7, 9 | docs/DESIGN_SYSTEM_APP.md §§14.145, 14.151 | docs/ANIMATION.md §20 | docs/DAT.md §14.146 */
/** @spec docs/BACKLOG.md#O4-15 | docs/COMBAT.md §26 | docs/ANIMATION.md §13 | docs/DESIGN_SYSTEM_APP.md §14.75 | docs/MANUAL_PLAN.md §10.54 | docs/DAT.md §14.55 */
/** @spec docs/BACKLOG.md#O4-14 | docs/COMBAT.md §25 | docs/ANIMATION.md §12 | docs/DESIGN_SYSTEM_APP.md §14.74 | docs/MANUAL_PLAN.md §10.53 | docs/DAT.md §14.54 */
/** @spec docs/BACKLOG.md#O4-11 | docs/COMBAT.md §22 | docs/ANIMATION.md §10 | docs/ASSET_PIPELINE.md §10.5 | docs/DESIGN_SYSTEM_APP.md §14.71 | docs/DAT.md §14.50 | docs/MANUAL_PLAN.md §10.50 */
/** @spec docs/BACKLOG.md#O1 | docs/BACKLOG.md#O4 | docs/ANIMATION.md §1–§4 | docs/ASSET_PIPELINE.md §10.6 | docs/DESIGN_SYSTEM_APP.md §14.14 | docs/OVERHAUL.md §O6.9 | docs/MANUAL_PLAN.md §10 */
/** @spec docs/BACKLOG.md#O4 | docs/COMBAT.md §2/§3/§4/§7/§8 | docs/OVERHAUL.md §O1 | docs/DESIGN_SYSTEM.md §6/§9 | docs/DESIGN_SYSTEM_APP.md §5/§6/§14 | docs/MANUAL_PLAN.md §6 */
import * as T from 'three';
import { Atelier, halo, paint as alloy, randomFrom, TAU, type XYZ } from '../scenes/three/atelier';
import { buildVessel } from '../scenes/three/vessels';
import { buildUnit } from '../scenes/three/colonyModels';
import { HullDrive, type HullFrame, type HullReading } from '../scenes/three/hullDrive';
import { mountHull } from '../scenes/three/hullMechanism';
import { gameNow } from '../hooks/devClock';
import { hullNoise } from '../audio/hullVoices';
import { detailAt } from '../audio/aimMix';
import { planetSight, type OrbitalWeather } from './planetSight';
import type { Actor } from './encounter';

/** Small raised service platform. Status strips mark the actual unit
 * state, while guns retain the same chassis and pivots as the colony. */
function platform(radius: number, signal: number) {
  const bed = new Atelier(24, 1.35);
  bed.drum(alloy.joint, [0, -0.17, 0], radius, 0.16, radius * 0.98, 16);
  bed.drum(alloy.slate, [0, -0.07, 0], radius * 0.96, 0.14, radius * 0.93, 16);
  bed.drum(alloy.carbon, [0, -0.02, 0], radius * 0.76, 0.05, radius * 0.74, 24);
  bed.hoop(alloy.brass, [0, 0.005, 0], radius * 0.757, 0.014);
  for (let n = 0; n < 16; n++) {
    const t = (TAU * n) / 16;
    const c = Math.cos(t),
      s = Math.sin(t);
    const anchor = (k: number, y: number): XYZ => [radius * k * c, y, radius * k * s];
    const turn: XYZ = [0, -t, 0];
    bed.box(alloy.steel, anchor(0.84, -0.015), [radius * 0.108, 0.042, radius * 0.245], turn);
    bed.box(alloy.joint, anchor(0.84, 0.008), [radius * 0.067, 0.014, radius * 0.19], turn);
    if (n % 2 === 0) bed.lamp(signal, anchor(0.84, 0.016), [radius * 0.034, 0.013, radius * 0.123], turn);
    else
      for (let j = -1; j <= 1; j++) {
        const strip = anchor(0.84, 0.017);
        strip[0] -= s * j * 0.045;
        strip[2] += c * j * 0.045;
        bed.box(alloy.ochre, strip, [radius * 0.057, 0.01, 0.018], turn);
      }
    bed.drum(alloy.frost, anchor(0.66, 0.004), 0.021, 0.02, 0.021, 7);
    if (n % 4 === 0) bed.box(alloy.ochre, anchor(0.97, -0.105), [0.11, 0.095, 0.34], turn);
  }
  return bed.finish('service-stand');
}

/** Concealed ground assets stay schematic in after-action views. A
 * strategic building silhouette is never inferred from visible damage. */
function concealed(screen: boolean) {
  const shape = new Atelier(16);
  if (screen) {
    for (let i = 0; i < 3; i++)
      shape.hoop(alloy.amber, [0, 0.26 + i * 0.15, 0], 0.54 - i * 0.09, 0.016, undefined, true);
    shape.ball(alloy.cobalt, [0, 0.1, 0], [0.41, 0.4, 0.41], false, true);
  } else {
    shape.drum(alloy.slate, [0, 0.18, 0], 0.45, 0.36, 0.33, 6);
    shape.hoop(alloy.amber, [0, 0.25, 0], 0.417, 0.016, undefined, true);
    shape.drum(alloy.cobalt, [0, 0.48, 0], 0.21, 0.36, 0.19, 6);
    shape.lamp(alloy.amber, [0, 0.67, 0], [0.09, 0.035, 0.09]);
  }
  return shape.finish('contact-marker');
}

function bearingRing(radius: number, color: number) {
  const vertices: number[] = [];
  for (let i = 0; i < 112; i++) {
    const a = (TAU * i) / 112,
      b = a + TAU / 112;
    const points = [Math.cos(a), Math.sin(a)] as const;
    if (i % 28 < 21)
      vertices.push(
        radius * points[0],
        0,
        radius * points[1],
        radius * Math.cos(b),
        0,
        radius * Math.sin(b),
      );
    if (i % 2 === 0) {
      const k = i % 14 === 0 ? 1.095 : 1.038;
      vertices.push(
        radius * points[0],
        0,
        radius * points[1],
        radius * k * points[0],
        0,
        radius * k * points[1],
      );
    }
  }
  const lines = new T.BufferGeometry();
  lines.setAttribute('position', new T.Float32BufferAttribute(vertices, 3));
  return new T.LineSegments(
    lines,
    new T.LineBasicMaterial({
      color,
      transparent: true,
      opacity: 0.67,
      depthWrite: false,
      blending: T.AdditiveBlending,
    }),
  );
}

/** Only solid geometry establishes the dimensions. Exhaust and signal
 * lamps otherwise make a moving vehicle appear smaller than a parked one. */
function bounds(model: T.Group) {
  model.updateMatrixWorld(true);
  const box = new T.Box3();
  model.traverse((part) => {
    if (!(part instanceof T.Mesh) || part.name === 'plume' || part.parent?.name === 'plume') return;
    if (!part.geometry.boundingBox) part.geometry.computeBoundingBox();
    if (part.geometry.boundingBox)
      box.union(part.geometry.boundingBox.clone().applyMatrix4(part.matrixWorld));
  });
  return { size: box.getSize(new T.Vector3()), center: box.getCenter(new T.Vector3()), bottom: box.min.y };
}

export function assembleActor(
  actor: Actor,
  side: -1 | 1,
  pair: boolean,
  weather?: OrbitalWeather,
  surface = false,
) {
  const f = actor.figure.kind === 'planet' && surface ? { kind: 'screen' as const } : actor.figure;
  const flying = f.kind === 'ship';
  const unit = f.kind === 'unit';
  const signal = side === -1 ? alloy.blue : alloy.amber;
  if (f.kind === 'planet') return planetSight(f.site, side, bearingRing(1.7, signal), weather, f.rate);
  const online = unit && (f.status === 'installed' || f.status === 'returning') && f.powered;
  const moving = unit && (f.status === 'installing' || f.status === 'returning');
  const inactive = unit && (f.status === 'impounded' || (f.status === 'installed' && !f.powered));
  const color = inactive ? alloy.red : moving ? alloy.amber : online ? alloy.lime : signal;
  const model = flying
    ? buildVessel(f.model, true, true)
    : unit
      ? buildUnit(f.key, f.level)
      : concealed(f.kind === 'screen');
  const drive = flying ? new HullDrive() : undefined;
  const paint = drive && mountHull(model);
  let reading: HullReading | undefined = flying ? f.model : undefined;
  let leader: HullReading | undefined;
  let frame: HullFrame | undefined;
  if (reading && paint) paint(new HullDrive().sample(reading, gameNow(), 0, true));
  const { size, center, bottom } = bounds(model);
  const base = flying
    ? f.model.hullCategory === 'probe'
      ? 2.15
      : f.model.hullSize === 'l'
        ? 3.57
        : f.model.hullSize === 'm'
          ? 3.1
          : 2.73
    : 2.25;
  const factor =
    (surface && f.kind === 'screen' ? 1.06 : pair ? base : flying ? 4.7 : 2.48) /
    Math.max(size.x, size.z, size.y, 1e-3);
  const stand = new T.Group();
  const aim = new T.Group();
  model.scale.setScalar(factor);
  model.position.set(-center.x * factor, -(flying ? center.y : bottom) * factor, -center.z * factor);
  aim.add(model);
  const y = flying ? 0 : -(size.y * factor * 0.465);
  const pivot = new T.Vector3(pair ? side * 2.15 : 0, y, pair ? -side * 0.89 : 0);
  stand.position.copy(pivot);
  const radius = flying ? base * 0.46 : pair ? 1.46 : 1.55;
  if (!flying && !(surface && f.kind === 'screen')) stand.add(platform(radius, color));
  const ground = bearingRing(radius * (flying ? 1.01 : 1.09), color);
  ground.position.y = flying ? -0.74 : -0.193;
  stand.add(ground);
  const attitude = pair ? (side === -1 ? 0.395 : Math.PI + 0.395) : 0.093;
  aim.rotation.y = attitude;
  stand.add(aim);
  const turret = model.getObjectByName('turret');
  const barrel = model.getObjectByName('barrel');
  const neutralYaw = turret?.rotation.y ?? 0;
  const neutralElevation = barrel?.rotation.z ?? 0;
  const tip = barrel?.getObjectByName('muzzle');
  const barrelHome = barrel?.position.x ?? 0;
  const planted = surface && !flying;
  const sole = flying ? (center.y - bottom) * factor : 0.245;
  const landing = surface && flying && f.model.status === 'docked';
  if (surface && f.kind === 'screen') {
    // A concealed battery is represented by ground marks, not a fictional weapon.
    aim.visible = false;
    ground.position.y = 0.044;
    ground.material.opacity = 0.93;
  }
  if (landing) ground.position.y = -sole + 0.025;
  function traverse(elevation: number, yaw: number) {
    if (!planted || !unit) return;
    if (barrel) barrel.rotation.z = T.MathUtils.clamp(elevation, -0.05, 1.14);
    if (turret) turret.rotation.y = neutralYaw + yaw;
  }
  const pin = halo(color, 0.51, 0.73);
  pin.position.set(0, ground.position.y + 0.045, radius);
  stand.add(pin);
  const midpoint = pivot.clone();
  if (!flying) midpoint.y += size.y * factor * 0.58;
  const placement = pair ? 0.38 * size.x * factor : 0;
  const bow = midpoint
    .clone()
    .add(new T.Vector3(Math.cos(attitude) * placement, 0, -Math.sin(attitude) * placement));
  const muzzle = bow.clone();
  if (flying) muzzle.y += Math.min(0.26, size.y * factor * 0.19);
  else if (barrel) {
    stand.updateMatrixWorld(true);
    if (tip) tip.getWorldPosition(muzzle);
  }

  function pose(clock: number, recoil: number, hit: number, lost: boolean, still: boolean) {
    aim.visible = !lost && !(surface && f.kind === 'screen');
    pin.visible = !lost;
    ground.visible = !lost;
    const t = still ? 0 : clock;
    const shift = planted || landing ? 0 : side * (recoil * 0.112 + hit * 0.04);
    const frozen = still && frame;
    if (!frozen) {
      aim.position.x = shift;
      aim.position.z = -shift * 0.37;
    }
    pin.material.opacity = still ? 0.68 : 0.55 + 0.19 * Math.sin(t * 2.6);
    if (flying && drive && reading && paint) {
      frame = drive.sample(reading, gameNow(), clock, still, leader, !lost);
      paint(frame);
      if (frozen) return;
      // The service supplies the drift. A recorded strike still moves
      // an unpowered target. The field keeps a landed keel on the soil.
      aim.position.y = landing ? 0 : frame.rise;
      aim.rotation.x = landing ? 0 : frame.roll + hit * 0.082;
      aim.rotation.z = landing ? 0 : frame.pitch + recoil * 0.045;
    } else {
      aim.position.y = moving && !still ? 0.05 + 0.042 * Math.sin(t * 1.14) : 0;
      if (turret)
        turret.rotation.y = neutralYaw + (online && !pair && !still ? 0.68 * Math.sin(t * 0.35) : 0);
      if (planted && barrel) barrel.position.x = barrelHome - 0.042 * recoil;
      if (barrel)
        barrel.rotation.z =
          neutralElevation + (online && !pair && !still ? 0.067 * Math.sin(t * 0.63) : 0) + recoil * 0.061;
      ground.rotation.y = moving ? t * 0.22 : 0;
    }
  }
  return {
    planet: false,
    get changing() { return !!frame?.changing; },
    read(next: HullReading, host?: HullReading) {
      reading = next;
      leader = host;
    },
    sound(id: string, camera: T.Camera, zoom: number, selected: boolean, inspect = false) {
      if (!frame?.power || !reading || !stand.visible || !aim.visible) return [];
      const p = stand.getWorldPosition(new T.Vector3()).project(camera);
      const detail = inspect ? 1 : detailAt(p.x, p.y, zoom);
      return hullNoise({ ...reading, id }, frame, { x: p.x, y: -p.y }, selected, inspect,
        gameNow(), { model, camera, detail });
    },
    stand,
    muzzle,
    bow,
    center: midpoint,
    pose,
    sole,
    tip,
    traverse,
    hitHeight: flying ? 0 : Math.min(1.13, size.y * factor * 0.56),
  };
}

export function starlight() {
  const rng = randomFrom(4811);
  const positions: number[] = [],
    colors: number[] = [];
  for (let i = 0; i < 870; i++) {
    const tone = new T.Color(i % 7 === 0 ? 0xffd0a4 : 0x9ec5df).multiplyScalar(0.35 + rng() * 0.8);
    positions.push((rng() - 0.5) * 35, -4 - rng() * 17, (rng() - 0.5) * 50);
    colors.push(tone.r, tone.g, tone.b);
  }
  const geometry = new T.BufferGeometry();
  geometry.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
  return new T.Points(
    geometry,
    new T.PointsMaterial({
      vertexColors: true,
      size: 1.85,
      sizeAttenuation: false,
      transparent: true,
      opacity: 0.69,
      depthWrite: false,
    }),
  );
}
