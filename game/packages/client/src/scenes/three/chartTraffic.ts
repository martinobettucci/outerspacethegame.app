/** @spec docs/BACKLOG.md#O1-92 | docs/MOVEMENTS.md §§H01–H13 | docs/ANIMATION.md §32 | docs/DAT.md §14.221 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.143, 14.144, 14.190, 14.232 | docs/MANUAL_PLAN.md §10.210 | docs/AUDIO_PLAN.md §21 */
/** @spec docs/BACKLOG.md#O4-27 | docs/COMBAT.md §32 | docs/DAT.md §14.224 | docs/DESIGN_SYSTEM_APP.md §14.235 | docs/MANUAL_PLAN.md §10.212 */
/** @spec docs/BACKLOG.md#O6-91 | docs/DAT.md §14.174 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.175 */
/** @spec docs/BACKLOG.md#O1-90 | docs/BACKLOG.md#O1-91 | docs/AUDIO_PLAN.md §15 | docs/ASSET_PIPELINE.md §10.18 | docs/MOVEMENTS.md §§01–03 | docs/DAT.md §14.170 */
/** @spec docs/BACKLOG.md#O1-67 | docs/DAT.md §14.83 | docs/DESIGN_SYSTEM_APP.md §14.100 | docs/MANUAL_PLAN.md §10.82 */
/** @spec docs/BACKLOG.md#O1-64 | docs/DAT.md §14.80 | docs/DESIGN_SYSTEM_APP.md §14.96 */
/** @spec docs/BACKLOG.md#O1-57 | docs/GAME_BOOK.md §17 | docs/ANIMATION.md §16 | docs/DAT.md §14.77 | docs/DESIGN_SYSTEM_APP.md §14.92 | docs/MANUAL_PLAN.md §10.74 */
/** @spec docs/BACKLOG.md#O2-36 | docs/FLIGHT.md §28 | docs/ANIMATION.md §15 | docs/DESIGN_SYSTEM_APP.md §14.78 | docs/MANUAL_PLAN.md §10.58 | docs/DAT.md §14.59 */
/** @spec docs/BACKLOG.md#O2-21 | docs/FLIGHT.md §19 | docs/GAME_BOOK.md §3/8/22/24/27 | docs/DESIGN_GUIDE.md §8.8 | docs/DAT.md §14.18 | docs/SCHEMA.md §080 | docs/ANIMATION.md §5.1 | docs/DESIGN_SYSTEM_APP.md §14.36 | docs/MANUAL_PLAN.md §10.15 */
import { gameNow } from '../../hooks/devClock';
import {hangExtractor} from './ventral'
/** @spec docs/BACKLOG.md#O2-16 | docs/FLIGHT.md §15 | docs/DESIGN_SYSTEM_APP.md §14.31 | docs/MANUAL_PLAN.md §10.9 | docs/OVERHAUL.md §O6.16 */
/** @spec docs/BACKLOG.md#O2 | docs/FLIGHT.md §12/§13 | docs/GAME_BOOK.md §6/22 | docs/DESIGN_GUIDE.md §3.5/8.8/10.4 | docs/DESIGN_SYSTEM_APP.md §14.13/14.28–14.29 | docs/MANUAL_PLAN.md §10.7 | docs/OVERHAUL.md §O6.16 */
import { rescuePulse } from './rescuePulse';
/** @spec docs/BACKLOG.md#O1 | docs/GAME_BOOK.md §17/26 | docs/DESIGN_SYSTEM_APP.md §14.28 | docs/ANIMATION.md §2/§3 | docs/MANUAL_PLAN.md §10.6 | docs/OVERHAUL.md §O6.15 */
/** @spec docs/BACKLOG.md#O1 | docs/AUDIO_PLAN.md §8–10 | docs/DESIGN_SYSTEM_APP.md §14.19–14.20 | docs/ASSET_PIPELINE.md §10.7–10.8 | docs/DAT.md §14.3–14.4 | docs/MANUAL_PLAN.md §10 | docs/OVERHAUL.md §O6.11–O6.12 */
/** @spec docs/BACKLOG.md#O1 | docs/OVERHAUL.md §O1.1–O1.2/§O6.9 | docs/ASSET_PIPELINE.md §10.6 | docs/DESIGN_SYSTEM_APP.md §14.14 | docs/GAME_BOOK.md §17/26 | docs/MANUAL_PLAN.md §10 */
import { HullDrive, onLeg } from './hullDrive';
import { mountHull } from './hullMechanism';
/** @spec docs/BACKLOG.md#O2 | docs/FLIGHT.md §14–14.5 | docs/MASTER_PLAN.md §W8 | docs/DESIGN_SYSTEM_APP.md §14.10–14.12 | docs/OVERHAUL.md §O6.8 | docs/MANUAL_PLAN.md §4 */
/** @spec docs/BACKLOG.md#O1 | docs/ASSET_PIPELINE.md §10.5 | docs/DESIGN_SYSTEM_APP.md §14.7–§14.8 | docs/DESIGN_GUIDE.md §3.2-v2 | docs/MANUAL_PLAN.md §4 */
/** @spec docs/BACKLOG.md#O1 | docs/BACKLOG.md#O2 | docs/DESIGN_SYSTEM_APP.md §14.8 | docs/DESIGN_GUIDE.md §3.2-v2/§3.4 | docs/GAME_BOOK.md §9/§10 | docs/MANUAL_PLAN.md §4 */
/** @spec docs/BACKLOG.md#O1 | docs/DESIGN_SYSTEM_APP.md §14.3–§14.5 | docs/OVERHAUL.md §O1 | docs/ASSET_PIPELINE.md §10 | docs/MANUAL_PLAN.md §10 */
import { gateState, gateModel } from './gate';
/** @spec docs/BACKLOG.md#O1 | docs/GAME_BOOK.md §17/26 | docs/ASSET_PIPELINE.md §10 | docs/DAT.md §12 | docs/DESIGN_SYSTEM.md §7/9 | docs/DESIGN_SYSTEM_APP.md §14 | docs/MANUAL_PLAN.md §10 */
import * as T from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { GalaxyBody, DerelictView, JunkFieldView, ShipView, StargateView } from '../../api';
import { halo, paint as p, seedOf, TAU } from './atelier';
import { driftWreckage, FIELD_REACH } from './driftWreckage';
import { arcPoint, debrisFamily } from '../debrisField';
import { locator } from './blackBox';
import { buildVessel, hullSignature } from './vessels';
import { cartographicRadius } from './celestials';
import { plotDiscs, type Plot } from './signalBerths';
import { interpolatedShip } from './chartLayout';
import type { PlanCamera } from './orbit';

