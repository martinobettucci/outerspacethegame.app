/** @spec docs/BACKLOG.md#O1-122 | docs/DAT.md §14.232 | docs/ANIMATION.md §35 */
/** @spec docs/BACKLOG.md#O1-59 | docs/BACKLOG.md#O1-90 | docs/DAT.md §14.212 | docs/DESIGN_SYSTEM_APP.md §14.223 | docs/ANIMATION.md §18 | docs/AUDIO_PLAN.md §§13, 17 */
import * as T from 'three';
import type { LabRecipe } from '../../../interior/lab';
import type { Chorus } from './chorus';
import { Kit } from './kit';
import { sample } from './labCore';
import { fan } from './labShell';
import { GLOBE, SLIM } from './labLines';
import { behindGlass, CLOSED, closing, filling, finished, HOLD, LOOKS, openPack, shine, tone, tray } from './labLooks';
import {
  batchAt, BELT, capsuleAt, CORE, DOSER, HEAD, hoverAt, linesOf, NOZZLE, packAt, placeAt, POD, PODS, REACTOR, TABLE, TEMPO, TRAY, trayAt, tubeOf, turnAt,
} from './labPlan';
import { shadeless } from './machines';
import type { Matter } from './matter';
import { glide } from './standby';
import { chance, Streaks } from './water';
import { Pieces } from './workshopLooks';

/** The lines do not beat together: each one is this far behind the one before, in seconds. */
const BEHIND = 5.3;
const EACH = 26;

