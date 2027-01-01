/** @spec docs/BACKLOG.md#O1-122 | docs/DAT.md §14.239 | docs/DESIGN_SYSTEM_APP.md §§14.210, 14.237 | docs/ANIMATION.md §42 */
/** @verifies docs/BACKLOG.md#O1-122 | docs/DAT.md §14.239 | docs/DESIGN_SYSTEM_APP.md §§14.210, 14.237 | docs/ANIMATION.md §42 */
/** @spec docs/BACKLOG.md#O1-59 | docs/BACKLOG.md#O1-90 | docs/AUDIO_PLAN.md §17 | docs/ASSET_PIPELINE.md §10.20 | docs/MANUAL_PLAN.md §10.94 */
/** @verifies docs/BACKLOG.md#O1-59 | docs/BACKLOG.md#O1-90 | docs/AUDIO_PLAN.md §17 | docs/ASSET_PIPELINE.md §10.20 | docs/MANUAL_PLAN.md §10.94 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.202 | docs/DESIGN_SYSTEM_APP.md §14.210 | docs/ANIMATION.md §18 | docs/AUDIO_PLAN.md §13 */
/** @verifies docs/BACKLOG.md#O1-59 | docs/DAT.md §14.202 | docs/DESIGN_SYSTEM_APP.md §14.210 | docs/ANIMATION.md §18 | docs/AUDIO_PLAN.md §13 */
import { roomCrewSize } from '@atg/shared';
import * as T from 'three';
import { describe, expect, it, vi } from 'vitest';
import { aimMix } from '../../../audio/aimMix';
import { ListeningDesk } from '../../../audio/listeningDesk';
import { REFINERY_RECIPES } from '../../../interior/refinery';
import { objectName, settleSigns, signText } from '../../../interior/signs';
import { FUELCELL_HITS } from '../../../interior/useRoomSound';
import { plantShift } from './fuelcellCrew';
import { Kit } from './kit';
import { hear, roomMicrophone, ROOM_ZOOM } from './microphone';
import { BANK, bankAt, BANKS, batchAt, BENCH_DX, CAP, CONTACT, CORES, cradles, DECK, endOf, FANS, FIRST, LANE, lampsAt, swell, TEMPO, TURRET, upstairs } from './fuelcellPlan';
import { shelved, shownOf } from './refineryPlan';
import { openRoom } from './roomCheck';
import { rooms } from './rooms';
import { sampleFuelcell } from './sampleRoom';
import { daylightOf, sourcesOf, underSky } from './standby';
import { bringMark, contentSignature, pickMark } from './stage';
import { SideView } from './view';

