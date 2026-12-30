/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§16–18, 28–29, 32 | docs/ANIMATION.md §31 | docs/DAT.md §14.215 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.226 | docs/MANUAL_PLAN.md §10.204 | docs/AUDIO_PLAN.md §20 */
/** @verifies docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§16–18, 28–29, 32 | docs/ANIMATION.md §31 | docs/DAT.md §14.215 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.226 | docs/MANUAL_PLAN.md §10.204 | docs/AUDIO_PLAN.md §20 */
import { Box3, Group, InstancedMesh, Matrix3, Matrix4, Mesh, MeshBasicMaterial, Vector3 } from 'three';
import { expect, it } from 'vitest';
import { Atelier, disposeTree, paint } from './atelier';
import { buildStructure } from './colonyModels';
import { civicBodies } from './civicEnvelope';
import { lattice } from './lattice';
import { reactorHoist } from './reactorHoist';
import { inspectionProject, overhead, projectEffects } from './civicEffects';
import { houseX } from './worksite/mount';
import { WorkLens } from './worksite/workLens';

const phases = [0,.003,.01,.04,.325,.614,2/3,.718,.774,.818,.85,.888,.94,.963,.981,.999,1,.49,.8];
const v = new Vector3(), goal = new Vector3(), m = new Matrix4(), n = new Matrix3();

function compare(old: Group, packed: Group) {
  let vertices = 0, gap = 0, turn = 0;
  old.traverseVisible(ref => {
    if (!(ref instanceof InstancedMesh)) return;
    const mesh = packed.getObjectByName(ref.name);
    if (!(mesh instanceof Mesh)) throw Error('Missing solid ' + ref.name);
    if (mesh instanceof InstancedMesh) {
      expect(mesh.count).toBe(ref.count);
      expect(mesh.instanceMatrix.array.every((x,i) => x === ref.instanceMatrix.array[i])).toBe(true);
      return;
    }
    const source = ref.geometry, g: import('three').BufferGeometry = mesh.geometry;
    const pos = source.getAttribute('position'), axis = source.getAttribute('normal');
    expect(g.getAttribute('position').count).toBe(pos.count * ref.count);
    expect(g.index?.count ?? 0).toBe((source.index?.count ?? 0) * ref.count);
    for (const attr of Object.values(g.attributes)) if ('updateRanges' in attr) expect(attr.updateRanges.length).toBeLessThanOrEqual(1);
    const dst = g.getAttribute('position'), normals = g.getAttribute('normal'), colors = g.getAttribute('color');
    for (let i=0; i<ref.count; i++) {
      ref.getMatrixAt(i,m);
      n.getNormalMatrix(m);
      const solid = Math.abs(m.determinant()) > 1e-14;
      for (let j=0; j<pos.count; j++) {
        const id = i*pos.count+j;
        vertices++;
        v.fromBufferAttribute(pos,j).applyMatrix4(m);
        gap = Math.max(gap,v.distanceToSquared(goal.fromBufferAttribute(dst,id)));
        if (solid) {
          v.fromBufferAttribute(axis,j).applyNormalMatrix(n);
          turn = Math.max(turn,v.distanceToSquared(goal.fromBufferAttribute(normals,id)));
        }
        v.fromBufferAttribute(ref.instanceColor!,i);
        if (!v.equals(goal.fromBufferAttribute(colors,id))) throw Error('Changed tint on ' + ref.name);
        if (source.index && (id === 0 || j === pos.count-1)) {
          const index = source.index.count-1;
          expect(g.index!.getX(i*source.index.count+index)).toBe(i*pos.count + source.index.getX(index));
        }
      }
    }
  });
  return { vertices, gap: Math.sqrt(gap), turn: Math.sqrt(turn) };
}

it.each([['rails',lattice],['lift',reactorHoist]] as const)('packs the original %s including a backwards seek', (_, make) => {
  const packed = make(73,true), old = make(73);
  try {
    let checked = 0;
    for (const [t,p] of phases.entries()) {
      old.tick(t,p,t === 9);
      packed.tick(t,p,t === 9);
      expect(packed.root.visible).toBe(old.root.visible);
      const difference = compare(old.root,packed.root);
      expect(difference.gap).toBeLessThan(2e-6);
      expect(difference.turn).toBeLessThan(2e-6);
      checked += difference.vertices;
    }
    expect(checked).toBeGreaterThan(100000);
  } finally { disposeTree(old.root); disposeTree(packed.root); }
},30_000);

// A spark can descend at most .12 × 1.1 from a tip .08
// below the arm, plus .007 for its own half width.
const lowerBound = overhead.height - overhead.scale * (.08 + .12*1.1 + .007);