export function track(x: number, z: number, tx: number, tz: number, color: number) {
  // Relative positions keep sub-parsec precision at distant sectors.
  const path = new T.BufferGeometry().setFromPoints([new T.Vector3(), new T.Vector3(tx - x, 0, tz - z)]);
  const line = new T.Line(
    path,
    new T.LineDashedMaterial({
      color,
      dashSize: 1.55,
      gapSize: 0.94,
      opacity: 0.77,
      transparent: true,
      depthWrite: false,
    }),
  );
  line.position.set(x, 0.12, z);
  line.computeLineDistances();
  return line;
}

/** Signal buoys, gate segments and salvage occupy real locations. */
export function navigationAids(
  bodies: GalaxyBody[],
  junk: JunkFieldView[],
  wrecks: DerelictView[],
  gates: StargateView[],
) {
  const group = new T.Group();
  let driftSeconds = 0;
  const lost = new Map<string, { hull: T.Group; flare: T.Group; marker: T.Group }>();
  const scraps = new Map<string, ReturnType<typeof driftWreckage>>();
  const ties = new Map<string, T.Vector3>();
  const cues: Array<(seconds: number, still: boolean) => void> = [];
  for (const field of junk) {
    const debris = driftWreckage(seedOf(field.id), field.amountT, debrisFamily(field.id),
      field.floating ? 'containers' : 'debris');
    debris.root.name = 'scrap-' + field.id;
    debris.root.position.set(field.x, 0, field.y);
    scraps.set(field.id, debris);
    ties.set(field.id, debris.root.position);
    group.add(debris.root);
    cues.push(debris.tick);
  }
  for (const w of wrecks) {
    const seed = seedOf(w.id);
    const dead = buildVessel(w, false);
    dead.traverse((mesh) => {
      if (!(mesh instanceof T.Mesh)) return;
      if (mesh.name === 'lamps' || mesh.userData.skin === 'lamp') mesh.visible = false;
      else if (mesh.material.color) mesh.material.color.multiplyScalar(0.32);
    });
    dead.name = 'wreck-' + w.id;
    dead.position.set(w.x, 1, w.y);
    dead.scale.setScalar(1.65);
    const beacon = locator(seed);
    // Keep the receiver alongside the dark vessel, independent of the
    // hull's slow roll. The contact remains at its actual position.
    beacon.root.name = 'receiver-' + w.id;
    beacon.root.position.set(w.x, 2.1, w.y + 2.55);
    beacon.root.scale.setScalar(2.1);
    const pulse = rescuePulse(seed);
    pulse.root.name = 'distress-' + w.id;
    pulse.root.position.copy(beacon.root.position);
    pulse.root.position.y += 0.38;
    pulse.root.scale.setScalar(4.5);
    lost.set(w.id, { hull: dead, flare: pulse.root, marker: beacon.root });
    ties.set(w.id, dead.position);
    group.add(dead, beacon.root, pulse.root);
    const drift = 0.036 + (seed % 19) * 0.001;
    const pose = (seconds: number, still: boolean) => {
      const time = driftSeconds;
      dead.rotation.set(
        1.47 + 0.18 * Math.sin(time * 0.084 + (seed % 9)),
        (seed % 10) + time * drift,
        0.8 - time * drift * 0.64,
      );
      beacon.tick(seconds, still);
      pulse.tick(seconds, still);
    };
    pose(0, true);
    cues.push(pose);
  }
  // No track until the observer knows both worlds. With several routes
  // at one port the open, usable one takes priority on the large chart.
  const openLinks=new Map<string,Set<string>>();
  const link=(from:string,to:string)=>{
    const exits=openLinks.get(from)??new Set<string>();
    exits.add(to);
    openLinks.set(from,exits);
  };
  const posts = new Map<string, { body: GalaxyBody; gate: StargateView; rank: number }>();
  for (const gate of gates) {
    const a = bodies.find((b) => b.id === gate.aBodyId),
      b = bodies.find((b) => b.id === gate.bBodyId);
    const rank = gate.status !== 'active' ? 0 : gate.admitted === false ? 1 : 2;
    if(a&&b&&!gate.lostBodyId) {
      group.add(track(a.x,a.y,b.x,b.y,[p.steel,p.amber,p.plasma][rank]!));
      if(rank===2){link(a.id,b.id);link(b.id,a.id)}
    }
    for (const body of [a, b]) {
      if(!body||body.id===gate.lostBodyId)continue;
      // Preserve a living connection even when a collapsed route was listed first.
      const priority=rank*2+Number(!gate.lostBodyId);
      if(priority>(posts.get(body.id)?.rank??-1))posts.set(body.id,{body,gate,rank:priority});
    }
  }
  const relays = Array.from(posts.values(), ({ body, gate }) => {
    const state = gateState(gate, gameNow());
    const station = gateModel(state,!!gate.lostBodyId);
    const r = cartographicRadius(body);
    const hit = { x: 0, y: 0, r: 0 };
    group.add(station.model);
    return { ...station, hit, body, r, state, id: gate.id + '.' + body.id };
  });
  return Object.assign(group, {
    // At map scale the rings are symbols. Place them in the same screen
    // packing pass as the berthed ships so tilt never hides the aperture.
    ties,
    rings: relays.map(({ id, state, hit }) => ({ id, state, hit })),
    layOut(
      rig: PlanCamera,
      occupied: Footprint[],
      sizes: ReadonlyMap<string, number>,
      plots: readonly Plot[],
    ) {
      // The visible marker, pick circle and tow point share the same berth.
      for (const p of plots) {
        const lift = p.kind === 'wreck' ? 1 : 0;
        const world = rig.ground(p.x, p.y, lift);
        const radius = p.r / rig.scale;
        if (p.kind === 'wreck') {
          const wreck = lost.get(p.id);
          if (!wreck) continue;
          const { hull, flare, marker } = wreck;
          hull.position.set(world.x, lift, world.z);
          hull.scale.setScalar(radius * 0.5);
          const light = rig.ground(p.x + 0.62 * p.r, p.y - 0.58 * p.r, lift + 0.35 * radius);
          marker.position.set(light.x, lift + 0.35 * radius, light.z);
          marker.scale.setScalar(radius * 0.5);
          flare.position.copy(marker.position);
          flare.position.y += radius * 0.1;
          flare.scale.setScalar(radius * 1.12);
        } else {
          const field = scraps.get(p.id);
          if (!field) continue;
          const { root, settle } = field,
            { arc } = p,
            unit = radius / FIELD_REACH;
          root.position.set(world.x, 0, world.z);
          root.scale.setScalar(unit);
          // Each fragment takes its place along the orbit as the present view
          // shows it. The true position of the field is unchanged.
          settle(
            arc && {
              half: arc.half,
              band: (arc.band / p.r) * FIELD_REACH,
              place: (turn, across, height) => {
                const at = arcPoint(arc, turn, (across * p.r) / FIELD_REACH),
                  spot = rig.ground(at.x, at.y, height * unit);
                return new T.Vector3((spot.x - world.x) / unit, height, (spot.z - world.z) / unit);
              },
            },
            rig.camera.quaternion,
          );
        }
        occupied.push(...plotDiscs(p));
      }
      for (const post of relays) {
        const { body, hit, r, model } = post;
        const orbit = sizes?.get(body.id) ?? r * rig.scale;
        const diameter = T.MathUtils.clamp(1.09 * orbit, 26, 135);
        const point = rig.project(body.x, body.y);
        const gap = 0.53 * diameter;
        Object.assign(hit, berth(point, orbit, gap, 3, occupied), { r: gap });
        const lift = (0.75 * orbit) / rig.scale;
        const q = rig.ground(hit.x, hit.y, lift);
        model.scale.setScalar(diameter / rig.scale);
        model.position.set(q.x, lift, q.z);
        model.quaternion.copy(rig.camera.quaternion);
        model.rotateY(0.45);
        model.rotateX(-0.22);
        model.rotateZ(-0.13);
        occupied.push(hit);
      }
    },
    receives(from:string,to:string){return openLinks.get(from)?.has(to)===true},
    stationAt(id: string) {
      return relays.find((p) => p.body.id === id)?.model.position;
    },
    contactAt(x: number, y: number) {
      return relays.find(({ hit }) => Math.hypot(hit.x - x, hit.y - y) < hit.r)?.body;
    },
    animate(seconds: number, still = seconds === 0, visible = still ? driftSeconds : seconds) {
      driftSeconds = visible;
      for (const tick of cues) tick(seconds, still);
      for (const entry of relays) entry.tick(seconds, 1, still);
    },
  });
}

