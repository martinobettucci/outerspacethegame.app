/** @spec docs/BACKLOG.md#O1-122 | docs/DAT.md §14.233 | docs/DESIGN_SYSTEM_APP.md §§14.181, 14.237 | docs/ANIMATION.md §36 | docs/AUDIO_PLAN.md §13 */
import * as T from 'three';
import type { Chorus } from './chorus';
import { Kit } from './kit';
import { hue, lamp, shadeless } from './machines';
import type { Matter } from './matter';
import { glide } from './standby';
import { chance, Streaks } from './streaks';
import { spoutOf, vaneOf } from './waterCanal';
import { LOAD_TOP, LOAD_Z, tone, WAGON_MOUTH } from './waterLine';
import {
  ARM, BAY, BEND, BRIDGE, CANAL, canalShare, KIOSK, loadingAt, MAST, METER, netAt, NETS, PUMPS, samplingAt, tanksAt, UNIT, vaneAt,
} from './waterPlan';
import { levelOf } from './sidePlan';
import { rotorAt } from './waterShell';

/** Rotors and stirrers at full pace, in radians a second. */
const ROTOR = 7.2, STIR = 0.9;
/** The tip of the probe over the water, while the bridge rolls. */
const TIP = CANAL.rail + 0.12, DIP = 0.95;

