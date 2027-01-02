/** @verifies docs/BACKLOG.md#O1 | docs/BACKLOG.md#O4 | docs/ANIMATION.md §1–§4 | docs/ASSET_PIPELINE.md §10.6 | docs/DESIGN_SYSTEM_APP.md §14.14 | docs/OVERHAUL.md §O6.9 | docs/MANUAL_PLAN.md §10 */
import { describe, expect, it } from 'vitest';
import * as T from 'three';
import { particles } from './particles';

type System = ReturnType<typeof particles>;
type Layer = T.Points<T.BufferGeometry, T.ShaderMaterial>;
const SPAN = 26,
  MAX_ADVANCE = 1.2 * 0.05 + 1e-9;

function layer(system: System, name: string): Layer {
  const found = system.root.getObjectByName(name);
  if (!(found instanceof T.Points)) throw new Error(`missing layer ${name}`);
  return found as Layer;
}
function travel(system: System): number {
  const uniform = layer(system, 'ice-motes').material.uniforms['uTravel'];
  if (!uniform) throw new Error('missing uTravel');
  return uniform.value as number;
}
function advance(system: System, seconds: number, drive: number, still = false): number {
  const before = travel(system);
  system.tick(seconds, drive, still);
  return (travel(system) - before + SPAN) % SPAN;
}
function run(system: System, from: number, duration: number, drive: number, hz = 60): number {
  const frames = Math.round(duration * hz);
  for (let i = 0; i <= frames; i++) system.tick(from + i / hz, drive, false);
  return from + duration;
}
const positions = (system: System, name: string): number[] =>
  Array.from(layer(system, name).geometry.getAttribute('position').array);

describe('particles', () => {
  it('stays within the draw budget with additive, depth-tested materials', () => {
    const { root } = particles(7);
    const drawn: Layer[] = [];
    root.traverse((o) => {
      if (o instanceof T.Points) drawn.push(o as Layer);
    });
    expect(drawn).toHaveLength(2);
    const total = drawn.reduce((n, p) => n + p.geometry.getAttribute('position').count, 0);
    expect(total).toBeLessThanOrEqual(850);
    for (const { material } of drawn) {
      expect(material.blending).toBe(T.AdditiveBlending);
      expect(material.depthTest).toBe(true);
      expect(material.depthWrite).toBe(false);
    }
  });

  it('is deterministic per seed', () => {
    for (const name of ['ice-motes', 'pin-lights']) {
      expect(positions(particles(7), name)).toEqual(positions(particles(7), name));
      expect(positions(particles(7), name)).not.toEqual(positions(particles(8), name));
    }
  });

  it('never routes a mote through the hull', () => {
    const attribute = layer(particles(3), 'ice-motes').geometry.getAttribute('position');
    for (let i = 0; i < attribute.count; i++) {
      expect(Math.abs(attribute.getY(i)) > 0.6 || Math.abs(attribute.getZ(i)) > 1.2).toBe(true);
    }
  });

  it('holds position without thrust and moves under thrust', () => {
    const system = particles(1);
    const now = run(system, 0, 2, 0);
    expect(travel(system)).toBe(0);
    run(system, now, 2, 1);
    expect(travel(system)).toBeGreaterThan(0);
  });

  it('freezes exactly while still and resumes without a jump', () => {
    const system = particles(1);
    const now = run(system, 0, 3, 1);
    for (const t of [0.016, 1, 90]) expect(advance(system, now + t, 1, true)).toBe(0);
    const resumed = advance(system, now + 90.016, 1);
    expect(resumed).toBeGreaterThan(0);
    expect(resumed).toBeLessThanOrEqual(MAX_ADVANCE);
  });

  it('absorbs clock jumps, pauses and invalid times', () => {
    const system = particles(1);
    const now = run(system, 0, 5, 1);
    expect(advance(system, now, 1)).toBe(0);
    expect(advance(system, Number.NaN, 1)).toBe(0);
    const jumped = advance(system, now + 500, 1);
    expect(jumped).toBeGreaterThan(0);
    expect(jumped).toBeLessThanOrEqual(MAX_ADVANCE);
  });

  it('coasts smoothly to a complete stop', () => {
    const system = particles(1);
    const start = run(system, 0, 5, 1);
    let previous = Infinity;
    for (let i = 1; i <= 30 * 60; i++) {
      const step = advance(system, start + i / 60, 0);
      expect(step).toBeLessThanOrEqual(previous + 1e-9);
      previous = step;
    }
    expect(previous).toBe(0);
  });

  it('travels the same distance at different frame rates', () => {
    const slow = particles(1),
      fast = particles(1);
    run(slow, 0, 4, 1, 30);
    run(fast, 0, 4, 1, 120);
    expect(travel(slow)).toBeCloseTo(travel(fast), 6);
  });
});
