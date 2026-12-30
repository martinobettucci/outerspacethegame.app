/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§16–18, 28–29, 32 | docs/ANIMATION.md §31 | docs/DAT.md §14.215 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.226 | docs/MANUAL_PLAN.md §10.204 | docs/AUDIO_PLAN.md §20 */
/** @verifies docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§16–18, 28–29, 32 | docs/ANIMATION.md §31 | docs/DAT.md §14.215 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.226 | docs/MANUAL_PLAN.md §10.204 | docs/AUDIO_PLAN.md §20 */
/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§04–07, 23 | docs/ANIMATION.md §27 | docs/DAT.md §14.184 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.184 | docs/MANUAL_PLAN.md §10.161 */
/** @verifies docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§04–07, 23 | docs/ANIMATION.md §27 | docs/DAT.md §14.184 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.184 | docs/MANUAL_PLAN.md §10.161 */
/** @spec docs/BACKLOG.md#O1-105 | docs/MOVEMENTS.md §§01–03, 30–31 | docs/ANIMATION.md §25 | docs/DAT.md §14.175 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.176 | docs/MANUAL_PLAN.md §10.153 */
/** @verifies docs/BACKLOG.md#O1-105 | docs/MOVEMENTS.md §§01–03, 30–31 | docs/ANIMATION.md §25 | docs/DAT.md §14.175 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.176 | docs/MANUAL_PLAN.md §10.153 */
/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§09, 10, 12 | docs/ANIMATION.md §24 | docs/DAT.md §14.172 | docs/DESIGN_SYSTEM_APP.md §14.173 | docs/MANUAL_PLAN.md §10.151 */
/** @verifies docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§09, 10, 12 | docs/ANIMATION.md §24 | docs/DAT.md §14.172 | docs/DESIGN_SYSTEM_APP.md §14.173 | docs/MANUAL_PLAN.md §10.151 */
import { BoxGeometry, Group, Mesh, MeshBasicMaterial } from 'three';
import { expect, it } from 'vitest';
import { buildStructure } from './colonyModels';
import { Atelier, disposeTree, paint } from './atelier';
import { compareShapes } from './frontDifference';
import { mechanismFor } from './worksite/site';
import { equipment } from './worksite/equipment';
import { dockMachine } from './worksite/mount';
import { ALL_BUILDING_KEYS, GENERIC_MINE, type BuildingKey } from '@atg/shared';
import { frontCases } from './frontCases';
import { machine, placed, titleOf } from './productionCases';

for (const level of [1, 2, 3]) {
  const buildings = frontCases(level);
  it('covers the entire catalogue at level ' + level, () => {
    expect(new Set(buildings.map(b => b.key))).toEqual(new Set(ALL_BUILDING_KEYS));
  });
  for (const b of buildings) {
    const name = b.key + ' L' + titleOf(b);
    it('opens the inside of ' + name + ' without repeating the plot', async () => {
      const plot = placed(b), actor = await machine(b, 17);
      try {
        const match = compareShapes(plot, dockMachine(actor));
        console.info(name, 'common', match.common.toFixed(4), 'silhouette', match.silhouette.toFixed(4), 'assembly', match.assembly);
        expect(match.copy, name + ' ' + JSON.stringify(match)).toBe(false);
      } finally { disposeTree(plot); actor.dispose(); }
    }, 15_000);
  }
}

it('rejects a translated, scaled, rotated and relabelled building with a different finish', () => {
  const plot = buildStructure('residential', 3);
  const copy = plot.clone(true);
  copy.traverse(mesh => { mesh.name = ''; if (mesh instanceof Mesh) {
    mesh.material = new MeshBasicMaterial({ color: 0xff5566 });
  } });
  copy.rotation.y = 1.17;
  copy.position.set(1.76, 8, -.43);
  copy.scale.setScalar(.41);
  try {
    const match = compareShapes(plot, copy);
    expect(match.common).toBeGreaterThan(.98);
    expect(match.silhouette).toBeGreaterThan(.98);
    expect(match.copy).toBe(true);
  } finally {
    copy.traverse(m => { if (m instanceof Mesh) m.material.dispose(); });
    disposeTree(plot);
  }
}, 15_000);

it('refuses the same outline after a new triangulation, without part tags', () => {
  const a = new Mesh(new BoxGeometry(3, 5, 2));
  const b = new Mesh(new BoxGeometry(3, 5, 2, 7, 4, 9));
  b.rotation.y = Math.PI / 3;
  b.scale.setScalar(7);
  try {
    const match = compareShapes(a,b);
    expect(match.common).toBeLessThan(.2);
    expect(match.silhouette).toBeGreaterThan(.98);
    expect(match.copy).toBe(true);
  } finally { disposeTree(a); disposeTree(b); }
});

