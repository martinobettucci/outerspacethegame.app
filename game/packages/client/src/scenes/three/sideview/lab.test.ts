/** @spec docs/BACKLOG.md#O1-122 | docs/DAT.md §14.232 | docs/DESIGN_SYSTEM_APP.md §§14.223, 14.237 | docs/ANIMATION.md §35 */
/** @verifies docs/BACKLOG.md#O1-122 | docs/DAT.md §14.232 | docs/DESIGN_SYSTEM_APP.md §§14.223, 14.237 | docs/ANIMATION.md §35 */
/** @spec docs/BACKLOG.md#O1-59 | docs/BACKLOG.md#O1-90 | docs/AUDIO_PLAN.md §17 | docs/MANUAL_PLAN.md §10.94 */
/** @verifies docs/BACKLOG.md#O1-59 | docs/BACKLOG.md#O1-90 | docs/AUDIO_PLAN.md §17 | docs/MANUAL_PLAN.md §10.94 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.212 | docs/DESIGN_SYSTEM_APP.md §14.223 | docs/ANIMATION.md §18 | docs/AUDIO_PLAN.md §13 */
/** @verifies docs/BACKLOG.md#O1-59 | docs/DAT.md §14.212 | docs/DESIGN_SYSTEM_APP.md §14.223 | docs/ANIMATION.md §18 | docs/AUDIO_PLAN.md §13 */
import { GEAR, roomCrewSize } from '@atg/shared';
import * as T from 'three';
import { describe, expect, it, vi } from 'vitest';
import { LAB_RECIPES } from '../../../interior/lab';
import { LAB_HITS } from '../../../interior/useRoomSound';
import { Kit } from './kit';
import { BENCH, FLOORS, gardensOf, inPod, jarred, lampsAt, linesOf, PODS, REACTOR, roofOver, shelved, shownOf } from './labPlan';
import { hear } from './microphone';
import { openRoom } from './roomCheck';
import { rooms } from './rooms';
import { sampleLab } from './sampleRoom';
import { sourcesOf } from './standby';
import { bringMark, contentSignature, pickMark } from './stage';
import { SideView } from './view';

