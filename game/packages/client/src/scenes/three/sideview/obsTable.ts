/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.214 | docs/DESIGN_SYSTEM_APP.md §14.225 | docs/ANIMATION.md §18 */
import * as T from 'three';
import { exchangeFrame } from '../../../combat/encounter';
import { OVERHEAD, type Echo, type Garrison, type ObsFacts } from '../../../interior/obs';
import type { Plates } from './frame';
import type { Kit, V3 } from './kit';
import { onTable, postAt, RAIL, shipAt, SWEEP, TABLE } from './obsPlan';
import { shine, tone } from './workshopLooks';

/** Light of each kind of mark. Its shape says the same without colour. */
export const INK = { hostile: 0xff4638, guided: 0x7affbb, own: 0x8fdcff, known: 0xd8d2c0, grid: 0x3f8f92, reach: 0x7affbb, post: 0xffc268, sweep: 0x6fe8d0 } as const;

/** The table itself: a dark glass in a brass rim, on its drum, and a narrow desk at each side. */
export function table(k: Kit, on: number) {
  const { x, y, z, radius: r, lean } = TABLE, n = [0, Math.cos(lean), Math.sin(lean)] as const, at = (d: number): V3 => [x, y + n[1] * d, z + n[2] * d];
  k.part('table', () => {
    k.rod('machine', tone.carbon, [x, 0, z - 0.1], [x, 0.16, z - 0.1], 0.82, 0.76, 40); k.rod('panel', tone.pearl, [x, 0.16, z - 0.1], [x, y - 0.42, z - 0.1], 0.5, 0.56, 32);
    k.rod('machine', tone.carbon, at(-0.3), at(-0.08), 0.7, r - 0.05, 56); k.rod('steel', tone.brass, at(-0.08), at(-0.012), r, r, 64); k.rod('shade', 0x0a1418, at(-0.012), at(-0.004), r - 0.07, r - 0.07, 64);
  });
  for (const s of [-1, 1]) k.part('table desk', () => {
    const at = x + s * RAIL.dx, { width: w, deep: d, top } = RAIL;
    k.box('machine', 0x46525c, [at, (top - 0.06) / 2, z + 0.1], [w - 0.06, top - 0.06, d - 0.16], { bevel: 0.04 }); k.box('paint', tone.carbon, [at, top - 0.03, z + 0.1], [w, 0.06, d], { bevel: 0.015 });
    for (const q of [-0.38, 0.38]) k.box('gauge', shine(tone.ice, 0.15 + 1.4 * on), [at, top + 0.004, z + 0.1 + q], [w * 0.5, 0.006, 0.12], { bevel: 0 });
  });
}
/** Numbers of the garrisons on the glass, as the colony gives them. */
export function numbers(plates: Plates, posts: readonly Garrison[]) {
  posts.forEach(({ code }, i) => { const [u, v] = postAt(i, posts.length), [x, y, z] = onTable(u, v, 0.17); plates.put(code, [x, y, z], 0.1, { ink: '#ffd9a0' }); });
}

