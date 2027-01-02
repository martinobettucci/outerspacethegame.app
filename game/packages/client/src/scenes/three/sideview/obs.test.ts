/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.214 | docs/DESIGN_SYSTEM_APP.md §14.225 | docs/ANIMATION.md §18 | docs/AUDIO_PLAN.md §13 */
/** @verifies docs/BACKLOG.md#O1-59 | docs/DAT.md §14.214 | docs/DESIGN_SYSTEM_APP.md §14.225 | docs/ANIMATION.md §18 | docs/AUDIO_PLAN.md §13 */
import { roomCrewSize, type SkyPart } from '@atg/shared';
import * as T from 'three';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { bearingOf } from '../../../interior/obs';
import { OBS_HITS } from '../../../interior/useRoomSound';
import { Kit } from './kit';
import { AIM, FEED, onTable, postAt, SIGHT, TABLE } from './obsPlan';
import { BEAT, meets, signalAt } from './obsPosts';
import { aimAt } from './obsSight';
import { INK, places } from './obsTable';
import { openRoom } from './roomCheck';
import { rooms } from './rooms';
import { sampleObs } from './sampleRoom';
import { bringMark, contentSignature, pickMark } from './stage';
import { SideView } from './view';

type Options = NonNullable<Parameters<typeof sampleObs>[1]>;
const all = () => true, levels = [1, 2, 3] as const;
const sceneOf = (level: number, options: Options = {}) => {
  const plan = sampleObs(level, options), scene = openRoom(rooms.obs_station.build, plan);
  scene.tick(0, all);
  const named = (name: string) => scene.root.children.filter((o) => o.name === name);
  return { ...scene, plan, named, part: (name: string) => named(name)[0]!, people: () => named('Person') };
};
/** Everything that a builder asks to draw, one line for each solid. */
function drawn(level: number, options: Options) {
  const lines: string[] = [], spies = (['part', 'box', 'rod', 'add'] as const).map((name) => {
    const real = Kit.prototype[name] as (...a: unknown[]) => unknown;
    return vi.spyOn(Kit.prototype, name).mockImplementation(function (this: Kit, ...a: unknown[]) { lines.push(name + JSON.stringify(a.map((v) => (v instanceof T.BufferGeometry ? v.type : v)))); return real.apply(this, a) as never; });
  });
  try { sceneOf(level, options); } finally { spies.forEach((s) => s.mockRestore()); }
  return lines;
}
/** What is drawn under one name. */
const under = (lines: string[], name: string) => { const out: string[] = []; let on = false; for (const l of lines) { if (l.startsWith('part[')) on = l.startsWith(`part["${name}"`); if (on) out.push(l); } return out.join('\n'); };
const screens = [[1440, 780, 345], [1095, 780, 0], [1152, 610, 314], [838, 610, 0], [1280, 480, 314], [915, 330, 314], [601, 330, 0], [740, 340, 314]] as const;

/** The marks of light on the table, by colour. */
function marksOf(root: T.Object3D, ink: number, name = 'Table light') {
  const o = root.children.find((c) => c.name === name) as T.InstancedMesh, c = new T.Color(), want = new T.Color(ink), out: T.Matrix4[] = [];
  const near = (a: number, b: number, k: number) => Math.abs(a - b * k) < 0.02;
  for (let i = 0; i < o.count; i++) { o.getColorAt(i, c); const k = Math.max(c.r, c.g, c.b) / Math.max(want.r, want.g, want.b); if (k > 0.05 && near(c.r, want.r, k) && near(c.g, want.g, k) && near(c.b, want.b, k)) { const m = new T.Matrix4(); o.getMatrixAt(i, m); out.push(m); } }
  return out;
}
const placeOf = (m: T.Matrix4) => new T.Vector3().setFromMatrixPosition(m);
/** The bearing at which the drawn tube really looks, and its rise. */
function lookOf(root: T.Object3D) {
  // As the renderer does: what is frozen in its place does not move, whatever its angles say.
  root.updateMatrixWorld();
  const d = new T.Vector3(0, 0, 1).transformDirection(root.children.find((o) => o.name === 'Sight')!.matrixWorld);
  return { bearing: Math.atan2(d.x, -d.z), rise: Math.asin(d.y) };
}
const apart = (a: number, b: number) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));