export function markerSignature(ship: ShipView) {
  return hullSignature(ship) + JSON.stringify(ship.mission) + (ship.noxWork?.id ?? '');
}

export type Footprint = { x: number; y: number; r: number };
/** Prefer a clear berth and reserve that arc for the vessel. The result
 * has no influence on the axial location of either ship or host. */
export function berth(
  center: { x: number; y: number },
  orbit: number,
  radius: number,
  slot: number,
  occupied: Footprint[],
) {
  let best = -Infinity,
    choice = center;
  const preferred = [-0.64, 0.56, 2.52, 3.84][slot % 4]!;
  const gap = orbit + radius + 7 + Math.floor(slot / 4) * (radius * 1.9 + 6);
  for (let i = 0; i < 16; i++) {
    const angle = preferred + (i * TAU) / 16;
    const pos = { x: center.x + gap * Math.cos(angle), y: center.y + gap * Math.sin(angle) };
    let score = Math.cos(angle - preferred) * 6;
    for (const f of occupied) {
      const clearance = Math.hypot(pos.x - f.x, pos.y - f.y) - radius - f.r;
      if (clearance < 8) score += clearance - 8;
    }
    if (score > best) {
      best = score;
      choice = pos;
    }
  }
  return choice;
}

/** Exhaust left behind a hull under way. It fades out along its length. */
function wake() {
  const steps = 8,
    points: number[] = [],
    tints: number[] = [],
    faces: number[] = [];
  const glow = new T.Color(0x8ff0ff);
  for (let i = 0; i <= steps; i++) {
    const t = i / steps,
      half = 0.5 * (1 - t * 0.72);
    for (const side of [-1, 1]) {
      points.push(-2 - 9.5 * t, 0, side * half);
      tints.push(glow.r, glow.g, glow.b, 0.62 * (1 - t) ** 1.6);
    }
    if (i) faces.push(2 * i - 2, 2 * i - 1, 2 * i, 2 * i, 2 * i - 1, 2 * i + 1);
  }
  const ribbon = new T.BufferGeometry();
  ribbon.setAttribute('position', new T.Float32BufferAttribute(points, 3));
  ribbon.setAttribute('color', new T.Float32BufferAttribute(tints, 4));
  ribbon.setIndex(faces);
  const trail = new T.Mesh(
    ribbon,
    new T.MeshBasicMaterial({
      vertexColors: true,
      transparent: true,
      depthWrite: false,
      side: T.DoubleSide,
      blending: T.AdditiveBlending,
    }),
  );
  // A single flat sheet has no second transparent layer to sort.
  trail.material.forceSinglePass = true;
  trail.name = 'wake';
  return trail;
}

