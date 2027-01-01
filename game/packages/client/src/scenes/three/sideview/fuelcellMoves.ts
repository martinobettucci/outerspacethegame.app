/** @spec docs/BACKLOG.md#O1-122 | docs/DAT.md §14.239 | docs/DESIGN_SYSTEM_APP.md §§14.210, 14.237 | docs/ANIMATION.md §42 */
/** @spec docs/BACKLOG.md#O1-59 | docs/BACKLOG.md#O1-90 | docs/AUDIO_PLAN.md §17 | docs/ASSET_PIPELINE.md §10.20 | docs/MANUAL_PLAN.md §10.94 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.202 | docs/DESIGN_SYSTEM_APP.md §14.210 | docs/ANIMATION.md §18 | docs/AUDIO_PLAN.md §13 */
import * as T from 'three';
import type { Crystal } from '../../../interior/refinery';
import type { Chorus } from './chorus';
import { bedded, carrier, GAUGE, lightOf, slice, tone, wafer } from './fuelcellLooks';
import { MAIN, turretPlate } from './fuelcellLines';
import {
  BANK, bankAt, BANKS, BARS, batchAt, BELL, BENCH, BENCH_DX, CAP, COIL, CONTACT, CORES, endOf, FANS, FEED, FIRST, LANE, LAP, OIL, PLATES, plateFoot, PRESS, SAW, seatAt, seats, STACK_FOOT, STACK_TOP, stackAt, STACKS, swell, tall, TEMPO, TIP, tipsAt, TONGUE, TRANSFORMERS, TURRET, UNIT,
} from './fuelcellPlan';
import { Kit, type V3 } from './kit';
import { hue, shadeless } from './machines';
import type { Matter } from './matter';
import { cap, casing, CHARGE, shine } from './refineryLooks';
import { CELL, toolAt } from './refineryPlan';
import { glide } from './standby';
import { chance, Streaks } from './water';

/** Pieces that all move, in one draw for each matter. They begin and end inside something closed. */
class Pieces {
  private readonly meshes: T.InstancedMesh[];
  private readonly m = new T.Matrix4(); private readonly q = new T.Quaternion(); private readonly p = new T.Vector3(); private readonly s = new T.Vector3();
  constructor(m: Matter, root: T.Group, name: string, readonly count: number, draw: (k: Kit) => void) {
    const k = new Kit();
    k.part(name.toLowerCase(), () => draw(k));
    this.meshes = k.geometries().map(([stuff, g], i) => {
      const o = new T.InstancedMesh(g, m.of(stuff), count);
      o.name = name; o.receiveShadow = true; o.frustumCulled = false;
      if (!i && Kit.witness) o.userData.each = k.volumes;
      root.add(o);
      return o;
    });
  }
  /** `place` puts each one and may stretch it. False leaves it out. */
  set(place: (i: number, p: T.Vector3, q: T.Quaternion, s: T.Vector3) => boolean) {
    for (let i = 0; i < this.count; i++) {
      if (!place(i, this.p, this.q.identity(), this.s.set(1, 1, 1))) this.s.setScalar(0);
      this.m.compose(this.p, this.q, this.s);
      for (const o of this.meshes) o.setMatrixAt(i, this.m);
    }
    for (const o of this.meshes) o.instanceMatrix.needsUpdate = true;
  }
}
/** A place that holds nothing. */
const none = (p: T.Vector3) => { p.set(0, -5, 0); return false; };
const UP = new T.Vector3(0, 1, 0), LEAN = new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 0, 1), -BANK.lean);
/** Lower face of the two heads over a finished cell: at rest, and at work. */
const CELL_TOP = TURRET.top + CELL.height + CELL.cap, HEAD = { up: CELL_TOP + 0.46, down: CELL_TOP + 0.006 } as const;