describe('inside the observation station', () => {
  it.each(levels)('level %i: each object of the list is found and picked on every screen', (level) => {
    const { plan, marks, people } = sceneOf(level, { item: 'flare_dampers' });
    expect(people()).toHaveLength(roomCrewSize(plan.crew, level));
    expect(new Set(marks.keys())).toEqual(new Set(plan.objects.map((o) => o.id)));
    expect(marks.has('table') && marks.has('bench') && marks.has('desk-shift')).toBe(true); expect(marks.has('desk-level')).toBe(level < 3);
    const { room, start, narrow } = rooms.obs_station.place(level), view = new SideView(room, start, narrow);
    for (const [w, h, aside] of screens) {
      view.aside = aside;
      const top = w === 601 ? 136 : 92;
      view.resize(w, h);
      for (const [id, mark] of marks) for (const [i, pin] of mark.pins.entries()) {
        expect(mark.boxes[i]!.containsPoint(pin), id + ' ' + i).toBe(true);
        view.home();
        bringMark(view, mark, pin, top);
        const s = view.shot(), k = s.distance / (s.distance - pin.z);
        const x = w / 2 + ((pin.x - s.x) * k * h) / s.tall, y = h / 2 - ((s.eye + (pin.y - s.eye) * k - s.middle) * h) / s.tall, where = `${id} ${i} at ${w} × ${h}`;
        expect(x, where).toBeGreaterThan(0); expect(x, where).toBeLessThan(w);
        expect(y, where).toBeLessThan(h); expect(y, where + ' below plate').toBeGreaterThanOrEqual(top - 1e-6);
        const origin = new T.Vector3(s.x, s.eye, s.distance);
        expect(pickMark(marks, new T.Ray(origin, pin.clone().sub(origin).normalize())), where).toBe(id);
      }
    }
  });
  it('adds the second feed at the second level and the timing hall at the third, and never a bigger machine', () => {
    const lines = levels.map((level) => drawn(level, {})), has = (name: string) => lines.map((l) => under(l, name) !== '');
    for (const name of ['pier', 'fork', 'table', 'table desk', 'desk', 'wall chart', 'bench', 'tool post']) expect(has(name), name).toEqual([true, true, true]);
    expect(lines.map((l) => l.filter((x) => x.startsWith('part["desk"')).length)).toEqual([2, 4, 6]);
    for (const name of ['receiver', 'receiver ring']) expect(has(name), name).toEqual([false, true, true]);
    for (const name of ['timing column', 'signals', 'coincidence']) expect(has(name), name).toEqual([false, false, true]);
    for (const name of ['pier', 'fork', 'table', 'table desk', 'wall chart', 'bench']) expect(new Set(lines.map((l) => under(l, name))).size, name).toBe(1);
    // The guide scope rides on the sight from the second level, and the table is where it was.
    expect(under(lines[1]!, 'sight')).not.toBe(under(lines[0]!, 'sight')); expect(under(lines[2]!, 'sight')).toBe(under(lines[1]!, 'sight'));
  });
});

