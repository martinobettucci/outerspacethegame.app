/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.243 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.115, 14.237, 14.246 | docs/ANIMATION.md §43 | docs/MANUAL_PLAN.md §10.220 | docs/AUDIO_PLAN.md §13 */
/** @verifies docs/BACKLOG.md#O1-59 | docs/DAT.md §14.243 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.115, 14.237, 14.246 | docs/ANIMATION.md §43 | docs/MANUAL_PLAN.md §10.220 | docs/AUDIO_PLAN.md §13 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.199 | docs/ANIMATION.md §18 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.187 | docs/ANIMATION.md §18 */
/** @spec docs/BACKLOG.md#O1-78 | docs/DAT.md §14.96 | docs/ANIMATION.md §18 | docs/DESIGN_SYSTEM_APP.md §14.115 */
import * as T from 'three';
import type { RoomPlan } from '../../../interior/roomPlan';
import { allowed } from './contacts';
import { Kit, type Volume } from './kit';
import { Matter } from './matter';
import { whole } from './pace';
import { boneAt, FLESH, Wardrobe } from './people';
import type { Builder, Scene, Stage } from './stage';
import { bodiesOf, depth, Grid, move, near, place, type Body, type Solid } from './volumes';

/** Plays a room without a picture and measures its real volumes. Only tests and scripts load
 * this file. The room is the one of the game: its builder, its clock, its people. */
const kept: { volumes: Volume[]; places: readonly T.Matrix4[] }[] = [];
class Shapes extends Matter {
  override map() { return new Promise<T.Texture>(() => undefined); }
  private keep(g: T.Group, kit: Kit, places: readonly T.Matrix4[]) { g.userData.volumes = kept.push({ volumes: kit.volumes, places }) - 1; return g; }
  override mesh(kit: Kit, name: string) { const g = new T.Group(); g.name = name; return this.keep(g, kit, [new T.Matrix4()]); }
  override copies(kit: Kit, name: string, places: readonly T.Matrix4[]) {
    const g = new T.Group();
    g.name = name;
    if (name !== 'Wheels') return this.keep(g, kit, places);
    // The wheels of a machine steer one by one: each keeps the place it is given.
    places.forEach((p, k) => {
      const one = this.mesh(kit, name);
      one.matrixAutoUpdate = false;
      one.matrix.copy(p);
      g.add(Object.assign(one, { instanceMatrix: {}, setMatrixAt: (i: number, to: T.Matrix4) => { if (i === k) one.matrix.copy(to); } }));
    });
    return g;
  }
}
/** A sheet that takes every line and draws none. */
const sheet = (): unknown => new Proxy({}, { get: (_, key) => (key === 'measureText' ? (s: string) => ({ width: s.length * 40 }) : key === 'getContext' ? () => sheet() : key === 'width' || key === 'height' ? 1 : () => undefined), set: () => true });
function withoutPicture<X>(make: () => X): X {
  const page = globalThis as { document?: unknown }, had = page.document;
  page.document = { createElement: sheet, createElementNS: sheet };
  Kit.witness = true;
  try { return make(); } finally { Kit.witness = false; page.document = had; }
}
export function stageOf(plan: RoomPlan): Stage {
  const matter = new Shapes();
  return { matter, wardrobe: new Wardrobe(matter), library: { finish() {} } as unknown as Stage['library'], climate: plan.climate, evening: false };
}
/** The whole room in one go, under a `root` of its own. */
export const openRoom = (build: Builder, plan: RoomPlan) => withoutPicture(() => { const root = new T.Group(); return { root, ...whole(build(stageOf(plan), plan, root)) }; });

interface Piece { solid: Solid; body: Body; from: T.Object3D }
interface Thing { id: number; name: string; person: boolean; root: T.Object3D; pieces: Piece[]; lo: Float64Array; hi: Float64Array }
export interface Finding { a: string; b: string; cm: number; seconds: number; times: number; at: [number, number, number]; kind: 'contact' | 'slide' | 'jump' | 'pop' | 'lean' }
/** `tell` hears every contact at the moment it is met, for whoever looks for its cause. */
export interface Watch { seconds: number; /** Seconds at normal frame rate after the coarse rehearsal. */ warmup?: number; dt?: number; /** Time played first to learn what moves: long enough for the rarest door of the room. */ rehearsal?: number; tell?: (what: string, seconds: number, cm: number, at: readonly number[]) => void; /** What the player does meanwhile: called before each measure. */ during?: (scene: Scene, seconds: number) => void }
const skipped = /^(Painted figures|Foreground|Yard|Field|Stars)$/;
/** Neighbours in one body: their bars share a joint. */
const joined = new Set(['pelvis|belly', 'belly|chest', 'chest|shoulders', 'shoulders|head', 'chest|pack', 'shoulders|pack', ...['L', 'R'].flatMap((s) => [`shoulders|upper arm ${s}`, `chest|upper arm ${s}`, `upper arm ${s}|forearm ${s}`, `forearm ${s}|hand ${s}`, `pelvis|thigh ${s}`, `thigh ${s}|shin ${s}`, `shin ${s}|foot ${s}`])]);

