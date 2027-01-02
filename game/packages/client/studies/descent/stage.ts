/** @spec docs/BACKLOG.md#O4-17 | docs/COMBAT.md §28 | docs/ANIMATION.md §14 | docs/DESIGN_SYSTEM_APP.md §14.77 | docs/MANUAL_PLAN.md §10.57 | docs/DAT.md §14.58 */
import * as T from 'three';
import { lights, disposeTree } from '../../src/scenes/three/atelier';
import { SurfaceLibrary } from '../../src/scenes/three/surfaces';
import { Picture } from '../../src/scenes/three/picture';
import { PlanCamera, type PlanView } from '../../src/scenes/three/orbit';
import { ownViewport } from '../../src/scenes/three/viewport';
import { createSalvoTrace, SALVO_IMPACT } from '../../src/combat/fleet/salvoTrace';
import { createHullCinders } from '../../src/combat/fleet/hullCinders';
import { outpost, landingX, landingZ, deckY } from './outpost';
import type { ApproachPhase as Phase } from './ApproachSelector';
import type { Contact, Moment, Order } from './landing';

export interface Sighting {
  order: Order;
  frame: Moment;
  phase: Phase;
  progress: number;
  time: number;
  still: boolean;
}
const home: Record<Phase, PlanView & { width: number; height: number; raise: number }> = {
  orbit: { x: 0, z: 0, yaw: 25, tilt: 21, zoom: 1, width: 10.65, height: 5.7, raise: 0 },
  hover: { x: 0, z: -0.46, yaw: 19, tilt: 36, zoom: 1, width: 13.12, height: 8.03, raise: 0.83 },
  descent: { x: -0.32, z: 0.43, yaw: 14, tilt: 23, zoom: 1, width: 10.21, height: 5.36, raise: 1.04 },
  surface: { x: 0.62, z: 1.1, yaw: -20, tilt: 20, zoom: 1, width: 7.8, height: 3.72, raise: 0.43 },
};
const ease = (t: number) => {
  t = T.MathUtils.clamp(t, 0, 1);
  return t * t * (3 - 2 * t);
};
export function flightFraction(frame: Moment, progress: number) {
  if (frame.phase === 'orbit') return 0;
  if (frame.phase === 'hover')
    return frame.kind === 'contact' ? T.MathUtils.lerp(0.16, 0.41, ease(progress)) : 0.41;
  if (frame.phase === 'surface') return 1;
  if (frame.kind === 'blocked') return 0.41;
  if (frame.kind === 'touch') return T.MathUtils.lerp(0.78, 1, ease(progress));
  if (frame.kind === 'contact') return T.MathUtils.lerp(0.41, 0.78, ease(progress));
  return 0.78;
}

/** Camera gestures and material arrivals can redraw between playback steps. */
export function failover<T>(paint: (value: T) => void, lost: () => void) {
  let failed = false;
  return (value: T) => {
    if (failed) return;
    try {
      paint(value);
    } catch (e) {
      failed = true;
      console.error(e);
      lost();
    }
  };
}