describe('the guidance table shows what its owner reads', () => {
  it('is calm without a contact: no hostile mark, no line, the sweep turns', () => {
    const { root, tick } = sceneOf(1, { ships: 0 }), sweep = () => marksOf(root, INK.sweep).map((m) => placeOf(m).toArray().map((v) => v.toFixed(3)).join()).join();
    expect(marksOf(root, INK.hostile)).toEqual([]);
    expect(marksOf(root, INK.hostile, 'Table ships')).toEqual([]);
    // The world alone.
    expect((root.children.find((o) => o.name === 'Table ships') as T.InstancedMesh).count).toBe(1);
    const before = sweep(); tick(0.5, all); expect(sweep()).not.toBe(before);
  });
  it('puts a hostile hull at its bearing, in a bracket, and follows it without building anything', () => {
    const { root, read, plan } = sceneOf(2, { hostile: [4, 0] }), before = [...root.children], hull = () => placeOf(marksOf(root, INK.hostile, 'Table ships')[0]!);
    expect(marksOf(root, INK.hostile).length).toBeGreaterThanOrEqual(8);
    const [x] = onTable(4 / plan.obs.range, 0, 0.2); expect(hull().x).toBeCloseTo(x, 2);
    const next = sampleObs(2, { hostile: [0, -6] });
    expect(contentSignature(next)).toBe(contentSignature(plan));
    expect(read!(next, true)).toBe(true);
    expect(hull().x).toBeCloseTo(TABLE.x, 2); expect(hull().z).toBeLessThan(TABLE.z);
    expect(root.children).toEqual(before);
    read!(sampleObs(2)); read!(sampleObs(2), true); expect(marksOf(root, INK.hostile, 'Table ships')).toEqual([]);
  });
  it('gives each hull over the world a place of its own, the target first', () => {
    const { plan } = sceneOf(1, { hostile: [0, 0], contacts: [{ id: 'x', name: 'X', x: 40, y: 25, category: 'cargo', size: 's', status: 'hovering', protected: false, tier: 1, ownerName: 'Y' }] }), here = places(plan.obs).filter((e) => !e.dx && !e.dy);
    expect(here).toHaveLength(2);
    expect(Math.hypot(here[0]!.u - here[1]!.u, here[0]!.v - here[1]!.v)).toBeGreaterThan(0.2);
    const foe = here.find((e) => e.id === 'foe')!; expect([foe.u, foe.v]).toEqual([expect.closeTo(0), expect.closeTo(-TABLE.inner)]);
  });
  it('draws the lit ring at the reach of the crew on duty, inside the edge of the level', () => {
    const radius = (rate: number) => { const { root } = sceneOf(1, { rate, workforce: 100, ships: 0 }); return Math.max(...marksOf(root, INK.reach).map((m) => Math.abs(placeOf(m).x - TABLE.x))) / TABLE.edge; };
    expect(radius(1)).toBeCloseTo(1, 1); expect(radius(0.5)).toBeCloseTo(0.5, 1);
  });
  it('joins the table to each garrison that is ready, and only during a battle', () => {
    const lines = (options: Options) => marksOf(sceneOf(1, { hostile: [3, -2], ships: 0, ...options }).root, INK.post).length;
    expect(lines({ battle: true }) - lines({})).toBe(3);
  });
  it('plays an exchange once, when it comes, at the times of the combat console, never the one that was there', () => {
    const at = (shot: string) => sampleObs(1, { hostile: [3, -2], battle: true, shot }), { root, read, tick } = sceneOf(1, { hostile: [3, -2], battle: true, shot: 'old' }), light = () => marksOf(root, 0xffffff).length;
    for (let i = 0; i < 20; i++) { tick(0.05, all); expect(light()).toBe(0); }
    read!(at('new'));
    let seen = 0, runs = 0, was = false;
    for (let i = 0; i < 80; i++) { tick(0.05, all); const now = light() > 0; if (now) seen++; if (now && !was) runs++; was = now; }
    expect(runs).toBe(1); expect(seen * 0.05).toBeGreaterThan(0.2); expect(seen * 0.05).toBeLessThan(0.6);
    // The trace leaves the garrison that fired, and that one alone.
    read!(at('third')); const { posts } = at('third').obs, ship = new T.Vector3(...onTable(...((e) => [e.u, e.v] as const)(places(at('third').obs).find((e) => e.id === 'foe')!), 0.2));
    const off = (i: number, m: T.Matrix4) => new T.Line3(new T.Vector3(...onTable(...postAt(i, posts.length), 0.05)), ship).closestPointToPoint(placeOf(m), true, new T.Vector3()).distanceTo(placeOf(m));
    let traces = 0;
    for (let i = 0; i < 80; i++) { tick(0.05, all); const marks = marksOf(root, 0xffffff); expect(marks.length).toBeLessThanOrEqual(1); for (const m of marks) { traces++; expect(off(0, m)).toBeLessThan(0.01); } }
    expect(traces).toBeGreaterThan(3);
    // The same reading again plays nothing.
    read!(at('third')); for (let i = 0; i < 20; i++) { tick(0.05, all); expect(light()).toBe(0); }
  });
});