const skeleton = FLESH.map((f) => {
  const [, x, y, z] = boneAt(f.bone);
  return { part: f.part, bone: f.bone, body: { points: Float64Array.of(f.a[0] - x, f.a[1] - y, f.a[2] - z, f.b[0] - x, f.b[1] - y, f.b[2] - z), skin: f.r } };
});
const own = skeleton.flatMap((a, i) => skeleton.slice(i + 1).flatMap((b, k) => (joined.has(a.part + '|' + b.part) || joined.has(b.part + '|' + a.part) ? [] : [[i, i + 1 + k] as const])));
/** Where one body goes through itself at this moment, for a gesture tried without its room. */
export function ownContacts(mesh: T.SkinnedMesh): string[] {
  const at = skeleton.map((s) => { const p = place(s.body, s.part, 0); move(p, s.body, mesh.skeleton.bones[s.bone]!.matrixWorld.elements); return p; });
  return own.flatMap(([a, b]) => { const free = allowed('own/' + skeleton[a]!.part, 'own/' + skeleton[b]!.part), d = depth(at[a]!, at[b]!, free); return d > free ? [`${skeleton[a]!.part} and ${skeleton[b]!.part}, ${(d * 100).toFixed(1)} cm`] : []; });
}

const pelvis = skeleton.findIndex((s) => s.part === 'pelvis');
/** How far from their feet the hips of somebody who stands still may be, in metres. */
const LEAN = 0.24;

