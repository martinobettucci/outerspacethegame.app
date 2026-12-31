/** @spec docs/BACKLOG.md#O1-122 | docs/DAT.md §14.220 | docs/DESIGN_SYSTEM_APP.md §14.237 */
/** @verifies docs/BACKLOG.md#O1-122 | docs/DAT.md §14.220 | docs/DESIGN_SYSTEM_APP.md §14.237 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.220 | docs/DESIGN_SYSTEM_APP.md §14.231 | docs/ANIMATION.md §18 | docs/AUDIO_PLAN.md §13 */
/** @verifies docs/BACKLOG.md#O1-59 | docs/DAT.md §14.220 | docs/DESIGN_SYSTEM_APP.md §14.231 | docs/ANIMATION.md §18 | docs/AUDIO_PLAN.md §13 */
import { ALL_GEAR_KEYS, GEAR, roomCrewSize } from '@atg/shared';
import * as T from 'three';
import { describe, expect, it, vi } from 'vitest';
import { SHIPYARD_HITS } from '../../../interior/useRoomSound';
import { buildGear } from '../props';
import { Kit } from './kit';
import { hear } from './microphone';
import { openRoom } from './roomCheck';
import { rooms } from './rooms';
import { sampleYard } from './sampleRoom';
import { HULL_METRES } from './sidePlan';
import { byDay, daylightOf, lightOf, peopled, sourcesOf, underSky } from './standby';
import { bringMark, contentSignature, pickMark } from './stage';
import { SideView } from './view';
import { BAYS, BENCH, CRANE, DECK, lampsAt, railOf, roofOver, shownOf, SLIP, stockAt, tailOf } from './yardPlan';

type Options = NonNullable<Parameters<typeof sampleYard>[1]>;
const all = () => true, levels = [1, 2, 3] as const, hurt = { condition: { hp: 5, maxHp: 9 } };
const sceneOf = (level: number, options: Options = {}) => {
  const plan = sampleYard(level, options), scene = openRoom(rooms.shipyard.build, plan);
  scene.tick(0, all);
  const named = (name: string) => { const found: T.Object3D[] = []; scene.root.traverse((o) => { if (o.name === name) found.push(o); }); return found; };
  return { ...scene, plan, named, part: (name: string) => named(name)[0]!, people: () => named('Person') };
};
/** The places of everything that a machine moves. */
const pose = (root: T.Object3D) => { const out: string[] = []; root.traverse((o) => { if (/^(Weld|Crane|Plate clamp|Hull plate|Forming|Rolled|Gauge|Tool arm|Hand torch)/.test(o.name)) out.push([o.name, ...o.position.toArray(), ...o.quaternion.toArray(), ...o.scale.toArray(), ...(o instanceof T.InstancedMesh ? Array.from((o.instanceMatrix.array as Float32Array).slice(0, 16)) : [])].map((v) => (typeof v === 'number' ? v.toFixed(6) : v)).join(' ')); }); return out; };
const burning = (root: T.Object3D) => root.children.filter((o) => /^Lamp /.test(o.name) && o.visible).map((o) => o.name).sort().join();
/** The one piece of a draw that comes and goes. */
const there = (o: T.Object3D) => { let on = false; o.traverse((m) => { if (m instanceof T.InstancedMesh && m.visible && m.count) { const e = m.instanceMatrix.array as Float32Array; if (Math.hypot(e[0]!, e[1]!, e[2]!) > 0.5) on = true; } }); return on; };
/** Everything that a builder asks to draw, one line for each solid. */
function drawn(level: number, options: Options) {
  const lines: string[] = [], spies = (['part', 'box', 'rod', 'add'] as const).map((name) => {
    const real = Kit.prototype[name] as (...a: unknown[]) => unknown;
    return vi.spyOn(Kit.prototype, name).mockImplementation(function (this: Kit, ...a: unknown[]) { lines.push(name + JSON.stringify(a.map((v) => (v instanceof T.BufferGeometry ? v.type : v)))); return real.apply(this, a) as never; });
  });
  let lamps = '';
  try { lamps = burning(sceneOf(level, options).root); } finally { spies.forEach((s) => s.mockRestore()); }
  return [...lines, lamps];
}
/** What is drawn under one name. */
const under = (lines: string[], name: string) => { const out: string[] = []; let on = false; for (const l of lines) { if (l.startsWith('part[')) on = l.startsWith(`part["${name}"`); if (on) out.push(l); } return out.join('\n'); };
const screens = [[1440, 780, 345], [1095, 780, 0], [1152, 610, 314], [838, 610, 0], [1280, 480, 314], [915, 330, 314], [601, 330, 0], [740, 340, 314]] as const;