describe('the sight', () => {
  it('follows the target: glides to its bearing, and looks straight up at one over the world', () => {
    const { root, read, tick } = sceneOf(2, {}), ring = () => root.children.find((o) => o.name === 'Feed ring')!;
    for (const hostile of [[4, 0], [-3, -3], [1, 5]] as [number, number][]) {
      const from = lookOf(root); read!(sampleObs(2, { hostile }));
      tick(0.1, all); expect(apart(lookOf(root).bearing, from.bearing)).toBeLessThan(0.08);
      for (let i = 0; i < 150; i++) tick(0.1, all);
      expect(apart(lookOf(root).bearing, bearingOf(...hostile))).toBeLessThan(0.02); expect(lookOf(root).rise).toBeCloseTo(AIM.rise, 1);
      // The ring of the second feed has the same bearing.
      const { bearing } = lookOf(root), z = new T.Vector3(0, 0, 1).transformDirection(ring().matrixWorld);
      expect(apart(Math.atan2(z.x, -z.z), bearing)).toBeLessThan(1e-6);
    }
    read!(sampleObs(2, { hostile: [0, 0] })); for (let i = 0; i < 150; i++) tick(0.1, all);
    expect(lookOf(root).rise).toBeCloseTo(AIM.over, 1);
    expect([ring().position.x, SIGHT.x]).toEqual([FEED.x, TABLE.x]);
  });
  it('is at once on a new target when nothing may move', () => {
    const { root, read } = sceneOf(1, {}); read!(sampleObs(1, { hostile: [4, 0] }), true);
    expect(apart(lookOf(root).bearing, Math.PI / 2)).toBeLessThan(1e-6);
  });
  it('swings a little on a calm watch', () => {
    const round = Array.from({ length: 320 }, (_, i) => aimAt(null, i / 10)), turns = round.map((p) => p.bearing);
    expect(Math.max(...turns) - Math.min(...turns)).toBeCloseTo(2 * AIM.turn, 2);
  });
  it('brings the three signals together under the lamp, at most once in a second', () => {
    expect([0, 1, 2].map((i) => signalAt(BEAT.up, i))).toEqual([1, 1, 1]);
    let lit = 0; for (let t = 0; t < 40; t += 0.05) if (meets(t) && !meets(t - 0.05)) lit++;
    expect(lit).toBe(10);
  });
});