export function watchRoom(build: Builder, plan: RoomPlan, { seconds, dt = 0.1, warmup = 0, rehearsal = Math.min(150, seconds), tell, during }: Watch) {
  const scene = openRoom(build, plan), root = scene.root, all = () => true, found = new Map<string, Finding>();
  scene.tick(0, all);
  root.updateMatrixWorld(true);
  const things: Thing[] = [], still: Solid[] = [], loose: { g: T.Object3D; pieces: Piece[]; top: T.Object3D; seen: boolean }[] = [];
  const m = new T.Matrix4();
  const topOf = (o: T.Object3D) => { let t = o; while (t.parent && t.parent !== root) t = t.parent; return t; };
  let owners = 0;
  // Pieces drawn together, each with a place of its own: one stand-in for each, where the picture has it.
  // They begin and end inside something closed, so they may leave one end and come back at the other.
  const swarm: { of: T.InstancedMesh; i: number; one: T.Object3D }[] = [], one = new T.Vector3();
  const follow = () => { for (const s of swarm) { s.of.getMatrixAt(s.i, s.one.matrix); s.one.visible = one.setFromMatrixScale(s.one.matrix).x > 0.01; } root.updateMatrixWorld(true); };
  const people = new Map<T.Object3D, Thing>();
  root.traverse((o) => {
    if (o instanceof T.SkinnedMesh) {
      const id = owners++, home = o.parent!;
      const t: Thing = { id, name: 'person', person: true, root: home, lo: new Float64Array(3), hi: new Float64Array(3), pieces: skeleton.map((s) => ({ solid: place(s.body, 'person/' + s.part, id), body: s.body, from: o.skeleton.bones[s.bone]! })) };
      things.push(t); people.set(home, t);
    } else if (o.userData.volumes !== undefined && !skipped.test(o.name)) {
      const { volumes, places } = kept[o.userData.volumes as number]!, pieces: Piece[] = [];
      for (const v of volumes) for (const b of bodiesOf(v)) for (const p of places) {
        const e = p.elements, points = new Float64Array(b.points.length);
        for (let i = 0; i < points.length; i += 3) for (let a = 0; a < 3; a++) points[i + a] = e[a]! * b.points[i]! + e[a + 4]! * b.points[i + 1]! + e[a + 8]! * b.points[i + 2]! + e[a + 12]!;
        const body = { points, skin: b.skin, thin: b.thin };
        pieces.push({ solid: place(body, v.part || o.name, -1), body, from: o });
      }
      loose.push({ g: o, pieces, top: topOf(o), seen: true });
    } else if (o instanceof T.InstancedMesh && o.userData.each) {
      for (let i = 0; i < o.count; i++) {
        const g = new T.Object3D();
        g.name = o.name; g.matrixAutoUpdate = false; g.userData.swarm = true;
        swarm.push({ of: o, i, one: g });
        loose.push({ g, pieces: (o.userData.each as Volume[]).flatMap((v) => bodiesOf(v).map((body) => ({ solid: place(body, v.part || o.name, -1), body, from: g }))), top: g, seen: true });
      }
    } else if (o instanceof T.Mesh && !(o instanceof T.InstancedMesh) && !skipped.test(o.name) && !(o.material instanceof T.ShaderMaterial)) {
      const g = (o.geometry.index ? o.geometry.toNonIndexed() : o.geometry) as T.BufferGeometry, points = g.getAttribute('position').array as Float32Array, name = topOf(o).name || o.name;
      loose.push({ g: o, pieces: bodiesOf({ kind: 'skin', part: name, points }).map((body) => ({ solid: place(body, name, -1), body, from: o })), top: topOf(o), seen: true });
    }
  });

  if (swarm.length) root.add(...swarm.map((s) => s.one));
  follow();

  // A rehearsal tells what moves. The rest is put in a grid once. A machine with its driver is one
  // body, also in a room that opens with everything at rest.
  const shown = (o: T.Object3D) => { for (let p: T.Object3D | null = o; p; p = p.parent) if (!p.visible) return false; return true; };
  const first = loose.map(({ g }) => [...g.matrixWorld.elements, shown(g) ? 1 : 0]), driven = new Set([...people.keys()].map(topOf).filter((o) => !people.has(o))), moves = loose.map(({ top }) => driven.has(top));
  for (let t = 0; t < rehearsal; t += 0.5) {
    scene.tick(0.5, all); follow();
    loose.forEach(({ g }, i) => { if (!moves[i]) moves[i] = g.matrixWorld.elements.some((v, k) => Math.abs(v - first[i]![k]!) > 1e-5) || (shown(g) ? 1 : 0) !== first[i]![16]; });
  }
  for (let frame = 0; frame < Math.round(30 * warmup); frame++) scene.tick(1 / 30, all);
  if (warmup) follow();
  const riders = new Map<T.Object3D, Thing>();
  loose.forEach((l, i) => {
    if (!moves[i]) { if (shown(l.g)) for (const p of l.pieces) { p.solid.owner = -2 - i; move(p.solid, p.body, l.g.matrixWorld.elements); still.push(p.solid); } return; }
    // What somebody holds belongs to nobody: it may touch hands only.
    let t = riders.get(l.top);
    if (people.has(l.top) || !t) {
      const id = owners++;
      t = { id, name: l.top.name || l.g.name, person: false, root: l.top, pieces: [], lo: new Float64Array(3), hi: new Float64Array(3) };
      if (!people.has(l.top)) riders.set(l.top, t);
      things.push(t);
    }
    for (const p of l.pieces) { p.solid.owner = t.id; p.solid.name = `${people.has(l.top) ? 'held' : t.name}/${p.solid.name}`; t.pieces.push(p); }
  });
  const grid = new Grid(still);

  let clock = 0;
  const note = (kind: Finding['kind'], a: string, b: string, cm: number, s: { lo: Float64Array; hi: Float64Array }, group = a + '|' + b) => {
    const key = kind + '|' + group, was = found.get(key), at = [0, 1, 2].map((i) => +((s.lo[i]! + s.hi[i]!) / 2).toFixed(2)) as [number, number, number];
    tell?.(group, clock, cm, at);
    if (!was) found.set(key, { kind, a, b, cm, seconds: +clock.toFixed(1), times: 1, at });
    else { was.times++; if (cm > was.cm) Object.assign(was, { cm, seconds: +clock.toFixed(1), at }); }
  };
  const touch = (a: Solid, b: Solid) => {
    const free = allowed(a.name, b.name), d = depth(a, b, free);
    if (d > free) note('contact', a.name < b.name ? a.name : b.name, a.name < b.name ? b.name : a.name, +(d * 100).toFixed(1), a);
  };
  // What stands still: once.
  for (const s of still) if (!s.thin) grid.around(s, (o) => { if (o.thin ? s.name !== o.name : s.name < o.name) touch(s, o); });

  const before = new Map<Solid, Float64Array>(), sole = new Map<Solid, number[]>(), was = new Map<Thing, boolean>(), stood = new Map<Thing, { x: number; z: number; leans: number }>(), beats = Math.max(1, Math.round(dt * 30));
  for (; clock < seconds; clock += dt) {
    during?.(scene, clock);
    // The room lives at the pace of a picture; it is measured now and then.
    for (let i = 0; i < beats; i++) scene.tick(dt / beats, all);
    follow();
    for (const t of things) {
      t.lo.fill(Infinity); t.hi.fill(-Infinity);
      const visible = shown(t.root), loops = !!t.root.userData.swarm, v = t.pieces.some((p) => shown(p.from));
      if (!loops && was.has(t) && was.get(t) !== v) note('pop', t.pieces[0]!.solid.name, v ? 'appears' : 'disappears', 0, t.pieces[0]!.solid);
      was.set(t, v);
      if (!visible || !v) continue;
      for (const p of t.pieces) {
        if ((!t.person && !shown(p.from)) || (t.root.userData.bare && p.solid.name === 'person/pack')) { p.solid.lo.fill(Infinity); p.solid.hi.fill(-Infinity); continue; }
        move(p.solid, p.body, p.from.matrixWorld.elements);
        const s = p.solid, old = before.get(s), far = old ? Math.hypot(s.points[0]! - old[0]!, s.points[1]! - old[1]!, s.points[2]! - old[2]!) / dt : 0;
        // The foot of somebody who walks fast swings at 6.6 m/s.
        if (!loops && far > (t.person ? 7 : s.name.endsWith('Wheels') ? 9 : 6)) note('jump', s.name, `${far.toFixed(1)} m/s`, far, s, s.name);
        before.set(s, Float64Array.of(s.points[0]!, s.points[1]!, s.points[2]!));
        for (let a = 0; a < 3; a++) { t.lo[a] = Math.min(t.lo[a]!, s.lo[a]!); t.hi[a] = Math.max(t.hi[a]!, s.hi[a]!); }
      }
      if (t.person) for (const p of t.pieces.slice(-2)) {
        // A foot that is down turns on its heel or on its toes: one of its ends stays where it is.
        const s = p.solid, now = Array.from(s.points), old = sole.get(s), y = Math.min(now[1]!, now[4]!) - s.skin;
        sole.set(s, now);
        const way = old ? Math.min(...[0, 3].filter((k) => now[k + 1]! - s.skin < y + 0.02).map((k) => Math.hypot(now[k]! - old[k]!, now[k + 2]! - old[k + 2]!))) : 0;
        if (old && Math.abs(now[1]! + now[4]! - old[1]! - old[4]!) < 0.004 && y - t.root.position.y < 0.006 && way / dt > 0.12) note('slide', 'person/foot', 'ground', +(way / dt * 100).toFixed(0), s, 'foot');
      }
      // Somebody who stands still has their hips above their feet, or between them.
      if (t.person && t.root.parent === root && !t.root.userData.sits) {
        const [l, r] = t.pieces.slice(-2).map(({ solid: { points: q } }) => [(q[0]! + q[3]!) / 2, (q[2]! + q[5]!) / 2]) as [number[], number[]], hips = t.pieces[pelvis]!.solid, { x, z } = t.root.position, last = stood.get(t);
        const dx = r[0]! - l[0]!, dz = r[1]! - l[1]!, px = hips.points[0]! - l[0]!, pz = hips.points[2]! - l[1]!, k = Math.min(1, Math.max(0, (px * dx + pz * dz) / (dx * dx + dz * dz || 1))), off = Math.hypot(px - dx * k, pz - dz * k);
        const leans = last && Math.hypot(x - last.x, z - last.z) / dt < 0.2 && off > LEAN ? last.leans + dt : 0;
        stood.set(t, { x, z, leans });
        if (leans > 0.4) note('lean', 'person', 'their feet', +(off * 100).toFixed(0), hips);
      }
    }
    things.forEach((t, i) => {
      if (t.lo[0] === Infinity) return;
      grid.around(t, (o) => { for (const p of t.pieces) if (near(p.solid, o)) touch(p.solid, o); });
      for (const u of things.slice(i + 1)) if (near(t as unknown as Solid, u as unknown as Solid)) for (const p of t.pieces) if (near(p.solid, u as unknown as Solid)) for (const q of u.pieces) if (near(p.solid, q.solid)) touch(p.solid, q.solid);
      if (t.person) for (const [a, b] of own) { const p = t.pieces[a]!.solid, q = t.pieces[b]!.solid; if (near(p, q)) { const free = allowed('own/' + skeleton[a]!.part, 'own/' + skeleton[b]!.part), d = depth(p, q, free); if (d > free) note('contact', 'own/' + skeleton[a]!.part, 'own/' + skeleton[b]!.part, +(d * 100).toFixed(1), p); } }
    });
  }
  scene.root.clear();
  return { findings: [...found.values()].sort((a, b) => b.times - a.times), still: still.length, moving: things.reduce((n, t) => n + t.pieces.length, 0), people: people.size, things: things.map((t) => t.name) };
}
export const report = (list: readonly Finding[]) => list.map((f) => `${f.kind} · ${f.a} · ${f.b} · ${f.cm}${f.kind === 'contact' ? ' cm' : ''} · at ${f.seconds} s, ${f.at.join(' ')} · ${f.times}×`);