describe('inside the shipyard', () => {
  it.each(levels.flatMap((level) => ([[level, 'cargo m'], [level, null]] as const)))('level %i, slip with %s: each object of the list is found and picked on every screen', (level, hull) => {
    const { plan, marks, people } = sceneOf(level, { hull, item: 'trim_vanes' });
    expect(people()).toHaveLength(roomCrewSize(plan.crew, level));
    expect(new Set(marks.keys())).toEqual(new Set(plan.objects.map((o) => o.id)));
    const { room, start, narrow, deep } = rooms.shipyard.place(level), view = new SideView(room, start, narrow, deep);
    for (const [w, h, aside] of screens) {
      view.aside = aside;
      const top = w === 601 ? 136 : 92;
      view.resize(w, h);
      for (const [id, mark] of marks) for (const [i, pin] of mark.pins.entries()) {
        view.home();
        bringMark(view, mark, pin, top);
        const s = view.shot(), k = s.distance / (s.distance - pin.z), x = w / 2 + ((pin.x - s.x) * k * h) / s.tall, y = h / 2 - ((s.eye + (pin.y - s.eye) * k - s.middle) * h) / s.tall, where = `${id} ${i} at ${w} × ${h}`;
        expect(x, where).toBeGreaterThan(0); expect(x, where).toBeLessThan(w);
        expect(y, where).toBeLessThan(h); expect(y, where + ' below plate').toBeGreaterThanOrEqual(top - 1e-6);
        const origin = new T.Vector3(s.x, s.eye, s.distance);
        expect(pickMark(marks, new T.Ray(origin, pin.clone().sub(origin).normalize())), where).toBe(id);
      }
    }
  });
  it('keeps a place for every option of the building, at each level and in each state', () => {
    const goods = ['bulk-fuel_cells', 'bulk-steel_h', 'bulk-steel_l'], open = ['bench', 'desk-engine', 'desk-shift', 'slip'], serving: Options[] = [{ item: 'trim_vanes' }, { hull: null }, { status: 'suspended' }, { status: 'queued' }, { status: 'starved', waitingFor: ['steel_l'], stock: { steel_l: 0 } }, { patch: { runPct: 0 } }, { patch: hurt }, { workforce: 0 }];
    for (const level of levels) for (const options of serving) {
      const { marks, plan } = sceneOf(level, options), list = plan.objects.map((o) => o.id).sort(), want = [...open, ...goods, ...(level < 3 ? ['desk-level'] : [])].sort();
      expect(list, JSON.stringify(options)).toEqual(want); expect([...marks.keys()].sort(), JSON.stringify(options)).toEqual(want);
    }
    // While the building is out of service the panel closes its orders. What is left keeps its place too.
    for (const level of levels) for (const patch of [{ status: 'constructing', upgradeTo: level }, { status: 'retooling' }, { condition: { ...hurt.condition, repairDueAt: 1 } }, { condition: { hp: 0, maxHp: 9, abandoned: true } }]) {
      const { marks, plan } = sceneOf(level, { patch });
      expect([...marks.keys()].sort()).toEqual(plan.objects.map((o) => o.id).sort()); for (const id of goods) expect(marks.has(id), id).toBe(true);
    }
  }, 60_000);
  it('adds the plate rolls at the second level, the gauge and an easel at the third, and makes no furniture bigger', () => {
    const lines = levels.map((level) => drawn(level, { hull: null })), has = (name: string) => lines.map((l) => under(l, name) !== '');
    expect(has('roll stand')).toEqual([false, true, true]);
    expect(has('gauge rail')).toEqual([false, false, true]);
    expect(lines.map((l) => l.filter((x) => x.startsWith('part["easel"')).length)).toEqual([1, 1, 2]);
    // The dish and the storey of the control house come with the levels, its desk of plans does not change.
    for (const name of ['bay', 'control desk', 'plan desk', 'stand']) expect(new Set(lines.map((l) => under(l, name))).size, name).toBe(1);
    // The slip of the first two levels is the same one.
    for (const name of ['portal', 'rails', 'tower crane', 'jib crane']) expect(under(lines[0]!, name), name).toBe(under(lines[1]!, name));
  });
  it('puts the ordered hull on the slip at its size, and leaves the slip bare without an order', () => {
    for (const [level, hull, size] of [[1, 'civil s', 's'], [2, 'combat m', 'm'], [3, 'cargo l', 'l']] as const) {
      const { part, root } = sceneOf(level, { hull, done: 0.95 });
      root.updateMatrixWorld(true);
      const box = new T.Box3().setFromObject(part('Hull'), true);
      expect(box.max.x - box.min.x).toBeCloseTo(HULL_METRES[size], 1); expect(box.min.x).toBeCloseTo(SLIP.bow, 1);
    }
    const { named, part, tick } = sceneOf(3, { hull: null });
    expect([...named('Hull'), ...named('Frames')]).toEqual([]);
    for (let i = 0; i < 300; i++) { tick(0.1, all); expect(there(part('Weld light')) || there(part('Hull plate'))).toBe(false); }
  });
  it.each([[1, 'civil s'], [1, 'cargo m'], [3, 'combat s'], [3, 'cargo l']] as const)('level %i, %s: keeps every wheel of the portal on its rail, between the stops, from the first plate to the last work', (level, hull) => {
    for (const options of [{ hull: null }, ...[0.05, 0.425, 0.5, 0.7, 0.825, 0.97].map((done) => ({ hull, done }))] as Options[]) {
      const lines = drawn(level, options), solids = (name: string, kind: string) => under(lines, name).split('\n').filter((l) => l.startsWith(kind + '[')).map((l) => JSON.parse(l.slice(kind.length)) as [string, unknown, number[], number[], number]);
      const stops = solids('rails', 'box').filter(([, , , size]) => size[1] === 0.64).map(([, , at, size]) => [at[0]!, size[0]! / 2] as const), middle = stops.reduce((n, [x]) => n + x, 0) / stops.length;
      const wheels = solids('portal', 'rod').filter(([, , , , radius]) => radius === 0.18).map(([, , at]) => at[0]!);
      expect(stops).toHaveLength(4); expect(wheels.length).toBeGreaterThanOrEqual(8);
      const first = Math.max(...stops.filter(([x]) => x < middle).map(([x, half]) => x + half)), last = Math.min(...stops.filter(([x]) => x > middle).map(([x, half]) => x - half));
      expect(Math.min(...wheels) - 0.18, JSON.stringify(options)).toBeGreaterThan(first); expect(Math.max(...wheels) + 0.18, JSON.stringify(options)).toBeLessThan(last);
    }
  }, 60_000);
  it('puts each accessory on the bench in its own shape and at its own size', () => {
    const keys = ALL_GEAR_KEYS.filter((k) => GEAR[k]!.fabricator === 'shipyard'), size = (o: T.Object3D) => new T.Box3().setFromObject(o).getSize(new T.Vector3()).toArray().map((v) => +v.toFixed(3)), seen = new Set<string>();
    expect(keys.length).toBeGreaterThan(3);
    for (const item of keys) {
      const { part, root } = sceneOf(1, { hull: null, item });
      root.updateMatrixWorld(true);
      const box = new T.Box3().setFromObject(part('Article'));
      expect(size(part('Article')), item).toEqual(size(buildGear(item)));
      expect(box.min.y, item).toBeCloseTo(BENCH.top, 1);
      expect(Math.abs((box.min.x + box.max.x) / 2 - tailOf(1) - BENCH.dx), item).toBeLessThan(0.12);
      seen.add(size(part('Article')).join());
    }
    expect(seen.size).toBeGreaterThan(3);
    expect(sceneOf(1).named('Article')).toEqual([]);
  }, 60_000);
  it('keeps the engine on its stand until the hull takes it, in the kind that the yard is set to', () => {
    const stand = (options: Options) => { const lines = drawn(1, options); return lines.filter((l) => l.startsWith('part["engine')).length; }, waits = stand({ done: 0.3 });
    expect(stand({ done: 0.8 })).toBeLessThan(waits); expect(stand({ done: 0.95 })).toBeLessThan(waits); expect(stand({ hull: null })).toBe(waits);
    expect(new Set((['cold', 'hot', 'gas'] as const).map((engine) => drawn(1, { hull: null, engine }).join('\n'))).size).toBe(3);
  });
});