type Options = Parameters<typeof sampleFuelcell>[2];
const all = () => true, levels = [1, 2, 3] as const;
const sceneOf = (level: number, pace: number, options: Options = {}) => {
  const plan = sampleFuelcell(level, pace, options), scene = openRoom(rooms.fuelcell_plant.build, plan);
  scene.tick(0, all);
  const named = (name: string) => scene.root.children.filter((o) => o.name === name);
  return { ...scene, plan, named, part: (name: string) => named(name)[0]!, people: () => named('Person') };
};
/** The places of everything that a machine moves. */
const machines = ['Saw blade', 'Press ram', 'Left tongue', 'Right tongue', 'Turret plate', 'Turret heads', 'Isolator', 'Bench tool'];
const pose = (root: T.Object3D) => {
  const out: string[] = [];
  for (const o of root.children) {
    const flakes = o instanceof T.InstancedMesh;
    if (flakes || machines.includes(o.name) || o.name.startsWith('Valve ')) out.push([o.name, ...o.position.toArray(), ...o.quaternion.toArray(), ...o.scale.toArray(), ...(flakes ? Array.from((o.instanceMatrix.array as Float32Array).slice(0, 320)) : [])].join(' '));
  }
  return out;
};
const clockOf = (o: T.Object3D) => o.rotation.y;
const burning = (root: T.Object3D) => root.children.filter((o) => o.name.startsWith('Lamp ') && o.visible).map((o) => o.name).join();
/** Everything that a builder asks to draw, one line for each solid. */
function drawn(level: number, options: Options) {
  const lines: string[] = [], spies = (['part', 'box', 'rod', 'add'] as const).map((name) => {
    const real = Kit.prototype[name] as (...a: unknown[]) => unknown;
    return vi.spyOn(Kit.prototype, name).mockImplementation(function (this: Kit, ...a: unknown[]) { lines.push(name + JSON.stringify(a.map((v) => (v instanceof T.BufferGeometry ? v.type + ' ' + Array.from(v.getAttribute('position').array.slice(0, 240) as Float32Array, (n) => n.toFixed(2)).join(' ') : v)))); return real.apply(this, a) as never; });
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

describe('inside the fuel cell plant', () => {
  it.each(levels.flatMap((level) => ['', 'solar_sails'].map((item) => [level, item] as const)))('level %i, bench "%s": each object of the list is found and picked on every screen', (level, item) => {
    const { plan, marks, people } = sceneOf(level, 1, { recipe: 'cells_from_nox', item });
    expect(people()).toHaveLength(roomCrewSize(plan.crew, level));
    expect(new Set(marks.keys())).toEqual(new Set(plan.objects.map((o) => o.id)));
    // The nearest pin is the one the keyboard uses. No equipment on the
    // terrace may pull a ground-floor sign out of a short picture.
    for (const [id, mark] of marks) {
      expect(mark.pins.length, id).toBeGreaterThan(0);
      expect(mark.pins.every((p) => p.y > 0 && p.y < DECK.y), id).toBe(true);
    }
    // The press and every bank open what the plant makes.
    expect(marks.get('desk-banks')!.pins).toHaveLength(1 + BANKS.length);
    const { room, start, narrow } = rooms.fuelcell_plant.place(level), view = new SideView(room, start, narrow);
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
  it.each(levels)('level %i: a keyboard visit from the top brings each sign below the header and clear of the keys', (level) => {
    const { plan, marks } = sceneOf(level, 1, { item: 'cell_cracker' });
    const { room, start, narrow } = rooms.fuelcell_plant.place(level);
    for (const lang of ['en', 'fr'] as const) {
      expect(new Set(plan.objects.map((o) => objectName(o, lang))).size).toBe(plan.objects.length);
      for (const [w, h, aside] of screens) {
        const view = new SideView(room, start, narrow);
        view.aside = aside; view.resize(w, h);
        view.key('End');
        for (let i = 0; i < 4; i++) view.key('ArrowUp');
        const top = w <= 650 ? 136 : 92;
        const pinOf = (id: string) => marks.get(id)!.pins.reduce((a, b) => Math.abs(b.x - view.x) < Math.abs(a.x - view.x) ? b : a);
        for (const o of plan.objects) {
          bringMark(view, marks.get(o.id)!, pinOf(o.id), top);
          const s = view.shot(), screen = (id: string) => {
            const p = pinOf(id), k = s.distance / (s.distance - p.z);
            return { id, x: w / 2 + (p.x - s.x) * k * h / s.tall, y: h / 2 - (s.eye + (p.y - s.eye) * k - s.middle) * h / s.tall };
          };
          const labels = plan.objects.flatMap((object) => {
            const pin = screen(object.id);
            return signText(object, lang) === null || pin.x < 0 || pin.x > w || pin.y < 0 || pin.y > h
              ? [] : [{ ...pin, y: pin.y - 20, width: 30 }];
          });
          const signs = settleSigns(labels, 24, top, w, aside ? { x: w - aside, y: h - 160 } : undefined);
          const at = o.kind === 'bulk' ? screen(o.id) : signs.get(o.id)!;
          const where = [lang, w, h, o.id].join(' ');
          expect(at, where).toBeDefined();
          expect(at.x, where).toBeGreaterThan(20);
          expect(at.y, where).toBeGreaterThanOrEqual(top - 1e-6);
          expect(at.y, where).toBeLessThan(h - 20);
          expect(at.x + 20 < w - aside || at.y + 22 < h - 160, where).toBe(true);
          for (const [id, other] of signs) if (id !== o.id) expect(Math.hypot(at.x - other.x, at.y - other.y), where + ' versus ' + id).toBeGreaterThan(44);
        }
      }
    }
  });
  it('adds the transformers, their bars and the circuit storey at the second level, the discharge coil at the third', () => {
    const lines = levels.map((level) => drawn(level, {})), has = (name: string) => lines.map((l) => under(l, name) !== '');
    for (const name of ['bank 1', 'bank 3', 'press frame', 'turret plate']) expect(has(name), name).toEqual([true, true, true]);
    for (const name of ['transformer 1', 'transformer 3', 'bus bars', 'isolator', 'circuit storey']) expect(has(name), name).toEqual([false, true, true]);
    for (const name of ['coil', 'coil light', 'tip glow']) expect(has(name), name).toEqual([false, false, true]);
    // The furniture of a level is the same at the next one: never bigger.
    for (const name of ['bank 1', 'press frame', 'saw', 'silicon magazine', 'turret foot', 'packer', 'crystal rack']) expect(new Set(lines.map((l) => under(l, name))).size, name).toBe(1);
  });
  it('tells the four crystals apart by their cut, not by their colour alone', () => {
    const cuts = REFINERY_RECIPES.map((recipe) => under(drawn(1, { recipe }), 'crystals'));
    expect(new Set(cuts).size).toBe(4);
    expect(new Set(cuts.map(shape)).size).toBe(4);
  });
  it('slices each crystal in its own outline', () => {
    const cuts = REFINERY_RECIPES.map((recipe) => under(drawn(1, { recipe }), 'slices'));
    expect(new Set(cuts.map(shape)).size).toBe(4);
  });
  it('fills four cells on a seat of the turret with the crystal that gives four, and two with the others', () => {
    const { outputs } = { outputs: REFINERY_RECIPES.map((recipe) => sampleFuelcell(1, 1, { recipe }).cells!.cells) };
    expect(outputs).toEqual([2, 2, 2, 4]);
    for (const [i, recipe] of REFINERY_RECIPES.entries()) expect(under(drawn(1, { recipe }), 'turret heads').split('\n').filter((l) => l.includes('"gauge"'))).toHaveLength(outputs[i]!);
  });
  it('shows on the bench which accessory is made, and nothing when none is ordered', () => {
    const items = ['solar_sails', 'solar_sails_enhanced', 'cell_cracker', 'cell_cracker_enhanced', 'cell_decompressor', 'cell_decompressor_enhanced'], articles = items.map((item) => under(drawn(1, { item }), 'article'));
    expect(new Set(articles.map(shape)).size).toBe(6);
    expect(under(drawn(1, {}), 'article')).toBe('');
    expect(sceneOf(1, 1).named('Bench tool')).toHaveLength(0);
  });
});

describe('the fuel cell plant follows the readings', () => {
  it('shows the stock in its silo, its cradles and its shelves, and builds nothing', () => {
    const { root, named, read, plan, tick, people } = sceneOf(2, 1, { recipe: 'cells_from_hot' }), before = [...root.children], crew = people(), count = (name: string) => named(name)[0]!.userData.shown as number;
    for (let i = 0; i < 40; i++) tick(0.1, all);
    expect(read!(plan)).toBe(false);
    for (const stock of [{ crystal_hot: 1e5, silicon: 1e5, fuel_cells: 1e5 }, { crystal_hot: 40, silicon: 30, fuel_cells: 20 }, { crystal_hot: 0, silicon: 0, fuel_cells: 0 }]) {
      const next = sampleFuelcell(2, 1, { recipe: 'cells_from_hot', stock }), { feeds, product } = next.cells!;
      expect(contentSignature(next)).toBe(contentSignature(plan));
      expect(read!(next)).toBe(true);
      expect(count('Crystals')).toBe(shownOf(feeds[0]!.share, cradles.length));
      expect(count('Cells')).toBe(shownOf(product.share, shelved.length));
    }
    expect([count('Crystals'), count('Cells')]).toEqual([0, 0]);
    expect(root.children).toEqual(before);
    expect(people().every((p, i) => p === crew[i])).toBe(true);
  });
  it('turns twice as fast at twice the pace, and stands at zero', () => {
    const sweep = (pace: number) => { const { part, tick } = sceneOf(2, pace), at = clockOf(part('Turret plate')); let turned = 0, last = at; for (let i = 0; i < 960; i++) { tick(0.1, () => false); const now = clockOf(part('Turret plate')); turned += (now - last + Math.PI * 2) % (Math.PI * 2); last = now; } return turned; };
    // Ninety-six seconds are six laps of the line at the full pace: a whole turn, seat by seat.
    expect(sweep(1)).toBeCloseTo(Math.PI * 2, 3);
    expect(sweep(0.5)).toBeCloseTo(Math.PI, 3);
    expect(sweep(0)).toBe(0);
  });
  it('moves the paired contacts, cores, fans and switch with the measured pace, even on a damaged plant', () => {
    const pace = 0.6, { tick, part } = sceneOf(3, pace, { patch: { condition: { hp: 18, maxHp: 100 } } });
    const matrix = (name: string, i: number) => {
      const m = new T.Matrix4();
      (part(name) as T.InstancedMesh).getMatrixAt(i, m);
      return m;
    };
    // Compare the actual draws with the lane over a little more than one lap.
    let error = 0;
    const match = (a: number, b: number) => { error = Math.max(error, Math.abs(a - b)); };
    for (let frame = 0; frame <= 300; frame++) {
      if (frame) tick(0.1, all);
      const clock = FIRST + frame * 0.1 * TEMPO * pace, b = batchAt(clock);
      for (const [i, x] of BANKS.entries()) {
        const bank = b.banks[i]!, upper = bankAt(CAP.at - CAP.travel * bank.contact);
        const plug = new T.Vector3().setFromMatrixPosition(matrix('Upper contacts', i));
        match(plug.x, x + upper.x); match(plug.y, upper.y); match(plug.z, upper.z);
        match(matrix('Contacts', i).elements[13], CONTACT.up + (CONTACT.down - CONTACT.up) * bank.contact);
        for (const [j, height] of CORES.entries()) {
          const m = matrix('Bank light', CORES.length * i + j), at = bankAt(height);
          match(m.elements[12], x + at.x); match(m.elements[13], at.y);
          match(m.elements[4], Math.sin(BANK.lean)); match(m.elements[5], Math.cos(BANK.lean));
          match(new T.Vector3().setFromMatrixScale(m).x, swell(bank, j));
        }
      }
      match(part('Isolator').rotation.z, -1.1 * (1 - b.blade));
      for (const [i, fan] of FANS.entries()) {
        const m = matrix('Roof fans', i);
        match(m.elements[0], Math.cos(clock * 2 * Math.PI / (TEMPO * fan.period)));
        match(m.elements[13], fan.y);
      }
    }
    expect(error).toBeLessThan(0.00001);
  });
  it('changes its lamps without building anything when the line stops, and names what is missing by its frame', () => {
    const { root, read, tick } = sceneOf(2, 1, { recipe: 'cells_from_hot' }), before = [...root.children];
    expect(burning(root)).toBe('Lamp running');
    const go = (patch: object, stock = {}) => { read!(sampleFuelcell(2, 1, { recipe: 'cells_from_hot', patch, stock })); tick(0.1, all); return burning(root).split(',').sort().join(); };
    expect(go({ limiting: 'storage_full' })).toBe('Lamp full');
    expect(go({ runPct: 0 })).toBe('Lamp paused');
    expect(go({ limiting: 'input:silicon' }, { silicon: 0 })).toContain('Lamp silicon');
    expect(go({ limiting: 'input:silicon' }, { silicon: 0 })).not.toContain('Lamp crystal');
    expect(go({ limiting: 'input:crystal_hot' }, { crystal_hot: 0 })).toContain('Lamp crystal');
    expect(go({})).toBe('Lamp running');
    expect(root.children).toEqual(before);
    expect(burning(sceneOf(2, 1, { workforce: 0 }).root)).toBe('');
  });
});

describe('the fuel cell plant while it stands', () => {
  const lampOf = (p: T.Object3D, level: number) => Math.min(...Object.entries(lampsAt(level)).filter(([name]) => upstairs(name) === p.position.y > 1).map(([, l]) => Math.hypot(p.position.x - l.x, p.position.z - l.z)));
  const stops: [string, Options][] = [['paused', { patch: { runPct: 0, limiting: 'paused' } }], ['full', { patch: { limiting: 'storage_full', runPct: 100 } }], ['missing', { stock: { silicon: 0 }, patch: { limiting: 'input:silicon', runPct: 100 } }]];
  it.each(stops)('%s from the first look: the crew under its lamps, every machine and tool at rest', (state, options) => {
    for (const level of [1, 3]) {
      const { root, people, tick, service, shafts, plan, heard, named: _, part: __, ...rest } = sceneOf(level, 0, options), before = pose(root);
      expect(plan.cells!.state).toBe(state);
      const light = sourcesOf({ ...rest, shafts, service }, { hall: 0, wait: 1 });
      expect(light.pools).toHaveLength(level > 2 ? 6 : 3);
      expect(light.openings).toEqual([]);
      for (const p of people()) expect(lampOf(p, level)).toBeLessThan(8);
      for (let i = 0; i < 200; i++) { tick(0.1, all); expect([...heard!.voices, ...heard!.strikes]).toEqual([]); }
      expect(pose(root)).toEqual(before);
    }
  });
  it('lets the light of the banks and of the coil out when the line stops, and never starts it again', () => {
    const seen = (pace: number) => { const { named, tick } = sceneOf(3, pace), lit = new Set<string>(); for (let i = 0; i < 200; i++) { tick(0.1, all); for (const name of ['Bank light', 'Coil light', 'Tip glow']) { const o = named(name)[0] as T.InstancedMesh, a = o.instanceMatrix.array as Float32Array; for (let n = 0; n < o.count; n++) if (Math.abs(a[n * 16]!) > 1e-3) lit.add(name + ' ' + n); } } return lit; };
    expect(seen(1).size).toBe(BANKS.length * 3 + 7 + 4);
    expect(seen(0).size).toBe(0);
  });
  it('extinguishes all four tips immediately when motion is reduced in the middle of a discharge', () => {
    const { tick, read, part, plan } = sceneOf(3, 1);
    const tips = part('Tip glow') as T.InstancedMesh;
    const glow = () => Array.from({ length: tips.count }, (_, i) => tips.instanceMatrix.getX(i));
    for (let i = 0; i < 200; i++) tick(0.05, all);
    expect(glow()).toEqual([1, 1, 1, 1]);
    tick(0, all);
    expect(glow()).toEqual([0, 0, 0, 0]);
    tick(0.01, all);
    expect(glow()).toEqual([1, 1, 1, 1]);
    read!(plan, true);
    expect(glow()).toEqual([0, 0, 0, 0]);
  });
  it('never blinks more than twice in a second', () => {
    const { named, tick } = sceneOf(3, 1), last = new Map<string, boolean>(), turns = new Map<string, number[]>();
    for (let i = 0; i < 1200; i++) {
      tick(0.05, all);
      for (const name of ['Bank light', 'Coil light', 'Tip glow']) { const o = named(name)[0] as T.InstancedMesh, a = o.instanceMatrix.array as Float32Array; for (let n = 0; n < o.count; n++) { const id = name + n, on = Math.abs(a[n * 16]!) > 1e-3; if (last.has(id) && last.get(id) !== on) turns.set(id, [...(turns.get(id) ?? []), i * 0.05]); last.set(id, on); } }
    }
    expect(turns.size).toBeGreaterThan(10);
    // On and off again is two changes: four in a second would be two flashes.
    for (const [id, t] of turns) for (let i = 3; i < t.length; i++) expect(t[i]! - t[i - 3]!, id).toBeGreaterThan(1);
  });
  it('keeps the bench at work: an order does not wait for the line', () => {
    const { root, tick, part, people } = sceneOf(1, 0, { item: 'solar_sails' }), bench = endOf(1) + BENCH_DX, at = part('Bench tool').position.x, before = pose(root).filter((l) => l.startsWith('Press ram'));
    let far = 0;
    for (let i = 0; i < 100; i++) { tick(0.1, all); far = Math.max(far, Math.abs(part('Bench tool').position.x - at)); }
    expect(far).toBeGreaterThan(0.6);
    expect(pose(root).filter((l) => l.startsWith('Press ram'))).toEqual(before);
    expect(people().filter((p) => Math.abs(p.position.x - bench) < 1.2 && p.position.z < -4)).toHaveLength(1);
  });
  it.each(levels)('gathers everybody on their own floor and sends them back, with the same people and models at level %i', (level) => {
    const { root, read, tick, people } = sceneOf(level, 1), before = [...root.children], crew = people();
    // The reader can be on the flight when the line stops. Follow each person to their actual duty lamp.
    const places = plantShift(level, 'a', false).shift.walkers.map((w) => w.gather!.at(-1)!);
    const home = () => crew.every((p, i) => { const s = places[i]!; return p.position.distanceTo(new T.Vector3(s.x, s.y ?? 0, s.z)) < 0.02; });
    for (let i = 0; i < 100; i++) tick(0.1, all);
    expect(read!(sampleFuelcell(level, 0))).toBe(true);
    const down = () => people().filter((p) => p.position.y < 1);
    let seconds = 0;
    while (!home() && seconds < 46) { tick(0.1, all); seconds += 0.1; }
    expect(seconds).toBeLessThan(45);
    expect(home()).toBe(true);
    expect(read!(sampleFuelcell(level, 1))).toBe(true);
    for (let i = 0; i < 400; i++) tick(0.1, all);
    expect(Math.min(...down().map((p) => p.position.z))).toBeLessThan(-4);
    expect(root.children).toEqual(before);
    expect(people().every((p, i) => p === crew[i])).toBe(true);
  });
  it('is there at once, both ways, when nothing may move', () => {
    const { root, read, tick, people } = sceneOf(3, 1);
    expect(read!(sampleFuelcell(3, 0), true)).toBe(true);
    tick(0, all);
    const rest = pose(root);
    for (const p of people()) expect(lampOf(p, 3)).toBeLessThan(8);
    for (let i = 0; i < 50; i++) tick(0.1, all);
    expect(pose(root)).toEqual(rest);
    expect(read!(sampleFuelcell(3, 1), true)).toBe(true);
    tick(0, all);
    expect(Math.min(...people().filter((p) => p.position.y < 1).map((p) => p.position.z))).toBeLessThan(-4);
  });
});

describe('a fuel cell plant that nobody serves', () => {
  it.each([
    ['no crew', { workforce: 0 }], ['works', { patch: { status: 'constructing', upgradeTo: 3 } }], ['refit', { patch: { status: 'retooling' } }],
    ['repair', { patch: { condition: { hp: 5, maxHp: 9, repairDueAt: 1 } } }], ['abandoned', { patch: { condition: { hp: 0, maxHp: 9, abandoned: true } } }],
  ] as [string, Options][])('is still, dark and silent: %s', (_, options) => {
    const { root, tick, heard, shafts, glows, openings, people, part } = sceneOf(2, 1, { ...options, item: 'solar_sails' }), before = pose(root);
    expect(people()).toHaveLength(0);
    expect(shafts.every((s) => !s.power) && glows.every((g) => !g.power)).toBe(true);
    expect(openings).toEqual([]);
    for (let i = 0; i < 200; i++) tick(0.1, all);
    expect(pose(root)).toEqual(before);
    expect([...heard!.strikes, ...heard!.voices]).toEqual([]);
    expect(part('Cells').userData.shown).toBeGreaterThan(0);
  });
  it('is told apart from each other trouble at first sight', () => {
    const troubles: Options[] = [{}, { patch: { status: 'constructing', upgradeTo: 2 } }, { patch: { status: 'retooling' } }, { patch: { condition: { hp: 5, maxHp: 9, repairDueAt: 1 } } }, { patch: { condition: { hp: 5, maxHp: 9 } } },
      { patch: { limiting: 'input:silicon' }, stock: { silicon: 0 } }, { patch: { limiting: 'input:crystal_cold' }, stock: { crystal_cold: 0 } }, { patch: { limiting: 'storage_full' } }, { patch: { runPct: 0 } }, { workforce: 0 }];
    expect(new Set(troubles.map((options) => drawn(1, options).join('\n'))).size).toBe(troubles.length);
  });
});

describe('the sound of the fuel cell plant', () => {
  it('lands six plates, three contacts and the two bells together once per lap', () => {
    const { heard, tick } = sceneOf(3, 1);
    const times = (hit: string) => strikes.filter(s => s.hit === hit).map(s => s.phase).sort((a, b) => a - b);
    const strikes: { hit: string; phase: number }[] = [];
    for (let frame = 1; frame <= 320; frame++) {
      tick(0.05, all);
      const phase = (FIRST + frame * 0.05 * 0.75) % 12;
      for (const { hit } of heard!.strikes) strikes.push({ hit, phase });
    }
    for (const [hit, targets] of Object.entries({
      plate: [3.95, 4.95, 5.95, 6.95, 7.95, 8.95], contact: [3.2, 6.1, 9], bell: [3.7], coil: [11.04],
    })) {
      expect(times(hit), hit).toHaveLength(targets.length);
      times(hit).forEach((time, i) => expect(Math.abs(time - targets[i]!)).toBeLessThan(0.04));
    }
  });
  const listen = (level: number, options: Options, seconds: number) => {
    const { heard, tick } = sceneOf(level, 1, options), clips = new Set<string>(), hits = new Set<string>();
    for (let i = 0; i < seconds * 10; i++) {
      tick(0.1, all);
      for (const v of heard!.voices) { clips.add(v.clip); expect(v.power).toBeLessThan(1); if (v.id.startsWith('bank ')) expect(BANKS).toContain(v.at[0]); }
      for (const s of heard!.strikes) hits.add(s.hit);
    }
    return { clips, hits };
  };
  it.each([[1440, 780], [1152, 610], [915, 330]] as const)('keeps the banks and fans in the mix of the visit at %i by %i', (w, h) => {
    const desk = new ListeningDesk(() => {}), field = vi.spyOn(desk, 'field'), heardHere = new Set<string>();
    const mic = roomMicrophone({ desk, strike: (hit, how) => { if (how.level > 0) heardHere.add(hit); }, silence() {} },
      () => ({ id: 'room', clip: 'fuelcell_plant', power: 0.2 }), () => true);
    for (const level of levels) {
      const { heard, tick } = sceneOf(level, 1, { item: level === 1 ? 'cell_cracker' : '' });
      const { room, start, narrow } = rooms.fuelcell_plant.place(level), view = new SideView(room, start, narrow);
      view.resize(w, h);
      if (level === 2) view.key('ArrowUp');
      if (level === 3) { view.key('End'); for (let i = 0; i < 4; i++) view.key('ArrowUp'); }
      const shot = view.shot();
      for (let i = 0; i < 170; i++) {
        tick(0.1, all);
        mic.hear(heard!, shot, room, 0.1);
        const points = field.mock.lastCall![1];
        expect(points.length).toBeLessThanOrEqual(8);
        for (const { id, gain } of aimMix(points, ROOM_ZOOM, new Set(), 8)) if (gain > 0) heardHere.add(points.find((p) => p.id === id)!.clip);
      }
    }
    mic.leave();
    for (const clip of ['fuelcell_plant', 'belt', 'saw', 'fan', 'room/charge', 'transformer', 'step', 'coil']) expect(heardHere, clip).toContain(clip);
  });
  it('comes from the saw, the press, the banks, the turret and the crew', () => {
    const { clips, hits } = listen(1, {}, 90);
    for (const clip of ['saw', 'slide', 'belt', 'pump', 'room/charge', 'platform', 'fan', 'wheel']) expect(clips, clip).toContain(clip);
    expect(hits).not.toContain('coil');
    for (const hit of ['press', 'plate', 'contact', 'coupling', 'release', 'bell', 'step', 'lift', 'case']) expect(hits, hit).toContain(hit);
    // The page loads these recordings and no other: one that is missing there would be silent.
    for (const hit of hits) expect(FUELCELL_HITS, hit).toContain(hit);
  });
  it('adds the discharge of the coil, once a lap', () => {
    const { clips, hits } = listen(3, { item: 'cell_cracker' }, 40);
    expect(clips).toContain('transformer');
    expect(clips).toContain('room/finish');
    expect(hits).toContain('coil');
    for (const hit of hits) expect(FUELCELL_HITS, hit).toContain(hit);
  });
  it('winds down when the plant is paused, and changes side with the view', () => {
    const { heard, tick, read } = sceneOf(1, 1), run = (seconds: number) => { const clips = new Set<string>(); for (let i = 0; i < seconds * 10; i++) { tick(0.1, all); for (const v of heard!.voices) clips.add(v.clip); } return clips; };
    expect(run(20)).toContain('pump');
    read!(sampleFuelcell(1, 0));
    run(6);
    const walk = run(60);
    for (const clip of ['belt', 'saw', 'pump', 'transformer', 'room/charge', 'fan', 'platform']) expect(walk, clip).not.toContain(clip);
    expect([...run(20)]).toEqual([]);
    const { room, start, narrow } = rooms.fuelcell_plant.place(1), view = new SideView(room, start, narrow);
    view.resize(1440, 780);
    const at = [TURRET.x, LANE.y, LANE.z] as const, first = hear(at, view.shot(), room).x;
    for (let i = 0; i < 6; i++) view.key('ArrowRight');
    expect(hear(at, view.shot(), room).x).toBeLessThan(first);
    expect(DECK.y).toBeGreaterThan(4);
  });
});

describe('the sky of the world over the working banks', () => {
  it.each(levels)('reads night and changes weather without starting level %i over', (level) => {
    const day = sampleFuelcell(level, 1), night = sampleFuelcell(level, 1, { outside: { daylight: 0.06, fall: { kind: 'rain', strength: 1 } } });
    expect(underSky(night)).toBe(true);
    expect(daylightOf(night)).toBe(0.06);
    expect(night.cells!.outside.fall?.kind).toBe('rain');
    expect(contentSignature(day)).toBe(contentSignature(night));
  });
});