type Options = Parameters<typeof sampleLab>[2];
const all = () => true, levels = [1, 2, 3] as const;
const sceneOf = (level: number, pace: number, options: Options = {}) => {
  const plan = sampleLab(level, pace, options), scene = openRoom(rooms.lab.build, plan);
  scene.tick(0, all);
  const named = (name: string) => scene.root.children.filter((o) => o.name === name);
  return { ...scene, plan, named, part: (name: string) => named(name)[0]!, people: () => named('Person') };
};
/** The places of everything that a machine moves. */
const machines = /^(Cup|Rotor|Liquor|Round|Table|Filling head|Press|Valve) |^(Hoop|Core sample|Lift)$|^Fan /;
const pose = (root: T.Object3D) => {
  const out: string[] = [];
  for (const o of root.children) {
    const flakes = o instanceof T.InstancedMesh;
    if (flakes || machines.test(o.name)) out.push([o.name, ...o.position.toArray(), ...o.quaternion.toArray(), ...o.scale.toArray(), ...(flakes ? Array.from((o.instanceMatrix.array as Float32Array).slice(0, 320)) : [])].join(' '));
  }
  return out;
};
const burning = (root: T.Object3D) => root.children.filter((o) => o.name.startsWith('Lamp ') && o.visible).map((o) => o.name).join();
/** Everything that a builder asks to draw, one line for each solid. */
function drawn(level: number, options: Options) {
  const lines: string[] = [], spies = (['part', 'box', 'rod', 'add'] as const).map((name) => {
    const real = Kit.prototype[name] as (...a: unknown[]) => unknown;
    return vi.spyOn(Kit.prototype, name).mockImplementation(function (this: Kit, ...a: unknown[]) { lines.push(name + JSON.stringify(a.map((v) => (v instanceof T.BufferGeometry ? v.type : v)))); return real.apply(this, a) as never; });
  });
  let lamps = '';
  try { lamps = burning(sceneOf(level, 0.5, options).root); } finally { spies.forEach((s) => s.mockRestore()); }
  return [...lines, lamps];
}
/** What is drawn under one name. */
const under = (lines: string[], name: string) => { const out: string[] = []; let on = false; for (const l of lines) { if (l.startsWith('part[')) on = l.startsWith(`part["${name}"`); if (on) out.push(l); } return out.join('\n'); };
/** The same without its colours. */
const shape = (s: string) => s.replace(/-?\d{4,}(?=[,\]])/g, '#').replace(/\{"isColor[^}]*\}/g, '#');
const screens = [[1440, 780, 345], [1095, 780, 0], [1152, 610, 314], [838, 610, 0], [1280, 480, 314], [915, 330, 314], [601, 330, 0], [740, 340, 314]] as const;


describe('inside the lab', () => {
  it.each(levels.flatMap((level) => ['', 'med_synth'].map((item) => [level, item] as const)))('level %i, bench "%s": each object of the list is found and picked on every screen', (level, item) => {
    const { plan, marks, people } = sceneOf(level, 1, { recipe: 'med_2', item });
    expect(people()).toHaveLength(roomCrewSize(plan.crew, level));
    expect(new Set(marks.keys())).toEqual(new Set(plan.objects.map((o) => o.id)));
    // Every reactor opens what the lab makes, every table its rate.
    expect(marks.get('desk-reactor')!.pins).toHaveLength(level);
    expect(marks.get('desk-control')!.pins).toHaveLength(level + 2);
    const { room, start, narrow, deep } = rooms.lab.place(level), view = new SideView(room, start, narrow, deep);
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
        expect(x, where).toBeGreaterThan(0);
        expect(x, where).toBeLessThan(w);
        expect(y, where).toBeLessThan(h);
        expect(y, where + ' below plate').toBeGreaterThanOrEqual(top - 1e-6);
        const origin = new T.Vector3(s.x, s.eye, s.distance);
        expect(pickMark(marks, new T.Ray(origin, pin.clone().sub(origin).normalize())), where).toBe(id);
      }
    }
  });
  it.each(levels)('level %i: keeps every option of the building, in the same words and with the same way to open it', (level) => {
    const { plan } = sceneOf(level, 1);
    expect(plan.objects.map((o) => [o.id, o.action]).sort()).toEqual([
      ['bench', { open: 'desk', desk: 'bench' }], ...['lithium', 'med_1', 'water'].map((resource) => ['bulk-' + resource, { open: 'stock', resource }]),
      ['desk-control', { open: 'desk', desk: 'control' }], ...(level < 3 ? [['desk-level', { open: 'desk', desk: 'level' }]] : []), ['desk-reactor', { open: 'desk', desk: 'reactor' }], ['desk-shift', { open: 'desk', desk: 'shift' }],
    ].sort());
  });
  it('fills one more pod at each level, grows plants in the others, and adds the lattice at the second and the crown at the third', () => {
    const lines = levels.map((level) => drawn(level, {})), has = (name: string) => lines.map((l) => under(l, name) !== '');
    for (const name of ['dosing', 'reactor', 'filler', 'liquor line', 'water pipe']) { expect(has(name + ' 1')).toEqual([true, true, true]); expect(has(name + ' 2')).toEqual([false, true, true]); expect(has(name + ' 3')).toEqual([false, false, true]); }
    for (const level of levels) for (const i of [0, 1, 2]) expect(has('garden ' + (i + 1))[level - 1], `garden ${i} at ${level}`).toBe(gardensOf(level).includes(i));
    expect(has('extractor 1')).toEqual([false, true, true]);
    expect(has('cradle')).toEqual([false, true, true]);
    expect(has('crown')).toEqual([false, false, true]);
    expect(levels.map((level) => { const { named } = sceneOf(level, 1); return [named('Core sample').length, named('Fan 1').length, named('Crown light').length]; })).toEqual([[0, 0, 0], [1, 1, 0], [1, 1, 1]]);
    // The furniture of a level is the same at the next one: never bigger.
    for (const name of ['dosing 1', 'reactor 1', 'filler 1', 'flight', 'lift shaft', 'jar rack', 'pack rack', 'accessory bench', 'awning']) expect(new Set(lines.map((l) => under(l, name))).size, name).toBe(1);
  });
  it('keeps each line in its own pod, and the stores, the tables and the bench on the terrace', () => {
    for (const level of levels) {
      const { marks } = sceneOf(level, 1);
      expect(marks.get('desk-reactor')!.boxes.map((b) => b.min.y)).toEqual(linesOf(level).map((i) => PODS[i]!.floor));
      for (const [id, mark] of marks) if (!['desk-reactor', 'desk-control'].includes(id)) expect(mark.pins[0]!.y, id).toBeLessThan(4);
    }
  });
  it('tells the three medicines apart by glass, jar and pack, not by their colour alone', () => {
    const lines = LAB_RECIPES.map((recipe) => drawn(1, { recipe }));
    for (const name of ['reactor 1', 'jars', 'medicine', 'packs', 'rotor', 'filling head', 'liquor']) expect(new Set(lines.map((l) => shape(under(l, name)))).size, name).toBe(3);
  });
  it('shows on the bench which accessory is made, and nothing when none is ordered', () => {
    const made = Object.values(GEAR).flatMap((g) => ('fabricator' in g && g.fabricator === 'lab' ? [g.key] : []));
    expect(made).toHaveLength(8);
    const corners = made.map((item) => { const o = sceneOf(1, 1, { item }).part('Article'), box = new T.Box3().setFromObject(o), s = box.getSize(new T.Vector3()); expect(s.x).toBeLessThan(BENCH.width); expect(box.max.y).toBeLessThan(BENCH.high - 0.1); expect(s.z).toBeLessThan(2 * BENCH.rail - 0.2); let n = 0; o.traverse((c) => { if (c instanceof T.Mesh) n += (c.geometry as T.BufferGeometry).getAttribute('position').count; }); return [n, s.y.toFixed(3)].join(); });
    expect(new Set(corners).size).toBe(8);
    expect(sceneOf(1, 1).named('Article')).toHaveLength(0);
  });
});