describe('the shipyard follows the readings', () => {
  it('shows the three stocks in their bays, and builds nothing', () => {
    const { root, part, read, plan, tick, people } = sceneOf(2, { hull: 'cargo m' }), before = [...root.children], crew = people(), names = ['Light steel', 'Heavy steel', 'Fuel cells'];
    for (let i = 0; i < 40; i++) tick(0.1, all);
    expect(read!(plan)).toBe(false);
    for (const n of [40, 1e6, 1, 0]) {
      const next = sampleYard(2, { hull: 'cargo m', stock: { steel_l: n, steel_h: n, fuel_cells: n } });
      expect(contentSignature(next)).toBe(contentSignature(plan));
      expect(read!(next)).toBe(true);
      names.forEach((name, i) => expect(part(name).userData.shown, name).toBe(shownOf(next.yard.feeds[i]!.share, stockAt(i).length)));
    }
    expect(names.map((n) => part(n).userData.shown)).toEqual([0, 0, 0]);
    expect(root.children).toEqual(before); expect(people().every((p, i) => p === crew[i])).toBe(true);
  });
  it('is built again only when what stands in it changes', () => {
    const sign = (level: number, o: Options) => contentSignature(sampleYard(level, o)), base = sign(2, { hull: 'cargo m', done: 0.6 });
    expect(sign(2, { hull: 'cargo m', done: 0.601, rate: 0.4, status: 'suspended' })).toBe(base);
    for (const other of [{ hull: 'cargo m', done: 0.7 }, { hull: 'civil m', done: 0.6 }, { hull: 'cargo s', done: 0.6 }, { hull: 'cargo m', done: 0.6, engine: 'hot' }, { hull: 'cargo m', done: 0.6, item: 'trim_vanes' }, { hull: null }] as Options[]) expect(sign(2, other)).not.toBe(base);
  });
  it('lights the column for its state and frames the bay of a missing good', () => {
    const { root, read, tick } = sceneOf(2, { hull: 'cargo m' }), before = [...root.children];
    const go = (o: Options) => { read!(sampleYard(2, { hull: 'cargo m', ...o })); tick(0.1, all); return burning(root); };
    expect(burning(root)).toBe('Lamp running');
    expect(go({ status: 'starved', waitingFor: ['steel_l'], stock: { steel_l: 0 } })).toBe('Lamp missing,Lamp steel_l');
    expect(go({ status: 'starved', waitingFor: ['fuel_cells'], stock: { fuel_cells: 0 } })).toBe('Lamp fuel_cells,Lamp missing');
    expect(go({ status: 'suspended' })).toBe('Lamp paused');
    expect(go({})).toBe('Lamp running');
    expect(root.children).toEqual(before);
    // Nothing asked for: no lens burns.
    expect(burning(sceneOf(2, { hull: null }).root)).toBe('');
    expect(burning(sceneOf(2, { workforce: 0 }).root)).toBe('');
  });
  it('shows on the front of the bench how much of the accessory is done', () => {
    const { part, read } = sceneOf(1, { item: 'trim_vanes', itemDone: 0 }), shown = () => part('Progress lamps').userData.shown as number;
    expect(shown()).toBe(0);
    for (const done of [0.1, 0.45, 0.99]) { read!(sampleYard(1, { item: 'trim_vanes', itemDone: done })); expect(shown()).toBe(Math.floor(done * 10 + 1e-9)); }
  });
  it('moves with the pace of the order, and never faster than at full work', () => {
    const way = (rate: number, level = 2) => { const { part, tick } = sceneOf(level, { hull: 'cargo m', rate }); let far = 0, was = part('Crane trolley').position.x; for (let i = 0; i < 900; i++) { tick(0.1, () => false); far += Math.abs(part('Crane trolley').position.x - was); was = part('Crane trolley').position.x; } return far; };
    const full = way(1);
    expect(full).toBeGreaterThan(15); expect(way(0.25)).toBeLessThan(full * 0.6); expect(way(0.25)).toBeGreaterThan(0);
  });
  it('works each station on its own: a stopped slip leaves the bench alone, and the other way round', () => {
    const moved = (o: Options) => { const { root, tick } = sceneOf(1, { item: 'trim_vanes', ...o }); const at = (re: RegExp) => pose(root).filter((l) => re.test(l)).join('\n'), slip = /^(Weld (mast|torch|head|trolley)|Crane)/, arm = /^Tool arm/, a = [at(slip), at(arm)]; for (let i = 0; i < 80; i++) tick(0.1, () => false); return [at(slip) !== a[0], at(arm) !== a[1]]; };
    expect(moved({})).toEqual([true, true]);
    expect(moved({ status: 'suspended' })).toEqual([false, true]);
    expect(moved({ itemStatus: 'suspended' })).toEqual([true, false]);
  });
});

