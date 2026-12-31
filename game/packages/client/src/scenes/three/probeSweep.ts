/** @spec docs/BACKLOG.md#O1-92 | docs/MOVEMENTS.md §§H01–H13 | docs/ANIMATION.md §32 | docs/DAT.md §14.221 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.143, 14.144, 14.190, 14.232 | docs/MANUAL_PLAN.md §10.210 | docs/AUDIO_PLAN.md §21 */
/** @verifies docs/BACKLOG.md#O1-92 */
import { Box3, Group, InstancedMesh, Mesh, Vector3, type Object3D } from 'three';

type Limit = [number, number];
type Axis = 'x' | 'y' | 'z';
const { PI, cos, sin } = Math;
const points = new WeakMap<Box3, Vector3[]>();

/** Bounds for each manufactured piece, including the cell instances.
 * Read the merged triangles before applying the chain of pivots. */
function pieces(node: Object3D) {
  const result: Box3[] = [];
  for (const mesh of node.children) {
    if (!(mesh instanceof Mesh)) continue;
    if (mesh instanceof InstancedMesh) {
      mesh.computeBoundingBox();
      result.push(mesh.boundingBox!.clone());
      continue;
    }
    const g = mesh.geometry;
    if (!g.groups.length) {
      result.push(new Box3().setFromObject(mesh, true));
      continue;
    }
    const pos = g.getAttribute('position'), point = new Vector3();
    for (const { start, count } of g.groups) {
      const box = new Box3();
      const vertices: Vector3[] = [];
      for (let i = start; i < start + count; i++) {
        box.expandByPoint(point.fromBufferAttribute(pos, g.index?.getX(i) ?? i));
        vertices.push(point.clone());
      }
      points.set(box, vertices);
      result.push(box);
    }
  }
  return result;
}

const inside = (a: Box3, b: Box3) => ['x', 'y', 'z'].every(key => {
  const k = key as Axis;
  return a.min[k] < b.max[k] - 1e-6 && b.min[k] < a.max[k] - 1e-6;
});
const label = (b: Box3) => b.getCenter(new Vector3()).toArray().map(n => n.toFixed(3)).join();
const extent = (a: Box3[]) => a.reduce((r, b) => r.union(b), new Box3());

/** For every corner take both endpoints and the stationary angles of
 * each coordinate. The whole convex box is in the resulting interval. */
function arc(box: Box3, axis: Axis, [lo, hi]: Limit) {
  const [i, j] = axis === 'x' ? ['y', 'z'] as const : axis === 'y' ? ['z', 'x'] as const : ['x', 'y'] as const;
  const result = new Box3();
  result.min[axis] = box.min[axis];
  result.max[axis] = box.max[axis];
  const vertices = points.get(box);
  const corners = vertices && axis !== 'y' && lo !== hi ? vertices :
    [box.min[i], box.max[i]].flatMap(x => [box.min[j], box.max[j]].map(y => ({ [i]: x, [j]: y })));
  for (const point of corners) {
    const x = point[i]!, y = point[j]!;
    const start = Math.atan2(y, x), step = PI / 2;
    const take = (a: number) => {
      const u = x * cos(a) - y * sin(a), v = x * sin(a) + y * cos(a);
      result.min[i] = Math.min(result.min[i], u);
      result.max[i] = Math.max(result.max[i], u);
      result.min[j] = Math.min(result.min[j], v);
      result.max[j] = Math.max(result.max[j], v);
    };
    take(lo);
    take(hi);
    for (let a = Math.ceil((lo + start) / step) * step - start; a < hi; a += step) take(a);
  }
  return result;
}

function wings(model: Group, fixed: Box3[], fail: (key: string, a: Box3, b: Box3) => void) {
  for (const s of [1, -1]) {
    const wing = model.getObjectByName(s === 1 ? 'wing-port' : 'wing-starboard')!;
    const links: Object3D[] = [];
    wing.traverse(o => { if (o.name.includes('hinge')) links.push(o); });
    const panels = links.map(pieces);
    if (links.length < 2 || panels.some(p => !p.length)) throw Error('Missing wing');
    // Exactly one hinge traverses at a time. Downstream panels ride
    // folded. Earlier links are already fully open. Rate and reversal
    // do not affect the sweep. The solar roll starts after the last fold.
    const folded = [PI / 2, -PI, PI];
    for (let active = 0; active <= links.length; active++) {
      const roll = active === links.length;
      const end = roll ? 0.16 : folded[active]!;
      const range = roll ? [-end, end] : [Math.min(0, end), Math.max(0, end)];
      for (let k = 0; k < 8; k++) {
        const a = range[0]!, d = (range[1]! - a) / 8;
        const span: Limit = [a + d * k, a + d * (k + 1)];
        let cargo: Box3[] = [];
        for (let i = links.length - 1; i >= 0; i--) {
          const parent = panels[i]!;
          if (!roll && i < active)
            for (const b of parent) for (const c of cargo)
              if (inside(b, c)) fail('fold ' + active, b, c);
          const angle = i > active ? folded[i]! : 0;
          cargo = cargo.concat(parent).map(box =>
            arc(box, 'x', i === active ? span : [angle, angle]).translate(links[i]!.position));
        }
        for (let box of cargo) {
          if (roll) box = arc(box, 'z', span);
          if (s < 0) box = arc(box, 'y', [PI, PI]);
          box.translate(wing.position);
          if (Math.min(s * box.min.z, s * box.max.z) < 0) fail('opposite wing', box, box);
          for (const b of fixed) if (inside(box, b)) fail('wing ' + active, box, b);
        }
      }
    }
  }
}

