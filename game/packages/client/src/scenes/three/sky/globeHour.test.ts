/** @spec docs/BACKLOG.md#O1-95 | docs/DESIGN_SYSTEM_APP.md §14.145 | docs/DAT.md §14.146 */
/** @verifies docs/BACKLOG.md#O1-95 | docs/DESIGN_SYSTEM_APP.md §14.145 | docs/DAT.md §14.146 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Mesh, OrthographicCamera, ShaderMaterial, Vector3, type Vector4 } from 'three';
import { worldSky } from '@atg/shared';
import { celestial } from '../celestials';

afterEach(() => vi.useRealTimers());
const body = (id: string, x: number, y: number) =>
  ({ id, x, y, bodyType: 'planet', size: 'm', climate: 'temperate', settled: true }) as unknown as Parameters<typeof celestial>[0];
const sun = { x: 40, y: -12 } as Parameters<typeof celestial>[1];
/** Height of the star over the inhabited place, as the shader reads it. */
function starOver(id: string, at: number, speed: number) {
  vi.useFakeTimers();
  vi.setSystemTime(at);
  const world = celestial(body(id, 3, 5), sun, undefined, () => speed);
  world.tick(new OrthographicCamera(), 12, 4);
  let found: { lightDir: Vector3; home: Vector4 } | undefined;
  world.root.traverse((o) => {
    if (o instanceof Mesh && o.material instanceof ShaderMaterial && o.material.uniforms.home)
      found = { lightDir: o.material.uniforms.lightDir!.value, home: o.material.uniforms.home.value };
  });
  const { lightDir, home } = found!;
  return lightDir.x * home.x + lightDir.y * home.y + lightDir.z * home.z;
}

describe('the globe and the hour of its colony', () => {
  it('has the star highest over the inhabited place at noon, and away from it at midnight', () => {
    for (const id of ['a', 'velix', 'ornev']) {
      const heights: { hour: number; up: number }[] = [];
      for (let step = 0; step < 48; step++) {
        const at = 1_800_000_000_000 + step * 450_000;
        heights.push({ hour: worldSky({ id, climate: 'temperate', artificial: false }, at, 4).hour, up: starOver(id, at, 4) });
      }
      const best = heights.reduce((a, b) => (b.up > a.up ? b : a)), worst = heights.reduce((a, b) => (b.up < a.up ? b : a));
      expect(Math.abs(best.hour - 12), id).toBeLessThan(0.6);
      expect(Math.min(worst.hour, 24 - worst.hour), id).toBeLessThan(0.6);
      expect(best.up).toBeGreaterThan(0.4);
      expect(worst.up).toBeLessThan(-0.1);
    }
  });
});