describe('light and spark', () => {
  it.each([['cargo m', 0.6, 1], ['combat l', 0.3, 3], ['civil m', 0.8, 2]] as const)('%s at %d: burn only where the tip touches the hull, and never beat', (hull, done, level) => {
    const { part, tick, glows } = sceneOf(level, { hull, done }), light = glows.at(-1)!;
    let lit = 0, turns = 0, was = there(part('Weld light')), power = light.power;
    for (let i = 0; i < 1200; i++) {
      tick(0.05, all);
      const on = there(part('Weld light'));
      if (on !== was) turns++;
      if (on) lit++;
      // The lamp of the seam grows and dies: no step of it is seen as a flash.
      expect(Math.abs(light.power - power)).toBeLessThan(40 * 0.05 * 3 + 1e-6);
      power = light.power; was = on;
    }
    expect(lit).toBeGreaterThan(200);
    // Two changes for a seam, a seam takes seconds: far below two flashes a second.
    expect(turns).toBeLessThan(30);
  });
  it.each([['combat l', 0.3, 3], ['cargo m', 0.6, 1], ['cargo l', 0.6, 3], ['combat l', 0.6, 3], ['civil m', 0.8, 2]] as const)('%s at %d: the light of the portal lies on the hull itself', (hull, done, level) => {
    // The frames and the rim of the bulkhead, which the tests do not draw: the head follows them too.
    const add = Kit.prototype.add, rims: T.Mesh[] = [], spy = vi.spyOn(Kit.prototype, 'add').mockImplementation(function (this: Kit, ...a: Parameters<typeof add>) { if (a[2].type === 'BufferGeometry') { const rim = new T.Mesh(a[2].clone()); rim.position.y = DECK; rim.updateMatrixWorld(); rims.push(rim); } return add.apply(this, a); });
    const { root, part, named, tick } = (() => { try { return sceneOf(level, { hull, done }); } finally { spy.mockRestore(); } })();
    const solid = [...named('Hull'), ...rims], ray = new T.Raycaster(), at = new T.Matrix4(), tip = new T.Vector3();
    root.updateMatrixWorld(true);
    let checked = 0;
    for (let i = 0; i < 1200; i++) {
      tick(0.05, () => false);
      if (i % 40 || !there(part('Weld light'))) continue;
      part('Weld light').traverse((o) => { if (o instanceof T.InstancedMesh) { o.getMatrixAt(0, at); tip.setFromMatrixPosition(at); } });
      // The seam is the edge of the last plate: the surface is looked for on both sides of it.
      let gap = Infinity;
      for (const dx of [-0.2, -0.08, 0, 0.08, 0.2]) for (const dz of [-0.08, 0, 0.08]) {
        ray.set(new T.Vector3(tip.x + dx, tip.y + 0.25, tip.z + dz), new T.Vector3(0, -1, 0)); ray.far = 0.6;
        for (const q of ray.intersectObjects(solid, false)) gap = Math.min(gap, Math.abs(q.point.y - tip.y));
      }
      // Straight down: on the steep side of a hull it is more than the distance to the skin.
      expect(gap, `second ${i * 0.05}`).toBeLessThan(0.2); checked++;
    }
    expect(checked).toBeGreaterThan(5);
  });
  it('leave the torches at once when the slip stops', () => {
    const common: Options = { hull: 'civil m', done: 0.5 }, { named, part, read, tick, heard } = sceneOf(2, common), hand = () => named('Hand torch light').some((o) => o.visible);
    let i = 0;
    while (!hand() && i++ < 1200) tick(0.1, all);
    expect(hand()).toBe(true);
    read!(sampleYard(2, { ...common, status: 'suspended' }));
    tick(0.05, all);
    expect(hand()).toBe(false); expect(heard!.voices.filter((v) => v.clip === 'repair' && v.id !== 'weld')).toEqual([]);
    for (let n = 0; n < 40; n++) tick(0.1, all);
    expect(there(part('Weld light'))).toBe(false);
  });
  it('brings no plate to a hull that takes its engine, nor to a closed one', () => {
    for (const [done, brings] of [[0.05, true], [0.3, true], [0.6, true], [0.8, false], [0.95, false]] as const) {
      const { part, tick } = sceneOf(1, { done }), x = part('Crane trolley').position.x;
      let moved = false, full = false;
      for (let i = 0; i < 600; i++) { tick(0.1, () => false); moved ||= Math.abs(part('Crane trolley').position.x - x) > 0.01; full ||= there(part('Hull plate')); }
      expect([moved, full], `${done}`).toEqual([brings, brings]);
    }
  });
  it('do not burn in the keel, on a closed hull, nor without an order', () => {
    for (const o of [{ done: 0.05 }, { done: 0.95 }, { hull: null }] as Options[]) { const { part, tick } = sceneOf(1, o); for (let i = 0; i < 300; i++) { tick(0.1, all); expect(there(part('Weld light'))).toBe(false); } }
  });
  it('carry a plate over nobody: the crew is never in the strip of the crane', () => {
    const { people, tick, part } = sceneOf(3, { hull: 'cargo l', done: 0.6 });
    let carried = 0;
    for (let i = 0; i < 1200; i++) {
      tick(0.1, all); if (there(part('Hull plate'))) carried++;
      for (const p of people()) if (p.position.x > CRANE.from && p.position.x < 42) expect(p.position.z > CRANE.near + 0.3 || p.position.z < CRANE.far - 0.3, `${p.position.x} ${p.position.z}`).toBe(true);
    }
    expect(carried).toBeGreaterThan(200);
  }, 60_000);
});

