/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.204 | docs/DESIGN_SYSTEM_APP.md §14.212 | docs/ANIMATION.md §18 | docs/AUDIO_PLAN.md §13 */
/** @verifies docs/BACKLOG.md#O1-59 | docs/DAT.md §14.204 | docs/DESIGN_SYSTEM_APP.md §14.212 | docs/ANIMATION.md §18 | docs/AUDIO_PLAN.md §13 */
import { MEDICINE_RESOURCES, roomCrewSize } from '@atg/shared';
import * as T from 'three';
import { describe, expect, it, vi } from 'vitest';
import { CLINIC_HITS } from '../../../interior/useRoomSound';
import { packName } from './clinicFront';
import { BED, bedsAt, packs, seatsAt, shelvesAt, shownOf, TOWER } from './clinicPlan';
import { Kit } from './kit';
import { hear } from './microphone';
import { openRoom } from './roomCheck';
import { rooms } from './rooms';
import { sampleClinic } from './sampleRoom';
import { bringMark, contentSignature, pickMark } from './stage';
import { SideView } from './view';

type Options = Parameters<typeof sampleClinic>[2];
const all = () => true, levels = [1, 2, 3] as const;
const sceneOf = (level: number, illness: number, options: Options = {}) => {
  const plan = sampleClinic(level, illness, options), scene = openRoom(rooms.clinic.build, plan);
  scene.tick(0, all);
  const named = (name: string) => scene.root.children.filter((o) => o.name === name);
  return { ...scene, plan, named, part: (name: string) => named(name)[0]!, people: () => named('Person') };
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
    expect(people()).toHaveLength(roomCrewSize(plan.crew, level) + plan.clinic!.patients.filter((p) => p.place !== 'bed').length);
    expect(new Set(marks.keys())).toEqual(new Set(plan.objects.map((o) => o.id)));
    const { room, start, narrow } = rooms.clinic.place(level), view = new SideView(room, start, narrow);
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
    for (const name of ['counter', 'consulting room', 'medicine shelf 3', 'bed 1', 'bed 2', 'arch 1', 'oxygen canisters']) expect(has(name), name).toEqual([true, true, true]);
    for (const name of ['recovery dome', 'air column', 'bed 3', 'bed 4']) expect(has(name), name).toEqual([false, true, true]);
    for (const name of ['analysis tower', 'analysis desk', 'rover', 'samples']) expect(has(name), name).toEqual([false, false, true]);
    for (const name of ['counter', 'consulting room', 'medicine shelf 1', 'bed 1', 'oxygen canisters']) expect(new Set(lines.map((l) => under(l, name))).size, name).toBe(1);
  });
  it('shows the patients of the reading and nobody else: in their beds, on their seats, with the doctor', () => {
    for (const level of levels) for (const illness of [0, 0.01, 0.1, 0.25, 1]) {
      const { plan, named, people } = sceneOf(level, illness), { patients } = plan.clinic!, seated = patients.filter((p) => p.place !== 'bed').length, lying = patients.filter((p) => p.place === 'bed');
      expect(people()).toHaveLength(roomCrewSize(plan.crew, level) + seated);
      expect(named('Sleeper').map((s) => bedsAt(level).findIndex((x) => Math.abs(s.position.x - x - 0.9) < 0.4) + 1)).toEqual(lying.map((p) => p.n));
      // Whoever lies there has a blanket of their own.
      expect(named('Blanket')).toHaveLength(lying.length);
    }
  });
  it('covers whoever lies there from the chest to the feet', () => {
    const { root } = sceneOf(2, 1); root.updateMatrixWorld(true);
    const at = new T.Vector3(), sleepers = root.children.filter((o) => o.name === 'Sleeper');
    expect(sleepers).toHaveLength(4);
    sleepers.forEach((s) => s.traverse((o) => { if (o instanceof T.SkinnedMesh) for (const bone of o.skeleton.bones) { bone.getWorldPosition(at); expect(at.y).toBeGreaterThan(BED.top - 0.05); expect(at.y).toBeLessThan(BED.top + 0.5); } }));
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
    const { root, part, read, plan, named, people } = sceneOf(2, 0.5), before = [...root.children], crew = people(), shown = () => MEDICINE_RESOURCES.map((r) => part(packName(r)).userData.shown as number), places = packs(shelvesAt[0]!).length;
    expect(read!(plan)).toBe(false);
    for (const days of [[9, 9, 9], [2.5, 1, 0.01], [0, 4, 0]]) {
      const next = sampleClinic(2, 0.5, { days });
      expect(contentSignature(next)).toBe(contentSignature(plan));
      expect(read!(next)).toBe(true);
      expect(shown()).toEqual(next.clinic!.shelves.map((s) => shownOf(s.share, places)));
    }
    expect(shown()).toEqual([0, expect.any(Number), 0]); expect(shown()[1]).toBeGreaterThan(0);
    expect(named('Person').every((p, i) => p === crew[i])).toBe(true);
    expect(root.children).toEqual(before);
  });
  it('names used-up medicine by three red frames, and keeps its light and its people', () => {
    const { root, read, part, shafts, glows, people, plan } = sceneOf(1, 0.3, { days: [0, 0, 0] });
    expect(plan.clinic!.state).toBe('missing');
    expect(burning(root)).toBe('Lamp shelf 1,Lamp shelf 2,Lamp shelf 3');
    expect(MEDICINE_RESOURCES.map((r) => part(packName(r)).userData.shown)).toEqual([0, 0, 0]);
    expect(shafts.every((s) => s.power > 0) && glows.some((g) => g.power > 0)).toBe(true);
    expect(people().filter((p) => seatsAt.some((s) => Math.abs(p.position.x - s.x) < 0.1 && Math.abs(p.position.z - s.z) < 0.6))).toHaveLength(4);
    read!(sampleClinic(1, 0.3)); expect(burning(root)).toBe('');
  });
  it('puts out the lamp of a closed bed and folds its blanket', () => {
    const { glows, plan } = sceneOf(2, 1, { workforce: 40, rate: 0.4 }), lights = glows.slice(-4).map((g) => g.power > 0);
    expect(lights).toEqual(plan.clinic!.beds.map((b) => b.open)); expect(lights).toContain(false); expect(lights).toContain(true);
    const open = drawn(2, {}, 0), closed = drawn(2, { workforce: 40, rate: 0.4 }, 0);
    expect(under(closed, 'bed head 1')).not.toBe(under(open, 'bed head 1'));
  });
  it('turns the samples slowly, only while somebody serves, and never changes a light with the clock', () => {
    const { part, tick, root, glows } = sceneOf(3, 1), wheel = part('Samples'), light = () => burning(root) + glows.map((g) => g.power).join(), before = light();
    expect(wheel.position.x).toBe(TOWER.x);
    for (let i = 0; i < 300; i++) { const was = wheel.rotation.y; tick(0.1, all); expect(wheel.rotation.y - was).toBeGreaterThan(0); expect(wheel.rotation.y - was).toBeLessThan(0.02); expect(light()).toBe(before); }
    const { part: still, tick: go } = sceneOf(3, 1, { workforce: 0 }); go(1, all); expect(still('Samples').rotation.y).toBe(0);
  });
});