/** One white all-round light on a short mast: the hull is at rest. */
function anchorLight() {
  const lamp = new T.Group();
  lamp.name = 'anchor-light';
  const glow = halo(0xffffff, 2.3, 0.95);
  glow.position.set(-0.4, 1.7, 0);
  const mast = new T.Mesh(
    new T.CylinderGeometry(0.035, 0.05, 1.5, 6),
    new T.MeshBasicMaterial({ color: 0xc9d8e2 }),
  );
  mast.position.set(-0.4, 0.95, 0);
  lamp.add(mast, glow);
  return lamp;
}

/** Scale of the miniature of a hull, in CSS pixels per model unit. */
const hullPx = (s: ShipView, chartScale: number) =>
  T.MathUtils.clamp(1.28 * chartScale * (s.hullCategory === 'probe' ? 0.73 : s.hullSize === 'l' ? 1.5 : 1.06), 4, 36);
const HULL_R = 2.52;
const LOCATOR_R = 3.8;
const hullReach = (scale: number) => Math.max(12, scale * HULL_R);
/** Clearance of the orbit, and the widening past a name plate, in pixels. */
const ORBIT_ROOM = 48;
/** Room of one craft on a ring, and of the first craft where there is none yet.
 * @spec docs/BACKLOG.md#O1-67 | docs/DESIGN_SYSTEM_APP.md §14.100 */