describe('the lab follows the readings', () => {
  it('shows the stock in its glass, its jars and its shelves, and builds nothing', () => {
    const { root, named, read, plan, tick, people } = sceneOf(2, 1, { recipe: 'med_2' }), before = [...root.children], crew = people(), count = (name: string) => named(name)[0]!.userData.shown as number;
    for (let i = 0; i < 40; i++) tick(0.1, all);
    expect(read!(plan)).toBe(false);
    for (const stock of [{ sulfur: 1e5, water: 1e5, med_2: 1e5 }, { sulfur: 40, water: 30, med_2: 20 }, { sulfur: 0, water: 0, med_2: 0 }]) {
      const next = sampleLab(2, 1, { recipe: 'med_2', stock }), { feeds, product } = next.lab!;
      expect(contentSignature(next)).toBe(contentSignature(plan));
      expect(read!(next)).toBe(true);
      expect(count('Jars')).toBe(shownOf(feeds[1]!.share, jarred.length));
      expect(count('Medicine')).toBe(shownOf(product.share, shelved.length));
    }
    expect([count('Jars'), count('Medicine')]).toEqual([0, 0]);
    expect(root.children).toEqual(before);
    expect(people().every((p, i) => p === crew[i])).toBe(true);
  });
  it('lights the lamps of the bench with the work done, and builds nothing', () => {
    const at = (done: number) => sampleLab(1, 1, { item: 'med_synth', done }), { read, part, root, plan } = sceneOf(1, 1, { item: 'med_synth', done: 0 }), before = [...root.children], count = () => part('Progress lamps').userData.shown as number;
    expect(count()).toBe(0);
    expect([0.05, 0.5, 1].map((done) => { expect(contentSignature(at(done))).toBe(contentSignature(plan)); read!(at(done)); return count(); })).toEqual([1, 5, 10]);
    expect(root.children).toEqual(before);
    expect(sceneOf(1, 1).part('Progress lamps').userData.shown).toBe(0);
  });
  it('turns twice as fast at twice the pace, and stands at zero', () => {
    const sweep = (pace: number) => { const { part, tick } = sceneOf(2, pace), at = part('Rotor 1 0').rotation.y; for (let i = 0; i < 100; i++) tick(0.1, () => false); return Math.abs(part('Rotor 1 0').rotation.y - at); };
    expect(sweep(1)).toBeCloseTo(2 * sweep(0.5), 4);
    expect(sweep(1)).toBeGreaterThan(5);
    expect(sweep(0)).toBe(0);
  });
  it('changes its lamps without building anything when the lines stop, and names what is missing by its frame', () => {
    const { root, read, tick } = sceneOf(2, 1, { recipe: 'med_2' }), before = [...root.children];
    expect(burning(root)).toBe('Lamp running');
    const go = (patch: object, stock = {}) => { read!(sampleLab(2, 1, { recipe: 'med_2', patch, stock })); tick(0.1, all); return burning(root).split(',').sort().join(); };
    expect(go({ limiting: 'storage_full' })).toBe('Lamp full');
    expect(go({ runPct: 0 })).toBe('Lamp paused');
    expect(go({ limiting: 'input:water' }, { water: 0 })).toBe('Lamp missing,Lamp water');
    expect(go({ limiting: 'input:sulfur' }, { sulfur: 0 })).toBe('Lamp ingredient,Lamp missing');
    expect(go({})).toBe('Lamp running');
    expect(root.children).toEqual(before);
    expect(burning(sceneOf(2, 1, { workforce: 0 }).root)).toBe('');
  });
});