/** The machines of the line. All of them follow one clock, which runs at the pace of the reading. */
export function machines(m: Matter, root: T.Group, heard: Chorus, level: number, heavy: boolean, on: number) {
  // The small crane of the canal: it rolls on both rails, a bucket goes down between two stops.
  const span = new Kit(), rod = new Kit(), rail = CANAL.rail + 0.01, z = CANAL.z;
  span.part('sampling bridge', () => {
    for (const s of [-1, 1]) {
      const at = z + s * CANAL.half;
      span.box('machine', 0x2f373c, [0, rail + 0.17, at], [1.62, 0.32, 0.36], { bevel: 0.04 }); span.box('paint', hue.hazard, [0, rail + 0.35, at], [1.34, 0.08, 0.32]);
      for (const q of [-0.54, 0.54]) span.girder('steel', hue.steel, [q, rail + 0.38, at], [0, 9.86, at], 0.13, 0.13);
    }
    span.box('paint', hue.hazard, [0, 9.94, z], [0.42, 0.36, 3.6], { bevel: 0.04 });
    span.box('panel', tone.ivory, [0, 10.4, z + 0.5], [0.84, 0.56, 0.9], { bevel: 0.05 }); span.box('shade', 0x0f1a20, [0, 10.44, z + 0.955], [0.66, 0.3, 0.02], { bevel: 0 }); lamp(span, hue.warm, 4 * on, [0, 10.18, z + 0.96], [0.6, 0.08, 0.03]);
    for (const q of [-0.16, 0.16]) span.box('paint', tone.brass, [q, 9.2, z], [0.07, 1.2, 0.12]);
  });
  rod.part('probe', () => {
    rod.rod('steel', 0xc2c8c8, [0, 0.3, 0], [0, 1.52, 0], 0.045, 0.045, 10);
    rod.rod('paint', tone.brass, [0, 0, 0], [0, 0.34, 0], 0.16, 0.22, 16);
  });
  const bridge = m.mesh(span, 'Sampling bridge'), probe = shadeless(m.mesh(rod, 'Probe'));
  root.add(bridge, probe);
  const blades = new Kit();
  blades.part('rotor blades', () => {
    blades.rod('machine', hue.dark, [0, -0.08, 0], [0, 0.09, 0], 0.14, 0.11, 14);
    for (let i = 0; i < 6; i++) { const a = (i * Math.PI) / 3; blades.box(i ? 'steel' : 'paint', i ? 0xa9b6ba : 0xc98f35, [Math.cos(a) * 0.48, 0, -Math.sin(a) * 0.48], [0.62, 0.025, 0.24], { rot: [0.2, a, 0], bevel: 0 }); }
  });
  const rotors = PUMPS.rotors.map((_, i) => { const r = shadeless(m.mesh(blades, 'Rotor')); r.position.set(...rotorAt(i, 0.37)); r.rotation.x = PUMPS.lean; root.add(r); return r; });
  const stir = new Kit();
  stir.part('stirrer', () => {
    stir.rod('steel', 0xaab3b4, [0, -0.4, 0], [0, 0.4, 0], 0.05, 0.05, 10);
    for (const a of [0, Math.PI / 2]) { const c = Math.cos(a), s = Math.sin(a); stir.rod('steel', 0xaab3b4, [-c, 0.2, -s], [c, 0.2, s], 0.035, 0.035, 8); for (const d of [-1, 1]) stir.box('paint', tone.brass, [d * c, -0.06, d * s], [0.05, 0.5, 0.2], { rot: [0, -a, 0] }); }
  });
  const tanks = tanksAt(level), stirrers = tanks.map((t, i) => { const o = shadeless(m.mesh(stir, 'Stirrer')); o.position.set(t.x, t.foot + t.height, t.z); o.rotation.y = i * 0.7; root.add(o); return o; });
  // The pipe of the loading arm.
  const drop = new Kit();
  drop.part('loading pipe', () => {
    drop.rod('steel', 0xb4bcbc, [0, 0.1, 0], [0, 1.95, 0], 0.11, 0.11, 18);
    drop.rod('paint', tone.brass, [0, 0.012, 0], [0, 0.14, 0], 0.2, 0.17, 20);
  });
  const arm = m.mesh(drop, 'Loading pipe');
  arm.position.set(BAY, 0, LOAD_Z);
  root.add(arm);
  /** The needles that read the pace: on the cabin, and on the flow meter of the third level. */
  const needles = [[KIOSK.x, 1.2, KIOSK.z + KIOSK.depth / 2 + 0.13] as const, ...(levelOf(level) > 2 ? [[METER.x, METER.y + 1.42, METER.z + 0.128] as const] : [])].map(([x, y, at], i) => {
    const hand = new Kit();
    hand.part('meter needle', () => { hand.box('paint', 0xfba338, [0, 0.17, 0], [0.036, 0.36, 0.014]); hand.rod('steel', hue.steel, [0, 0, -0.008], [0, 0, 0.02], 0.05, 0.05, 12); });
    const o = shadeless(m.mesh(hand, i ? 'Meter needle' : 'Cabin needle')); o.position.set(x!, y!, at!); root.add(o); return o;
  });

  // The water that is seen to move: along the canal, down into each tank, through the arm.
  const under = tanks.filter((t) => !t.front).map((t) => ({ ...spoutOf(t.x), foot: t.foot + t.height - 0.5 }));
  const run = new Streaks(64, 0x9fe0f7, [0.7, 0.03, 0.01]), fall = new Streaks(under.length * 64, 0x8fd8f5, [0.026, 0.3, 0.026]), pour = new Streaks(24, 0x7fd4f2, [0.03, 0.2, 0.012]);
  root.add(run.mesh, fall.mesh, pour.mesh);
  let clock = 0, now = 0, first = true;
  const still = new T.Quaternion();
  /** `dt` in seconds of the room, `pace` from 0 to 1. `direct`: that pace at once. */
  return function pose(dt: number, pace: number, direct = false) {
    // A change of pace is felt over a second or two, like a flywheel.
    now = first || direct ? pace : glide(now, pace, dt);
    first = false;
    clock += dt * now;
    const s = samplingAt(clock), l = loadingAt(clock), spin = clock * ROTOR, high = CANAL.floor + 0.02 + (CANAL.rim - CANAL.floor - 0.06) * canalShare(pace);
    bridge.position.x = s.x;
    probe.position.set(s.x, TIP - DIP * s.down, z);
    heard.motor('bridge', 'sampler', [s.x, 10, z], heard.speed('bridge', s.x), 0.9, 0.5);
    if (heard.passes('dip', s.down, 0.45)) heard.strike('dip', [s.x, CANAL.rim, z], 0.8);
    rotors.forEach((r, i) => { r.rotation.y = i ? -spin * 0.96 : spin; });
    heard.motor('pump-0', 'pump', rotorAt(0, 0.3), heard.speed('pump-0', spin), ROTOR, 0.62);
    heard.motor('pump-1', 'fan', rotorAt(1, 0.3), heard.speed('pump-1', spin), ROTOR, 0.34);
    stirrers.forEach((o, i) => { o.rotation.y = i * 0.7 + clock * STIR * (i % 2 ? -1 : 1); });
    arm.position.y = WAGON_MOUTH + ARM.up * (1 - l.down);
    heard.motor('arm', 'slide', [BAY, LOAD_TOP, LOAD_Z], heard.speed('arm', l.down), 0.5, 0.42);
    if (heard.passes('seat', l.down, 0.999)) heard.strike('coupling', [BAY, WAGON_MOUTH, LOAD_Z]);
    if (heard.passes('free', 1 - l.down, 0.001)) heard.strike('release', [BAY, WAGON_MOUTH, LOAD_Z], 0.5);
    if (now > 0 && l.draw > 0.02) heard.voice({ id: 'draw', clip: 'draw', at: [BAY, WAGON_MOUTH + 0.3, LOAD_Z], power: 0.5 * l.draw * Math.sqrt(now) });
    if (now > 0) {
      for (const [i, p] of under.entries()) heard.voice({ id: 'fall-' + i, clip: 'channel', at: [p.x, p.foot, p.z], power: (0.25 + 0.45 * now) / Math.sqrt(under.length) });
      if (heavy) heard.voice({ id: 'return', clip: 'return', at: [BEND.x, 3, BEND.z], power: 0.38 * Math.sqrt(now) });
    }
    for (const o of needles) o.rotation.z = 1.15 - 2.3 * now;
    run.set((i, p, q) => {
      q.copy(still);
      const u = (chance(i, 1) + clock * 0.06 * (0.8 + 0.4 * chance(i, 2))) % 1;
      p.set(CANAL.from + 0.6 + u * (CANAL.to - CANAL.from - 1.2), CANAL.floor + 0.08 + (high - CANAL.floor - 0.12) * chance(i, 3), CANAL.z + CANAL.half - 0.11);
      return now > 0 ? 1 : 0;
    });
    fall.set((i, p, q) => {
      q.copy(still);
      const { x, y, z: at, foot } = under[i % under.length]!, u = (chance(i, 1) + clock * 1.1 + chance(i, 4) * clock * 0.2) % 1, a = chance(i, 2) * 6.283, r = 0.11 * Math.sqrt(chance(i, 3)) * (1 - 0.3 * u);
      p.set(x + Math.cos(a) * r, y - 0.13 - (y - foot - 0.26) * u * (0.35 + 0.65 * u), at + Math.sin(a) * r);
      return now > 0 && chance(i, 6) < 0.3 + 0.7 * now ? 1 : 0;
    });
    pour.set((i, p, q) => {
      q.copy(still);
      const u = (chance(i, 1) + clock * 1.6) % 1, a = chance(i, 2) * 6.28;
      // Behind the sight glass of the coupling.
      p.set(BAY + Math.cos(a) * 0.125, arm.position.y + 1.3 - u, LOAD_Z + Math.abs(Math.sin(a)) * 0.125);
      return now > 0 && l.draw > chance(i, 3) ? 1 : 0;
    });
  };
}

