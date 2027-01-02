/** @spec docs/BACKLOG.md#O1-122 | docs/DAT.md §14.234 */
/** @verifies docs/BACKLOG.md#O1-122 | docs/DAT.md §14.234 */
/** @spec docs/BACKLOG.md#O1-59 | docs/BACKLOG.md#O1-90 | docs/AUDIO_PLAN.md §17 | docs/ASSET_PIPELINE.md §10.20 | docs/MANUAL_PLAN.md §10.94 */
/** @verifies docs/BACKLOG.md#O1-59 | docs/BACKLOG.md#O1-90 | docs/AUDIO_PLAN.md §17 | docs/ASSET_PIPELINE.md §10.20 | docs/MANUAL_PLAN.md §10.94 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.196 | docs/DESIGN_SYSTEM_APP.md §14.201 | docs/ANIMATION.md §18 | docs/AUDIO_PLAN.md §13 */
/** @verifies docs/BACKLOG.md#O1-59 | docs/DAT.md §14.196 | docs/DESIGN_SYSTEM_APP.md §14.201 | docs/ANIMATION.md §18 | docs/AUDIO_PLAN.md §13 */
import { FEED_DAYS, RECIPES, roomCrewSize, type FoodId } from '@atg/shared';
import * as T from 'three';
import { describe, expect, it, vi } from 'vitest';
import { DESK, DRUM, linesAt, LINE, SERVICE, WATCH } from './farmPlan';
import { PILES } from './farmLines';
import { Kit } from './kit';
import { hear } from './microphone';
import { SIDE } from './openAir';
import { openRoom } from './roomCheck';
import { rooms } from './rooms';
import { sampleFarm } from './sampleRoom';
import { bringMark, contentSignature, pickMark } from './stage';
import { sourcesOf } from './standby';
import { SideView } from './view';

type Options = NonNullable<Parameters<typeof sampleFarm>[2]>;
const all = ['food_1', 'food_2', 'food_3'] as const satisfies readonly FoodId[], later = '2300-01-01T00:00:00Z';
const sceneOf = (level: number, pace: number, options: Options = {}) => {
  const plan = sampleFarm(level, pace, options), scene = openRoom(rooms.farm.build, plan);
  scene.tick(0, () => true);
  const part = (name: string) => scene.root.getObjectByName(name)!, count = (name: string) => scene.root.children.filter((o) => o.name.startsWith(name) && o.visible).length;
  return { ...scene, plan, part, count, people: () => scene.root.children.filter((o) => o.name === 'Person') };
};
/** Everything that a machine or a hand moves. */
const machines = ['Water boom', 'Stirrer', 'Drum', 'Nursery mast', 'Nursery head', 'Dispatch crates', 'Press', 'Row 1', 'Row 2', 'Row 3', 'Jar ring', 'Filler', 'Paddle', 'Dosing trolley', 'Dosing arm', 'Valve wheel', 'Rake', 'Sickle', 'Watering can', 'Ladle', 'Water'];
const placeOf = (o: T.Object3D) => [o.name, ...o.position.toArray(), ...o.quaternion.toArray(), ...(o instanceof T.InstancedMesh ? Array.from({ length: Math.min(o.count, 12) }, (_, i) => (o.instanceMatrix.array[i * 16 + 5] ? Array.from(o.instanceMatrix.array as Float32Array).slice(i * 16, i * 16 + 16).join() : 'none')) : [])].join(' ');
const pose = (root: T.Object3D) => root.children.filter((o) => machines.includes(o.name)).map(placeOf);
const burning = (root: T.Object3D) => root.children.filter((o) => o.name.startsWith('Lamp ') && o.visible).map((o) => o.name.slice(5)).join();
/** Everything that a builder asks to draw, one line for each solid. */
function drawn(level: number, options: Options) {
  const lines: string[] = [], spies = (['part', 'box', 'rod', 'add'] as const).map((name) => {
    const real = Kit.prototype[name] as (...a: unknown[]) => unknown;
    return vi.spyOn(Kit.prototype, name).mockImplementation(function (this: Kit, ...a: unknown[]) { lines.push(name + JSON.stringify(a.map((v) => (v instanceof T.BufferGeometry ? v.type : v)))); return real.apply(this, a) as never; });
  });
  let lamps = '';
  try { const { root } = sceneOf(level, 0.5, options); lamps = burning(root); } finally { spies.forEach((s) => s.mockRestore()); }
  return [...lines, lamps].join('\n');
}
const screens = [[1440, 780, 345], [1095, 780, 0], [1152, 610, 314], [838, 610, 0], [1280, 480, 314], [966, 480, 0], [915, 330, 314], [601, 330, 0], [740, 340, 314], [1024, 640, 314]] as const;

