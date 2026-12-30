/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.211 | docs/DESIGN_SYSTEM_APP.md §14.222 | docs/ANIMATION.md §18 | docs/AUDIO_PLAN.md §13 */
/** @verifies docs/BACKLOG.md#O1-59 | docs/DAT.md §14.211 | docs/DESIGN_SYSTEM_APP.md §14.222 | docs/ANIMATION.md §18 | docs/AUDIO_PLAN.md §13 */
import { ALL_RESOURCE_IDS, roomCrewSize } from '@atg/shared';
import * as T from 'three';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { MARKET_HITS } from '../../../interior/useRoomSound';
import { Kit } from './kit';
import { LARGEST } from './marketCrate';
import { lotName } from './marketFloor';
import { BENCH, cabinAt, COLUMN, countersAt, DAIS, LIFT, REST, SCALES } from './marketPlan';
import { hear } from './microphone';
import { openRoom } from './roomCheck';
import { rooms } from './rooms';
import { busySlots, sampleLots, sampleMarket, type SampleSlot } from './sampleRoom';
import { bringMark, contentSignature, pickMark } from './stage';
import { SideView } from './view';

// The shapes of a good weigh many thousand triangles: the picture is read here with a crate of its size.
vi.mock('../stock/specimen', async () => { const { crate } = await import('./marketCrate'); return { specimen: (key: string) => { const group = crate(); group.name = 'specimen-' + key; return { group }; } }; });
vi.mock('../decodedPicture', () => ({ loadPicture: () => new Promise(() => undefined), readyForCard: () => new Promise(() => undefined), closePicture: () => undefined }));
beforeAll(() => {
  const pen: unknown = new Proxy({}, { get: (_, n) => (n === 'measureText' ? (s: string) => ({ width: s.length * 40 }) : n === 'getImageData' || n === 'createImageData' ? (_x: number, _y: number, w = 1, h = 1) => ({ data: new Uint8ClampedArray(w * h * 4) }) : () => ({ addColorStop: () => undefined })), set: () => true });
  vi.stubGlobal('document', { createElement: () => ({ width: 1, height: 1, getContext: () => pen }), createElementNS: () => ({ addEventListener: () => undefined }) });
});
afterAll(() => { vi.unstubAllGlobals(); });

type Options = Parameters<typeof sampleMarket>[2];
const all = () => true, levels = [1, 2, 3] as const, END = '2030-01-01T00:00:00Z';
const trades: SampleSlot = { give: 'water', get: 'steel_l', dailyT: 60 }, still: SampleSlot = { give: 'water', get: 'steel_l' }, spent: SampleSlot = { give: 'water', get: 'steel_l', dailyT: 100 }, pool: SampleSlot = { x: 'gold', y: 'fuel_hot', rx: 90, ry: 45, dailyT: 40 };
const sale = (kind: keyof typeof sampleLots, sealed = false): SampleSlot => ({ lot: sampleLots[kind], ...(sealed ? { endsAt: END } : {}) });
const sceneOf = (level: number, slots: readonly SampleSlot[] = busySlots(level), options: Options = {}) => {
  const plan = sampleMarket(level, slots, options), scene = openRoom(rooms.market.build, plan);
  scene.tick(0, all);
  const named = (name: string) => scene.root.children.filter((o) => o.name === name);
  return { ...scene, plan, named, part: (name: string) => named(name)[0]!, people: () => named('Person'), good: (n: number, side: 'in' | 'out') => named(`Good ${n} ${side}`)[0] };
};
type Scene = ReturnType<typeof sceneOf>;
const run = (s: Scene, seconds: number, each: () => void = () => undefined) => { for (let i = 0; i < seconds * 10; i++) { s.tick(0.1, all); each(); } };
const burning = (root: T.Object3D) => root.children.filter((o) => /^Lamp /.test(o.name) && o.visible).map((o) => o.name).sort().join();
/** Everything that a builder asks to draw, one line for each solid. */
function drawn(level: number, slots: readonly SampleSlot[], options: Options = {}) {
  const lines: string[] = [], spies = (['part', 'box', 'rod', 'add', 'ribs'] as const).map((name) => {
    const real = Kit.prototype[name] as (...a: unknown[]) => unknown;
    return vi.spyOn(Kit.prototype, name).mockImplementation(function (this: Kit, ...a: unknown[]) { lines.push(name + JSON.stringify(a.map((v) => (v instanceof T.BufferGeometry ? v.type : v)))); return real.apply(this, a) as never; });
  });
  let rest = '';
  try { const s = sceneOf(level, slots, options); rest = burning(s.root) + s.root.children.filter((o) => /^(Good|Lot)/.test(o.name)).map((o) => o.name + o.position.toArray().map((v) => v.toFixed(2)).join(' ')).join(); } finally { spies.forEach((s) => s.mockRestore()); }
  return [...lines, rest];
}
/** What is drawn under one name. */
const under = (lines: string[], name: string) => { const out: string[] = []; let on = false; for (const l of lines) { if (l.startsWith('part[')) on = l.startsWith(`part["${name}"`); if (on) out.push(l); } return out.join('\n'); };
const screens = [[1440, 780, 345], [1095, 780, 0], [1152, 610, 314], [838, 610, 0], [1280, 480, 314], [915, 330, 314], [601, 330, 0], [740, 340, 314]] as const;

