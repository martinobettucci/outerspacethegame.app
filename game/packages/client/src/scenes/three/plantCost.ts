/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§09, 10, 12 | docs/ANIMATION.md §24 | docs/DAT.md §14.172 | docs/DESIGN_SYSTEM_APP.md §14.173 | docs/MANUAL_PLAN.md §10.151 */
/** @verifies docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§09, 10, 12 | docs/ANIMATION.md §24 | docs/DAT.md §14.172 | docs/DESIGN_SYSTEM_APP.md §14.173 | docs/MANUAL_PLAN.md §10.151 */
/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§02, 03 | docs/ANIMATION.md §23 | docs/DAT.md §14.168 | docs/DESIGN_SYSTEM_APP.md §14.169 | docs/MANUAL_PLAN.md §10.148 */
/** @verifies docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§02, 03 | docs/ANIMATION.md §23 | docs/DAT.md §14.168 | docs/DESIGN_SYSTEM_APP.md §14.169 | docs/MANUAL_PLAN.md §10.148 */
import { vi } from 'vitest';
import { BufferAttribute, Group, InstancedBufferGeometry, InstancedMesh, Mesh, Sprite } from 'three';

// One colour pass, one sun shadow, all lots in frame. Count the real
// instanced population, never the capacity of an allocation.
export function cost(root: Group) {
  let colour = 0, shadow = 0, faces = 0, depth = 0;
  root.traverseVisible(o => {
    if (o instanceof Sprite) { colour++; faces += 2; }
    if (!(o instanceof Mesh) || !o.material.visible) return;
    const g = o.geometry;
    const n = (g.index?.count ?? g.getAttribute('position').count) / 3 *
      (o instanceof InstancedMesh ? o.count : g instanceof InstancedBufferGeometry ? g.instanceCount : 1);
    colour++;
    faces += n;
    if (o.castShadow) { shadow++; depth += n; }
  });
  return { colour, shadow, faces, depth };
}

export function measure(step: (at: number) => void, offset = 0, root?: Group) {
  const timings: number[] = [];
  let total = 0, peakBytes = 0, peakRanges = 0;
  // A draw consumes these ranges. Clear outside the timed interval so a
  // second step cannot take the shortcut reserved for a pending upload.
  const ranges = new Set<BufferAttribute>();
  root?.traverse(o => {
    if (o instanceof Mesh) for (const attr of Object.values(o.geometry.attributes))
      if (attr instanceof BufferAttribute) ranges.add(attr);
  });
  for (let frame = 0; frame < 440; frame++) {
    for (const attr of ranges) attr.clearUpdateRanges();
    const at = offset + frame / 35, start = performance.now();
    step(at);
    if (frame < 80) continue;
    timings.push(performance.now() - start);
    // Inspect the requests only after stopping the watch. This includes
    // both the loaded and the empty part of a trip, even at a handoff.
    let bytes = 0, count = 0;
    for (const attr of ranges) for (const r of attr.updateRanges) {
      bytes += r.count * attr.array.BYTES_PER_ELEMENT;
      count++;
    }
    total += bytes;
    peakBytes = Math.max(bytes, peakBytes);
    peakRanges = Math.max(count, peakRanges);
  }
  timings.sort((a, b) => a - b);
  return { p50: timings[180], p95: timings[342], meanBytes: Math.round(total / timings.length), peakBytes, peakRanges };
}

export function writes(root: Group) {
  let total = 0;
  root.traverse(o => {
    if (o instanceof Mesh) for (const attr of Object.values(o.geometry.attributes))
      if (attr instanceof BufferAttribute) total += attr.version;
  });
  return total;
}

/** Count a single step outside the timed interval. A rack contains fixed
 * supports too. Count writes, not the size of its instance matrix buffer. */
export function placements(root: Group, step: () => void) {
  root.updateMatrixWorld(true);
  const checks: (() => boolean)[] = [];
  root.traverse(o => {
    const matrix = o.matrixWorld.clone();
    checks.push(() => !o.matrixWorld.equals(matrix));
  });
  const instances = vi.spyOn(InstancedMesh.prototype, 'setMatrixAt');
  try {
    step();
    root.updateMatrixWorld(true);
    return checks.filter(changed => changed()).length + instances.mock.calls.length;
  } finally { instances.mockRestore(); }
}

// A rendered step consumes every pending range. Reproduce that boundary
// before measuring the next request, including changes by both cameras.
export function transfers(root: Group, step?: () => void) {
  const versions = new Map<BufferAttribute, number>();
  root.traverse(o => {
    if (!(o instanceof Mesh)) return;
    for (const attr of Object.values(o.geometry.attributes))
      if (attr instanceof BufferAttribute) versions.set(attr, attr.version);
  });
  if (step) {
    for (const attr of versions.keys()) attr.clearUpdateRanges();
    step();
  }
  let bytes = 0, ranges = 0;
  for (const [attr, before] of versions) {
    if (step && attr.version === before) continue;
    for (const range of attr.updateRanges) {
      bytes += range.count * attr.array.BYTES_PER_ELEMENT;
      ranges++;
    }
  }
  return { bytes, ranges };
}