describe('the shipyard while it stands', () => {
  const stops: [string, Options][] = [['missing', { status: 'starved', waitingFor: ['steel_l'], stock: { steel_l: 0 } }], ['suspended', { status: 'suspended' }], ['paused', { patch: { runPct: 0 } }], ['idle', { hull: null }]];
  it.each(stops)('%s from the first look: the crew under its lamps, every machine at rest', (state, options) => {
    for (const level of levels) {
      const { root, people, tick, service, shafts, plan, heard, named: _, part: __, ...rest } = sceneOf(level, options), before = pose(root), under = lampsAt(level), lamps = [...under.front.map((l) => l.x), under.bow.x, under.stern.x, under.engine.x - 0.7, under.house.x];
      expect(plan.yard.state).toBe(state);
      const light = sourcesOf({ ...rest, shafts, service }, { hall: 0, wait: 1 });
      expect(light.pools).toHaveLength(lamps.length); expect(light.openings).toEqual([]);
      for (const p of people()) expect(Math.min(...lamps.map((x) => Math.abs(p.position.x - x))), `${p.position.x}`).toBeLessThan(4.6);
      for (let i = 0; i < 100; i++) { tick(0.1, all); expect([...heard!.voices, ...heard!.strikes]).toEqual([]); }
      expect(pose(root)).toEqual(before);
    }
  });
  it('gathers everybody and sends them back, with the same people, bodies and models', () => {
    const common: Options = { hull: 'civil m', done: 0.5 }, { root, read, tick, people } = sceneOf(2, common), before = [...root.children], crew = people();
    for (let i = 0; i < 100; i++) tick(0.1, all);
    expect(read!(sampleYard(2, { ...common, status: 'suspended' }))).toBe(true);
    const places = () => people().map((p) => p.position.toArray().map((v) => v.toFixed(3)).join()).join('|');
    let was = '', seconds = 0;
    while (places() !== was && seconds < 90) { was = places(); for (let i = 0; i < 40; i++) tick(0.1, all); seconds += 4; }
    expect(seconds).toBeLessThan(80);
    expect(read!(sampleYard(2, common))).toBe(true);
    for (let i = 0; i < 400; i++) tick(0.1, all);
    expect(places()).not.toBe(was); expect(root.children).toEqual(before); expect(people().every((p, i) => p === crew[i])).toBe(true);
  }, 60_000);
  it('is there at once, both ways, when nothing may move', () => {
    const common: Options = { hull: 'combat l', done: 0.5 }, { root, read, tick } = sceneOf(3, common);
    expect(read!(sampleYard(3, { ...common, status: 'suspended' }), true)).toBe(true);
    tick(0, all);
    const rest = pose(root);
    for (let i = 0; i < 50; i++) tick(0.1, all);
    expect(pose(root)).toEqual(rest);
    expect(read!(sampleYard(3, common), true)).toBe(true);
    for (let i = 0; i < 50; i++) tick(0.1, all);
    expect(pose(root)).not.toEqual(rest);
  });
});