describe('a clinic that nobody serves', () => {
  it.each([
    ['no crew', { workforce: 0 }], ['closed', { active: false }], ['works', { patch: { status: 'constructing', upgradeTo: 3 } }],
    ['repair', { patch: { condition: { hp: 5, maxHp: 9, repairDueAt: 1 } } }], ['abandoned', { patch: { condition: { hp: 0, maxHp: 9, abandoned: true } } }],
  ] as [string, Options][])('is still, dark, silent and empty: %s', (_, options) => {
    const { tick, heard, shafts, glows, openings, people, named, root } = sceneOf(3, 1, options), pose = () => { root.updateMatrixWorld(true); const out: number[] = []; root.traverse((o) => { out.push(...o.matrixWorld.elements); }); return out.join(); }, before = pose();
    expect([...people(), ...named('Sleeper'), ...named('Blanket'), ...named('Yard')]).toEqual([]);
    expect(shafts.every((s) => !s.power) && glows.every((g) => !g.power)).toBe(true);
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
    const { room, start, narrow } = rooms.clinic.place(1), view = new SideView(room, start, narrow);
    view.resize(1440, 780);
    const at = [15, 1.2, -7.9] as const, first = hear(at, view.shot(), room).x;
    for (let i = 0; i < 6; i++) view.key('ArrowRight');
    expect(hear(at, view.shot(), room).x).toBeLessThan(first);
  });
});