it('refuses a scaled subset of outside parts even with a changed outline', () => {
  const group = new Group();
  for (let i = 0; i < 7; i++) {
    const mesh = new Mesh(new BoxGeometry(.1 + .03*i, .17 + .02*i, .29));
    mesh.position.x = i*.35;
    group.add(mesh);
  }
  const b = new Group();
  for (const [i, child] of group.children.slice(1,6).entries()) {
    const mesh = child.clone();
    mesh.position.set(0,i*.32,0);
    b.add(mesh);
  }
  b.rotation.set(.43, .22, -.8);
  b.scale.setScalar(.7);
  try {
    const match = compareShapes(group,b);
    expect(match.silhouette).toBeLessThan(.8);
    expect(match.common).toBeGreaterThan(.98);
    expect(match.copy).toBe(true);
  } finally { disposeTree(group); }
});

it('recognises a remeshed long object turned between the sampled directions', () => {
  const part = new Mesh(new BoxGeometry(3,.09,.13));
  const other = new Mesh(new BoxGeometry(3,.09,.13,19,3,7));
  other.rotation.y = 5*Math.PI/24;
  other.position.set(-7,1,6);
  other.scale.setScalar(.52);
  try {
    const score = compareShapes(part,other);
    expect(score.common).toBeLessThan(.2);
    expect(score.silhouette).toBeGreaterThan(.94);
    expect(score.copy).toBe(true);
  } finally { disposeTree(part); disposeTree(other); }
});

it('reserves each inspection factory for its own building across the whole catalogue', async () => {
  const identities = new Map<unknown, Set<BuildingKey>>();
  const catalog = frontCases(3);
  for (const b of catalog) {
    const make = await equipment[mechanismFor(b)]();
    const keys = identities.get(make) ?? new Set<BuildingKey>();
    identities.set(make, keys.add(b.key));
  }
  for (const [factory, keys] of identities)
    expect(keys.size, String(factory) + '/' + [...keys].join()).toBe(1);
});

it.each([1,2,3])('does not lend the same machinery to two sites at L%i', async level => {
  const fronts = [];
  const plans: [BuildingKey, string | null][] = [
    ['residential', null], ['depot', null], ['warehouse', null], ['waterworks', 'heavy_water'],
    ['mine', 'extract:ore'], ['mine', 'extract:deuterium'], ['farm', 'food_1'],
    ['solar_field', null], ['wind_turbine', null],
  ];
  if (level === GENERIC_MINE.level) plans.push(['mine', GENERIC_MINE.recipe]);
  try {
    for (const [key, recipe] of plans) {
      const make = await equipment[mechanismFor({ key, recipe })]();
      const actor = make(37, undefined, level, 'temperate', recipe);
      const here = dockMachine(actor);
      fronts.push({ actor, here, key });
      for (const { here: past, key: other } of fronts.slice(0, -1)) {
        if (key === other) continue;
        const match = compareShapes(past,here);
        expect.soft(match.copy, key + '/' + other + ' ' + JSON.stringify(match)).toBe(false);
      }
    }
  } finally { for (const {actor} of fronts) actor.dispose(); }
}, 60_000);

it('finds a transplanted bank inside different cases, but allows unrelated layouts of the same stock', () => {
  function bank(inside: boolean, rearrange = false) {
    const a = new Atelier(12, 3.8);
    a.mark('parts', () => {
      for (let i = 0; i < 32; i++) {
        const x = .105 * (i % 8) - .37, y = .09 * Math.floor(i / 8);
        a.box(paint.brass, [x, y + (rearrange ? i % 3 * .13 : 0), .1], [.03 + .001 * i, .056, .022]);
      }
      for (let i = 0; i < 64; i++) {
        if (inside) a.box(paint.steel, [.01 * i, .51, 0], [.008, .62, .05]);
        else a.drum(paint.slate, [0, .003 * i, -.1], .23, .003);
      }
    });
    const model = a.finish('bank');
    if (inside) {
      model.scale.setScalar(.451);
      model.rotation.y = 1.332;
      model.position.set(1.3, .72, -3);
    }
    return model;
  }
  const plot = bank(false), copy = bank(true), different = bank(true, true);
  try {
    const match = compareShapes(plot, copy);
    expect(match.common).toBeLessThan(.5);
    expect(match.silhouette).toBeLessThan(.8);
    expect(match.assembly && match.copy).toBe(true);
    expect(compareShapes(plot, different).copy).toBe(false);
  } finally { disposeTree(plot); disposeTree(copy); disposeTree(different); }
});