describe('a shipyard that nobody serves', () => {
  it.each([
    ['no crew', { workforce: 0 }], ['works', { patch: { status: 'constructing', upgradeTo: 3 } }], ['engine setting', { patch: { status: 'retooling' } }],
    ['repair', { patch: { condition: { ...hurt.condition, repairDueAt: 1 } } }], ['abandoned', { patch: { condition: { hp: 0, maxHp: 9, abandoned: true } } }],
  ] as [string, Options][])('is still, dark, silent and empty: %s', (_, options) => {
    const { root, tick, heard, shafts, glows, openings, people, part, named } = sceneOf(2, { hull: 'cargo m', ...options }), before = pose(root);
    expect(people()).toEqual([]);
    expect(shafts.every((s) => !s.power) && glows.every((g) => !g.power)).toBe(true);
    expect(openings).toEqual([]);
    // The lamps are out, the day is not: sky and land stay as they are over the colony.
    expect(named('Sky')).toHaveLength(1);
    for (let i = 0; i < 200; i++) tick(0.1, all);
    expect(pose(root)).toEqual(before);
    expect([...heard!.strikes, ...heard!.voices]).toEqual([]);
    // The hull and the stocks are still there.
    expect(named('Hull').length).toBeGreaterThan(0); expect(part('Light steel').userData.shown).toBeGreaterThan(0);
  });
  it('is told apart from each other trouble at first sight', () => {
    const troubles: Options[] = [{}, { patch: { status: 'constructing', upgradeTo: 2 } }, { patch: { status: 'retooling' } }, { patch: { condition: { ...hurt.condition, repairDueAt: 1 } } }, { patch: hurt },
      { status: 'starved', waitingFor: ['steel_l'], stock: { steel_l: 0 } }, { status: 'starved', waitingFor: ['fuel_cells'], stock: { fuel_cells: 0 } }, { status: 'suspended' }, { hull: null }, { workforce: 0 }];
    expect(new Set(troubles.map((options) => drawn(1, options).join('\n'))).size).toBe(troubles.length);
  });
});