describe('the lab while it stands', () => {
  /** Metres to the nearest lamp of their own floor. */
  const lampOf = ({ position: p }: T.Object3D, level: number) => Math.min(...lampsAt(level).filter((l) => l.y > p.y && l.y < p.y + 4).map((l) => Math.hypot(p.x - l.x, p.z - l.z)));
  const stops: [string, Options][] = [['paused', { patch: { runPct: 0, limiting: 'paused' } }], ['full', { patch: { limiting: 'storage_full', runPct: 100 } }], ['missing', { stock: { water: 0 }, patch: { limiting: 'input:water', runPct: 100 } }]];
  it.each(stops)('%s from the first look: the crew under its lamps, every machine and tool at rest', (state, options) => {
    for (const level of [1, 3]) {
      const { root, people, tick, service, shafts, plan, heard, named: _, part: __, ...rest } = sceneOf(level, 0, options), before = pose(root);
      expect(plan.lab!.state).toBe(state);
      const light = sourcesOf({ ...rest, shafts, service }, { hall: 0, wait: 1 });
      expect(light.pools).toHaveLength(5 + level);
      expect(light.openings).toEqual([]);
      for (const p of people()) expect(lampOf(p, level)).toBeLessThan(4);
      for (let i = 0; i < 200; i++) { tick(0.1, all); expect([...heard!.voices, ...heard!.strikes]).toEqual([]); }
      expect(pose(root)).toEqual(before);
    }
  });
  it('puts out the bubbles and the dust with the lines', () => {
    const shown = (pace: number) => { const { root, tick } = sceneOf(3, pace), most: number[] = []; for (let i = 0; i < 160; i++) { tick(0.1, all); root.children.filter((o): o is T.InstancedMesh => o instanceof T.InstancedMesh && o.name === 'Water').forEach((o, j) => { let n = 0; for (let q = 0; q < o.count; q++) if (Math.abs((o.instanceMatrix.array as Float32Array)[q * 16]!) > 1e-3) n++; most[j] = Math.max(most[j] ?? 0, n); }); } return most; };
    const [run, halt] = [shown(1), shown(0)];
    expect(run).toHaveLength(2);
    for (const n of run) expect(n).toBeGreaterThan(10);
    expect(halt).toEqual([0, 0]);
  });
  it('keeps the bench at work: an order does not wait for the lines', () => {
    const { root, tick, part, people } = sceneOf(1, 0, { item: 'med_synth' }), bench = BENCH.x, at = part('Hoop').position.x, before = pose(root).filter((l) => l.startsWith('Cup'));
    let far = 0;
    for (let i = 0; i < 100; i++) { tick(0.1, all); far = Math.max(far, Math.abs(part('Hoop').position.x - at)); }
    expect(far).toBeGreaterThan(0.6);
    expect(pose(root).filter((l) => l.startsWith('Cup'))).toEqual(before);
    expect(people().filter((p) => Math.abs(p.position.x - bench) < 1.2 && p.position.z < -2.4)).toHaveLength(1);
    // An order that waits for its turn is on the bench, and nothing goes along it.
    const queued = sceneOf(1, 1, { item: 'med_synth', waits: true }), stood = queued.part('Hoop').position.x;
    for (let i = 0; i < 50; i++) queued.tick(0.1, all);
    expect([queued.part('Hoop').position.x, queued.named('Article').length]).toEqual([stood, 1]);
  });
  it('gathers everybody under the lamps of their own floor and sends them back, with the same people and models', () => {
    const { root, read, tick, people } = sceneOf(2, 1), before = [...root.children], crew = people();
    for (let i = 0; i < 100; i++) tick(0.1, all);
    expect(read!(sampleLab(2, 0))).toBe(true);
    const far = () => people().filter((p) => lampOf(p, 2) > 4).length;
    let seconds = 0;
    // Whoever is on the stair or rides with a case ends that way first.
    while (far() && seconds < 200) { tick(0.1, all); seconds += 0.1; }
    expect(seconds).toBeLessThan(150);
    for (let i = 0; i < 100; i++) tick(0.1, all);
    const waits = people().map((p) => p.position.clone());
    expect(read!(sampleLab(2, 1))).toBe(true);
    for (let i = 0; i < 400; i++) tick(0.1, all);
    expect(people().filter((p, i) => p.position.distanceTo(waits[i]!) > 0.6).length).toBeGreaterThan(12);
    expect(root.children).toEqual(before);
    expect(people().every((p, i) => p === crew[i])).toBe(true);
  });
  it('is there at once, both ways, when nothing may move', () => {
    const { root, read, tick, people } = sceneOf(3, 1);
    expect(read!(sampleLab(3, 0), true)).toBe(true);
    tick(0, all);
    const rest = pose(root);
    for (const p of people()) expect(lampOf(p, 3)).toBeLessThan(4);
    for (let i = 0; i < 50; i++) tick(0.1, all);
    expect(pose(root)).toEqual(rest);
    const waits = people().map((p) => p.position.clone());
    expect(read!(sampleLab(3, 1), true)).toBe(true);
    tick(0, all);
    expect(people().filter((p, i) => p.position.distanceTo(waits[i]!) > 0.6).length).toBeGreaterThan(12);
  });
});

