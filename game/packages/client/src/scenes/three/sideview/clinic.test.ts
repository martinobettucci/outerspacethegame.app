/** @spec docs/BACKLOG.md#O1-59 | docs/BACKLOG.md#O1-122 | docs/DAT.md §§14.204, 14.235 | docs/DESIGN_SYSTEM_APP.md §§14.212, 14.237 | docs/ANIMATION.md §§18, 38 | docs/AUDIO_PLAN.md §13 */
/** @verifies docs/BACKLOG.md#O1-59 | docs/BACKLOG.md#O1-122 | docs/DAT.md §§14.204, 14.235 | docs/DESIGN_SYSTEM_APP.md §§14.212, 14.237 | docs/ANIMATION.md §§18, 38 | docs/AUDIO_PLAN.md §13 */
import { MEDICINE_RESOURCES } from '@atg/shared';
import * as T from 'three';
import { describe, expect, it, vi } from 'vitest';
import { crewShown } from '../../../interior/roomPlan';
import { CLINIC_HITS } from '../../../interior/useRoomSound';
import { packName } from './clinicFront';
import { BED, bedsAt, DECK, from, HUB_Z, hubOf, packs, RECEPTION, seatsAt, shelvesAt, shownOf, TOWER } from './clinicPlan';
import { Kit } from './kit';
import { hear } from './microphone';
import { openRoom } from './roomCheck';
import { rooms } from './rooms';
import { sampleClinic } from './sampleRoom';
import { bringMark, contentSignature, pickMark } from './stage';
import { daylightOf, peopled, underSky } from './standby';
import { SideView } from './view';

type Options = Parameters<typeof sampleClinic>[2];
const all = () => true, levels = [1, 2, 3] as const;
const sceneOf = (level: number, illness: number, options: Options = {}) => {
  const plan = sampleClinic(level, illness, options), scene = openRoom(rooms.clinic.build, plan);
  scene.tick(0, all);
  const named = (name: string) => { const out: T.Object3D[] = []; scene.root.traverse((o) => { if (o.name === name) out.push(o); }); return out; };
  return { ...scene, plan, named, part: (name: string) => named(name)[0]!, people: () => scene.root.children.filter((o) => o.name === 'Person') };
};
const burning = (root: T.Object3D) => root.children.filter((o) => /^Lamp /.test(o.name) && o.visible).map((o) => o.name).sort().join();
/** Everything that a builder asks to draw, one line for each solid. */
function drawn(level: number, options: Options, illness = 0.5) {
  const lines: string[] = [], spies = (['part', 'box', 'rod', 'add'] as const).map((name) => {
    const real = Kit.prototype[name] as (...a: unknown[]) => unknown;
    return vi.spyOn(Kit.prototype, name).mockImplementation(function (this: Kit, ...a: unknown[]) { lines.push(name + JSON.stringify(a.map((v) => (v instanceof T.BufferGeometry ? v.type : v)))); return real.apply(this, a) as never; });
  });
  let lamps = '';
  try { lamps = burning(sceneOf(level, illness, options).root); } finally { spies.forEach((s) => s.mockRestore()); }
  return [...lines, lamps];
}
/** What is drawn under one name. */
const under = (lines: string[], name: string) => { const out: string[] = []; let on = false; for (const l of lines) { if (l.startsWith('part[')) on = l.startsWith(`part["${name}"`); if (on) out.push(l); } return out.join('\n'); };
const screens = [[1440, 780, 345], [1095, 780, 0], [1152, 610, 314], [838, 610, 0], [1280, 480, 314], [915, 330, 314], [601, 330, 0], [740, 340, 314]] as const;