describe('the weather', () => {
  const falls = (['rain', 'snow', 'dust'] as const).flatMap((kind) => levels.map((level) => ({ kind, level })));
  it.each(falls)('level $level: $kind falls from over the cranes in the open, never under a roof nor under the plates', ({ level, kind }) => {
    const hull = (['cargo m', 'civil m', 'cargo l'] as const)[level - 1]!, { root, named, tick } = sceneOf(level, { hull, done: 0.95, outside: { daylight: 0.6, fall: { kind, strength: 1 } } }), drops = named('Fall ' + kind) as T.InstancedMesh[], m = new T.Matrix4(), box = new T.Box3();
    root.updateMatrixWorld(true);
    box.setFromObject(named('Hull')[0]!, true);
    let open = 0, high = 0, dry = 0;
    for (let i = 0; i < 20; i++) {
      tick(0.5, all);
      for (const mesh of drops) for (let j = 0; j < mesh.count; j++) {
        mesh.getMatrixAt(j, m);
        if (m.getMaxScaleOnAxis() < 0.01) continue;
        m.premultiply(mesh.matrixWorld);
        const [x, y, z] = [m.elements[12]!, m.elements[13]!, m.elements[14]!], roof = roofOver(level, x, z);
        if (y > railOf(level)) high++;
        if (roof !== null) { expect(y).toBeGreaterThan(roof); dry++; } else open++;
        if (x > box.min.x + 1 && x < box.max.x - 1 && Math.abs(z - SLIP.z) < 0.5) expect(y).toBeGreaterThan(DECK + 1);
      }
    }
    expect(open).toBeGreaterThan(1000); expect(high).toBeGreaterThan(500); expect(dry).toBeGreaterThan(500);
  });
  it('stops nobody: rain, snow and dust change neither the crew nor a machine', () => {
    const at = (outside?: Options['outside']) => { const { root, tick, people } = sceneOf(2, { outside }); for (let i = 0; i < 300; i++) tick(0.1, all); return [pose(root), people().map((p) => p.position.toArray())]; };
    expect(at({ daylight: 1, fall: { kind: 'rain', strength: 1 } })).toEqual(at());
  });
  it('comes and goes, day and night too, without a new build, and goes on with nobody there', () => {
    const { root, plan, read, tick, named } = sceneOf(2), before = [...root.children], sky = named('Sky')[0] as T.Mesh, day = () => (sky.material as T.ShaderMaterial).uniforms.day!.value as number, next = (outside: Options['outside']) => { const p = sampleYard(2, { outside }); expect(contentSignature(p)).toBe(contentSignature(plan)); return read!(p); };
    expect(day()).toBe(1); expect(named('Stars')[0]!.visible).toBe(false);
    expect(next({ daylight: 0, fall: null })).toBe(true); expect(day()).toBe(0); expect(named('Stars')[0]!.visible).toBe(true);
    expect(next({ daylight: 1, fall: { kind: 'snow', strength: 0.5 } })).toBe(true); expect(named('Fall snow').every((o) => o.visible)).toBe(true); expect(day()).toBeLessThan(1);
    expect(next({ daylight: 1, fall: null })).toBe(true); expect(named('Fall snow').some((o) => o.visible)).toBe(false); expect(next({ daylight: 1, fall: null })).toBe(false);
    tick(0.1, all); expect(root.children).toEqual(before);
    const empty = sceneOf(2, { workforce: 0, outside: { daylight: 0.5, fall: { kind: 'rain', strength: 1 } } }), first = (empty.named('Fall rain')[0] as T.InstancedMesh), was = [...(first.instanceMatrix.array as Float32Array)].join();
    empty.tick(0.2, all); expect([...(first.instanceMatrix.array as Float32Array)].join()).not.toBe(was);
  });
});