/** Draws with light over the glass: bars and small hulls, all of them copies of two shapes. */
class Light {
  private readonly bars: T.InstancedMesh; private readonly hulls: T.InstancedMesh;
  private n = 0; private h = 0;
  private readonly m = new T.Matrix4(); private readonly q = new T.Quaternion(); private readonly a = new T.Vector3(); private readonly b = new T.Vector3(); private readonly s = new T.Vector3(); private readonly c = new T.Color();
  private readonly up = new T.Vector3(0, 1, 0);
  readonly lean = new T.Quaternion().setFromEuler(new T.Euler(TABLE.lean, 0, 0));
  constructor(root: T.Group, bars: number, hulls: number) {
    const ink = () => new T.MeshBasicMaterial({ toneMapped: false, transparent: true, blending: T.AdditiveBlending, depthWrite: false });
    this.bars = new T.InstancedMesh(new T.BoxGeometry(1, 1, 1), ink(), bars); this.hulls = new T.InstancedMesh(new T.ConeGeometry(0.5, 1, 4), new T.MeshBasicMaterial({ toneMapped: false }), hulls);
    for (const [o, name] of [[this.bars, 'Table light'], [this.hulls, 'Table ships']] as const) { o.name = name; o.frustumCulled = false; o.count = 0; o.setColorAt(0, this.c); root.add(o); }
  }
  begin() { this.n = this.h = 0; }
  line(from: V3, to: V3, width: number, color: number, power = 1) {
    if (this.n >= this.bars.instanceMatrix.count) return;
    this.a.set(...from); this.b.set(...to).sub(this.a);
    const long = this.b.length();
    if (long < 1e-5) return;
    this.q.setFromUnitVectors(this.up, this.b.divideScalar(long)); this.a.addScaledVector(this.b, long / 2);
    this.bars.setMatrixAt(this.n, this.m.compose(this.a, this.q, this.s.set(width, long, width)));
    this.bars.setColorAt(this.n++, this.c.setHex(color).multiplyScalar(power));
  }
  /** A line on the glass, between two points in shares of its edge. */
  flat(u0: number, v0: number, u1: number, v1: number, width: number, color: number, power = 1, up = 0.008) { this.line(onTable(u0, v0, up), onTable(u1, v1, up), width, color, power); }
  ring(r: number, width: number, color: number, power: number, sides = 48, gaps = false) {
    for (let i = 0; i < sides; i++) { if (gaps && i % 2) continue; const a = (i / sides) * Math.PI * 2, b = ((i + 1) / sides) * Math.PI * 2; this.flat(Math.sin(a) * r, -Math.cos(a) * r, Math.sin(b) * r, -Math.cos(b) * r, width, color, power); }
  }
  hull(at: V3, size: V3, color: number, power: number, turn = 0) {
    if (this.h >= this.hulls.instanceMatrix.count) return;
    this.q.setFromAxisAngle(this.up, turn).premultiply(this.lean);
    this.hulls.setMatrixAt(this.h, this.m.compose(this.a.set(...at), this.q, this.s.set(...size)));
    this.hulls.setColorAt(this.h++, this.c.setHex(color).multiplyScalar(power));
  }
  end() {
    this.bars.count = this.n; this.hulls.count = this.h;
    for (const o of [this.bars, this.hulls]) { o.instanceMatrix.needsUpdate = true; if (o.instanceColor) o.instanceColor.needsUpdate = true; }
  }
}

/** Where each ship stands on the glass. Those over the world take their places on the small ring in turn, the target first. */
export function places({ echoes, range, target }: Pick<ObsFacts, 'echoes' | 'range' | 'target'>): (Echo & { u: number; v: number })[] {
  let rank = 0;
  const above = (e: Echo) => Math.hypot(e.dx, e.dy) < OVERHEAD, order = [...echoes].sort((a, b) => Number(b.id === target?.id) - Number(a.id === target?.id)), ranks = new Map(order.filter(above).map((e) => [e.id, rank++]));
  return echoes.map((e) => { const [u, v] = shipAt(above(e) ? { dx: 0, dy: 0 } : e, range, ranks.get(e.id) ?? 0); return { ...e, u, v }; });
}
const HULL: Record<Echo['category'], V3> = { combat: [0.12, 0.2, 0.12], cargo: [0.17, 0.1, 0.17], civil: [0.13, 0.13, 0.13], probe: [0.06, 0.09, 0.06], personal: [0.08, 0.1, 0.08] };
const SIZE: Record<string, number> = { s: 0.85, m: 1, l: 1.2 };
/** Height of a hull over the glass, in metres. */
const HIGH = 0.2;