export const ringRoom = (s: ShipView, chartScale: number) => hullReach(hullPx(s, chartScale));
export const freeBerth = (chartScale: number) => hullReach(T.MathUtils.clamp(1.36 * chartScale, 4, 36));
/** Farthest pixel of a hull and its locator from its position on the chart.
 * At a world the hull circles the globe, wider where the name plate sits.
 * @spec docs/BACKLOG.md#O1-64 | docs/DESIGN_SYSTEM_APP.md §14.96 */
export const shipReach = (s: ShipView, host?: GalaxyBody) => (chartScale: number) => {
  const px = hullPx(s, chartScale);
  return px * LOCATOR_R + (host ? cartographicRadius(host) * chartScale + hullReach(px) + ORBIT_ROOM : 0);
};

export function shipMarker(ship: ShipView, fine: boolean, engine = new HullDrive()) {
  const root = new T.Group(),
    model = new T.Group(),
    hull = buildVessel(ship, fine, true);
  model.add(hull);
  const paint = mountHull(hull);
  const winch = hangExtractor(hull, ship.noxWork);
  const signature = markerSignature(ship) + fine;
  const m = ship.mission;
  if (m) {
    root.add(track(m.originX, m.originY, m.destX, m.destY, 0x93ddec));
    model.rotation.y = -Math.atan2(m.destY - m.originY, m.destX - m.originX);
  }
  const arcs = Array.from({ length: 4 }, (_, i) =>
    new T.RingGeometry(3.55, LOCATOR_R, 12, 1, (TAU * i) / 4 + 0.48, 0.61));
  const locator = new T.Mesh(mergeGeometries(arcs), new T.MeshBasicMaterial({
    color: 0xffc258, transparent: true, opacity: 0.92, side: T.DoubleSide, depthWrite: false,
  }));
  for (const arc of arcs) arc.dispose();
  locator.material.forceSinglePass = true;
  locator.name = 'reticle';
  const trail = wake(),
    lamp = anchorLight();
  trail.visible = lamp.visible = false;
  model.add(trail, lamp);
  root.add(model, locator);
  const hit = { x: 0, y: 0, r: 0 };
  function settle(rig: PlanCamera, s: ShipView, active?: string) {
    locator.visible = s.id === active;
    locator.scale.copy(model.scale);
    locator.position.copy(model.position);
    locator.quaternion.copy(rig.camera.quaternion);
  }
  return {
    root,
    signature,
    fit: (rig: PlanCamera, s: ShipView) => hullReach(hullPx(s, rig.scale)),
    /** A craft in orbit: the hull points along the next step of its ring. */
    circle(rig: PlanCamera, s: ShipView, at: Footprint, next: Footprint, active?: string) {
      const scale = hullPx(s, rig.scale),
        altitude = 0.94;
      model.scale.setScalar(scale / rig.scale);
      Object.assign(hit, { x: at.x, y: at.y, r: hullReach(scale) });
      const q = rig.ground(at.x, at.y, altitude),
        ahead = rig.ground(next.x, next.y, altitude);
      model.position.set(q.x, altitude, q.z);
      model.rotation.y = -Math.atan2(ahead.z - q.z, ahead.x - q.x);
      trail.visible = lamp.visible = false;
      settle(rig, s, active);
    },
    anchor: model.position,
    hit,
    hull,
    engine,
    pose(
      s: ShipView,
      leader: ShipView | undefined,
      at: number,
      t: number,
      still: boolean,
      anchored = false,
    ) {
      const state = engine.sample(s, at, t, still, leader);
      paint(state);
      if (!state.power) trail.visible = lamp.visible = false;
      winch?.(at, state.time, still, state.power && s.status === 'hovering' ? s.noxWork : null);
      if (anchored) {
        hull.position.set(0, 0, 0);
        hull.rotation.set(0, 0, 0);
      } else {
        hull.position.set(state.surge, state.rise, 0);
        hull.rotation.set(state.roll, state.yaw, state.pitch, 'YXZ');
      }
      return state;
    },
    tick(
      rig: PlanCamera,
      now: number,
      s: ShipView,
      index: number,
      occupied: Footprint[],
      active?: string,
      leader?: ShipView,
      flagship?: Footprint,
    ) {
      const onMap = interpolatedShip(leader ?? s, now);
      const center = rig.project(onMap.x, onMap.y);
      const scale = hullPx(s, rig.scale);
      model.scale.setScalar(scale / rig.scale);
      hit.r = hullReach(scale);
      // A berthed formation has to be legible even directly above its
      // host. Offsets affect the miniatures only, never orders or ranges.
      if (leader && flagship) {
        Object.assign(center, berth(flagship, flagship.r, hit.r, index, occupied));
      } else if (m) {
        // Large globes are symbolic. During departure and approach the hull
        // rides just outside their limb so it remains visible and selectable.
        // The guide itself starts at the real port coordinate.
        const first = rig.project(m.originX, m.originY),
          last = rig.project(m.destX, m.destY);
        const vx = last.x - first.x,
          vy = last.y - first.y;
        const span = Math.max(0.001, Math.hypot(vx, vy));
        const start = occupied.find((o) => Math.hypot(o.x - first.x, o.y - first.y) < 0.2);
        const end = occupied.find((o) => Math.hypot(o.x - last.x, o.y - last.y) < 0.2);
        const near = start ? Math.min(span * 0.46, start.r + hit.r + 3) : 0;
        const far = end ? Math.min(span * 0.46, end.r + hit.r + 3) : 0;
        const distance = Math.hypot(center.x - first.x, center.y - first.y);
        const inset = T.MathUtils.clamp(distance, near, span - far);
        center.x = first.x + (vx * inset) / span;
        center.y = first.y + (vy * inset) / span;
      } else {
        const conflicts = occupied.filter(
          (f) => Math.hypot(center.x - f.x, center.y - f.y) < f.r + hit.r + 2,
        );
        // Scattered ships can be inside the symbol of a world or another
        // contact. Preserve the true track and expose the model just beyond.
        if (index > 0 || conflicts.length) {
          const edge = Math.max(
            3,
            ...conflicts.map((f) => f.r - Math.hypot(center.x - f.x, center.y - f.y)),
          );
          Object.assign(center, berth(center, edge, hit.r, index, occupied));
        }
      }
      hit.x = center.x;
      hit.y = center.y;
      occupied.push(hit);
      const altitude = m ? Math.min(14, 32 / rig.scale) : 0.94;
      const q = rig.ground(hit.x, hit.y, altitude);
      model.position.set(q.x, altitude, q.z);
      if (leader?.mission) {
        const { originX, originY, destX, destY } = leader.mission;
        model.rotation.y = -Math.atan2(destY - originY, destX - originX);
      } else if (!m) model.rotation.y = (rig.view.yaw * Math.PI) / 180 + 0.27;
      trail.visible = onLeg(leader ?? s, now);
      lamp.visible = !trail.visible;
      settle(rig, s, active);
    },
  };
}