describe('the light of the open yard', () => {
  const { mood } = rooms.shipyard, lit = (options: Options, level = 1) => { const plan = sampleYard(1, options); return byDay(lightOf(mood, plan.active && plan.crew > 0, level, underSky(plan)), mood.keyColor, daylightOf(plan)); };
  it('is that of the hour of its world: a stop or an empty yard puts out the lamps, never the sky', () => {
    for (const daylight of [0, 0.5, 1]) {
      const outside = { daylight, fall: null }, open = lit({ outside });
      expect(open).toMatchObject({ hall: 1, wait: 0 });
      expect(lit({ outside, workforce: 0 })).toEqual({ ...open, hall: 0 }); expect(lit({ outside }, 0)).toEqual({ ...open, hall: 0, wait: 1 });
    }
    expect(lit({ outside: { daylight: 0, fall: null } }).key).toBeLessThan(lit({ outside: { daylight: 1, fall: null } }).key);
  });
  it('leaves no lamp lit with nobody there, and its picture goes on for the rain only', () => {
    const { shafts, pools, glows, lamps, openings } = sceneOf(3, { workforce: 0 }), dark = sourcesOf({ shafts, pools, glows, lamps, openings }, lightOf(mood, false, 1, true));
    expect([...dark.pools, ...dark.glows].every((l) => l.power === 0)).toBe(true); expect([...dark.shafts, ...dark.openings]).toEqual([]);
    expect(peopled(sampleYard(1))).toBe(true); expect(peopled(sampleYard(1, { workforce: 0 }))).toBe(false);
    expect(peopled(sampleYard(1, { workforce: 0, outside: { daylight: 1, fall: { kind: 'snow', strength: 0.2 } } }))).toBe(true);
  });
});

describe('the sound of the shipyard', () => {
  const listen = (level: number, options: Options, seconds: number) => {
    const { heard, tick } = sceneOf(level, options), clips = new Set<string>(), hits = new Set<string>();
    for (let i = 0; i < seconds * 10; i++) { tick(0.1, all); for (const v of heard!.voices) { clips.add(v.clip); expect(v.power).toBeLessThanOrEqual(1); } for (const s of heard!.strikes) hits.add(s.hit); }
    return { clips, hits };
  };
  it('comes from the torch, the crane, the plates and the crew', () => {
    const { clips, hits } = listen(1, {}, 130);
    for (const clip of ['repair', 'room/crane', 'room/hoist', 'room/servo']) expect(clips, clip).toContain(clip);
    for (const hit of ['hook', 'plate', 'step', 'lift', 'case']) expect(hits, hit).toContain(hit);
    // The page loads these recordings and no other: one that is missing there would be silent.
    for (const hit of hits) expect(SHIPYARD_HITS, hit).toContain(hit);
  });
  it('adds the rolls for a medium hull and the gauge for a large one', () => {
    expect(listen(2, { hull: 'cargo m' }, 40).clips).toContain('rolling'); expect(listen(2, { hull: 'cargo s' }, 40).clips).not.toContain('rolling');
    expect(listen(3, { hull: 'combat l' }, 40).clips).toContain('room/rail'); expect(listen(3, { hull: 'combat m' }, 40).clips).not.toContain('room/rail');
  });
  it('winds down when the yard stops, and changes side with the view', () => {
    const { heard, tick, read } = sceneOf(1), run = (seconds: number) => { const clips = new Set<string>(); for (let i = 0; i < seconds * 10; i++) { tick(0.1, all); for (const v of heard!.voices) clips.add(v.clip); } return clips; };
    expect(run(60)).toContain('room/crane');
    read!(sampleYard(1, { status: 'suspended' }));
    run(6);
    expect(run(60)).not.toContain('room/crane'); expect([...run(20)]).toEqual([]);
    const { room, start, narrow, deep } = rooms.shipyard.place(1), view = new SideView(room, start, narrow, deep);
    view.resize(1440, 780);
    const at = [BAYS[2].x, 2, CRANE.z] as const, first = hear(at, view.shot(), room).x;
    for (let i = 0; i < 6; i++) view.key('ArrowRight');
    expect(hear(at, view.shot(), room).x).toBeLessThan(first);
  });
});