describe('the lab under the sky of its world', () => {
  const falls = (root: T.Group) => root.children.filter((o) => o.name === 'Weather').flatMap((g) => g.children).filter((o) => o.visible).map((o) => o.name);
  it('follows the hour and what falls, and builds nothing', () => {
    const { root, read, part, plan } = sceneOf(3, 1), before = [...root.children], day = () => ((part('Sky') as T.Mesh).material as T.ShaderMaterial).uniforms.day!.value as number;
    expect([day(), part('Stars').visible, falls(root)]).toEqual([1, false, []]);
    const night = sampleLab(3, 1, { outside: { daylight: 0, fall: null } }), rain = sampleLab(3, 1, { outside: { daylight: 0.8, fall: { kind: 'rain', strength: 1 } } });
    for (const next of [night, rain]) expect(contentSignature(next)).toBe(contentSignature(plan));
    expect(read!(night)).toBe(true);
    expect([day(), part('Stars').visible]).toEqual([0, true]);
    expect(read!(night)).toBe(false);
    read!(rain);
    expect(day()).toBeLessThan(0.8);
    expect(new Set(falls(root))).toEqual(new Set(['Fall rain']));
    expect(root.children).toEqual(before);
  });
  it('lets no drop through a roof, from over the lantern down', () => {
    const { root, tick } = sceneOf(3, 1, { workforce: 0, outside: { daylight: 1, fall: { kind: 'rain', strength: 1 } } }), m = new T.Matrix4(), p = new T.Vector3();
    let high = 0, wet = 0, seen = 0;
    for (let i = 0; i < 20; i++) {
      tick(0.13, all);
      for (const g of root.children.filter((o) => o.name === 'Weather')) for (const o of g.children as T.InstancedMesh[]) if (o.visible) for (let q = 0; q < o.count; q++) {
        o.getMatrixAt(q, m);
        if (!m.elements[0]) continue;
        p.setFromMatrixPosition(m); p.y += g.position.y; seen++; high = Math.max(high, p.y);
        const roof = roofOver(p.x, p.z);
        if (roof !== null && p.y < roof) wet++;
      }
    }
    expect(seen).toBeGreaterThan(1000);
    expect(wet).toBe(0);
    expect(high).toBeGreaterThan(rooms.lab.place(3).room.height);
  });
  it('takes its rider with the cabin, behind doors that open only on their floor', () => {
    const { tick, part, named, people } = sceneOf(3, 1), cabin = part('Lift'), doors = named('Lift door'), shut = doors.map((d) => d.position.x), floors = new Set<number>();
    expect(doors).toHaveLength(2 * FLOORS.length);
    for (let i = 0; i < 4200; i++) {
      tick(0.1, all);
      const open = [...new Set(doors.flatMap((d, k) => (Math.abs(d.position.x - shut[k]!) > 0.02 ? [Math.floor(k / 2)] : [])))];
      expect(open.length).toBeLessThan(2);
      if (open.length) { expect(cabin.position.y).toBeCloseTo(FLOORS[open[0]!]!, 1); floors.add(open[0]!); }
      // Somebody between two floors is on the stair, or in the cabin.
      for (const p of people()) if (Math.abs(p.position.x - cabin.position.x) < 0.3 && p.position.z < -13.8) expect(Math.abs(p.position.y - cabin.position.y)).toBeLessThan(0.05);
    }
    expect([...floors].sort()).toEqual([0, 1, 2, 3]);
  });
});