describe('the bench, the attack and the stops', () => {
  it('shows the article under way at its own size, and lights a lamp for each tenth that is done', () => {
    const { part, read, named } = sceneOf(1, { item: 'beacon_transponder', done: 0.3 }), lamps = part('Bench lamps') as T.InstancedMesh, lit = () => { const m = new T.Matrix4(); let n = 0; for (let i = 0; i < 10; i++) { lamps.getMatrixAt(i, m); if (m.getMaxScaleOnAxis() > 0) n++; } return n; };
    expect(named('Article')).toHaveLength(1); expect(part('Article').scale.toArray()).toEqual([1, 1, 1]);
    expect(lit()).toBe(3); read!(sampleObs(1, { item: 'beacon_transponder', done: 0.8 })); expect(lit()).toBe(8);
    expect(sceneOf(1).named('Article')).toEqual([]);
  });
  it('holds the arm still over an order that waits', () => {
    const arm = (options: Options) => { const { root, tick } = sceneOf(1, { item: 'flare_dampers', ...options }), at = () => { root.updateMatrixWorld(); return root.children.filter((o) => o.name === 'Tool arm').map((o) => o.matrixWorld.elements.join()).join(); }, before = at(); for (let i = 0; i < 20; i++) tick(0.1, all); return at() !== before; };
    expect(arm({})).toBe(true); expect(arm({ running: false })).toBe(false);
  });
  it('turns red and puts everybody at a post while the world is attacked, and builds the room again only for that', () => {
    expect(contentSignature(sampleObs(1, { hostile: [1, 1], battle: true }))).not.toBe(contentSignature(sampleObs(1, { hostile: [1, 1] })));
    expect(contentSignature(sampleObs(1, { hostile: [1, 1], battle: true, shot: 'a' }))).toBe(contentSignature(sampleObs(1, { hostile: [2, 1], battle: true, shot: 'b' })));
    expect(sceneOf(1).named('Alert band')).toEqual([]);
    const { named, people, tick } = sceneOf(1, { hostile: [1, 1], battle: true }); expect(named('Alert band')).toHaveLength(1);
    const at = () => people().map((p) => p.position.toArray()); for (let i = 0; i < 100; i++) tick(0.1, all);
    const before = at(); for (let i = 0; i < 100; i++) tick(0.1, all);
    expect(at().filter((p, i) => Math.hypot(p[0]! - before[i]![0]!, p[2]! - before[i]![2]!) < 0.1).length).toBeGreaterThanOrEqual(9);
  });
  it.each([
    ['no crew', { workforce: 0 }], ['closed', { active: false }], ['works', { patch: { status: 'constructing', upgradeTo: 3 } }],
    ['repair', { patch: { condition: { hp: 5, maxHp: 9, repairDueAt: 1 } } }], ['abandoned', { patch: { condition: { hp: 0, maxHp: 9, abandoned: true } } }],
  ] as [string, Options][])('is still, silent and empty, with a dark table: %s', (_, options) => {
    const { tick, heard, lamps, people, root, plan } = sceneOf(3, { hostile: [2, 2], battle: true, item: 'flare_dampers', ...options }), pose = () => { root.updateMatrixWorld(true); const out: number[] = []; root.traverse((o) => { out.push(...o.matrixWorld.elements); }); return out.join(); }, before = pose();
    expect(plan.obs.target).toBeNull(); expect(people()).toEqual([]);
    for (const name of ['Table light', 'Table ships']) expect((root.children.find((o) => o.name === name) as T.InstancedMesh).count).toBe(0);
    expect(root.children.filter((o) => o.name === 'Alert band')).toEqual([]);
    // The lamps of a site burn alone.
    expect(lamps!.pools.every((p) => !p.power)).toBe(true); expect(lamps!.glows.filter((g) => g.power).length).toBe(['works', 'repair'].includes(plan.obs.state) ? 1 : 0);
    for (let i = 0; i < 60; i++) tick(0.1, all);
    expect(pose()).toBe(before); expect([...heard!.strikes, ...heard!.voices]).toEqual([]);
  });
  it('tells each trouble apart at first sight, and darkens desks for a short crew', () => {
    const troubles: Options[] = [{}, { patch: { status: 'constructing', upgradeTo: 2 } }, { patch: { condition: { hp: 5, maxHp: 9, repairDueAt: 1 } } }, { patch: { condition: { hp: 5, maxHp: 9 } } }, { workforce: 50, rate: 0.5 }, { workforce: 0 }, { hostile: [1, 1], battle: true }];
    expect(new Set(troubles.map((options) => drawn(1, options).join('\n'))).size).toBe(troubles.length);
    expect(under(drawn(1, { workforce: 50, rate: 0.5 }), 'desk')).not.toBe(under(drawn(1, {}), 'desk'));
  });
});

