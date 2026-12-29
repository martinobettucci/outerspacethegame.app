/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.187 | docs/DESIGN_SYSTEM_APP.md §14.187 | docs/ANIMATION.md §18 | docs/AUDIO_PLAN.md §13 */
/** @verifies docs/BACKLOG.md#O1-59 | docs/DAT.md §14.187 | docs/DESIGN_SYSTEM_APP.md §14.187 | docs/ANIMATION.md §18 | docs/AUDIO_PLAN.md §13 */
import { HOME_CREW, HOME_RESIDENTS } from '@atg/shared';
import * as T from 'three';
import { describe, expect, it } from 'vitest';
import { contentSignature, bringMark, pickMark } from './stage';
import { burnOf } from './homes';
import { jarSpots } from './homesRooms';
import { FLOORS, homesRoom, LIFT_AT } from './homesPlan';
import { openRoom } from './roomCheck';
import { rooms } from './rooms';
import { sampleHomes } from './sampleRoom';
import { byDay, lightOf, peopled, sourcesOf, standsBy } from './standby';
import { SideView } from './view';

type Part = Parameters<typeof sampleHomes>[1];
type Options = Parameters<typeof sampleHomes>[2];
const { build, place, mood } = rooms.residential, levels = [1, 2, 3] as const, all = () => true;
const sceneOf = (level: number, part: Part, options: Options = {}) => {
  const plan = sampleHomes(level, part, options), scene = openRoom(build, plan);
  scene.tick(0, all);
  const named = (name: string) => { const out: T.Object3D[] = []; scene.root.traverse((o) => { if (o.name === name) out.push(o); }); return out; };
  return { ...scene, plan, named };
};
const count = (o: T.Object3D) => o.userData.shown as number;
const total = (list: readonly { power: number }[]) => list.reduce((n, l) => n + l.power, 0);
const screens = [[1440, 780, 345], [1095, 780, 0], [1280, 480, 314], [966, 480, 0], [915, 330, 314], [601, 330, 0], [740, 340, 314], [1024, 640, 314], [390, 640, 0]] as const;

describe('inside the homes', () => {
  it.each(levels)('level %i: each object of the list is found and picked on every screen', (level) => {
    const { plan, marks } = sceneOf(level, 'evening');
    expect(new Set(marks.keys())).toEqual(new Set(plan.objects.map((o) => o.id)));
    expect(marks.has('desk-level')).toBe(level < 3);
    const { room, start, narrow } = place(level), view = new SideView(room, start, narrow);
    for (const [w, h, aside] of screens) {
      view.aside = aside;
      const top = w < 700 ? 136 : 92;
      view.resize(w, h);
      for (const [id, mark] of marks) for (const [i, pin] of mark.pins.entries()) {
        expect(mark.boxes[i]!.containsPoint(pin), id + ' ' + i).toBe(true);
        view.home();
        bringMark(view, mark, pin, top);
        const s = view.shot(), k = s.distance / (s.distance - pin.z), where = `${id} ${i} at ${w} × ${h}`;
        const x = w / 2 + ((pin.x - s.x) * k * h) / s.tall, y = h / 2 - ((s.eye + (pin.y - s.eye) * k - s.middle) * h) / s.tall;
        expect(x, where).toBeGreaterThan(0);
        expect(x, where).toBeLessThan(w);
        expect(y, where).toBeLessThan(h);
        expect(y, where + ' below plate').toBeGreaterThanOrEqual(top - 1e-6);
        const origin = new T.Vector3(s.x, s.eye, s.distance);
        expect(pickMark(marks, new T.Ray(origin, pin.clone().sub(origin).normalize())), where).toBe(id);
      }
    }
  });
  it.each(levels)('level %i: shows the sample and the crew, asleep or awake, and nobody else', (level) => {
    for (const part of ['morning', 'work', 'evening', 'night'] as const) {
      const { named, plan } = sceneOf(level, part), beds = named('Sleeper').length;
      expect(named('Person'), part).toHaveLength(HOME_RESIDENTS[level - 1]! - plan.homes!.out + HOME_CREW[level - 1]!);
      expect(named('Blanket')).toHaveLength(beds);
      expect(beds > 0, part).toBe(part === 'night');
    }
    expect(sceneOf(level, 'evening', { workforce: 0 }).named('Person')).toHaveLength(HOME_RESIDENTS[level - 1]!);
    expect(sceneOf(level, 'evening', { patch: { condition: { hp: 0, maxHp: 9, abandoned: true } } }).named('Person')).toHaveLength(0);
  });
});