describe('inside the market', () => {
  it.each(levels.flatMap((level) => [[level, 'busy', busySlots(level)], [level, 'sales', [sale('item', true), sale('ship'), pool].slice(0, level)]] as [number, string, SampleSlot[]][]))('level %i, %s: each object of the list is found and picked on every screen', (level, _, slots) => {
    const { plan, marks, people } = sceneOf(level, slots);
    expect(people()).toHaveLength(roomCrewSize(plan.crew, level) + plan.market!.customers.length);
    expect(new Set(marks.keys())).toEqual(new Set(plan.objects.map((o) => o.id)));
    const { room, start, narrow } = rooms.market.place(level), view = new SideView(room, start, narrow);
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
  it('adds the auction floor and the pools at the second level, the panoramic lift at the third, and never bigger furniture', () => {
    const lines = levels.map((level) => drawn(level, [still, still, still].slice(0, level))), has = (name: string) => lines.map((l) => under(l, name) !== '');
    for (const name of ['counter 1', 'scales 1', 'arch 1', 'awning 1', 'globe', 'portal']) expect(has(name), name).toEqual([true, true, true]);
    for (const name of ['counter 2', 'pool columns 1', 'pool columns 2', 'auction dais', 'great bell', 'rostrum', 'seat']) expect(has(name), name).toEqual([false, true, true]);
    for (const name of ['counter 3', 'pool columns 3', 'panoramic lift', 'crescent', 'lift cabin']) expect(has(name), name).toEqual([false, false, true]);
    for (const name of ['counter 1', 'scales 1', 'arch 1', 'awning 1', 'globe', 'globe desk']) expect(new Set(lines.map((l) => under(l, name))).size, name).toBe(1);
  });
  it('shows every good at its own size, in a crate that is never too small', async () => {
    const { specimen } = await vi.importActual<typeof import('../stock/specimen')>('../stock/specimen');
    for (const key of ALL_RESOURCE_IDS) {
      const { group } = specimen(key); group.scale.setScalar(1); group.updateMatrixWorld(true);
      const size = new T.Box3().setFromObject(group).getSize(new T.Vector3());
      for (const axis of ['x', 'y', 'z'] as const) { expect(size[axis], key + axis).toBeLessThanOrEqual(LARGEST[axis]); expect(size[axis], key + axis).toBeGreaterThan(0.4); }
    }
    // Between the two rods of a pan, and on the plate of a lift.
    expect(LARGEST.x / 2).toBeLessThan(0.7); expect(LARGEST.x / 2).toBeLessThan(LIFT.x); expect(LARGEST.z / 2).toBeLessThan(LIFT.z); expect(SCALES.pan + LARGEST.y).toBeLessThan(SCALES.pan + SCALES.yoke);
    const g = sceneOf(1, [still]).good(1, 'in')!;
    expect(new T.Box3().setFromObject(g).getSize(new T.Vector3()).toArray().map((v) => +v.toFixed(2))).toEqual([LARGEST.x, LARGEST.y, LARGEST.z]);
  });
  it('shows what each slot really trades, and only that', () => {
    const { root, good } = sceneOf(3, [trades, null, pool]), what = (o: T.Object3D | undefined) => { const names: string[] = []; o!.traverse((q) => names.push(q.name)); return names.find((n) => n.startsWith('specimen-')); };
    expect([what(good(1, 'in')), what(good(1, 'out')), what(good(3, 'in')), what(good(3, 'out'))]).toEqual(['specimen-water', 'specimen-steel_l', 'specimen-gold', 'specimen-fuel_hot']);
    expect(root.children.filter((o) => o.name.startsWith('Good'))).toHaveLength(4);
  });
  it('puts a lot under the great bell only while a sealed auction runs, and never somebody under glass', () => {
    const place = (slots: SampleSlot[], i: number) => sceneOf(2, slots).part(lotName(i))?.position.toArray();
    expect(place([sale('ship', true), still], 0)).toEqual([DAIS.x, DAIS.top, DAIS.z]);
    expect(place([sale('ship'), still], 0)![0]).toBeCloseTo(countersAt(2)[0]! + 0.42);
    // Only the first to end is under the great bell: another one stays at its counter.
    const both = sceneOf(3, [{ ...sale('unit', true), endsAt: '2031-01-01T00:00:00Z' } as SampleSlot, sale('item', true), null]);
    expect(both.part(lotName(1)).position.x).toBe(DAIS.x); expect(both.part(lotName(0)).position.x).toBeLessThan(countersAt(3)[0]! + 1);
    expect(sceneOf(2, [still, null]).root.children.some((o) => o.name.startsWith('Lot '))).toBe(false);
    const person = sceneOf(2, [sale('npc', true), null]), empty = sceneOf(2, [sale('item', true), null]);
    expect(person.people()).toHaveLength(empty.people().length); person.part(lotName(0)).traverse((o) => expect(o).not.toBeInstanceOf(T.SkinnedMesh));
  });
  it('keeps every lot inside its bell', () => {
    for (const kind of Object.keys(sampleLots) as (keyof typeof sampleLots)[]) for (const sealed of [true, false]) {
      const { part, root } = sceneOf(2, [sale(kind, sealed), null]), lot = part(lotName(0)); root.updateMatrixWorld(true);
      // Outside a browser the kits of the check have no shape of their own: their volumes are measured by `roomCheck`.
      const box = new T.Box3().setFromObject(lot); if (box.isEmpty()) continue;
      const size = box.getSize(new T.Vector3()); expect(size.y, kind).toBeLessThan(sealed ? 2.01 : 0.67); expect(Math.max(size.x, size.z), kind).toBeLessThan(sealed ? 2.85 : 0.67); expect(box.min.y, kind).toBeGreaterThan(lot.position.y);
    }
  });
});

describe('the market follows the readings', () => {
  it('lets the goods go only while the slot trades, quicker as it nears its limit', () => {
    const lap = (dailyT: number) => { const s = sceneOf(1, [{ give: 'water', get: 'steel_l', dailyT }]), g = s.good(1, 'in')!; let far = 0, was = g.position.clone(); run(s, 60, () => { far += g.position.distanceTo(was); was = g.position.clone(); }); return far; };
    expect(lap(0)).toBe(0); expect(lap(5)).toBeGreaterThan(1); expect(lap(90)).toBeGreaterThan(lap(5) * 1.4);
  });
  it('is lit, staffed and still on a day without a trade', () => {
    const s = sceneOf(3, [still, null, { ...pool, dailyT: 0 } as SampleSlot], { hulls: [] }), moving = () => s.root.children.filter((o) => /^(Beam|Good|Cabin)/.test(o.name)).map((o) => [...o.position.toArray(), o.rotation.z]).join(), before = moving();
    expect(s.shafts.every((l) => l.power > 0) && s.glows.some((g) => g.power > 0)).toBe(true); expect(s.people()).toHaveLength(24);
    run(s, 30); expect(moving()).toBe(before);
  });
  it('brings what it buys in and takes what it sells out', () => {
    const s = sceneOf(1, [{ give: 'water', get: 'steel_l', dailyT: 99 }]), give = s.good(1, 'in')!, get = s.good(1, 'out')!; let a = give.position.z, b = get.position.z, came = 0, went = 0;
    run(s, 100, () => { if (give.position.y > 0.2 && give.position.z > SCALES.z) came += a - give.position.z; if (get.position.y > 0.2 && get.position.z > SCALES.z) went += get.position.z - b; a = give.position.z; b = get.position.z; });
    expect(came).toBeGreaterThan(1.5); expect(went).toBeGreaterThan(1.5);
  });
  it('fills the two glasses of a pool as its two reserves, and builds nothing', () => {
    const s = sceneOf(3, [trades, still, pool]), before = [...s.root.children], tall = () => (['in', 'out'] as const).map((side) => s.part('Reserve 3 ' + side).scale.y / (COLUMN.height - 0.03));
    expect(tall()[0]).toBeCloseTo(1); expect(tall()[1]).toBeCloseTo(0.5);
    const next = sampleMarket(3, [trades, still, { ...pool, rx: 10, ry: 40 } as SampleSlot]);
    expect(contentSignature(next)).toBe(contentSignature(s.plan)); expect(s.read!(next)).toBe(true); expect(s.read!(next)).toBe(false);
    expect(tall()[0]).toBeCloseTo(0.25); expect(tall()[1]).toBeCloseTo(1); expect(s.root.children).toEqual(before);
    expect(s.named('Reserve 1 in')).toEqual([]);
  });
  it('builds again when a counter closes, changes its goods or its customers, never for another trade', () => {
    const sign = (slots: SampleSlot[], options: Options = {}) => contentSignature(sampleMarket(2, slots, options)), base = sign([trades, still]);
    expect(sign([{ ...trades, dailyT: 12 } as SampleSlot, still], { stock: { water: 1, steel_l: 9 } })).toBe(base);
    for (const other of [sign([spent, still]), sign([null, still]), sign([trades, still], { hulls: [] }), sign([trades, still], { stock: { water: 9 } }), sign([{ ...trades, get: 'gold' } as SampleSlot, still])]) expect(other).not.toBe(base);
  });
  it('tells each kind of counter apart by its shape', () => {
    const kinds: [string, SampleSlot, Options][] = [['trades', trades, {}], ['free', null, {}], ['limit', spent, {}], ['bare', trades, { stock: { water: 5 } }], ['pool', pool, {}], ['sale', sale('item'), {}], ['auction', sale('item', true), {}]];
    const looks = kinds.map(([, slot, options]) => drawn(2, [slot, null], { hulls: [], ...options }));
    expect(new Set(looks.map((l) => l.join('\n'))).size).toBe(kinds.length);
    expect(looks.map((l) => under(l, 'shutter 1') !== '')).toEqual([false, true, true, false, false, false, false]);
    expect(looks.map((l) => under(l, 'counter bell 1') !== '')).toEqual([false, false, false, false, false, true, true]);
    expect(looks.map((l) => l.at(-1)!.match(/Lamp \w+ \d/)?.[0])).toEqual([undefined, undefined, 'Lamp limit 1', 'Lamp bare 1', undefined, undefined, undefined]);
    // Nothing to hand out: that pan is empty, and the other good waits at the front.
    const bare = sceneOf(1, [trades], { stock: { water: 5 } }); expect(bare.good(1, 'out')).toBeUndefined(); expect(bare.good(1, 'in')!.position.z).toBeCloseTo(LIFT.front); run(bare, 20); expect(bare.good(1, 'in')!.position.z).toBeCloseTo(LIFT.front);
    const limit = sceneOf(1, [spent]); expect(limit.good(1, 'in')!.position.z).toBeCloseTo(SCALES.z); expect(limit.good(1, 'out')!.position.z).toBeCloseTo(SCALES.z);
  });
  it('moves the cabin of the third level only while something is traded', () => {
    const s = sceneOf(3, [trades, null, null]), cabin = s.part('Cabin'); let high = 0; run(s, 80, () => { high = Math.max(high, cabin.position.y); }); expect(high).toBeGreaterThan(5);
    const calm = sceneOf(3, [still, null, null]); run(calm, 30); expect(calm.part('Cabin').position.y).toBeCloseTo(cabinAt(REST));
  });
  it('shows the customers of the reading and nobody else', () => {
    for (const hulls of [[], ['s'], ['l', 'l', 'l']] as const) { const { plan, people, root } = sceneOf(2, [trades, sale('unit', true)], { hulls }); expect(people()).toHaveLength(18 + plan.market!.customers.length); if (!hulls.length) expect(plan.market!.customers).toEqual([]); void root; }
    const { people, plan } = sceneOf(2, [trades, sale('unit', true)], { hulls: ['l', 'l', 'l'] });
    expect(people().filter((p) => Math.abs(p.position.z - BENCH.z) < 0.7 && Math.abs(p.position.x - DAIS.x) < 2)).toHaveLength(plan.market!.customers.filter((c) => c.place === 'bench').length);
  });
  it('never changes a light with the clock', () => { const s = sceneOf(3), light = () => burning(s.root) + s.glows.map((g) => g.power).join(), before = light(); run(s, 40, () => expect(light()).toBe(before)); });
});

describe('a market that nobody serves', () => {
  it.each([
    ['no crew', { workforce: 0 }], ['closed', { active: false }], ['works', { patch: { status: 'constructing', upgradeTo: 3 } }],
    ['repair', { patch: { condition: { hp: 5, maxHp: 9, repairDueAt: 1 } } }], ['abandoned', { patch: { condition: { hp: 0, maxHp: 9, abandoned: true } } }],
  ] as [string, Options][])('is still, dark, silent and empty: %s', (_, options) => {
    const { tick, heard, shafts, glows, openings, people, named, root } = sceneOf(3, busySlots(3), options), pose = () => { root.updateMatrixWorld(true); const out: number[] = []; root.traverse((o) => { out.push(...o.matrixWorld.elements); }); return out.join(); }, before = pose();
    expect([...people(), ...named('Yard')]).toEqual([]);
    expect(shafts.every((s) => !s.power) && glows.every((g) => !g.power)).toBe(true);
    expect(openings).toEqual([]); expect(burning(root)).toBe('');
    for (let i = 0; i < 100; i++) tick(0.1, all);
    expect(pose()).toBe(before);
    expect([...heard!.strikes, ...heard!.voices]).toEqual([]);
  });
  it('is told apart from each other trouble at first sight', () => {
    const troubles: Options[] = [{}, { patch: { status: 'constructing', upgradeTo: 2 } }, { patch: { condition: { hp: 5, maxHp: 9, repairDueAt: 1 } } }, { patch: { condition: { hp: 5, maxHp: 9 } } }, { stock: { water: 9 } }, { workforce: 0 }];
    expect(new Set(troubles.map((options) => drawn(1, [trades], options).join('\n'))).size).toBe(troubles.length);
  });
});

describe('the sound of the market', () => {
  const listen = (s: Scene, seconds: number) => {
    const clips = new Set<string>(), hits = new Set<string>();
    run(s, seconds, () => { for (const v of s.heard!.voices) { clips.add(v.clip); expect(v.power).toBeLessThan(0.45); } for (const x of s.heard!.strikes) hits.add(x.hit); });
    return { clips: [...clips].sort(), hits: [...hits].sort() };
  };
  it('has the voices of its customers, the lifts, the goods and the scales while it trades', () => {
    const { clips, hits } = listen(sceneOf(1, [{ ...trades, dailyT: 99 } as SampleSlot]), 130);
    expect(clips).toEqual(['room/hoist', 'room/talk', 'slide']); expect(hits).toEqual([...MARKET_HITS].sort());
  });
  it('has only steps, a case and voices without a trade, and no voice without a customer', () => {
    expect(listen(sceneOf(1, [still]), 60).clips).toEqual(['room/talk']);
    const alone = listen(sceneOf(1, [still], { hulls: [] }), 130); expect(alone.clips).toEqual([]); expect(alone.hits).toEqual(['case', 'lift', 'step']);
  });
  it('changes side with the view', () => {
    const { room, start, narrow } = rooms.market.place(1), view = new SideView(room, start, narrow);
    view.resize(1440, 780);
    const at = [countersAt(1)[0]!, 1.2, SCALES.z] as const, first = hear(at, view.shot(), room).x;
    for (let i = 0; i < 6; i++) view.key('ArrowRight');
    expect(hear(at, view.shot(), room).x).toBeLessThan(first);
  });
});