describe('the sky of the world', () => {
  afterEach(() => { vi.restoreAllMocks(); });
  const part = (weather: SkyPart['weather'], strength = 1) => ({ weather, strength }) as SkyPart;
  const light = (root: T.Object3D) => ((root.children.find((o) => o.name === 'Sky') as T.Mesh).material as T.ShaderMaterial).uniforms.day!.value as number;
  const falling = (root: T.Object3D) => { const m = new T.Matrix4(); return root.children.filter((o) => o.name === 'Water').map((o) => { let n = 0; for (let i = 0; i < (o as T.InstancedMesh).count; i++) { (o as T.InstancedMesh).getMatrixAt(i, m); if (m.getMaxScaleOnAxis() > 0) { n++; expect(m.elements[14]!).toBeLessThan(-14.2); } } return n; }); };
  it('has the hour of the colony, its stars and its clouds', () => {
    const day = sceneOf(1, { sky: { height: 1, parts: [] } as never }), night = sceneOf(1, { sky: { height: -1, parts: [] } as never }), grey = sceneOf(1, { sky: { height: 1, parts: [part('overcast')] } as never });
    expect(light(day.root)).toBe(1); expect(light(night.root)).toBe(0);
    expect(day.part('Stars').visible).toBe(false); expect(night.part('Stars').visible).toBe(true);
    expect(light(grey.root)).toBeLessThanOrEqual(1);
  });
  it('lets rain fall behind the panes, also over a station that nobody serves', () => {
    expect(falling(sceneOf(1).root)).toEqual([0, 0, 0]);
    for (const workforce of [100, 0]) { const { root, tick } = sceneOf(1, { workforce, sky: { height: 1, parts: [part('thunderstorm')] } as never }), rain = root.children.filter((o) => o.name === 'Water')[0] as T.InstancedMesh, at = () => Array.from(rain.instanceMatrix.array.slice(0, 160)).join(), before = at(); expect(falling(root)[0]).toBeGreaterThan(50); tick(0.1, all); expect(at()).not.toBe(before); }
  });
  it('shows lightning as at most two soft pulses in a second, and none in a still picture', () => {
    const { root, tick } = sceneOf(1, { sky: { height: -1, parts: [part('thunderstorm')] } as never });
    let now = 1_000_000; vi.spyOn(Date, 'now').mockImplementation(() => now);
    const rises: number[] = []; let was = light(root), up = false, most = 0;
    for (let i = 0; i < 4000; i++) { now += 50; tick(0.05, all); const v = light(root); most = Math.max(most, v); if (v > was + 1e-6 && !up) { rises.push(now); up = true; } else if (v < was - 1e-6) up = false; was = v; }
    expect(most).toBeGreaterThan(0.2);
    for (let i = 2; i < rises.length; i++) expect(rises[i]! - rises[i - 2]!).toBeGreaterThan(1000);
    const still = light(root); now += 5000; tick(0, all); expect(light(root)).toBe(still);
  });
});

describe('the sound of the station', () => {
  const listen = (level: number, seconds: number, options: Options = {}) => {
    const { heard, tick } = sceneOf(level, options), clips = new Set<string>(), hits = new Set<string>();
    for (let i = 0; i < seconds * 10; i++) { tick(0.1, all); for (const v of heard!.voices) { clips.add(v.clip); expect(v.power).toBeLessThan(0.5); } for (const s of heard!.strikes) hits.add(s.hit); }
    return { clips: [...clips].sort(), hits: [...hits].sort() };
  };
  it('has steps, keys, a voice to the garrisons and the slow turn of the sight; the tool of the bench only at work', () => {
    const calm = listen(3, 60); expect(calm.clips).toEqual(['room/keys', 'room/talk', 'slide']); expect(calm.hits).toEqual([...OBS_HITS].sort());
    expect(listen(1, 30, { item: 'flare_dampers' }).clips).toContain('room/finish');
  });
});