describe('inside the clinic', () => {
  it.each(levels)('level %i: each object of the list is found and picked on every screen', (level) => {
    const { plan, marks, people } = sceneOf(level, 1);
    expect(people()).toHaveLength(crewShown(plan.crew, level) + plan.clinic!.patients.filter((p) => p.place !== 'bed').length);
    expect(new Set(marks.keys())).toEqual(new Set(plan.objects.map((o) => o.id)));
    // What the building panel opens, nothing less and nothing more.
    expect([...marks.keys()].sort()).toEqual([...MEDICINE_RESOURCES.map((r) => 'bulk-' + r), 'care-consult', 'care-seats', 'care-ward', ...(level < 3 ? ['desk-level'] : []), 'desk-shift'].sort());
    const { room, start, narrow, deep } = rooms.clinic.place(level), view = new SideView(room, start, narrow, deep);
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
  it('adds the recovery dome at the second level, the tower and the bay at the third, and never a bigger bed', () => {
    const lines = levels.map((level) => drawn(level, {})), has = (name: string) => lines.map((l) => under(l, name) !== '');
    for (const name of ['counter', 'consulting room', 'medicine shelf 3', 'bed 1', 'bed 2', 'garden', 'oxygen bottles', 'landing round', 'rescue craft', 'flight']) expect(has(name), name).toEqual([true, true, true]);
    for (const name of ['recovery dome', 'air column', 'bed 3', 'bed 4', 'lift shaft', 'blanket store']) expect(has(name), name).toEqual([false, true, true]);
    for (const name of ['analysis desk', 'rover', 'samples', 'aerial', 'bay chest']) expect(has(name), name).toEqual([false, false, true]);
    for (const name of ['counter', 'consulting room', 'bed 1', 'garden', 'oxygen bottles', 'rescue craft']) expect(new Set(lines.map((l) => under(l, name))).size, name).toBe(1);
  });
  it('shows the patients of the reading and nobody else: in their beds, on their seats, with the doctor', () => {
    for (const level of levels) for (const illness of [0, 0.01, 0.1, 0.25, 1]) {
      const { plan, named, people } = sceneOf(level, illness), { patients } = plan.clinic!, seated = patients.filter((p) => p.place !== 'bed').length, lying = patients.filter((p) => p.place === 'bed');
      expect(people()).toHaveLength(crewShown(plan.crew, level) + seated);
      expect(named('Bed place').map((s) => bedsAt(level).findIndex((f) => Math.hypot(...from(level, f, [0, 0, 0]).map((v, i) => v - s.position.toArray()[i]!)) < 0.01) + 1)).toEqual(lying.map((p) => p.n));
      // Whoever lies there has a blanket of their own.
      expect(named('Blanket')).toHaveLength(lying.length);
    }
  });
  it('covers whoever lies there from the chest to the feet', () => {
    const { root, named } = sceneOf(2, 1); root.updateMatrixWorld(true);
    const at = new T.Vector3(), sleepers = named('Sleeper');
    expect(sleepers).toHaveLength(4);
    sleepers.forEach((s) => s.traverse((o) => { if (o instanceof T.SkinnedMesh) for (const bone of o.skeleton.bones) { bone.getWorldPosition(at); at.y -= s.parent!.position.y; expect(at.y).toBeGreaterThan(BED.top - 0.05); expect(at.y).toBeLessThan(BED.top + 0.5); } }));
  });
  it('lets those who rest breathe, and nothing else of them move', () => {
    const { named, tick } = sceneOf(1, 1), read = () => named('Sleeper').map((s) => { s.updateMatrixWorld(true); const out: number[] = []; s.traverse((o) => { out.push(o.matrixWorld.elements[12]!, o.matrixWorld.elements[13]!, o.matrixWorld.elements[14]!); }); return out; });
    const before = read(); let far = 0, moved = 0;
    for (let i = 0; i < 80; i++) { tick(0.1, all); read().forEach((now, n) => now.forEach((v, j) => { const d = Math.abs(v - before[n]![j]!); far = Math.max(far, d); if (d > 1e-5) moved++; })); }
    expect(moved).toBeGreaterThan(0); expect(far).toBeLessThan(0.05);
  });
});

describe('the clinic follows the readings', () => {
  it('fills each set of shelves as its own stock, and builds nothing', () => {
    const { root, part, read, plan, people } = sceneOf(2, 0.5), before = [...root.children], crew = people(), shown = () => MEDICINE_RESOURCES.map((r) => part(packName(r)).userData.shown as number), places = packs(shelvesAt[0]!).length;
    expect(read!(plan)).toBe(false);
    for (const days of [[9, 9, 9], [2.5, 1, 0.01], [0, 4, 0]]) {
      const next = sampleClinic(2, 0.5, { days });
      expect(contentSignature(next)).toBe(contentSignature(plan));
      expect(read!(next)).toBe(true);
      expect(shown()).toEqual(next.clinic!.shelves.map((s) => shownOf(s.share, places)));
    }
    expect(shown()).toEqual([0, expect.any(Number), 0]); expect(shown()[1]).toBeGreaterThan(0);
    expect(people().every((p, i) => p === crew[i])).toBe(true);
    expect(root.children).toEqual(before);
  });
  it('names used-up medicine by three red frames, and keeps its light and its people', () => {
    const { root, read, part, lamps, people, plan } = sceneOf(1, 0.3, { days: [0, 0, 0] });
    expect(plan.clinic!.state).toBe('missing');
    expect(burning(root)).toBe('Lamp shelf 1,Lamp shelf 2,Lamp shelf 3');
    expect(MEDICINE_RESOURCES.map((r) => part(packName(r)).userData.shown)).toEqual([0, 0, 0]);
    expect(lamps!.pools.every((s) => s.power > 0) && lamps!.glows.some((g) => g.power > 0)).toBe(true);
    expect(people().filter((p) => seatsAt.some((a) => { const [x, y, z] = from(1, RECEPTION, [a, 0, 0]); return Math.hypot(p.position.x - x, p.position.z - z) < 0.7 && Math.abs(p.position.y - y) < 0.5; }))).toHaveLength(4);
    read!(sampleClinic(1, 0.3)); expect(burning(root)).toBe('');
  });
  it('puts out the lamp of a closed bed and folds its blanket', () => {
    const { lamps, plan } = sceneOf(2, 1, { workforce: 40, rate: 0.4 }), lights = lamps!.glows.slice(-4).map((g) => g.power > 0);
    expect(lights).toEqual(plan.clinic!.beds.map((b) => b.open)); expect(lights).toContain(false); expect(lights).toContain(true);
    const open = drawn(2, {}, 0), closed = drawn(2, { workforce: 40, rate: 0.4 }, 0);
    expect(under(closed, 'bed head 1')).not.toBe(under(open, 'bed head 1'));
  });
  it('turns samples, fans and aerial slowly, only while somebody serves, and never changes a light with the clock', () => {
    const { part, named, tick, root, lamps } = sceneOf(3, 1), wheel = part('Samples'), light = () => burning(root) + lamps!.glows.map((g) => g.power).join(), before = light();
    expect(wheel.position.x).toBe(hubOf(3)); expect(wheel.position.y).toBeCloseTo(DECK + TOWER.floor, 1);
    expect(levels.map((l) => sceneOf(l, 0).named('Fan').length)).toEqual([2, 4, 5]);
    // The aerial goes round in sixteen seconds, as on the colony.
    const mast = part('Aerial'), at = mast.rotation.y; for (let i = 0; i < 40; i++) tick(0.1, all); expect(mast.rotation.y - at).toBeCloseTo(Math.PI / 2, 5);
    for (let i = 0; i < 300; i++) { const was = wheel.rotation.y; tick(0.1, all); expect(wheel.rotation.y - was).toBeGreaterThan(0); expect(wheel.rotation.y - was).toBeLessThan(0.02); expect(light()).toBe(before); }
    const { part: still, named: idle, tick: go } = sceneOf(3, 1, { workforce: 0 }); go(1, all); expect([still('Samples'), still('Aerial'), ...idle('Fan')].map((o) => o.rotation.y)).toEqual([0, 0, 0, 0, 0, 0, 0]);
    expect(named('Fan').every((o) => o.rotation.y !== 0)).toBe(true);
  });
});

describe('the sky over the garden', () => {
  const day = (root: T.Object3D) => { let v = -1; root.traverse((o) => { if (o.name === 'Sky') { const u = ((o as T.Mesh).material as T.ShaderMaterial).uniforms; if (u?.day) v = u.day.value as number; } }); return v; };
  it('follows the hour and the weather without building anything, whoever serves', () => {
    for (const workforce of [100, 0]) {
      const at = (daylight: number, fall: { kind: 'rain' | 'snow'; strength: number } | null = null) => sampleClinic(2, 0.5, { workforce, outside: { daylight, fall } as never }), { root, read, named, plan } = sceneOf(2, 0.5, { workforce, outside: { daylight: 1, fall: null } }), before = [...root.children];
      expect(day(root)).toBe(1); expect(underSky(plan)).toBe(true); expect(daylightOf(at(0.4))).toBe(0.4);
      for (const next of [at(0), at(0.5), at(1, { kind: 'rain', strength: 1 }), at(1, { kind: 'snow', strength: 0.6 })]) { expect(contentSignature(next)).toBe(contentSignature(plan)); expect(read!(next)).toBe(true); }
      expect(day(root)).toBeLessThan(1); expect(root.children).toEqual(before); expect(read!(at(1, { kind: 'snow', strength: 0.6 }))).toBe(false);
      read!(at(0)); expect(day(root)).toBe(0); expect(named('Stars')[0]!.visible).toBe(true);
      // Rain goes on over a place where nobody is.
      expect(peopled(at(1, { kind: 'rain', strength: 1 }))).toBe(true); expect(peopled(at(1))).toBe(workforce > 0);
    }
  });
  it('lets no drop into a storey, and lets them fall round the garden from over the aerial', () => {
    for (const level of levels) {
      const { root } = sceneOf(level, 0, { outside: { daylight: 1, fall: { kind: 'rain', strength: 1 } } as never }), falls = root.children.filter((o) => o.name === 'Weather');
      expect(falls.length).toBe(Math.ceil(rooms.clinic.place(level).room.height / 16)); expect(falls.map((f) => f.position.y)).toEqual(falls.map((_, i) => i * 16));
    }
  });
  it('keeps the same garden whatever stops the building', () => {
    const grown = (options: Options) => under(drawn(2, options, 0), 'garden').split('\n').filter((l) => !l.startsWith('box["lamp"')).join('\n'), alive = grown({});
    for (const options of [{ workforce: 0 }, { active: false }, { days: [0, 0, 0] }, { patch: { condition: { hp: 0, maxHp: 9, abandoned: true } } }] as Options[]) expect(grown(options)).toBe(alive);
    const { part } = sceneOf(2, 0, { workforce: 0 });
    expect(part('Leaves').position.z).toBe(HUB_Z);
  });
});

describe('a clinic that nobody serves', () => {
  it.each([
    ['no crew', { workforce: 0 }], ['closed', { active: false }], ['works', { patch: { status: 'constructing', upgradeTo: 3 } }],
    ['repair', { patch: { condition: { hp: 5, maxHp: 9, repairDueAt: 1 } } }], ['abandoned', { patch: { condition: { hp: 0, maxHp: 9, abandoned: true } } }],
  ] as [string, Options][])('is still, dark, silent and empty: %s', (_, options) => {
    const { tick, heard, lamps, openings, people, named, root } = sceneOf(3, 1, options), pose = () => { root.updateMatrixWorld(true); const out: number[] = []; root.traverse((o) => { out.push(...o.matrixWorld.elements); }); return out.join(); }, before = pose();
    expect([...people(), ...named('Sleeper'), ...named('Blanket')]).toEqual([]);
    expect(lamps!.pools.every((s) => !s.power) && lamps!.glows.every((g) => !g.power)).toBe(true);
    expect(openings).toEqual([]); expect(burning(root)).toBe('');
    for (let i = 0; i < 100; i++) tick(0.1, all);
    expect(pose()).toBe(before);
    expect([...heard!.strikes, ...heard!.voices]).toEqual([]);
  });
  it('is told apart from each other trouble at first sight', () => {
    const troubles: Options[] = [{}, { patch: { status: 'constructing', upgradeTo: 2 } }, { patch: { condition: { hp: 5, maxHp: 9, repairDueAt: 1 } } }, { patch: { condition: { hp: 5, maxHp: 9 } } }, { days: [0, 0, 0] }, { workforce: 50, rate: 0.5 }, { workforce: 0 }];
    expect(new Set(troubles.map((options) => drawn(1, options, 0).join('\n'))).size).toBe(troubles.length);
  });
});

describe('the sound of the clinic', () => {
  const listen = (level: number, illness: number, seconds: number) => {
    const { heard, tick } = sceneOf(level, illness), clips = new Set<string>(), hits = new Set<string>();
    for (let i = 0; i < seconds * 10; i++) { tick(0.1, all); for (const v of heard!.voices) { clips.add(v.clip); expect(v.power).toBeLessThan(0.45); } for (const s of heard!.strikes) hits.add(s.hit); }
    return { clips, hits };
  };
  it('is quiet: steps, a case, two people who talk, and at the third level the plate of the samples', () => {
    const { clips, hits } = listen(1, 1, 130);
    expect([...clips]).toEqual(['room/talk']);
    expect([...hits].sort()).toEqual([...CLINIC_HITS].sort());
    expect([...listen(1, 0, 60).clips]).toEqual([]);
    expect([...listen(3, 0, 20).clips]).toEqual(['slide']);
  });
  it('changes side with the view', () => {
    const { room, start, narrow, deep } = rooms.clinic.place(1), view = new SideView(room, start, narrow, deep);
    view.resize(1440, 780);
    const at = [hubOf(1), 1.2, -7] as const, first = hear(at, view.shot(), room).x;
    for (let i = 0; i < 6; i++) view.key('ArrowRight');
    expect(hear(at, view.shot(), room).x).toBeLessThan(first);
  });
});