function boom(model: Group, fixed: Box3[], fail: (key: string, a: Box3, b: Box3) => void) {
  const arm = model.getObjectByName('boom-shoulder'), tip = model.getObjectByName('boom-elbow');
  if (!arm || !tip) return;
  const upper = pieces(arm), forearm = pieces(tip);
  const a = extent(upper);
  const b = extent(forearm);
  // Only the end of the elbow axle reaches across Z to the lower link.
  const axle = upper.filter(p => p.max.z > 0.025);
  if (axle.length !== 1 || axle[0]!.max.z > tip.position.z - 0.024 + 1e-6 ||
      Math.abs(axle[0]!.getCenter(new Vector3()).x - tip.position.x) > 1e-5 ||
      extent(upper.filter(p => p !== axle[0])).max.z > b.min.z + tip.position.z) fail('elbow axle', a, b);
  const swept: Box3[] = [];
  for (const p of upper) swept.push(arc(p, 'z', [0, 1.18]).translate(arm.position));
  for (const p of forearm) {
    const folded = arc(p, 'z', [-PI, -PI]).translate(tip.position);
    swept.push(arc(folded, 'z', [0, 1.15]).translate(arm.position));
    // The wrist turns after the lift. The sum of both angle intervals
    // encloses the independent sway of each end of the link.
    const elbow = arc(new Box3(tip.position, tip.position), 'z', [1.12, 1.18]);
    const tipBox = arc(p, 'z', [1.12 - PI, 1.18 - 1.3 + 0.045]);
    tipBox.min.add(elbow.min);
    tipBox.max.add(elbow.max);
    swept.push(tipBox.translate(arm.position));
  }
  for (const p of swept) for (const body of fixed) if (inside(p, body)) fail('hose', p, body);
  fixed.push(...swept);
}

export function probeFaults(model: Group) {
  const faults = new Map<string, string>();
  const fail = (key: string, a: Box3, b: Box3) => {
    if (!faults.has(key)) faults.set(key, key + ' ' + label(a) + ' / ' + label(b));
  };
  const fixed = pieces(model);
  const door = model.getObjectByName('aperture-door-hinge');
  const dish = model.getObjectByName('dish-gimbal');
  if (door && dish) {
    const cover: Box3[] = [];
    for (const piece of pieces(door)) for (let i = 0; i < 16; i++) {
      const step = -1.08 * PI / 16;
      const here = arc(piece, 'z', [step * (i + 1), step * i]).translate(door.position);
      for (const b of fixed) if (inside(here, b)) fail('cover', here, b);
      cover.push(here);
    }
    fixed.push(...cover);
    const head: Box3[] = [];
    for (const piece of pieces(dish)) {
      // The centre ball stays inside its sphere at every compound angle.
      const radius = Math.max(...points.get(piece)!.map(p => p.length()));
      if (radius <= 0.036001) {
        const joint = new Box3().setFromCenterAndSize(dish.position, new Vector3().setScalar(2 * radius));
        for (const b of fixed) if (inside(joint, b)) fail('dish seat', joint, b);
        head.push(joint);
        continue;
      }
      for (let i = 0; i < 8; i++) {
        const d = (PI / 2 - 0.42) / 8;
        const rise = arc(piece, 'z', [0.42 + d * i, 0.42 + d * (i + 1)]);
        for (let j = 0; j < 8; j++) {
          const here = arc(rise, 'y', [-0.85 * (j + 1) / 8, -0.85 * j / 8]).translate(dish.position);
          const ball = new Box3().setFromCenterAndSize(dish.position, new Vector3().setScalar(2 * radius));
          here.intersect(ball);
          for (const b of fixed) if (inside(here, b)) {
            // In the head frame the entire bowl is forward of the post.
            // Apply the inverse yaw and elevation to the obstacle box.
            const local = b.clone().translate(dish.position.clone().negate());
            const back = arc(local, 'y', [0.85 * j / 8, 0.85 * (j + 1) / 8]);
            const bearing = arc(back, 'z', [-0.42 - d * (i + 1), -0.42 - d * i]);
            if (inside(piece, bearing)) fail('dish', here, b);
          }
          head.push(here);
        }
      }
    }
    fixed.push(extent(head));
  }
  boom(model, fixed, fail);
  wings(model, fixed, fail);
  return [...faults.values()];
}