describe('the sky around the house', () => {
  it.each(levels)('level %i: goes past the edges of the widest screen, from end to end', (level) => {
    const { room, start, narrow } = place(level), view = new SideView(room, start, narrow), { named } = sceneOf(level, 'evening');
    const sky = named('Sky')[0] as T.Mesh<T.PlaneGeometry>, reach = sky.geometry.parameters.width / 2;
    for (const [w, h, aside] of [...screens, [1010, 290, 314], [2400, 720, 345]] as const) for (const zoom of [view.min, view.max]) for (const end of [-1e3, 1e3]) {
      view.aside = aside; view.resize(w, h);
      view.zoom = zoom; view.x = end; view.settle();
      const s = view.shot(), half = s.half * (s.distance - sky.position.z) / s.distance;
      expect(Math.abs(s.x - sky.position.x) + half, `${w} × ${h}, zoom ${zoom}`).toBeLessThan(reach);
    }
  });
});

describe('the house follows the readings', () => {
  it('moves its stores, its lamps and its daylight, and builds nothing', () => {
    const { root, read, plan, named, openings } = sceneOf(1, 'evening', { food: 1, water: 1 }), before = [...root.children], [jars] = named('Stores'), was = count(jars!);
    expect(was).toBeGreaterThan(20);
    expect(read!(plan)).toBe(false);
    const poor = sampleHomes(1, 'evening', { food: 0.2, water: 0.1 });
    expect(read!(poor)).toBe(true);
    expect(read!(poor)).toBe(false);
    expect(count(jars!)).toBe(Math.round(jarSpots().length * poor.homes!.food));
    expect(named('Meals')[0]!.visible).toBe(true);
    const none = { ...poor, homes: { ...poor.homes!, food: 0, short: ['food' as const, 'water' as const] } };
    expect(named('Lamp food')[0]!.visible).toBe(false);
    expect(read!(none)).toBe(true);
    // Empty plates, empty shelves and two lamps over them.
    expect(named('Meals')[0]!.visible).toBe(false);
    expect(count(jars!)).toBe(0);
    expect([...named('Lamp food'), ...named('Lamp water')].map((o) => o.visible)).toEqual([true, true]);
    const sun = total(openings);
    expect(read!({ ...none, homes: { ...none.homes, daylight: 1 } })).toBe(true);
    expect(total(openings)).toBeGreaterThan(sun);
    expect(root.children).toEqual(before);
  });
  it('is built again for a new hour, a birth, works or a new crew, never for a reading', () => {
    const of = (part: Part, options: Options = {}) => contentSignature(sampleHomes(2, part, options)), now = of('evening');
    for (const options of [{ food: 0.3 }, { water: 0.2 }, { human: [71, 110, 40] as const }]) expect(of('evening', options), JSON.stringify(options)).toBe(now);
    expect(of('night')).not.toBe(now);
    for (const options of [{ workforce: 0 }, { births: 0 }, { patch: { status: 'constructing', upgradeTo: 3 } }, { patch: { condition: { hp: 5, maxHp: 9 } } }, { human: [0, 110, 40] as const }]) expect(of('evening', options), JSON.stringify(options)).not.toBe(now);
  });
});

describe('the light of the house', () => {
  it('is never put out by a stop of industry, and lives on without a crew', () => {
    for (const options of [{}, { workforce: 0 }, { food: 0, water: 0 }]) { const plan = sampleHomes(1, 'evening', options); expect(standsBy(plan)).toBe(false); expect(peopled(plan)).toBe(true); }
    expect(peopled(sampleHomes(1, 'evening', { patch: { condition: { hp: 0, maxHp: 9, abandoned: true } } }))).toBe(false);
  });
  it('is warm and full in the evening, low at night, and half dim in shared places without a crew', () => {
    const lamps = (part: Part, options: Options = {}) => { const s = sceneOf(2, part, options), at = sourcesOf(s, lightOf(mood, true, 1)); return total(at.pools) + total(at.glows); };
    const evening = lamps('evening'), night = lamps('night');
    expect(evening).toBeGreaterThan(3 * night);
    expect(night).toBeGreaterThan(20);
    expect(lamps('evening', { workforce: 0 })).toBeLessThan(evening * 0.75);
    // Dim, never out: people still live there.
    const alone = burnOf(sampleHomes(1, 'evening', { workforce: 0 }).homes!);
    expect(alone.shared).toBeGreaterThan(0.25);
    expect(alone.hearth).toBeGreaterThan(0.25);
    expect(burnOf(sampleHomes(1, 'evening', { workforce: 0 }).homes!).home).toBe(burnOf(sampleHomes(1, 'evening').homes!).home);
  });
  it('falls with the sun, step by step, and never to black', () => {
    const base = lightOf(mood, true, 1);
    expect(byDay(base, mood.keyColor)).toEqual(base);
    let last = byDay(base, mood.keyColor, 1);
    expect(last).toMatchObject({ key: base.key, fill: base.fill, rim: base.rim, low: base.low });
    for (let day = 1; day >= 0; day -= 0.02) {
      const now = byDay(base, mood.keyColor, day);
      for (const part of ['key', 'fill', 'rim', 'around'] as const) { expect(now[part]).toBeLessThanOrEqual(last[part]); expect(last[part] - now[part]).toBeLessThan(0.05); }
      last = now;
    }
    expect(last.fill).toBeGreaterThan(0.5 * base.fill);
    expect(last.key).toBeGreaterThan(0.2);
  });
});

