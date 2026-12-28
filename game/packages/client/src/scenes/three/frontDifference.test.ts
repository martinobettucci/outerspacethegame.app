/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§09, 10, 12 | docs/ANIMATION.md §24 | docs/DAT.md §14.172 | docs/DESIGN_SYSTEM_APP.md §14.173 | docs/MANUAL_PLAN.md §10.151 */
/** @verifies docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§09, 10, 12 | docs/ANIMATION.md §24 | docs/DAT.md §14.172 | docs/DESIGN_SYSTEM_APP.md §14.173 | docs/MANUAL_PLAN.md §10.151 */
import { BoxGeometry, Group, Mesh, MeshBasicMaterial } from 'three';
import { expect, it } from 'vitest';
import { buildStructure } from './colonyModels';
import { disposeTree } from './atelier';
import { compareShapes } from './frontDifference';
import { mechanismFor } from './worksite/site';
import { equipment } from './worksite/equipment';
import { dockMachine } from './worksite/mount';

for (const key of ['residential', 'depot', 'warehouse'] as const) {
  it.each([1, 2, 3])('opens the inside of ' + key + ' L%i instead of repeating the plot', async level => {
    const plot = buildStructure(key, level);
    const make = await equipment[mechanismFor({ key, recipe: null })]();
    const actor = make(17, undefined, level);
    const berth = dockMachine(actor);
    try {
      const match = compareShapes(plot, berth);
      console.info(key, level, 'common', match.common.toFixed(4), 'silhouette', match.silhouette.toFixed(4));
      expect(match.copy, JSON.stringify(match)).toBe(false);
    } finally { disposeTree(plot); actor.dispose(); }
  }, 15_000);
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

it.each([1,2,3])('does not lend the same machinery to two sites at L%i', async level => {
  const fronts = [];
  try {
    for (const key of ['residential','depot','warehouse'] as const) {
      const make = await equipment[mechanismFor({ key,recipe:null })]();
      const actor = make(37,undefined,level);
      const here = dockMachine(actor);
      fronts.push({actor,here});
      for (const { here: past } of fronts.slice(0,-1)) {
        const match = compareShapes(past,here);
        expect(match.copy,JSON.stringify(match)).toBe(false);
      }
    }
  } finally { for (const {actor} of fronts) actor.dispose(); }
},15_000);
