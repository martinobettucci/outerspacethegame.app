/** @spec docs/BACKLOG.md#O5-40 | docs/DESIGN_GUIDE.md §6.4 | docs/DAT.md §14.183 | docs/DESIGN_SYSTEM_APP.md §14.183 | docs/MOVEMENTS.md §32 */
/** @verifies docs/BACKLOG.md#O5-40 | docs/DESIGN_GUIDE.md §6.4 | docs/DAT.md §14.183 | docs/DESIGN_SYSTEM_APP.md §14.183 | docs/MOVEMENTS.md §32 */
import { Mesh, type Object3D } from 'three';
import { describe, expect, it } from 'vitest';
import { createJackHouse } from './jackHouse';

const shape = (root: Object3D) => {
  let sum = 0;
  root.traverse((o) => {
    if (!(o instanceof Mesh)) return;
    const at = o.geometry.getAttribute('position');
    for (let i = 0; i < at.count; i++) sum += Math.abs(at.getX(i) * (i % 7 + 1)) + Math.abs(at.getY(i) * (i % 5 + 1)) + Math.abs(at.getZ(i) * (i % 3 + 1));
  });
  return sum;
};
const parts = (root: Object3D) => {
  let n = 0;
  root.traverse((o) => { if (o instanceof Mesh) n += o.geometry.getAttribute('position').count; });
  return n;
};
/** Time comes in small steps, as on a screen. */
const run = (m: ReturnType<typeof createJackHouse>, from: number, to: number, activity: number, still = false) => {
  for (let t = from; t <= to + 1e-9; t += 0.1) m.tick(t, activity, still);
};

describe('the room under the deck', () => {
  it('adds a jack, a pump and cells for each plot', () => {
    const rooms = [1, 2, 3].map((level) => createJackHouse(1, undefined, level));
    const sizes = rooms.map((r) => parts(r.group));
    expect(sizes[1]).toBeGreaterThan(sizes[0]!);
    expect(sizes[2]).toBeGreaterThan(sizes[1]!);
    rooms.forEach((r) => r.dispose());
  });

  it('works with power, stops dead in a cut and starts again from there', () => {
    const room = createJackHouse(1, undefined, 2);
    run(room, 0, 2, 1);
    const early = shape(room.group);
    run(room, 2.1, 4, 1);
    expect(shape(room.group)).not.toBeCloseTo(early, 4);
    run(room, 4.1, 5, 0);
    const dead = shape(room.group);
    run(room, 5.1, 9, 0);
    expect(shape(room.group)).toBeCloseTo(dead, 6);
    run(room, 9.1, 10, 1);
    expect(shape(room.group)).not.toBeCloseTo(dead, 4);
    room.dispose();
  });

  it('holds still in a calm picture', () => {
    const room = createJackHouse(1, undefined, 1);
    run(room, 0, 1, 1, true);
    const held = shape(room.group);
    run(room, 1.1, 4, 1, true);
    expect(shape(room.group)).toBeCloseTo(held, 6);
    room.dispose();
  });
});