describe('the still picture of reduced motion', () => {
  it.each(['morning', 'work', 'evening', 'night'] as const)('shows everybody at their place at %s, twice the same, without a step heard', (part) => {
    const { root, named, tick, heard, plan } = sceneOf(3, part);
    const pose = () => { const out: number[] = []; root.updateMatrixWorld(true); root.traverse((o) => { out.push(...o.matrixWorld.elements); }); return out; };
    const first = pose();
    tick(0, all);
    expect(pose()).toEqual(first);
    expect(heard!.strikes).toHaveLength(0);
    expect(named('Person')).toHaveLength(HOME_RESIDENTS[2] - plan.homes!.out + HOME_CREW[2]);
  });
});

describe('the lift', () => {
  it('has its cabin under whoever rides it, and opens a door only in front of the cabin', () => {
    const { named, tick, root } = sceneOf(1, 'evening'), [cabin] = named('Lift'), doors = named('Lift door'), open = new Set<number>(), inside: number[] = [];
    let high = cabin!.position.y;
    for (let t = 0; t < 240; t += 1 / 15) {
      tick(1 / 15, all);
      root.updateMatrixWorld();
      const y = cabin!.position.y;
      expect(Math.abs(y - high) * 15).toBeLessThan(1.2);
      high = y;
      for (const p of named('Person')) if (Math.abs(p.position.x - LIFT_AT.x) < 0.5 && p.position.z < LIFT_AT.front - 0.25) { expect(Math.abs(p.position.y - y)).toBeLessThan(0.03); inside.push(p.position.y); }
      doors.forEach((d) => { if (Math.abs(d.position.x - LIFT_AT.x) > LIFT_AT.half / 2 + 0.05) { const floor = FLOORS.findIndex((f) => Math.abs(f - d.position.y) < 0.1); open.add(floor); expect(Math.abs(y - FLOORS[floor]!), `door ${floor} at ${t.toFixed(1)} s`).toBeLessThan(0.05); } });
    }
    expect(open).toEqual(new Set([0, 1]));
    // Somebody really went up and down.
    expect(Math.min(...inside)).toBeLessThan(0.05);
    expect(Math.max(...inside)).toBeGreaterThan(FLOORS[1] - 0.05);
  });
});

describe('the sound of the house', () => {
  it('is steps, a murmur, the pot and the cans, each at its place; nobody types', () => {
    const { heard, tick } = sceneOf(3, 'evening'), clips = new Set<string>(), hits = new Set<string>(), { length } = homesRoom(3);
    for (let t = 0; t < 180; t += 0.1) {
      tick(0.1, all);
      for (const v of heard!.voices) { clips.add(v.clip); expect(v.at[0]).toBeGreaterThan(0); expect(v.at[0]).toBeLessThan(length); expect(v.power).toBeLessThan(1); }
      for (const s of heard!.strikes) hits.add(s.hit);
    }
    for (const clip of ['room/talk', 'tap', 'irrigation', 'slide', 'vent']) expect(clips, clip).toContain(clip);
    expect(clips).not.toContain('room/keys');
    // The view prepares these, and no other one.
    expect([...hits].sort()).toEqual(['case', 'step', 'tread']);
  });
  it('is silent once abandoned', () => {
    const { heard, tick } = sceneOf(1, 'evening', { patch: { condition: { hp: 0, maxHp: 9, abandoned: true } } });
    for (let t = 0; t < 10; t += 0.1) { tick(0.1, all); expect([...heard!.voices, ...heard!.strikes]).toEqual([]); }
  });
});
