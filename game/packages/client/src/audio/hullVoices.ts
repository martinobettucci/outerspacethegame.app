/** @spec docs/BACKLOG.md#O1-92 | docs/MOVEMENTS.md §§H01–H13 | docs/ANIMATION.md §32 | docs/DAT.md §14.221 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.143, 14.144, 14.190, 14.232 | docs/MANUAL_PLAN.md §10.210 | docs/AUDIO_PLAN.md §21 */
import { Box3, Vector3, type Camera, type Group } from 'three';
import type { HullFrame, HullReading } from '../scenes/three/hullDrive';
import { hullBearings } from '../scenes/three/hullMechanism';
import { partsOf } from '../scenes/three/jointSkin';
import type { Emission } from './listeningDesk';
import { engineNoise } from './locations';

type Close = { model: Group; camera: Camera; detail: number };
type Position = { x: number; y: number };
type Pickup = { key: string; at: Vector3; count: number };
const groups = new WeakMap<Group, Pickup[]>();

/** One point per assembly, even on a ship with nineteen turrets. Bearings
 * are in the frame of the hull. A sliding guide stays at its mounting. */
function pickups(model: Group) {
  const saved = groups.get(model);
  if (saved) return saved;
  const list: Pickup[] = [];
  function add(key: string, at: Vector3) {
    const group = list.find(p => p.key === key && (key !== 'fin' || p.at.distanceToSquared(at) < 0.6));
    if (group) group.at.lerp(at, 1 / ++group.count);
    else list.push({ key, at, count: 1 });
  }
  const parts = partsOf(model);
  for (const [name, sweep] of hullBearings(model)) {
    const key = name.split('-')[0]!;
    if (sweep.kind === 'turn') add(key, new Vector3(...sweep.pivot));
    else if (['jack', 'clamp', 'hatch'].includes(key)) {
      const first = parts.find(p => p.name === name);
      if (first?.rest) add(key, new Box3().setFromArray(first.rest).getCenter(new Vector3()));
    }
  }
  for (const part of model.children) {
    if (part.name === 'plume') add('bell', part.position.clone());
    if (part.name === 'nox-extractor') add('winch', part.position.clone());
    if (['wing-port', 'wing-starboard', 'aperture-door-hinge', 'boom-shoulder', 'dish-gimbal'].includes(part.name))
      add(part.name.startsWith('wing-') ? 'wing' : part.name, part.position.clone());
  }
  groups.set(model, list);
  return list;
}

/** The map and inspection take the same voice ids. The desk still owns
 * proximity, the Machines fader, priority and the common voice limit. */
export function hullNoise(ship: HullReading, f: HullFrame, pos: Position, selected: boolean,
  monitor: boolean, at: number, close?: Close): Emission[] {
  const bed = engineNoise(ship, f, pos, selected, monitor, at);
  if (!f.power || !ship.id || !close || close.detail <= 0 || !bed.length) return bed;
  const { model, camera, detail } = close;
  const points: Emission[] = [];
  const p = new Vector3();
  model.updateWorldMatrix(true, false);
  const tug = ship.hullCategory === 'cargo' && ship.hullSize === 's';
  for (const [i, pickup] of pickups(model).entries()) {
    const { key } = pickup;
    p.copy(pickup.at).applyMatrix4(model.matrixWorld).project(camera);
    if (p.z < -1 || p.z > 1) continue;
    const here = { x: p.x, y: -p.y };
    function part(clip: Emission['clip'], share: number, speed = 1) {
      points.push({ ...here, selected, clip, id: ship.id + '.' + key + '.' + i + '.' + clip,
        weight: share * detail, motor: f.power, rate: .72 + .28 * f.power * speed, power: .7 * f.power });
    }
    switch (key) {
      case 'winch':
        for (const point of bed) if (point.clip === 'crystal_extractor') Object.assign(point, here);
        break;
      case 'bell':
        for (const point of bed) if (point.clip === 'hot' || point.clip === 'coast') Object.assign(point, here);
        break;
      case 'collector': if (f.collecting) part('pump', .48); break;
      case 'claim': if (f.claiming) part('cable', .48); break;
      case 'fin': part('vent', .32, .72 + .28 * f.heat); break;
      case 'mast': case 'radar': case 'antenna': part('wheel', .29, .75); break;
      case 'gyro': if (f.flight) part('wheel', .22); break;
      case 'gun': case 'bank': if (f.free) part('room/servo', .27); break;
      case 'jack': if (f.contactMoving) part('slide', .47); break;
      case 'clamp': if (f.clampMoving) part('slide', .47); break;
      case 'hatch': if (tug ? f.passageMoving : f.hatchMoving) part('shutter', .55); break;
      case 'door': if (f.freightMoving) part('shutter', .55); break;
      case 'jib': if (f.craneMoving) part('wheel', .46); break;
      case 'wing': if (f.free || f.probeMoving) part('room/servo', .29); break;
      case 'dish-gimbal': if (f.free || f.probeMoving) part('wheel', .25); break;
      case 'aperture-door-hinge': if (f.coverMoving) part('shutter', .48); break;
      case 'boom-shoulder':
        if (f.armMoving) part('room/servo', .34);
        if (f.transfer) part('bottle', .41);
        break;
    }
  }
  if (!points.length) return bed;
  return [...bed.map(b => ({ ...b, weight: b.id === ship.id ? 1 - .27 * detail : 1 })), ...points];
}
