/** @spec docs/BACKLOG.md#O1-104 | docs/ANIMATION.md §26 | docs/DAT.md §14.176 | docs/DESIGN_SYSTEM.md §§7–9 | docs/DESIGN_SYSTEM_APP.md §14.177 | docs/MANUAL_PLAN.md §10.154 */
/** @verifies docs/BACKLOG.md#O1-104 | docs/ANIMATION.md §26 | docs/DAT.md §14.176 | docs/DESIGN_SYSTEM.md §§7–9 | docs/DESIGN_SYSTEM_APP.md §14.177 | docs/MANUAL_PLAN.md §10.154 */
/** @verifies docs/BACKLOG.md#O1 | docs/BACKLOG.md#O4 | docs/ANIMATION.md §1–§4 | docs/ASSET_PIPELINE.md §10.6 | docs/DESIGN_SYSTEM_APP.md §14.14 | docs/OVERHAUL.md §O6.9 | docs/MANUAL_PLAN.md §10 */
// wildlife.test.ts
import * as T from 'three';
import { describe, expect, it } from 'vitest';
import { wildlife } from './wildlife';

const W = 6,
  D = 4;
const env = {
  margin: (x: number, z: number) => Math.max(Math.abs(x) - W / 2, Math.abs(z) - D / 2),
  height: (x: number, z: number) => (x > 0.2 ? -0.4 : 0.05 * Math.sin(1.7 * x) * Math.cos(1.3 * z)),
};
const mesh = (root: T.Group, name: string) => root.getObjectByName(name) as T.InstancedMesh;
const frame = (root: T.Group) =>
  root.children.flatMap((c) => Array.from((c as T.InstancedMesh).instanceMatrix.array));

describe('wildlife', () => {
  it('keeps bodies and feet on dry natural ground', () => {
    const m = new T.Matrix4(),
      p = new T.Vector3();
    for (const seed of [1, 7, 42]) {
      const { root, tick } = wildlife(seed, env, W, D, false),
        torsos = mesh(root, 'herd-torso'),
        limbs = mesh(root, 'herd-limbs');
      expect(torsos.count).toBeGreaterThan(0);
      for (let t = 0; t < 120; t += 0.73) {
        tick(t, false);
        for (let i = 0; i < torsos.count; i++)
          for (let l = -1; l < 4; l++) {
            if (l < 0) {
              torsos.getMatrixAt(i, m);
              p.setFromMatrixPosition(m);
            } else {
              limbs.getMatrixAt(i * 9 + l * 2 + 1, m);
              p.set(0, -1, 0).applyMatrix4(m);
            }
            expect(env.margin(p.x, p.z)).toBeGreaterThan(0.21);
            expect(env.height(p.x, p.z)).toBeGreaterThan(-0.22);
            expect(Math.abs(p.x)).toBeLessThanOrEqual(W / 2 + 1.25);
            expect(Math.abs(p.z)).toBeLessThanOrEqual(D / 2 + 1.25);
            expect(p.y).toBeGreaterThan(env.height(p.x, p.z) - 0.001);
          }
      }
    }
  });
  it('omits the herd when everything is flooded', () => {
    const { root } = wildlife(3, { ...env, height: () => -0.5 }, W, D, true);
    expect(mesh(root, 'herd-torso').count).toBe(0);
    expect(mesh(root, 'flyers').count).toBeGreaterThan(0);
  });
  it('freezes, resumes deterministically and varies by seed', () => {
    const a = wildlife(9, env, W, D, true),
      b = wildlife(9, env, W, D, true);
    a.tick(12.5, false);
    const held = frame(a.root);
    a.tick(13, true);
    a.tick(900, true);
    expect(frame(a.root)).toEqual(held);
    b.tick(77, false);
    b.tick(12.5, false);
    expect(frame(b.root)).toEqual(held);
    expect(frame(wildlife(10, env, W, D, true).root)).not.toEqual(
      frame(wildlife(9, env, W, D, true).root),
    );
  });
  it('stays finite and inside the budget', () => {
    const { root, tick } = wildlife(5, env, W, D, false);
    expect(root.children.length).toBeLessThanOrEqual(5);
    expect(mesh(root, 'herd-torso').count + mesh(root, 'flyers').count / 2).toBeLessThanOrEqual(18);
    for (const t of [-3, 0, 1.1, 60, 3600, 1e6]) {
      tick(t, false);
      expect(frame(root).every(Number.isFinite)).toBe(true);
    }
  });
});

it.each([false, true])('takes the flock and its shadows to shelter while the herd stays, ice %s', ice => {
  const life = wildlife(75, env, W, D, ice);
  const birds = mesh(life.root, 'flyers'), shadows = mesh(life.root, 'shadows');
  const herd = mesh(life.root, 'herd-torso');
  const first = birds.count;
  life.tick(12, false, 0, 0);
  const base = birds.instanceMatrix.array[12]!;
  life.tick(12, false, .6, 0);
  expect(birds.instanceMatrix.array[12]).toBeGreaterThan(base + .25);
  life.tick(12, false, 1, 0);
  expect(birds.count).toBe(0);
  expect(shadows.count).toBe(herd.count);
  life.tick(0, true, 1, 0);
  expect(birds.count).toBe(0);
  life.tick(0, true, 0, 0);
  expect(birds.count).toBe(first);
  expect(shadows.count).toBe(herd.count + first / 2);
  const still = frame(life.root);
  life.tick(90, true, 0, 0);
  expect(frame(life.root)).toEqual(still);
});