describe('a lab that nobody serves', () => {
  it.each([
    ['no crew', { workforce: 0 }], ['works', { patch: { status: 'constructing', upgradeTo: 3 } }], ['refit', { patch: { status: 'retooling' } }],
    ['repair', { patch: { condition: { hp: 5, maxHp: 9, repairDueAt: 1 } } }], ['abandoned', { patch: { condition: { hp: 0, maxHp: 9, abandoned: true } } }],
  ] as [string, Options][])('is still, dark and silent: %s', (_, options) => {
    const { root, tick, heard, lamps, openings, people, part } = sceneOf(2, 1, { ...options, item: 'med_synth' }), before = pose(root);
    expect(people()).toHaveLength(0);
    expect([...lamps!.pools, ...lamps!.glows].every((l) => !l.power)).toBe(true);
    expect(openings).toEqual([]);
    for (let i = 0; i < 200; i++) tick(0.1, all);
    expect(pose(root)).toEqual(before);
    expect([...heard!.strikes, ...heard!.voices]).toEqual([]);
    expect(part('Medicine').userData.shown).toBeGreaterThan(0);
  });
  it('is told apart from each other trouble at first sight', () => {
    const troubles: Options[] = [{}, { patch: { status: 'constructing', upgradeTo: 2 } }, { patch: { status: 'retooling' } }, { patch: { condition: { hp: 5, maxHp: 9, repairDueAt: 1 } } }, { patch: { condition: { hp: 5, maxHp: 9 } } },
      { patch: { limiting: 'input:water' }, stock: { water: 0 } }, { patch: { limiting: 'input:lithium' }, stock: { lithium: 0 } }, { patch: { limiting: 'storage_full' } }, { patch: { runPct: 0 } }, { workforce: 0 }];
    expect(new Set(troubles.map((options) => drawn(1, options).join('\n'))).size).toBe(troubles.length);
  });
});