/** Everything that moves: the line on one clock, the bench on its own. */
export function moving(m: Matter, root: T.Group, heard: Chorus, level: number, kind: Crystal, cells: number, item: string | null, on: number) {
  const make = (name: string, draw: (k: Kit) => void) => { const k = new Kit(); k.part(name.toLowerCase(), () => draw(k)); const o = shadeless(m.mesh(k, name)); root.add(o); return o; };
  const { deep, clear } = lightOf(kind), { z, y } = LANE, rows = seats(cells);
  const crystal = new Pieces(m, root, 'Bedded crystal', 1, (k) => bedded(k, kind));
  const blade = make('Saw blade', (k) => {
    const r = SAW.blade.radius;
    k.rod('steel', 0xc6ccce, [0, 0, -0.008], [0, 0, 0.008], r - 0.05, r - 0.05, 48); k.rod('machine', hue.dark, [0, 0, 0.008], [0, 0, 0.013], 0.14, 0.14, 24);
    for (let i = 0; i < 30; i++) { const a = (i * Math.PI) / 15; k.box('steel', 0x8d969a, [Math.cos(a) * (r - 0.045), Math.sin(a) * (r - 0.045), 0], [0.05, 0.07, 0.02], { rot: [0, 0, a + 0.35], bevel: 0 }); }
    for (let i = 0; i < 3; i++) { const a = (i * Math.PI * 2) / 3; k.box('paint', tone.ochre, [Math.cos(a) * 0.34, Math.sin(a) * 0.34, 0.009], [0.26, 0.05, 0.006], { rot: [0, 0, a], bevel: 0 }); }
  });
  blade.position.set(SAW.blade.x, SAW.axis, SAW.blade.z);
  const ram = make('Press ram', (k) => {
    k.rod('steel', 0xb9c1c4, [0, 0, 0], [0, 0.1, 0], 0.37, 0.37, 32); k.rod('paint', tone.ochre, [0, 0.1, 0], [0, 0.17, 0], 0.27, 0.2, 28); k.rod('steel', 0xd3d8d9, [0, 0.17, 0], [0, 2.29, 0], 0.058, 0.058, 18);
  });
  const tongues = [0, 1].map((i) => make(i ? 'Right tongue' : 'Left tongue', (k) => { k.box('steel', 0xb7bfc2, [0, FEED.thick / 2, 0], [FEED.tongue, FEED.thick, 0.44], { bevel: 0 }); k.box('paint', tone.ochre, [0, FEED.thick / 2, 0.223], [FEED.tongue - 0.06, FEED.thick, 0.006], { bevel: 0 }); }));
  // Slices and silicon: the ones on their way to the press, then three of each on every finished stack.
  const each = PLATES / 2, stacks = STACKS - 1, slices = new Pieces(m, root, 'Slices', each * (1 + stacks), (k) => slice(k, kind)), wafers = new Pieces(m, root, 'Silicon plates', each * (1 + stacks), wafer);
  const carriers = new Pieces(m, root, 'Carriers', STACKS, carrier);
  const gauges = new Pieces(m, root, 'Charge gauges', STACKS, (k) => k.box('gauge', shine(clear, 0.3 + 1.7 * on), [0.5, 0, 0], [1, 0.036, 0.006], { bevel: 0 }));
  const contacts = new Pieces(m, root, 'Contacts', BANKS.length, (k) => {
    k.rod('panel', tone.frost, [0, 0, 0], [0, 0.07, 0], 0.13, 0.13, 22); k.rod('paint', tone.ochre, [0, 0.07, 0], [0, 0.32, 0], 0.3, 0.1, 30); k.rod('steel', 0xd3d8d9, [0, 0.32, 0], [0, 1.95, 0], 0.052, 0.052, 16);
  });
  // One shoe at the stack and one matching moving contact on the slant, above the plug.
  const plugs = new Pieces(m, root, 'Upper contacts', BANKS.length, (k) => {
    k.rod('paint', tone.ochre, [0, -CAP.half, 0], [0, CAP.half, 0], CAP.radius, 0.022 * UNIT, 24);
    k.rod('steel', tone.frost, [0, CAP.half, 0], [0, CAP.stem, 0], CAP.shaft, CAP.shaft, 16);
  });
  const lights = new Pieces(m, root, 'Bank light', BANKS.length * CORES.length, (k) => {
    k.rod('gauge', shine(deep, 2 * on), [0, -1.35, 0], [0, 1.35, 0], 0.029 * UNIT, 0.029 * UNIT, 24);
    // Bring the hotter tip through the front face of the body.
    k.rod('gauge', shine(clear, 4 * on), [0, -1.3725, 0.64], [0, 1.3725, 0.64], 0.012 * UNIT, 0.012 * UNIT, 16);
  });
  const leads = new Pieces(m, root, 'Charge leads', BANKS.length, (k) => {
    for (const d of [-1, 1]) k.box('gauge', shine(clear, 3 * on), [d * 0.55, 0.5, 0], [0.09, 1, 0.05], { bevel: 0 });
  });
  const plate = make('Turret plate', turretPlate);
  plate.position.set(TURRET.x, 0, TURRET.z);
  const cases = new Pieces(m, root, 'Turret cells', TURRET.places * cells, (k) => { casing(k); k.box('gauge', shine(clear, 0.25 + 1.5 * on), [0, CHARGE.low + CHARGE.high / 2, CHARGE.out], [0.085, CHARGE.high, 0.006], { bevel: 0 }); });
  const caps = new Pieces(m, root, 'Turret caps', TURRET.places * cells, cap);
  const bells = new Pieces(m, root, 'Bells', 2, (k) => {
    const { radius: r, high: h } = BELL, side = (pts: [number, number][]) => new T.LatheGeometry(pts.map(([a, b]) => new T.Vector2(a, b)), 40);
    k.add('panel', tone.pearl, side([[r - 0.03, 0.02], [r - 0.03, h - 0.05], [0.001, h - 0.03]])); k.add('panel', tone.pearl, side([[r, 0.02], [r, h - 0.08], [r - 0.1, h], [0.001, h]])); k.add('steel', tone.brass, side([[r - 0.032, 0], [r + 0.012, 0], [r + 0.012, 0.07], [r, 0.075]]));
    k.rod('paint', tone.ochre, [0, h, 0], [0, h + 0.1, 0], 0.16, 0.09, 22); k.rod('steel', 0xd3d8d9, [0, h + 0.1, 0], [0, h + 1.3, 0], 0.056, 0.056, 16);
  });
  // Cap head and test head ride together on the mast.
  const heads = make('Turret heads', (k) => {
    k.add('machine', tone.slate, new T.LatheGeometry([[0.215, 0.5], [0.34, 0.5], [0.34, 0.8], [0.215, 0.8], [0.215, 0.5]].map(([a, b]) => new T.Vector2(a, b)), 34));
    for (const [i, a] of [(Math.PI * 2) / 3, Math.PI / 3].entries()) {
      const c = Math.cos(a), s = Math.sin(a), test = i === 1;
      k.box('machine', test ? tone.mint : tone.ochre, [c * 0.76, 0.65, s * 0.76], [0.9, 0.16, 0.2], { rot: [0, -a, 0] });
      k.at([c * TURRET.seat, 0, s * TURRET.seat], Math.PI / 2 - a, (h) => {
        h.box('machine', tone.carbon, [0, 0.26, 0], [cells > 2 ? 0.52 : 0.56, 0.1, cells > 2 ? 0.52 : 0.26], { bevel: 0.02 }); h.rod('steel', 0xb9c1c4, [0, 0.31, 0], [0, 0.6, 0], 0.07, 0.07, 16);
        for (const [x, w] of rows) if (test) { h.rod('steel', 0xc9b27a, [x, 0, w], [x, 0.14, w], 0.03, 0.03, 10); h.rod('gauge', shine(0x7affbb, 0.2 + 1.3 * on), [x, 0.14, w], [x, 0.21, w], 0.06, 0.06, 14); } else h.rod('steel', 0xc2c8c8, [x, 0, w], [x, 0.21, w], 0.1, 0.075, 18);
      });
    }
  });
  heads.position.set(TURRET.x, HEAD.up, TURRET.z);
  const fans = new Pieces(m, root, 'Roof fans', FANS.length, (k) => { k.rod('machine', tone.carbon, [0, 0, -0.1], [0, 0, 0.05], 0.2, 0.13, 20); for (let i = 0; i < 5; i++) { const a = (i * Math.PI * 2) / 5; k.box('steel', i ? tone.frost : tone.ochre, [Math.cos(a) * 0.55, Math.sin(a) * 0.55, 0], [0.76, 0.3, 0.02], { rot: [0.35, 0, a], bevel: 0 }); } });
  const isolator = level > 1 ? make('Isolator', (k) => {
    const long = 0.066 * UNIT, [a, b] = BARS.z, mid = (a + b) / 2;
    for (const q of BARS.z) { k.box('steel', tone.frost, [-0.87, 0, q - mid], [long, 0.18, 0.3]); k.box('paint', tone.terra, [-1.5, 0.12, q - mid], [0.42, 0.06, 0.3]); k.rod('steel', 0xc2c8c8, [0, 0, q - mid - 0.055], [0, 0, q - mid + 0.055], 0.075, 0.075, 16); }
    k.rod('tiles', tone.terra, [-0.8, 0, b - mid + 0.03], [-0.8, 0, a - mid - 0.03], 0.06, 0.06, 16);
  }) : undefined;
  isolator?.position.set(BARS.gap[1], BARS.hinge, (BARS.z[0] + BARS.z[1]) / 2);
  const rings = level > 2 ? new Pieces(m, root, 'Coil light', COIL.rings - COIL.dark, (k) => k.rod('gauge', shine(deep, 3 * on), [0, -0.33, 0], [0, 0.33, 0], 1.26, 1.26, 24)) : undefined;
  const tips = level > 2 ? new Pieces(m, root, 'Tip glow', tipsAt.length, (k) => k.rod('gauge', shine(0xd1ffff, 5 * on), [0, 0, 0], [0, 0.78, 0], 0.33, 0.09, 12)) : undefined;
  const { z: bz, depth } = BENCH, bench = endOf(level) + BENCH_DX, tool = item ? make('Bench tool', (k) => {
    k.box('paint', tone.ochre, [0, 0.42, -0.12], [0.24, 0.3, 0.12]); k.box('paint', tone.ochre, [0, 0.42, 0], [0.13, 0.12, 0.14]);
    k.rod('steel', 0xb9c1c4, [0, 0.12, 0.06], [0, 0.48, 0.06], 0.04, 0.05, 14); k.rod('steel', 0xc9b27a, [0, 0, 0.06], [0, 0.12, 0.06], 0.012, 0.035, 12);
  }) : undefined;
  const gleam = item ? new Streaks(26, 0xffd9a0, [0.012, 0.012, 0.012]) : undefined, { glass } = MAIN, flow = new Streaks(48, 0x9fe6ff, [0.16, 0.03, 0.01]);
  root.add(flow.mesh);
  if (gleam) root.add(gleam.mesh);

  let clock = FIRST, own = 0, cut = 0, now = 0, first = true;
  /** `dt` in seconds of the room, `pace` from 0 to 1. `direct`: that pace at once. */
  return function pose(dt: number, pace: number, direct = false, making = false) {
    now = first || direct ? pace : glide(now, pace, dt);
    first = false;
    const beat = dt * now * TEMPO;
    clock += beat;
    const b = batchAt(clock), stacks = Array.from({ length: STACKS }, (_, i) => stackAt(i, clock, b));
    cut += beat * b.cuts * 11;
    crystal.set((_, p, __, s) => { p.set(b.crystal, SAW.axis, z); s.setScalar(b.size); return b.size > 0.01; });
    blade.rotation.z = -cut;
    ram.position.set(PRESS.x, PRESS.up + (STACK_TOP + 0.004 - PRESS.up) * b.ram, z);
    tongues.forEach((o, i) => { const home = i ? FEED.right : FEED.left; o.position.set(home + TONGUE[i]! + (PRESS.x - home) * b.tongues[i]!, FEED.y, z); });
    const plates = (side: 0 | 1) => (i: number, p: T.Vector3) => {
      const n = 2 * (i % each) + side, k = Math.floor(i / each);
      if (k > 0) { p.set(stacks[k]!.x, STACK_FOOT + plateFoot(n), z); return true; }
      const { out, x, fall } = b.plates[n]!, high = FEED.y + FEED.thick + 0.002;
      if (!out) return none(p);
      p.set(x, high + (STACK_FOOT + plateFoot(n) - high) * fall, z);
      return true;
    };
    slices.set(plates(0)); wafers.set(plates(1));
    carriers.set((i, p) => { p.set(stacks[i]!.x, y, z); return true; });
    gauges.set((i, p, _, s) => { const { x, given } = stacks[i]!; p.set(x - GAUGE.long / 2, y + GAUGE.y, z + GAUGE.out); s.set(GAUGE.long * given, 1, 1); return given > 0.01; });
    contacts.set((i, p) => { p.set(BANKS[i]!, CONTACT.up + (CONTACT.down - CONTACT.up) * b.banks[i]!.contact, z); return true; });
    plugs.set((i, p, q) => {
      const at = bankAt(CAP.at - CAP.travel * b.banks[i]!.contact);
      p.set(BANKS[i]! + at.x, at.y, at.z); q.copy(LEAN);
      return true;
    });
    const power = Math.min(1, now * 12);
    lights.set((i, p, q, s) => {
      const bank = Math.floor(i / CORES.length), section = i % CORES.length;
      const at = bankAt(CORES[section]!), width = power * swell(b.banks[bank]!, section);
      p.set(BANKS[bank]! + at.x, at.y, at.z); q.copy(LEAN); s.set(width, 1, width);
      return now > 0;
    });
    leads.set((i, p, _, s) => {
      p.set(BANKS[i]!, 1.55, z - 0.26);
      s.set(1, 1.64 * power * b.banks[i]!.light, 1);
      return s.y > 0.01;
    });
    plate.rotation.y = (((Math.floor(clock / LAP) % TURRET.places) + b.step) * Math.PI * 2) / TURRET.places;
    const seat = (capped: boolean) => (i: number, p: T.Vector3, q: T.Quaternion) => {
      const at = seatAt(Math.floor(i / cells), clock), [x, w] = rows[i % cells]!;
      if (!(capped ? at.capped : at.here)) return none(p);
      q.setFromAxisAngle(UP, Math.PI / 2 - at.angle);
      p.set(x, TURRET.top, w).applyQuaternion(q);
      p.x += at.x; p.z += at.z;
      return true;
    };
    cases.set(seat(false)); caps.set(seat(true));
    const low = BELL.up + (BELL.down - BELL.up) * b.bell;
    bells.set((i, p) => { p.set(TURRET.x + (i ? 1 : -1) * TURRET.seat, low, z); return true; });
    heads.position.y = HEAD.up + (HEAD.down - HEAD.up) * b.head;
    fans.set((i, p, q) => {
      const f = FANS[i]!;
      p.set(f.x, f.y, f.z); q.setFromAxisAngle(UP, clock * Math.PI * 2 / (TEMPO * f.period)).multiply(FLAT);
      return true;
    });
    if (isolator) isolator.rotation.z = -1.1 * (1 - b.blade);
    rings?.set((i, p, _, s) => {
      p.set(COIL.x, COIL.low + (i + COIL.dark) * COIL.step + 0.021 * UNIT, COIL.z);
      s.setScalar(power * Math.min(1, Math.max(0, b.coil * rings.count - i)));
      return s.y > 0.01;
    });
    tips?.set((i, p, _, s) => {
      const t = tipsAt[i]!;
      p.set(t.x, t.y, t.z); s.setScalar(power * b.tips);
      return dt > 0 && !direct && s.y > 0.01;
    });
    flow.set((i, p) => { const u = (i / 48 + clock * 0.13 + 0.01 * chance(i, 1)) % 1; p.set(glass.from + 0.1 + u * (glass.to - glass.from - 0.2), glass.y + (chance(i, 2) - 0.5) * 0.07, glass.z + 0.05); return now > 0 ? 1 : 0; });

    // The step goes back to zero with each lap: that is no motion.
    const go = Math.max(0, heard.speed('lane', b.step)), P: V3 = [PRESS.x, STACK_TOP, z], T_: V3 = [TURRET.x, TURRET.top, z];
    heard.motor('saw', 'saw', [SAW.blade.x, SAW.axis, SAW.blade.z], heard.speed('saw', cut), 8, 0.34);
    heard.motor('lane', 'belt', [BANKS[0]!, y, z], go, 0.8, 0.32); heard.motor('turret', 'platform', T_, go, 0.8, 0.36);
    heard.motor('feeders', 'slide', [PRESS.x, FEED.y, z], heard.speed('feeders', b.tongues[0] - b.tongues[1]), 1.6, 0.26);
    heard.motor('fans', 'fan', [FANS[0]!.x, FANS[0]!.y, FANS[0]!.z], heard.speed('fans', clock), TEMPO, 0.32);
    b.plates.forEach(({ fall }, i) => {
      if (heard.passes('plate ' + i, fall, 1)) heard.strike('plate', [PRESS.x, STACK_FOOT + plateFoot(i), z], 0.45);
    });
    if (heard.passes('ram', b.ram, 0.98)) heard.strike('press', P, 0.75);
    BANKS.forEach((x, i) => {
      const { contact, light } = b.banks[i]!;
      if (heard.passes('contact ' + i, contact, 1)) heard.strike('contact', [x, CONTACT.down, z], 0.5);
      if (heard.passes('apart ' + i, 1 - contact, 0.1)) heard.strike('release', [x, CONTACT.down, z], 0.28);
      if (now > 0 && light > 0.02) heard.voice({ id: 'bank ' + i, clip: 'room/charge', at: [x, BANK.foot, BANK.z], power: 0.5 * light * Math.sqrt(now), rate: 0.9 + 0.2 * b.banks[i]!.given });
    });
    if (heard.passes('bells', b.bell, 1)) heard.strike('bell', [TURRET.x, BELL.down, z], 0.45);
    if (heard.passes('heads', b.head, 0.98)) heard.strike('coupling', T_, 0.4);
    if (now > 0) {
      heard.voice({ id: 'coolant', clip: 'pump', at: [glass.from, 0.5, glass.z], power: 0.3 * Math.sqrt(now) });
      if (isolator) heard.voice({ id: 'transformers', clip: 'transformer', at: [TRANSFORMERS[1]!, tall(0.153), OIL], power: 0.4 * Math.sqrt(now), rate: 0.8 });
    }
    if (tips && dt > 0 && !direct && now > 0 && heard.passes('coil', b.tips, 0.6)) heard.strike('coil', [COIL.x, TIP, COIL.z], 0.3);
    if (tool) {
      if (making) own += dt;
      const t = toolAt(own), x = bench + t.x;
      tool.position.set(x, t.y, bz);
      heard.motor('bench', 'room/finish', [x, t.y, bz], heard.speed('bench', t.x), 0.24, 0.3);
      gleam!.set((i, p, q) => {
        q.identity();
        const u = (chance(i, 1) + own * 2.4) % 1, a = chance(i, 2) * 6.28;
        p.set(x + Math.cos(a) * 0.17 * u, t.y - 0.02 + 0.1 * u - 0.12 * u * u, bz + 0.06 + Math.sin(a) * Math.min(0.14, depth) * u);
        return dt > 0 && !direct && making && t.down > 0.98 ? 1 - u : 0;
      });
    }
  };
}
const FLAT = new T.Quaternion().setFromAxisAngle(new T.Vector3(1, 0, 0), -Math.PI / 2);
