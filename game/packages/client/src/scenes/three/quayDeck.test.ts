/** @spec docs/BACKLOG.md#O5-40 | docs/DESIGN_GUIDE.md §6.4 | docs/DAT.md §14.183 | docs/DESIGN_SYSTEM_APP.md §14.183 | docs/MOVEMENTS.md §32 */
/** @verifies docs/BACKLOG.md#O5-40 | docs/DESIGN_GUIDE.md §6.4 | docs/DAT.md §14.183 | docs/DESIGN_SYSTEM_APP.md §14.183 | docs/MOVEMENTS.md §32 */
import { Box3, Mesh, MeshBasicMaterial, type Object3D } from 'three';
import { describe, expect, it } from 'vitest';
import { quayDeck, type QuayPlan } from './quayDeck';
import { QUAY } from './quay';
import { seaSurface } from './sky/swell';

const link = { x: 0.34, z0: -1.08, z1: -0.55 };
const make = (over: Partial<QuayPlan> = {}) => quayDeck({ plots: 1, works: null, climate: 'temperate', link, ...over });
const named = (root: Object3D, name: string) => {
  const found: Object3D[] = [];
  root.traverse((o) => { if (o.name === name) found.push(o); });
  return found;
};
const corners = (root: Object3D) => {
  let n = 0;
  root.traverse((o) => { if (o instanceof Mesh) n += o.geometry.getAttribute('position').count; });
  return n;
};
/** The two navigation lights, then the lights of the buoys. */
const bulbs = (root: Object3D) => {
  const seen: number[] = [];
  root.traverse((o) => {
    if (o instanceof Mesh && o.material instanceof MeshBasicMaterial && !o.material.toneMapped && o.geometry.type === 'SphereGeometry')
      seen.push(o.material.color.r + o.material.color.g + o.material.color.b);
  });
  return seen;
};

describe('the deck of the artificial land', () => {
  it.each(['temperate', 'cold', 'hot'])('grows by one plot, one pump and its piles for each level (%s)', (climate) => {
    const decks = [1, 2, 3].map((plots) => make({ plots, climate }));
    decks.forEach((d, i) => {
      expect(named(d.group, 'pump-wheel')).toHaveLength(i + 1);
      const box = new Box3().setFromObject(d.deck);
      expect(box.max.x - box.min.x).toBeCloseTo(i + 1 + 2 * QUAY.rim, 0);
      expect(box.min.y).toBeLessThan(-1.4);
      expect(box.max.y).toBeLessThan(0.5);
      if (i) expect(corners(d.deck)).toBeGreaterThan(corners(decks[i - 1]!.deck));
    });
    decks.forEach((d) => d.dispose());
  });

  it('dresses the piles and cabinets for a cold sea and for a hot one', () => {
    const [mild, cold, hot] = ['temperate', 'cold', 'hot'].map((climate) => make({ climate }));
    expect(new Set([mild, cold, hot].map((d) => corners(d!.deck))).size).toBe(3);
    [mild, cold, hot].forEach((d) => d!.dispose());
  });

  it('shows the barge, then the frame, then the plates, beside plots that stay open', () => {
    const stages = (['grounds', 'structure', 'semi'] as const).map((stage) => make({ plots: 1, works: { cell: 1, stage, demolishing: false } }));
    const sizes = stages.map((d) => corners(d.deck));
    expect(new Set(sizes).size).toBe(3);
    expect(stages.map((d) => !!(d.group.userData.machines as { crane: unknown }).crane)).toEqual([false, true, true]);
    for (const d of stages) expect(named(d.group, 'pump-wheel')).toHaveLength(1);
    const bare = make({ plots: 0, works: { cell: 0, stage: 'grounds', demolishing: false } });
    expect(named(bare.group, 'pump-wheel')).toHaveLength(0);
    [...stages, bare].forEach((d) => d.dispose());
  });

  it('turns its pumps and flashes its lights with power, and dies without', () => {
    const d = make({ plots: 2 }), hold = { still: false, night: 1, power: 1 };
    const wheels = named(d.group, 'pump-wheel'), pose = () => wheels.map((w) => w.rotation.z);
    d.tick(0, hold);
    const start = pose();
    d.tick(0.15, hold);
    expect(pose()).not.toEqual(start);
    let seen = [Infinity, 0];
    for (let t = 1; t < 4; t += 0.1) {
      d.tick(t, hold);
      seen = [Math.min(seen[0]!, bulbs(d.group)[0]!), Math.max(seen[1]!, bulbs(d.group)[0]!)];
    }
    expect(seen[1]).toBeGreaterThan(5 * seen[0]!);
    d.tick(5, { ...hold, power: 0 });
    const dead = pose();
    d.tick(5.2, { ...hold, power: 0 });
    expect(pose()).toEqual(dead);
    expect(Math.max(...bulbs(d.group))).toBe(0);
    d.dispose();
  });

  it('holds its wheels and keeps steady lights in a calm picture', () => {
    const d = make(), calm = { still: true, night: 1, power: 1 }, [wheel] = named(d.group, 'pump-wheel');
    d.tick(0, calm);
    const at = wheel!.rotation.z, light = bulbs(d.group);
    d.tick(1.7, calm);
    expect(wheel!.rotation.z).toBe(at);
    expect(bulbs(d.group)).toEqual(light);
    expect(Math.min(...light)).toBeGreaterThan(0);
    d.dispose();
  });

  it('lets the buoys ride the waves, even in a cut', () => {
    const d = make(), sea = seaSurface();
    sea.set({ inPort: 0, heading: 0.3, gale: 1 } as never);
    expect(d.buoys).toHaveLength(2);
    const heights = [0, 1, 2, 3].map((t) => {
      sea.time(t);
      d.tick(t, { still: false, night: 0, power: 0, sea });
      return d.buoys[0]!.position.y;
    });
    expect(new Set(heights).size).toBeGreaterThan(2);
    d.dispose();
  });
});