it('keeps the working overhang above the yard and inside its plot', () => {
  const model = new Group(), tick = projectEffects(model,7,'truss');
  const limits = new Box3(), glow = new Box3();
  // The far end of the rig rises in projection. Use the actual lens
  // on the shortest canvas in the two-pad view.
  const key = 'artificial_planet_yard';
  const lens = new WorkLens(inspectionProject(model,7,key)!.height,.7,key);
  lens.resize(756,152);
  const c = lens.rig.camera;
  const e = new Matrix4().multiplyMatrices(c.projectionMatrix,c.matrixWorldInverse)
    .multiply(new Matrix4().makeTranslation(houseX,.061,0)).elements;
  const up = new Vector3(e[1],e[5],e[9]);
  let highest = -Infinity;
  try {
    // Three arms have any bearing. The tips have X <= 1.134 and
    // |Y|,|Z| <= .08. A spark travels by at most .12 of its local
    // vector, bounded by (.7,1.1,1.1), plus half its girth.
    const tip = .08 + .12*1.1;
    const reach = Math.hypot(1.134 + .12*.7,tip) + .007;
    expect(overhead.scale * reach).toBeLessThan(.5);
    expect(lowerBound).toBeGreaterThan(.91);
    for (let i=1; i<200; i++) {
      const progress = i/200;
      tick({ seconds: i*.43, activity: 1, pressure: 1, engaged: 1, phase: 0,
        civic: { load: 1, piece: progress < 2/3 ? 'truss' : 'lift', progress } },false);
      model.updateMatrixWorld(true);
      model.traverseVisible(o => {
        if (!(o instanceof Mesh)) return;
        const bounds = o.material instanceof MeshBasicMaterial ? glow : limits;
        const xyz = o.geometry.getAttribute('position');
        for (let i=0; i<(o instanceof InstancedMesh ? o.count : 1); i++) {
          if (o instanceof InstancedMesh) { o.getMatrixAt(i,m); m.premultiply(o.matrixWorld); }
          else m.copy(o.matrixWorld);
          for (let j=0; j<xyz.count; j++) {
            bounds.expandByPoint(v.fromBufferAttribute(xyz,j).applyMatrix4(m));
            highest = Math.max(highest,up.dot(v)+e[13]);
          }
        }
      });
    }
    console.info('Civic overhead', JSON.stringify({ limits, glow, highest }));
    expect(highest).toBeLessThan(.95);
    for (const box of [limits,glow]) {
      expect(box.min.y).toBeGreaterThan(lowerBound);
      expect(Math.max(-box.min.x,box.max.x,-box.min.z,box.max.z)).toBeLessThan(.5);
    }
  } finally { disposeTree(model); }
},30_000);

/** Project every triangle onto the horizontal plane. A vertex radius
 * alone misses the inside of a chord. Rotation preserves these bounds. */
function sweptRail(vane: Mesh) {
  const pos = vane.geometry.getAttribute('position'), index = vane.geometry.index;
  const point = (i: number) => new Vector3().fromBufferAttribute(pos,index?.getX(i) ?? i);
  let inner = Infinity, bottom = Infinity, top = -Infinity, outer = 0;
  for (let k=0; k<(index?.count ?? pos.count); k+=3) {
    const triangle = [point(k),point(k+1),point(k+2)];
    const radial = new Vector3();
    for (const p of triangle) radial.add(p);
    radial.setY(0).normalize();
    // A positive support excludes the axis. The nearest point of
    // the projected triangle is then on one of its three segments.
    for (const [j,p] of triangle.entries()) {
      if (radial.dot(p) <= 0) inner = 0;
      const q = triangle[(j+1)%3]!, x = q.x-p.x, z = q.z-p.z;
      const t = Math.max(0,Math.min(1,-(x*p.x + z*p.z)/(x*x + z*z || 1)));
      inner = Math.min(inner,Math.hypot(p.x+t*x,p.z+t*z));
      outer = Math.max(outer,Math.hypot(p.x,p.z));
      bottom = Math.min(bottom,p.y);
      top = Math.max(top,p.y);
    }
  }
  return { inner, outer, bottom, top };
}

it.each([1,2,3])('clears the entire roof rail and overhead approach at L%i', level => {
  const tower = buildStructure('terraformer',level), yard = buildStructure('artificial_planet_yard',level);
  try {
    projectEffects(tower,9,'field');
    const vane = tower.getObjectByName('gold-vane') as Mesh;
    expect(vane).toBeInstanceOf(Mesh);
    const { inner, outer, bottom, top } = sweptRail(vane);
    expect(inner).toBeGreaterThan(.24);
    expect(outer).toBeLessThan(.3);
    const seats = civicBodies(tower).filter(b => b.part.name === 'vaneSeat');
    expect(seats).toHaveLength(4);
    for (const { box } of seats) {
      expect(bottom-box.max.y).toBeGreaterThan(0);
      expect(bottom-box.max.y).toBeLessThan(.001);
      const p = box.getCenter(new Vector3());
      expect(Math.hypot(p.x,p.z)).toBeCloseTo(.25,4);
    }
    const hits = () => civicBodies(tower).filter(({ box: { min, max } }) => {
      if (max.y < bottom || min.y > top) return false;
      const far = Math.hypot(Math.max(-min.x,max.x),Math.max(-min.z,max.z));
      const near = Math.hypot(Math.max(0,min.x,-max.x),Math.max(0,min.z,-max.z));
      return near <= outer && far >= inner;
    }).map(b => b.part.name);
    expect(hits()).toEqual([]);
    const topOfYard = () => Math.max(...civicBodies(yard).map(b => b.box.max.y));
    expect(topOfYard()).toBeLessThan(lowerBound);
    const fault = (model: Group, x: number, y: number) => {
      const pin = new Atelier(8,3.8);
      pin.mark('barrier', () => pin.box(paint.carbon, [x,y,0], [.02,.02,.02]));
      model.add(pin.finish('foreign steel'));
    };
    fault(tower,.25,bottom+.01);
    expect(hits()).toEqual(['barrier']);
    fault(yard,0,overhead.height);
    expect(topOfYard()).toBeGreaterThan(lowerBound);
  } finally { disposeTree(tower); disposeTree(yard); }
});