/** The sails of the mast and both nets. They follow the wind of the place, never the line. */
export function windOf(m: Matter, root: T.Group, level: number) {
  const vanes: { o: T.Object3D; tier: number; i: number }[] = [], cloths: T.Object3D[] = [];
  for (let tier = 0; tier < levelOf(level); tier++) for (let i = 0; i < 3; i++) {
    const v = vaneOf(tier, i), k = new Kit(), wide = v.reach - v.inner, mid = (v.reach + v.inner) / 2;
    k.part('sail', () => {
      k.box('canvas', i ? 0xe4dcc6 : 0xb9d3dc, [mid, -0.86, 0], [wide, 1.44, 0.05], { bevel: 0.01 });
      for (const y of [-0.2, -1.52]) k.box('steel', tone.brass, [mid, y, 0], [wide + 0.04, 0.06, 0.08], { bevel: 0.01 });
    });
    const o = m.mesh(k, 'Sail'); o.position.set(MAST.x, v.y, MAST.z); o.rotation.order = 'YXZ'; o.rotation.y = v.yaw; root.add(o); vanes.push({ o, tier, i });
  }
  const tall = NETS.high - NETS.low, sink = NETS.lean * (0.28 / 0.56), long = Math.hypot(tall, sink), foot = NETS.foot + NETS.lean * (0.26 / 0.56), n = 12;
  for (const x of NETS.x) {
    const k = new Kit(), belly = (u: number) => NETS.belly * Math.sin(Math.PI * u) + 0.12;
    k.part('net', () => {
      for (let i = 0; i < n; i++) {
        const a = belly(i / n), b = belly((i + 1) / n), dy = long / n;
        k.box('canvas', i % 3 ? 0xe4dcc6 : 0xd3cbb4, [0, dy * (i + 0.5), (a + b) / 2], [0.178 * UNIT, Math.hypot(dy, b - a) + 0.01, 0.03], { rot: [Math.atan2(b - a, dy), 0, 0], bevel: 0 });
      }
    });
    const o = m.mesh(k, 'Net'); o.position.set(x, NETS.low, foot); o.rotation.x = Math.atan2(sink, tall); root.add(o); cloths.push(o);
  }
  return (seconds: number) => {
    for (const { o, tier, i } of vanes) o.rotation.x = vaneAt(seconds, tier, i);
    cloths.forEach((o, i) => { o.scale.z = netAt(seconds, i); });
  };
}