export function landingStage(canvas: HTMLCanvasElement, lost: () => void) {
  const draw = failover(paint, lost);
  const rig = new PlanCamera({
    minTilt: 14,
    maxTilt: 78,
    minZoom: 0.55,
    maxZoom: 4.6,
    bounds: { minX: -6, maxX: 6, minZ: -5, maxZ: 5 },
  });
  const renderer = new T.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
  const release = ownViewport(renderer);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFSoftShadowMap;
  const scene = new T.Scene(),
    sky = new T.Color(0x030815);
  scene.background = sky;
  const light = lights(scene, true);
  light.sun.shadow.mapSize.set(1536, 1536);
  Object.assign(light.sun.shadow.camera, { left: -7, right: 7, bottom: -7, top: 7, far: 38 });
  light.sun.shadow.camera.updateProjectionMatrix();
  light.sun.shadow.normalBias = 0.004;
  light.sun.shadow.bias = -0.00015;
  let closed = false,
    request = 0,
    previous: Sighting | undefined;
  const dirty = () => {
    if (!closed && !request && previous)
      request = requestAnimationFrame(() => {
        request = 0;
        if (!closed && previous) draw(previous);
      });
  };
  const display = new Picture(renderer, { exposure: 1.1, bloom: 0.32, samples: 2, recorded: true }, dirty);
  const post = outpost(scene, dirty);
  const {
    land,
    shade,
    wash,
    tower,
    shore,
    curb,
    scars,
    high,
    coast,
    globe,
    fighter,
    tank,
    turret,
    cannon,
    path,
    craft,
    team,
    cover,
    relay,
    refuge,
  } = post;
  const insignia = team.group.getObjectByName('infantry:insignia')!;
  const targets: Record<Contact, T.Vector3> = {
    fighter: new T.Vector3(),
    cannon: new T.Vector3(),
    turret_light: new T.Vector3(),
    tank_ground: new T.Vector3(),
  };
  const highGun = new T.Vector3(1.02, 0.52, 1.02);
  const emission = new T.PointLight(0xffac55, 0, 3.8, 1.6);
  scene.add(emission);
  const smoke = createHullCinders(1974),
    hit = createHullCinders(5273);
  const a = createSalvoTrace(4723),
    b = createSalvoTrace(9421);
  scene.add(smoke.group, hit.group, a.group, b.group);
  const materials = new SurfaceLibrary(scene, dirty);
  const hull = new T.Vector3(),
    p = new T.Vector3();
  const rim = new T.Color(coast.shade.ambient);
  let frameWidth = 0,
    frameHeight = 0,
    phase: Phase = 'orbit',
    close = false;
  function reset() {
    const view = home[phase];
    Object.assign(rig.home, view);
    if (close) Object.assign(rig.home, { x: 2.35, z: 1.05, yaw: -32, tilt: 27, zoom: 1.92 });
    rig.reset();
    resize();
  }
  function resize() {
    const w = canvas.clientWidth,
      h = canvas.clientHeight;
    if (!w || !h || closed) return;
    if (frameWidth !== w || frameHeight !== h) {
      frameWidth = w;
      frameHeight = h;
      renderer.setPixelRatio(Math.min(1.7, window.devicePixelRatio, 1650 / w));
      renderer.setSize(w, h, false);
    }
    const view = home[phase];
    const scale = Math.min(w / view.width, h / view.height);
    rig.resize(w, h, scale, 0, (close ? 0.155 : view.raise) * scale);
    dirty();
  }
  function paint(view: Sighting) {
    if (closed) return;
    const { order, frame, progress, time, still } = view;
    const seconds = still ? 0 : time;
    const elapsed = previous && !still ? T.MathUtils.clamp(time - previous.time, 0, 0.2) : 0;
    const free = view.phase === 'orbit',
      ground = view.phase === 'surface';
    const preview = frame.phase !== view.phase;
    const zoom =
      ground && frame.phase === 'surface' && (frame.kind === 'task' || frame.kind === 'success');
    if (!previous || phase !== view.phase || zoom !== close) {
      phase = view.phase;
      close = zoom;
      reset();
      high.visible = free;
      land.visible = !free;
      sky.setHex(free ? 0x030815 : coast.shade.haze);
      light.sun.position.set(free ? -5.2 : 3.6, 6.8, -7.2);
      light.sun.color.setHex(free ? 0xffe6c6 : coast.shade.sun);
      light.sun.intensity = free ? 4.7 : 3.13;
      light.sun.castShadow = !free;
      light.rim.position.set(0.9, 2.4, 4.6);
      if (free) light.rim.color.setHex(0x92c9ff);
      else light.rim.color.copy(rim);
      light.rim.intensity = free ? 2.45 : 1.55;
      light.fill.intensity = free ? 0.56 : 0.97;
    }
    previous = view;
    if (!frameWidth || !frameHeight) return;
    const t = still ? 1 : progress;
    const spent = frame.duration * 0.001 * t;
    const shot = preview ? undefined : frame.exchange;
    const age = shot ? spent - 0.46 : 99;
    const struck = age >= SALVO_IMPACT;
    const dying = frame.kind === 'loss' || (frame.hull === 0 && struck);
    const alive = (id: Contact) => frame.targets[id] > 0 || (shot?.attacker === id && !struck);
    let altitude = 0;
    if (free) {
      globe.pose(seconds, 0, 0, false, still, rig.camera, frameHeight);
      fighter.position.y = 0.6 + (still ? 0 : 0.049 * Math.sin(seconds * 1.1));
      fighter.visible = alive('fighter');
      targets.fighter.copy(fighter.position);
      targets.cannon.copy(highGun);
      craft.group.position.set(-2.44, -0.68, 1.19);
      craft.group.rotation.y = 2.86;
      altitude = 0.87;
    } else {
      const motion = flightFraction(frame, t);
      path.sample(motion, p);
      altitude = p.y * path.group.scale.y;
      craft.group.position.set(
        landingX + p.x * path.group.scale.x,
        deckY,
        landingZ + p.z * path.group.scale.z,
      );
      craft.group.rotation.y = 0;
      path.group.visible = !ground && !dying && frame.kind !== 'blocked';
      path.tick(seconds, motion, frame.targets.tank_ground > 0 ? 0.76 : 0.09, still);
      turret.visible = alive('turret_light');
      tank.visible = alive('tank_ground');
      cannon.group.visible = alive('cannon');
      cannon.tick(seconds, 0.95, shot?.defender === 'cannon' ? age : 99, still);
      tank.position.x =
        2.84 +
        ((phase === 'descent' || (phase === 'surface' && frame.phase === 'surface')) &&
        frame.kind !== 'blocked'
          ? -0.58 * (frame.kind === 'contact' ? ease(t) : 1)
          : 0);
      targets.cannon.copy(cannon.group.position);
      targets.cannon.y += 1.46;
      targets.turret_light.copy(turret.position);
      targets.turret_light.y += 0.46;
      targets.tank_ground.copy(tank.position);
      targets.tank_ground.y += 0.29;
      const hazard = frame.targets.tank_ground > 0 ? 1 : 0;
      tower.tick(seconds, hazard, still);
      shore.tick(seconds, hazard, still);
      curb.tick(seconds, hazard, still);
      const power = dying || preview ? 0 : ease(altitude / 0.21);
      wash.group.position.copy(craft.group.position);
      shade.group.position.copy(craft.group.position);
      wash.group.position.y += 0.003;
      shade.group.position.y += 0.004;
      wash.tick(seconds, altitude, power, still);
      shade.tick(seconds, altitude, dying || preview ? 0 : 0.75, still);
      for (const scar of scars) {
        const since = frame.sinceShot[scar.id];
        scar.site.group.position.copy(scar.target.position);
        scar.site.tick(seconds, since === undefined ? -1 : since + spent - 0.46 - SALVO_IMPACT, still);
      }
      coast.tick(seconds, still, rig.camera, light.sun);
    }
    const ramp = ground && !preview && !dying ? (frame.kind === 'depart' ? ease(t * 2.7) : 1) : 0;
    craft.group.visible = !dying && !preview;
    craft.tick(seconds, altitude, ramp, still);
    hull.copy(craft.group.position);
    hull.y += altitude + 0.4;
    team.group.visible = ramp > 0.998;
    if (team.group.visible) {
      const walk = frame.kind === 'depart' ? T.MathUtils.clamp((t - 0.37) / 0.63, 0, 1) : 1;
      const evacuation = order.objective === 'evacuate';
      team.group.position.z = landingZ + (evacuation ? 0.19 * ease(walk) : 0);
      insignia.visible = order.veteran;
      team.tick(
        seconds,
        walk,
        walk < 1
          ? 'advance'
          : frame.kind === 'success'
            ? 'secured'
            : order.objective === 'secure'
              ? 'hold'
              : 'assist',
        still,
      );
    }
    const mission =
      frame.kind === 'task' ? (frame.task * (frame.step - 1 + ease(t))) / frame.step : frame.task;
    cover.group.visible = order.objective === 'secure';
    relay.group.visible = order.objective === 'jam';
    refuge.group.visible = order.objective === 'evacuate';
    if (cover.group.visible) cover.tick(seconds, mission, still);
    if (relay.group.visible) relay.tick(elapsed, mission, still);
    if (refuge.group.visible) refuge.tick(seconds, mission, still);
    const outbound = shot ? targets[shot.attacker] : targets.tank_ground;
    const incoming = shot ? targets[shot.defender] : targets.cannon;
    const destroyed = !!shot && frame.targets[shot.attacker] === 0;
    a.tick(age, hull, outbound, -1, destroyed, still, true, true);
    b.tick(age, incoming, hull, 1, !frame.hull, still, true, true);
    smoke.group.position.copy(hull);
    hit.group.position.copy(outbound);
    const after = age - SALVO_IMPACT;
    smoke.tick(dying && !preview ? (frame.kind === 'loss' ? 1.39 + spent : after) : -1, 0.92, still);
    hit.tick(destroyed && struck ? after : -1, free ? 0.77 : 0.56, still);
    emission.position.copy(hull);
    emission.intensity = !still && shot && struck ? 4.4 * Math.max(0, 1 - after * 2.3) : 0;
    display.draw(scene, rig.camera, seconds * 1000);
  }
  const clean = rig.attach(canvas, dirty, { wheel: true, drag: 'turn' });
  const observer = new ResizeObserver(resize);
  observer.observe(canvas);
  resize();
  return {
    draw,
    command(key: string) {
      if (rig.key(key)) dirty();
    },
    dispose() {
      if (closed) return;
      closed = true;
      observer.disconnect();
      clean();
      cancelAnimationFrame(request);
      for (const entry of [a, b, smoke, hit]) {
        entry.group.removeFromParent();
        entry.dispose();
      }
      post.dispose();
      light.sun.shadow.dispose();
      disposeTree(scene);
      materials.dispose();
      display.dispose();
      release();
    },
  };
}