/** All that moves on the lines, on one clock. Each line is in its own pod: its places start from the floor there. */
export function lines(m: Matter, root: T.Group, heard: Chorus, level: number, recipe: LabRecipe, on: number) {
  const make = (name: string, part: string, draw: (k: Kit) => void, home: T.Object3D = root) => { const k = new Kit(); k.part(part, () => draw(k)); const o = shadeless(m.mesh(k, name)); home.add(o); return o; };
  const { kind, deep, clear, band, dust } = LOOKS[recipe], ids = linesOf(level), up = CLOSED[kind];
  const each = ids.map((i) => {
    const n = ' ' + (i + 1), p0 = PODS[i]!, Y0 = p0.floor, x = p0.x + REACTOR.x, z = p0.z + REACTOR.z, F = Y0 + REACTOR.foot, t = p0.x + TABLE.x, tz = p0.z + TABLE.z, cx = p0.x + DOSER.cup, cz = p0.z + DOSER.z;
    const cup = make('Cup' + n, 'cup', (k) => {
      k.rod('steel', 0xc9d1d4, [0, 0, 0], [0, 0.016, 0], 0.1, 0.12, 24); k.add('steel', 0xc9d1d4, new T.CylinderGeometry(0.13, 0.12, 0.2, 26, 1, true).translate(0, 0.116, 0)); k.add('steel', tone.brass, new T.TorusGeometry(0.132, 0.01, 7, 30).rotateX(Math.PI / 2).translate(0, 0.214, 0));
      k.box('steel', 0x8a9498, [0, 0.13, -0.26], [0.05, 0.05, 0.26]); k.box('paint', tone.cobalt, [0, 0.13, -0.405], [0.34, 0.14, 0.04]);
    });
    cup.position.set(cx, Y0 + DOSER.low, cz);
    const dose = make('Dose' + n, 'dose', (k) => { k.add('tiles', dust, new T.CylinderGeometry(0.108, 0.108, 0.7, 18, 1, true).translate(0, 0.35, 0)); k.add('tiles', dust, new T.ConeGeometry(0.108, 0.3, 18, 1, true).translate(0, 0.85, 0)); }, cup);
    dose.position.y = 0.022;
    // The liquor is one unit high: it follows what the table draws and what the water makes up.
    const liquor = make('Liquor' + n, 'liquor', (k) => {
      const body = kind === 0 ? [0] : kind === 2 ? SLIM.at : [];
      const r = kind === 0 ? REACTOR.radius - 0.05 : SLIM.radius - 0.03;
      for (const dx of body) {
        k.add('gauge', shine(deep, 0.12 + 1.05 * on), behindGlass(r, 1).translate(dx, 0, 0)); k.add('glass', deep, new T.CylinderGeometry(r - 0.01, r - 0.01, 1, 34, 1, true).translate(dx, 0.5, 0));
        k.add('gauge', shine(clear, 0.1 + 0.9 * on), new T.RingGeometry(kind === 2 ? 0.18 : 0.05, r - 0.012, 34).rotateX(-Math.PI / 2).translate(dx, 1, 0));
      }
      if (kind === 1) k.add('gauge', shine(clear, 0.1 + 0.9 * on), new T.RingGeometry(0.07, 1, 40).rotateX(-Math.PI / 2));
    });
    liquor.position.set(x, F + (kind === 1 ? GLOBE.y : 0.11), z);
    if (kind === 1) make('Bulb liquor' + n, 'liquor', (k) => {
      const q = GLOBE.radius - 0.06, a = Math.acos(LOW / q);
      k.add('gauge', shine(deep, 0.12 + 1.05 * on), new T.SphereGeometry(q, 36, 18, 0, Math.PI, a, Math.PI - a).scale(-1, 1, 1)); k.add('glass', deep, new T.SphereGeometry(q - 0.01, 36, 18, 0, Math.PI * 2, a, Math.PI - a));
    }).position.set(x, F + GLOBE.y, z);
    // Paddles, an impeller or screws: each glass has its own.
    const rotors = (kind === 2 ? SLIM.at : [0]).map((dx, j) => {
      const o = make('Rotor' + n + ' ' + j, 'rotor', (k) => {
        const [low, high] = kind === 1 ? [0.3, 1.95] : [0.16, 1.96];
        k.rod('steel', 0xc9d1d4, [0, low, 0], [0, high, 0], 0.032, 0.032, 12);
        if (kind === 0) for (let q = 0; q < 4; q++) { const a = (q * Math.PI) / 2, r = 0.42; k.box('steel', 0xc9d1d4, [Math.cos(a) * r, 0.78, Math.sin(a) * r], [0.36, 1.02, 0.022], { rot: [0, -a, 0], bevel: 0.006 }); for (const h of [0.4, 1.16]) k.rod('steel', tone.brass, [0, h, 0], [Math.cos(a) * 0.3, h, Math.sin(a) * 0.3], 0.018, 0.018, 8); }
        else if (kind === 1) for (const [h, r] of [[0.42, 0.34], [0.86, 0.46]] as const) for (let q = 0; q < 4; q++) { const a = (q * Math.PI) / 2 + h; k.box('steel', 0xc9d1d4, [Math.cos(a) * r * 0.55, h, Math.sin(a) * r * 0.55], [r * 0.9, 0.09, 0.02], { rot: [0.6, -a, 0], bevel: 0.004 }); }
        else k.hose('steel', 0xc9d1d4, Array.from({ length: 41 }, (_, q) => [Math.cos(q * 0.9) * 0.15, 0.2 + q * 0.036, Math.sin(q * 0.9) * 0.15] as const), 0.022, 200, 6);
      });
      o.position.set(x + dx, F, z);
      return o;
    });
    const table = make('Table' + n, 'round table', (k) => {
      k.rod('steel', 0xb7c0c4, [0, -0.06, 0], [0, 0, 0], TABLE.radius - 0.02, TABLE.radius - 0.02, 56); k.add('paint', band, new T.TorusGeometry(TABLE.radius - 0.02, 0.022, 8, 60).rotateX(Math.PI / 2).translate(0, -0.03, 0));
      k.rod('machine', tone.slate, [0, 0.001, 0], [0, 0.012, 0], 0.36, 0.36, 36); for (let q = 0; q < TABLE.places; q++) { const a = (q * Math.PI * 2) / TABLE.places + Math.PI / TABLE.places; k.box('paint', tone.carbon, [Math.sin(a) * 0.64, 0.002, Math.cos(a) * 0.64], [0.02, 0.004, 0.48], { rot: [0, a, 0], bevel: 0 }); }
    });
    table.position.set(t, Y0 + TABLE.top, tz);
    const f = placeAt(TABLE.fill), p = placeAt(TABLE.press);
    const head = make('Filling head' + n, 'filling head', (k) => {
      // Two nozzles for the bottles, a flat slide for the sachets, one wide cone for the cold box.
      if (kind === 1) k.box('steel', 0xb9c1c4, [0, 0.05, 0], [0.18, 0.09, 0.1], { bevel: 0.01 });
      else for (const s of kind === 0 ? [-0.065, 0.065] : [0]) k.rod('steel', 0xb9c1c4, [s, 0, 0], [s, 0.09, 0], kind === 0 ? 0.018 : 0.045, kind === 0 ? 0.03 : 0.08, 14);
      k.box('machine', tone.slate, [0, 0.17, 0], [0.3, 0.16, 0.2], { bevel: 0.02 }); k.box('gauge', shine(clear, 0.2 + on), [0, 0.17, 0.104], [0.2, 0.05, 0.01], { bevel: 0 });
      k.rod('steel', 0xc2c8c8, [0, 0.25, 0], [0, 1.15, 0], 0.042, 0.042, 14);
    });
    head.position.set(t + f.x, Y0 + NOZZLE.up, tz + f.z); head.rotation.y = f.turn;
    const press = make('Press' + n, 'press', (k) => { k.box('steel', 0x9aa3a6, [0, 0.03, 0], [0.28, 0.06, 0.3]); k.box('paint', band, [0, 0.11, 0], [0.18, 0.1, 0.18]); k.rod('steel', 0xc2c8c8, [0, 0.16, 0], [0, 1.1, 0], 0.045, 0.045, 14); });
    press.position.set(t + p.x, Y0 + TABLE.top + up + 0.426, tz + p.z); press.rotation.y = p.turn;
    return { id: ' ' + i, n: i, Y0, x, z, F, t, tz, cx, cz, cup, dose, liquor, rotors, table, head, press };
  });
  // Every pack of every table, then the trays: one draw for each matter.
  const kit = (draw: (k: Kit) => void, part: string) => { const k = new Kit(); k.part(part, () => draw(k)); return k; };
  const put = new T.Matrix4(), spin = new T.Quaternion(), size = new T.Vector3(1, 1, 1), spot = new T.Vector3(), Y = new T.Vector3(0, 1, 0), all = TABLE.places * level;
  const copies = (draw: (k: Kit) => void, name: string, count: number) => { const g = m.copies(kit(draw, name.toLowerCase()), name, starts(count, name)); g.traverse((o) => { o.frustumCulled = false; }); root.add(g); return g; };
  const set = (g: T.Group, i: number, x: number, y: number, at: number, turn = 0, s = 1, high = s) => { put.compose(spot.set(x, y, at), spin.setFromAxisAngle(Y, turn), size.set(s, high, s)); for (const o of g.children) (o as T.InstancedMesh).setMatrixAt(i, put); };
  /** Places of the first picture: the check of the volumes reads them there. */
  function starts(count: number, name: string) {
    return Array.from({ length: count }, (_, i) => {
      if (name === 'Trays') return new T.Matrix4().makeTranslation(trayAt(i, 0), BELT.y, BELT.z);
      if (name === 'Tray packs') return new T.Matrix4().makeTranslation(trayAt(Math.floor(i / 3), 0) + TRAY.seats[i % 3]!, BELT.y + TRAY.thick, BELT.z);
      // A lid is on closed packs alone: those of the open ones wait on the last closed one.
      const own = i % TABLE.places, pod = PODS[Math.floor(i / TABLE.places)]!, a = placeAt(name === 'Lids' ? Math.max(own, TABLE.press) : own), low = name === 'Fillings' ? HOLD[kind].low : 0;
      return new T.Matrix4().compose(new T.Vector3(pod.x + TABLE.x + a.x, pod.floor + TABLE.top + low, pod.z + TABLE.z + a.z), new T.Quaternion().setFromAxisAngle(Y, a.turn), new T.Vector3(1, name === 'Fillings' ? HOLD[kind].high : 1, 1));
    });
  }
  const packs = copies((k) => openPack(k, recipe), 'Packs', all), fillings = copies((k) => filling(k, recipe, on), 'Fillings', all), lids = copies((k) => closing(k, recipe), 'Lids', all);
  const trays = copies((k) => tray(k, TRAY.width, TRAY.depth, TRAY.thick), 'Trays', BELT.trays), ready = copies((k) => finished(k, recipe), 'Tray packs', BELT.trays * 3);
  // Round, so that it lies as well in each run of its tube.
  const capsules = new Pieces(m, root, 'Capsule', level, (k) => { k.add('panel', tone.pearl, new T.SphereGeometry(0.135, 20, 14)); k.rod('paint', band, [0, -0.03, 0], [0, 0.03, 0], 0.142, 0.142, 20); });
  const fans = level > 1 ? PODS.map((p, i) => { const o = make('Fan ' + (i + 1), 'fan', fan); o.position.set(p.x, p.floor + POD.roof + 0.75, p.z); return o; }) : [];
  const core = level > 1 ? make('Core sample', 'core sample', (k) => sample(k, on)) : undefined;
  if (core) { core.position.set(CORE.x, CORE.sample, CORE.z); core.rotation.set(Math.PI / 4, 0.615, 0); }
  // Three lights of the crown, round the sample.
  const lights = level > 2 ? new Pieces(m, root, 'Crown light', 3, (k) => k.add('gauge', shine(tone.amber, 0.3 + 3.2 * on), new T.IcosahedronGeometry(0.17, 1))) : undefined;
  const bubbles = new Streaks(level * EACH, clear, [0.03, 0.03, 0.02]), grains = new Streaks(level * 14, dust, [0.016, 0.016, 0.016]);
  root.add(bubbles.mesh, grains.mesh);
  const still = new T.Quaternion();
  let clock = 3, now = 0, first = true;
  /** `dt` in seconds of the room, `pace` from 0 to 1. `direct`: that pace at once. */
  return function pose(dt: number, pace: number, direct = false) {
    now = first || direct ? pace : glide(now, pace, dt);
    first = false;
    clock += dt * now * TEMPO;
    const loud = Math.sqrt(now);
    for (const { id, n, Y0, x, z, F, t, tz, cx, cz, cup, dose, liquor, rotors, table, head, press } of each) {
      const own = clock + n * BEHIND, b = batchAt(own), top = Y0 + HEAD, a = turnAt(own), y = Y0 + DOSER.low + (HEAD - DOSER.low) * b.cup;
      cup.position.y = y;
      dose.scale.y = 0.13 * Math.max(0.01, b.dose);
      if (kind === 1) { const h = surface(b.level), r = Math.sqrt((GLOBE.radius - 0.07) ** 2 - h * h); liquor.position.y = F + GLOBE.y + h; liquor.scale.set(r, 1, r); } else liquor.scale.y = TALL * b.level;
      rotors.forEach((o, j) => { o.rotation.y = -own * (kind === 0 ? 0.9 : kind === 1 ? 2.2 : 1.6) + j; });
      table.rotation.y = a;
      head.position.y = Y0 + NOZZLE.up + (NOZZLE.down - NOZZLE.up) * b.head;
      press.position.y = Y0 + TABLE.top + up + 0.006 + 0.42 * (1 - b.press);
      for (let i = 0; i < TABLE.places; i++) {
        const { at, charge, sealed } = packAt(i, own), c = placeAt(at), q = n * TABLE.places + i;
        set(packs, q, t + c.x, Y0 + TABLE.top, tz + c.z, c.turn);
        set(fillings, q, t + c.x, Y0 + TABLE.top + HOLD[kind].low, tz + c.z, c.turn, charge > 0 ? 1 : 0, HOLD[kind].high * charge);
        set(lids, q, t + c.x, Y0 + TABLE.top, tz + c.z, c.turn, sealed ? 1 : 0);
      }
      const mast = [cx, y, cz] as const, middle = [t, Y0 + TABLE.top, tz] as const, glass = [x, F + 1.05, z + REACTOR.radius] as const;
      heard.motor('cup' + id, 'cable', mast, heard.speed('cup' + id, y), 0.9, 0.24);
      heard.motor('table' + id, 'slide', middle, heard.speed('table' + id, a), 0.35, 0.2);
      if (heard.passes('tip' + id, b.cup, 0.99)) heard.strike('case', [cx, top, cz], 0.3);
      if (heard.passes('down' + id, b.head, 0.98)) heard.strike('coupling', middle, 0.4);
      if (heard.passes('lift' + id, 1 - b.head, 0.02)) heard.strike('release', middle, 0.3);
      if (heard.passes('seal' + id, Number(b.capped), 1)) heard.strike('seal', middle, 0.5);
      if (now > 0) {
        heard.voice({ id: 'stir' + id, clip: 'room/stir', at: glass, power: 0.34 * loud });
        if (b.weighs) heard.voice({ id: 'dose' + id, clip: 'dose', at: mast, power: 0.26 * loud });
        if (b.fill > 0 && b.fill < 1) heard.voice({ id: 'fill' + id, clip: 'room/fill', at: middle, power: 0.28 * loud });
      }
    }
    if (level > 1 && now > 0) heard.voice({ id: 'extractors', clip: 'vent', at: [PODS[0].x, PODS[0].floor + POD.roof + 0.7, PODS[0].z], power: 0.2 * loud });
    for (let i = 0; i < BELT.trays; i++) {
      const x = trayAt(i, clock);
      set(trays, i, x, BELT.y, BELT.z);
      TRAY.seats.forEach((dx, j) => set(ready, i * 3 + j, x + dx, BELT.y + TRAY.thick, BELT.z));
    }
    // The step goes back to zero with each lap: that is no motion.
    heard.motor('belt', 'belt', [BELT.console.x, BELT.y, BELT.z], Math.max(0, heard.speed('belt', batchAt(clock).step)), 0.4, 0.3);
    for (const g of [packs, fillings, lids, trays, ready]) for (const o of g.children) (o as T.InstancedMesh).instanceMatrix.needsUpdate = true;
    capsules.set((i, p) => { const at = capsuleAt(i, clock); p.set(...(at ?? tubeOf(i)[0]!)); return at !== null; });
    fans.forEach((o, i) => { o.rotation.y = clock * 2.2 + i; });
    if (core) core.position.y = CORE.sample + CORE.rise * hoverAt(clock);
    lights?.set((i, p) => { const a = (clock / 4 + i / 3) * Math.PI * 2; p.set(CORE.x + Math.sin(a) * 2.16, CORE.sample + 2.01, CORE.z + Math.cos(a) * 2.16); return true; });
    bubbles.set((i, p, q) => {
      q.copy(still);
      const { n, x, z, F } = each[Math.floor(i / EACH)]!, u = (chance(i, 1) + clock * (0.12 + 0.1 * chance(i, 2))) % 1, a = 0.35 + 2.44 * chance(i, 3), live = now > 0 && chance(i, 6) < 0.35 + 0.65 * now ? 0.5 + 0.8 * chance(i, 4) : 0;
      // Between the wall of the liquor and the glass, on the side that is seen.
      if (kind === 1) { const h = -0.8 + (0.8 + LOW) * u, r = Math.sqrt((GLOBE.radius - 0.03) ** 2 - h * h); p.set(x + Math.cos(a) * r, F + GLOBE.y + h, z + Math.sin(a) * r); return live; }
      const r = kind === 0 ? REACTOR.radius - 0.03 : SLIM.radius - 0.015, dx = kind === 2 ? SLIM.at[i % 3]! : 0;
      p.set(x + dx + Math.cos(a) * r, F + 0.15 + u * (TALL * batchAt(clock + n * BEHIND).level - 0.1), z + Math.sin(a) * r);
      return live;
    });
    grains.set((i, p, q) => {
      q.copy(still);
      const n = Math.floor(i / 14), { Y0, cx, cz } = each[n]!, { weighs } = batchAt(clock + n * BEHIND), u = (chance(i, 1) + clock * 1.6) % 1;
      p.set(cx - 0.2 + 0.18 * u + 0.02 * (chance(i, 2) - 0.5), Y0 + 1.53 - 0.3 * u * u - 0.02 * u, cz + 0.03 * (chance(i, 3) - 0.5));
      return now > 0 && weighs ? 0.7 + 0.5 * chance(i, 4) : 0;
    });
  };
}
/** Metres of liquor in a full straight glass. */
const TALL = 1.72;
/** Where the liquor of the sphere stands, from its middle: the lowest, then at each moment. */
const LOW = 0.26, surface = (level: number) => 0.42 - 0.8 * (1 - level);