/** The picture over the glass. It is drawn again from the facts at each moment: nothing on it can be stale. */
export function tablePicture(root: T.Group) {
  const light = new Light(root, 900, 24), seen = { shot: undefined as string | null | undefined, since: 0, reach: undefined as number | undefined };
  /** `lit`: somebody serves. `direct`: no movement, so an exchange is not played. */
  return (f: ObsFacts, lit: boolean, clock: number, dt: number, direct = false) => {
    light.begin();
    const shot = f.fight?.shot ?? null, id = shot?.id ?? null;
    // The exchange that was there when the room opened is over.
    if (seen.shot === undefined || direct) { seen.shot = id; seen.since = Infinity; }
    else if (id !== seen.shot) { seen.shot = id; seen.since = id ? 0 : Infinity; } else seen.since += dt;
    if (!lit) { seen.reach = undefined; light.end(); return { muzzle: 0, blast: 0 }; }
    const goal = f.range > 0 ? Math.min(1, f.reach / f.range) : 0;
    seen.reach = seen.reach === undefined || direct ? goal : seen.reach + (goal - seen.reach) * (1 - Math.exp(-dt * 1.5));
    const ring = seen.reach, frame = exchangeFrame(seen.since), playing = !!shot && !frame.ended;
    // The edge is the reach of the level, the lit ring that of the crew on duty.
    light.ring(1, 0.008, INK.grid, 0.5, 48, ring < 0.995); light.ring(0.5, 0.005, INK.grid, 0.3);
    if (ring > 0.01) { light.ring(ring, 0.018, INK.reach, 0.95); light.ring(ring * 0.985, 0.006, INK.reach, 0.5); }
    for (let i = 0; i < 12; i++) { const a = (i * Math.PI) / 6, s = Math.sin(a), c = -Math.cos(a), r = i % 3 ? 0.96 : 0.9; light.flat(s * r, c * r, s, c, 0.007, INK.grid, 0.7); }
    // North is at the top.
    light.flat(-0.035, -0.86, 0, -0.94, 0.009, INK.known, 0.8); light.flat(0.035, -0.86, 0, -0.94, 0.009, INK.known, 0.8);
    const turn = (clock / SWEEP) * Math.PI * 2;
    for (let i = 0; i < 9; i++) { const a = turn - i * 0.045; light.flat(0, 0, Math.sin(a), -Math.cos(a), 0.009, INK.sweep, 0.55 * (1 - i / 9) ** 2, 0.005); }
    light.hull(onTable(0, 0, 0.05), [0.07, 0.07, 0.07], tone.ice, 1.1, 0.4);

    const posts = new Map(f.posts.map((p, i) => [p.id, { ...p, at: postAt(i, f.posts.length) }]));
    for (const { at: [u, v], size, powered } of posts.values()) {
      const big = size === 's' ? 0.028 : size === 'm' ? 0.036 : 0.046, w = 0.008;
      // A base on the ground: full with power, only its outline without.
      for (const s of [-1, 1]) { light.flat(u - big, v + s * big, u + big, v + s * big, w, INK.post, 0.9); light.flat(u + s * big, v - big, u + s * big, v + big, w, INK.post, 0.9); }
      if (powered) light.line(onTable(u, v, 0.004), onTable(u, v, 0.05), big * TABLE.edge * 1.3, INK.post, 0.8);
    }
    const ships = places(f), prey = ships.find((e) => e.id === f.target?.id);
    for (const e of ships) {
      const { u, v, mark, category, size } = e, ink = INK[mark], top = onTable(u, v, HIGH), k = SIZE[size ?? 'm'] ?? 1, [w, h, d] = HULL[category];
      light.line(onTable(u, v, 0.004), top, 0.01, ink, 0.6); light.flat(u - 0.02, v, u + 0.02, v, 0.008, ink, 0.8);
      light.hull(top, [w * k, h * k, d * k], ink, 1.05, category === 'combat' ? 0 : Math.PI / 4);
      if (mark === 'guided') light.flat(u, v, 0, 0, 0.012, ink, 0.6);
      if (mark !== 'hostile') continue;
      // The square bracket says hostile without its colour.
      const b = 0.115 + (e.id === prey?.id && playing ? 0.05 * frame.blast : 0);
      for (const s of [-1, 1]) for (const q of [-1, 1]) { light.flat(u + s * b, v + q * b, u + s * b * 0.45, v + q * b, 0.018, ink, 1, HIGH); light.flat(u + s * b, v + q * b, u + s * b, v + q * b * 0.45, 0.018, ink, 1, HIGH); }
    }
    if (f.fight && prey) for (const unit of f.fight.ready) {
      const p = posts.get(unit);
      if (!p) continue;
      const from = onTable(...p.at, 0.05), to = onTable(prey.u, prey.v, HIGH), fires = playing && shot!.from.includes(unit);
      light.line(from, to, fires ? 0.02 : 0.012, INK.post, fires ? 0.9 : 0.5);
      if (fires && frame.flight) { const at = (t: number): V3 => [0, 1, 2].map((i) => from[i]! + (to[i]! - from[i]!) * t) as unknown as V3; light.line(at(Math.max(0, frame.progress - 0.22)), at(frame.progress), 0.03, 0xffffff, 1); }
    }
    light.end();
    return { muzzle: playing ? frame.muzzle : 0, blast: playing ? frame.blast : 0 };
  };
}