describe('the sound of the lab', () => {
  const listen = (level: number, options: Options, seconds: number) => {
    const { heard, tick } = sceneOf(level, 1, options), clips = new Set<string>(), hits = new Set<string>();
    for (let i = 0; i < seconds * 10; i++) {
      tick(0.1, all);
      for (const v of heard!.voices) { clips.add(v.clip); expect(v.power).toBeLessThan(1); if (v.id === 'stir 0') expect(Math.abs(v.at[0] - PODS[0].x - REACTOR.x)).toBeLessThan(0.1); }
      for (const s of heard!.strikes) hits.add(s.hit);
    }
    return { clips, hits };
  };
  it('comes from the cup, the balance, the reactor, the table, the belt and the crew', () => {
    const { clips, hits } = listen(1, {}, 90);
    for (const clip of ['cable', 'slide', 'belt', 'dose', 'room/stir', 'room/fill', 'wheel']) expect(clips, clip).toContain(clip);
    for (const clip of ['vent', 'room/finish']) expect(clips, clip).not.toContain(clip);
    for (const hit of ['seal', 'coupling', 'release', 'step', 'lift', 'case']) expect(hits, hit).toContain(hit);
    // The page loads these recordings and no other: one that is missing there would be silent.
    for (const hit of hits) expect(LAB_HITS, hit).toContain(hit);
  });
  it('adds the extractors and the bench where they are', () => {
    const { clips, hits } = listen(3, { item: 'med_synth' }, 40);
    for (const clip of ['vent', 'room/finish']) expect(clips, clip).toContain(clip);
    for (const hit of hits) expect(LAB_HITS, hit).toContain(hit);
  });
  it('winds down when the lab is paused, and changes side with the view', () => {
    const { heard, tick, read } = sceneOf(1, 1), run = (seconds: number) => { const clips = new Set<string>(); for (let i = 0; i < seconds * 10; i++) { tick(0.1, all); for (const v of heard!.voices) clips.add(v.clip); } return clips; };
    expect(run(20)).toContain('room/stir');
    read!(sampleLab(1, 0));
    run(6);
    const walk = run(60);
    // Whoever rides comes down with the case: the doors of the lift still slide.
    for (const clip of ['belt', 'cable', 'dose', 'room/stir', 'room/fill']) expect(walk, clip).not.toContain(clip);
    expect([...run(20)]).toEqual([]);
    const { room, start, narrow, deep } = rooms.lab.place(1), view = new SideView(room, start, narrow, deep);
    view.resize(1440, 780);
    const at = inPod(0, REACTOR.x, 1.5, REACTOR.z), first = hear(at, view.shot(), room).x;
    for (let i = 0; i < 6; i++) view.key('ArrowRight');
    expect(hear(at, view.shot(), room).x).toBeLessThan(first);
  });
});