describe('inside the farm', () => {
  const states: [number, string, Options][] = [
    [1, 'one food', {}], [2, 'two foods', {}], [3, 'three foods', {}], [2, 'a free place', { foods: ['food_3'] }], [3, 'two free places', { foods: ['food_2'] }],
    [3, 'a line being changed', { lines: { food_2: { readyAt: later } } }], [1, 'its only line being changed', { lines: { food_1: { readyAt: later } } }],
  ];
  it.each(states)('level %i, %s: each object of the list is found and picked on every screen', (level, _, options) => {
    const { plan, marks, people } = sceneOf(level, 1, options), foods = plan.farm!.lines.map((l) => l.food);
    expect(people()).toHaveLength(roomCrewSize(plan.crew, level) - 1);
    expect(new Set(marks.keys())).toEqual(new Set(plan.objects.map((o) => o.id)));
    expect(plan.objects.filter((o) => o.kind === 'line').map((o) => o.id)).toEqual(foods.map((f) => 'line-' + f));
    expect(plan.objects.filter((o) => o.kind === 'free')).toHaveLength(level - foods.length);
    // Water and carbon stand over every line, the third good over the lines that take it.
    for (const r of ['water', 'carbon'] as const) expect(marks.get('bulk-' + r)!.pins).toHaveLength(foods.length);
    const { room, start, narrow } = rooms.farm.place(level), view = new SideView(room, start, narrow);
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
  it.each([1, 2, 3])('level %i: the sky and the land go past the edges of the widest screen, from end to end', (level) => {
    const { room, start, narrow } = rooms.farm.place(level), view = new SideView(room, start, narrow), { part } = sceneOf(level, 1);
    const sky = part('Sky') as T.Mesh<T.PlaneGeometry>, reach = sky.geometry.parameters.width / 2;
    for (const [w, h, aside] of [...screens, [1010, 290, 314], [1920, 780, 0], [2400, 720, 345]] as const) for (const zoom of [view.min, view.max]) for (const end of [-1e3, 1e3]) {
      view.aside = aside; view.resize(w, h);
      view.zoom = zoom; view.x = end; view.settle();
      const s = view.shot(), at = (z: number) => s.half * (s.distance - z) / s.distance;
      expect(Math.abs(s.x - sky.position.x) + at(sky.position.z), `${w} × ${h}, zoom ${zoom}`).toBeLessThan(reach);
      expect(Math.abs(s.x - room.length / 2) + at(-room.depth - 74), 'land').toBeLessThan(room.length / 2 + SIDE);
    }
  });
  it('grows with its level and keeps what it had', () => {
    const at = [1, 2, 3].map((level) => sceneOf(level, 0, { foods: all.slice(0, level) })), names = at.map(({ root }) => { const set = new Set<string>(); root.traverse((o) => { if (o.name) set.add(o.name); }); return set; });
    for (const level of [1, 2]) for (const name of names[level - 1]!) expect(names[level]!, name).toContain(name);
    expect(at.map((a) => a.count('Nursery head'))).toEqual([0, 1, 2]);
    expect(at.map((a) => a.count('Contents '))).toEqual([3, 6, 9]);
    expect(at.map((a) => a.count('Row 1') + a.count('Row 2') + a.count('Row 3') > 0)).toEqual([true, true, true]);
  });
  it('gives each food its own machine and crop, at whatever place it has', () => {
    const own: Record<FoodId, string> = { food_1: 'Press', food_2: 'Jar ring', food_3: 'Dosing arm' };
    for (const food of all) {
      const { count, part } = sceneOf(1, 1, { foods: [food] });
      for (const other of all) { expect(count(own[other]), `${other} in a farm of ${food}`).toBe(other === food ? 1 : 0); expect(!!part('Crops ' + other)).toBe(other === food); }
    }
    const looks = all.map((food) => drawn(1, { foods: [food] }));
    expect(new Set(looks).size).toBe(3);
  });
  it('leaves a base and a sign where no machine stands, and opens the machine that is being changed', () => {
    const free = drawn(2, { foods: ['food_1'] }), busy = drawn(2, {}), refit = drawn(2, { lines: { food_2: { readyAt: later } } });
    for (const name of ['part["hoist"', 'part["open machine"', 'part["cones"']) { expect(refit).toContain(name); expect(free).not.toContain(name); expect(busy).not.toContain(name); }
    expect(sceneOf(2, 1, { foods: ['food_1'] }).count('Contents ')).toBe(3);
    // Its containers wait above it, and nobody lights a lamp of a machine that is not there.
    const { count, part } = sceneOf(2, 1, { lines: { food_2: { readyAt: later } } });
    expect(count('Contents ')).toBe(6);
    expect(part('Jar ring')).toBeUndefined();
  });
});

describe('the hall follows the readings', () => {
  it('moves only its glasses, its piles and its pace, without a new person or machine', () => {
    const { part, root, read, plan, tick, people, count } = sceneOf(2, 1), crew = people(), before = [...root.children];
    for (let i = 0; i < 60; i++) tick(0.1, () => true);
    expect(read!(plan)).toBe(false);
    const next = sampleFarm(2, 0.2, { stock: { carbon: 4, water: 400, food_1: 2, food_2: 600 } }), was = pose(root);
    expect(read!(next)).toBe(true);
    expect(read!(next)).toBe(false);
    // Carbon at both lines, on the first and the fourth glass.
    const need = FEED_DAYS * 20 * RECIPES.food_1.inputs.carbon!;
    for (const n of [1, 4]) expect(part('Contents ' + n).scale.y).toBeCloseTo(4 / need);
    for (const n of [2, 5]) expect(part('Contents ' + n).scale.y).toBe(1);
    expect(count('Pile 1.')).toBe(1);
    expect(count('Pile 2.')).toBe(Math.ceil((600 / 900) * PILES));
    expect(pose(root)).toEqual(was);
    expect(root.children).toEqual(before);
    expect(people().every((p, i) => p === crew[i])).toBe(true);
    expect(contentSignature(next)).toBe(contentSignature(plan));
  });
  it('turns twice as fast at twice the pace, each line at its own', () => {
    const sweep = (pace: number, lines: Options['lines'] = {}) => {
      const { part, tick } = sceneOf(3, pace, { lines }), at = () => [part('Drum').rotation.x, part('Paddle').rotation.y], from = at();
      for (let i = 0; i < 100; i++) tick(0.1, () => false);
      return at().map((v, i) => Math.abs(v - from[i]!));
    };
    const [beds, vats] = sweep(1) as [number, number], half = sweep(0.5);
    expect(half[0]).toBeCloseTo(beds / 2, 4); expect(half[1]).toBeCloseTo(vats / 2, 4);
    expect(beds).toBeGreaterThan(5); expect(vats).toBeGreaterThan(5);
    expect(sweep(0)).toEqual([0, 0]);
    // The vats alone run low: the beds and the others keep their pace.
    const slow = sweep(1, { food_3: { limiting: 'input:silicon', effBatchesPerDay: 2 } });
    expect(slow[0]).toBeCloseTo(beds, 4);
    expect(slow[1]).toBeLessThan(vats * 0.7); expect(slow[1]).toBeGreaterThan(0);
  });
  it.each([['stopped by the player', { food_2: { on: false, effBatchesPerDay: 0 } }], ['without its salt', { food_2: { limiting: 'input:sulfur', effBatchesPerDay: 0 } }]] as [string, NonNullable<Options['lines']>][])('stands one line %s while its neighbours and its crew go on', (_, lines) => {
    const { part, tick, read, plan, people, root } = sceneOf(3, 1), next = sampleFarm(3, 1, { lines }), ring = part('Jar ring'), children = [...root.children];
    expect(contentSignature(next)).toBe(contentSignature(plan));
    expect(read!(next)).toBe(true);
    expect(root.children).toEqual(children);
    for (let i = 0; i < 100; i++) tick(0.1, () => true);
    const still = ring.rotation.y, belt = part('Row 2').position.x, moves = [part('Paddle').rotation.y, part('Drum').rotation.x], seen = new Set<number>();
    for (let i = 0; i < 200; i++) { tick(0.1, () => true); seen.add(part('Press').position.y); expect(ring.rotation.y).toBe(still); expect(part('Row 2').position.x).toBe(belt); }
    expect(seen.size).toBeGreaterThan(20);
    expect(part('Paddle').rotation.y).not.toBe(moves[0]); expect(part('Drum').rotation.x).not.toBe(moves[1]);
    expect(Math.max(...people().map((p) => Math.abs(p.position.x - SERVICE.lamp.x)))).toBeGreaterThan(14);
  });
  it('lights one lamp for each line, at its own height, and frames the glass that has run low', () => {
    const { root, read } = sceneOf(3, 1), of = (lines: NonNullable<Options['lines']>, patch = {}) => { read!(sampleFarm(3, 1, { lines, patch })); return burning(root); };
    expect(burning(root)).toBe('running,line 1 running,line 2 running,line 3 running');
    expect(of({ food_1: { on: false, effBatchesPerDay: 0 } })).toBe('running,line 1 stopped,line 2 running,line 3 running');
    expect(of({ food_2: { limiting: 'input:sulfur', effBatchesPerDay: 0 } })).toBe('running,line 1 running,line 2 short,feed 6,line 3 running');
    expect(of({ food_3: { limiting: 'input:silicon', effBatchesPerDay: 3 } })).toBe('running,line 1 running,line 2 running,line 3 short,line 3 running,feed 9');
    const heights = ['short', 'stopped', 'running'].map((name) => { const { root: r } = sceneOf(1, 1), box = new T.Box3(); (r.getObjectByName('Lamp line 1 ' + name) as T.Object3D).updateMatrixWorld(true); return { name, box }; });
    expect(heights).toHaveLength(3);
    expect(LINE.mast.step).toBeGreaterThan(0.2);
    expect(burning(sceneOf(2, 1, { workforce: 0 }).root)).toBe('');
  });
  it('slows down like a flywheel, without a jump, when the player pauses it', () => {
    const { part, tick, read } = sceneOf(3, 1), paddle = part('Paddle'), drum = part('Drum'), at = () => [paddle.rotation.y, drum.rotation.x] as const;
    for (let i = 0; i < 50; i++) tick(0.05, () => true);
    let last = at(); tick(0.05, () => true); let speed = at().map((v, i) => v - last[i]!); last = at();
    read!(sampleFarm(3, 0));
    for (let i = 0; i < 400; i++) { tick(0.05, () => true); const now = at().map((v, j) => v - last[j]!); now.forEach((v, j) => expect(Math.abs(v - speed[j]!)).toBeLessThan(0.006)); speed = now; last = at(); }
    expect(speed.map(Math.abs)).toEqual([0, 0]);
  });
});

describe('the hall while the farm stands', () => {
  const stops: [string, Options][] = [
    ['paused', { patch: { runPct: 0, limiting: 'paused' } }], ['full', { patch: { limiting: 'storage_full', runPct: 100 }, stock: { food_1: 9000, food_2: 9000 }, planet: { storageUsedT: 1000 } }],
    ['missing', { patch: { limiting: 'input:carbon', runPct: 100 }, lines: { food_1: { limiting: 'input:carbon', effBatchesPerDay: 0 }, food_2: { limiting: 'input:carbon', effBatchesPerDay: 0 } } }],
  ];
  const under = (p: T.Object3D) => Math.hypot(p.position.x - SERVICE.lamp.x, p.position.z - SERVICE.lamp.z);
  it.each(stops)('%s from the first look: one service lamp, the crew under it, every machine and tool at rest', (state, options) => {
    const { root, people, tick, service, shafts, plan, heard, count, ...rest } = sceneOf(2, 0, options), before = pose(root);
    expect(plan.farm!.state).toBe(state);
    expect(burning(root).split(',')[0]).toBe(state);
    expect(Math.abs(service!.at.x - DESK.x)).toBeLessThan(1.5);
    const light = sourcesOf({ ...rest, shafts, service }, { hall: 0, wait: 1 });
    // The lamp of the floor, and a small one for whoever stays on the steps and on the roof.
    expect(light.pools).toHaveLength(1 + WATCH(2).length);
    expect(light.pools[0]!.at).toBe(service!.at);
    expect(light.openings).toEqual([]);
    const floor = people().filter((p) => p.position.y < 0.05);
    // One stays between the upper rows and one before the shelves, each under the small lamp there.
    expect(floor.length).toBe(people().length - 2);
    for (const p of floor) expect(under(p)).toBeLessThan(11);
    for (let i = 0; i < 200; i++) { tick(0.1, () => true); expect([...heard!.voices, ...heard!.strikes]).toEqual([]); }
    expect(pose(root)).toEqual(before);
    // The cause is in sight: every pile complete, or the empty glass in its red frame.
    if (state === 'full') expect(count('Pile ')).toBe(2 * PILES);
    if (state === 'missing') expect(burning(root)).toContain('feed 1');
  });
  it('gathers its crew and sends it back, with the same people, machines and models', () => {
    const { root, read, tick, people } = sceneOf(1, 1), kept = [...root.children], crew = people(), models: unknown[] = [];
    root.traverse((o) => { if (o instanceof T.Mesh) models.push(o.geometry, o.material); });
    for (let i = 0; i < 100; i++) tick(0.1, () => true);
    const far = () => Math.max(...people().filter((p) => p.position.y < 0.05).map(under)), working = far();
    expect(read!(sampleFarm(1, 0))).toBe(true);
    for (let i = 0; i < 1000; i++) tick(0.1, () => true);
    expect(far()).toBeLessThan(11);
    expect(far()).toBeLessThan(working);
    expect(read!(sampleFarm(1, 1))).toBe(true);
    for (let i = 0; i < 900; i++) tick(0.1, () => true);
    expect(far()).toBeGreaterThan(11);
    expect(root.children).toEqual(kept);
    expect(people().every((p, i) => p === crew[i])).toBe(true);
    const now: unknown[] = [];
    root.traverse((o) => { if (o instanceof T.Mesh) now.push(o.geometry, o.material); });
    expect(now.every((v, i) => v === models[i])).toBe(true);
  });
  it('keeps the fitters at their line, under light and with their sound, while the rest waits', () => {
    const { people, tick, heard, plan } = sceneOf(2, 0, { patch: { runPct: 100, limiting: 'input:carbon' }, lines: { food_1: { limiting: 'input:carbon', effBatchesPerDay: 0 }, food_2: { readyAt: later } } }), clips = new Set<string>();
    expect(plan.farm!.state).toBe('missing');
    for (let i = 0; i < 200; i++) { tick(0.1, () => true); for (const v of heard!.voices) clips.add(v.clip); }
    expect([...clips]).toEqual(['repair']);
    const second = linesAt(2)[1]!, there = people().filter((p) => p.position.x > second && p.position.x < second + LINE.width && p.position.z < -4.5);
    expect(there).toHaveLength(2);
    const floor = people().filter((p) => p.position.y < 0.05);
    expect(floor.filter((p) => under(p) < 11)).toHaveLength(floor.length - 2);
    expect(drawn(2, { lines: { food_2: { readyAt: later } } })).toMatch(/box\["beacon"/);
  });
  it('is there at once, both ways, when nothing may move', () => {
    const { root, read, tick, people } = sceneOf(2, 1);
    tick(0, () => true);
    expect(read!(sampleFarm(2, 0), true)).toBe(true);
    tick(0, () => true);
    const rest = pose(root);
    for (const p of people().filter((p) => p.position.y < 0.05)) expect(under(p)).toBeLessThan(11);
    for (let i = 0; i < 50; i++) tick(0.1, () => true);
    expect(pose(root)).toEqual(rest);
    expect(read!(sampleFarm(2, 1), true)).toBe(true);
    tick(0, () => true);
    expect(Math.max(...people().map(under))).toBeGreaterThan(14);
  });
  it('grows its lamps with the hall: they go out with it, and only the cause, the service lamp and the small one of the steps stay', () => {
    const lines = drawn(1, {}).split('\n'), grow = lines.filter((l) => l.startsWith('box["lamp"') && l.includes('0.025,0.2]'));
    expect(grow.length).toBe(24);
    expect(lines.filter((l) => l.startsWith('rod["standby"'))).toHaveLength(1 + WATCH(1).length);
    // Four lamps on the desk, three on the mast of the line.
    expect(lines.filter((l) => l.startsWith('rod["beacon"'))).toHaveLength(7);
  });
});

describe('a farm that nobody serves', () => {
  it.each([
    ['no crew', { workforce: 0 }], ['works', { patch: { status: 'constructing', upgradeTo: 2 } }], ['refit', { patch: { status: 'retooling' } }],
    ['repair', { patch: { condition: { hp: 5, maxHp: 9, repairDueAt: 1 } } }], ['closed', { active: false }],
  ] as [string, Options][])('is still, dark and silent: %s', (_, options) => {
    const { root, tick, heard, shafts, glows, openings, part, people } = sceneOf(2, 1, options), before = pose(root);
    expect(people()).toHaveLength(0);
    expect(shafts.every((s) => !s.power) && glows.every((g) => !g.power)).toBe(true);
    expect(openings).toEqual([]);
    for (let i = 0; i < 300; i++) tick(0.1, () => true);
    expect(pose(root)).toEqual(before);
    expect([...heard!.strikes, ...heard!.voices]).toEqual([]);
    expect(part('Contents 1').visible).toBe(true);
  });
  it('is told apart from each other trouble at first sight', () => {
    const troubles: Options[] = [{}, { patch: { status: 'constructing', upgradeTo: 2 } }, { patch: { status: 'retooling' } }, { patch: { condition: { hp: 5, maxHp: 9, repairDueAt: 1 } } },
      { patch: { condition: { hp: 5, maxHp: 9 } } }, { lines: { food_1: { limiting: 'input:phosphor', effBatchesPerDay: 0 } } }, { patch: { limiting: 'storage_full' } }, { lines: { food_1: { on: false, effBatchesPerDay: 0 } } }, { lines: { food_1: { readyAt: later } } }];
    expect(new Set(troubles.map((options) => drawn(1, options))).size).toBe(troubles.length);
  });
});

describe('the sound of the farm', () => {
  it('comes from the machine that moves, and changes side with the view', () => {
    const { heard, tick, part } = sceneOf(3, 1), { room, start, narrow } = rooms.farm.place(3), view = new SideView(room, start, narrow), clips = new Set<string>(), hits = new Set<string>();
    view.resize(1440, 780);
    const near = view.shot();
    for (let i = 0; i < 90 * 20; i++) {
      const was = part('Water boom').position.x, angle = part('Jar ring').rotation.y;
      tick(0.05, () => true);
      for (const v of heard!.voices) {
        clips.add(v.clip);
        if (v.clip === 'room/jars' || v.clip === 'room/steam') expect(part('Jar ring').rotation.y).not.toBe(angle);
        if (v.clip === 'rake') expect(v.id).toBe('rake');
        if (v.id === 'boom') expect(part('Water boom').position.x).not.toBe(was);
        if (v.id === 'vats-3') expect(v.at[0]).toBeGreaterThan(linesAt(3)[2]!);
      }
      for (const s of heard!.strikes) hits.add(s.hit);
    }
    for (const clip of ['slide', 'room/stir', 'room/wash', 'room/leaves', 'tray', 'belt', 'room/jars', 'dose', 'room/steam', 'flare', 'sampler', 'wheel', 'room/sickle', 'rake', 'tap']) expect(clips, clip).toContain(clip);
    for (const clip of ['pump', 'jet', 'repair', 'furnace', 'gate', 'crusher', 'compressor']) expect(clips).not.toContain(clip);
    for (const hit of ['press', 'dip', 'step', 'lift', 'case']) expect(hits, hit).toContain(hit);
    const drum = [(DRUM.from + DRUM.to) / 2, DRUM.y, DRUM.z] as const, first = hear(drum, near, room).x;
    for (let i = 0; i < 6; i++) view.key('ArrowRight');
    expect(hear(drum, view.shot(), room).x).toBeLessThan(first);
  });
  it('winds down with the machines when the farm is paused, and leaves a silent hall', () => {
    const { heard, tick, read } = sceneOf(1, 1), run = (seconds: number) => { const clips = new Set<string>(), hits = new Set<string>(); for (let i = 0; i < seconds * 10; i++) { tick(0.1, () => true); for (const v of heard!.voices) clips.add(v.clip); for (const s of heard!.strikes) hits.add(s.hit); } return { clips, hits }; };
    expect(run(10).clips).toContain('belt');
    read!(sampleFarm(1, 0));
    run(6);
    const walk = run(90), wait = run(30);
    for (const clip of ['slide', 'room/stir', 'room/wash', 'belt', 'room/jars', 'room/leaves', 'room/steam', 'flare']) expect(walk.clips, clip).not.toContain(clip);
    expect(walk.hits).toContain('step');
    expect([...wait.clips, ...wait.hits]).toEqual([]);
    read!(sampleFarm(1, 1));
    expect(run(20).clips).toContain('belt');
  });
});
