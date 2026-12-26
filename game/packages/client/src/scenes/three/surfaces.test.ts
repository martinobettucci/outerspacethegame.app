/** @verifies docs/BACKLOG.md#O1 | docs/DESIGN_SYSTEM_APP.md §14.6–§14.7 | docs/OVERHAUL.md §O6.7 | docs/MANUAL_PLAN.md §6 */
/** @verifies docs/BACKLOG.md#O1 | docs/GAME_BOOK.md §17/26 | docs/ASSET_PIPELINE.md §10 | docs/DAT.md §12 | docs/DESIGN_SYSTEM.md §7/9 | docs/DESIGN_SYSTEM_APP.md §14 | docs/MANUAL_PLAN.md §10 */

import { describe, expect, it } from 'vitest';
import { Texture } from 'three';
import { localRelief, sampleMachining } from './surfaces';

const n = 16;
const rgba = (r: number, g: number, b: number) => {
  const values = new Uint8ClampedArray(n * n * 4);
  for (let i = 0; i < values.length; i += 4) values.set([r, g, b, 255], i);
  return values;
};
const plate = rgba(218, 218, 218);
const level = rgba(174, 174, 174);

describe('Tangent space material assembly', () => {
  it('preserves flat areas and keeps unpainted data out of colour transforms', () => {
    const tangent = rgba(126, 128, 248);
    const { relief, wear } = sampleMachining(plate, n, 'plating', level, tangent);
    expect([...relief.slice(0, 4)]).toEqual([128, 128, 255, 255]);
    expect(wear[0]).toBe(255);
    expect(wear[2]).toBe(255);
    expect(wear[1]).toBeGreaterThan(0);
    expect(wear[1]).toBeLessThan(255);
  });
  it('wraps relief around both edges and adds occlusion inside a recess', () => {
    const height = level.slice();
    height.set([52, 52, 52, 255]);
    const { relief, wear } = sampleMachining(plate, n, 'plating', height);
    expect(relief[4]).toBeLessThan(128);
    expect(relief[(n - 1) * 4]).toBeGreaterThan(128);
    expect(relief[n * 4 + 1]).toBeGreaterThan(128);
    expect(relief[n * (n - 1) * 4 + 1]).toBeLessThan(128);
    expect(wear[0]).toBeLessThan(wear[4]!);
    expect(wear[1]).toBeGreaterThan(wear[5]!);
  });
  it('honours the normal image and reverses the brushing scan vertical channel', () => {
    const tangent = rgba(168, 173, 237);
    const brushed = sampleMachining(plate, n, 'brushed-metal', level, tangent);
    expect(brushed.relief[0]).toBeGreaterThan(128);
    expect(brushed.relief[1]).toBeLessThan(128);
    const ceramic = sampleMachining(plate, n, 'plating', level, tangent);
    expect(ceramic.relief[1]).toBeGreaterThan(128);
  });
  it('does not invert a measured bevel when a scanned edge drifts', () => {
    const height = level.slice();
    height.set([0, 0, 0, 255], 4);
    const { relief } = sampleMachining(plate, n, 'service-panels', height, rgba(0, 127, 254));
    expect(relief[0]).toBeGreaterThan(128);
    expect(relief[8]).toBeLessThan(128);
    for (let i = 0; i < relief.length; i += 4) {
      const length = Math.hypot(relief[i]! - 128, relief[i + 1]! - 128, relief[i + 2]! - 128);
      expect(Math.abs(length - 127)).toBeLessThan(1);
    }
  });
  it('keeps the original plate usable if one or both detail files are missing', () => {
    const paint = plate.slice();
    paint.set([0, 0, 0, 255], 4);
    const fallback = sampleMachining(paint, n, 'plating');
    expect(fallback.relief[0]).toBeGreaterThan(128);
    expect(fallback.relief[3]).toBe(255);
  });
});

it('releases the local GPU bindings without dropping another view or its CPU pixels', () => {
  const base = { color: new Texture(), normal: new Texture(), orm: new Texture() };
  base.normal.userData.library = true;
  const chart = localRelief(base),
    prior = localRelief(base);
  expect(prior.normal.userData.library).toBe(true);
  for (const key of ['color', 'normal', 'orm'] as const) {
    const old = prior[key],
      live = chart[key],
      cpu = base[key];
    expect(old.source).toBe(live.source);
    expect(old.source).toBe(cpu.source);
    expect(old).not.toBe(live);
    expect(live).not.toBe(cpu);
    const released: string[] = [];
    old.addEventListener('dispose', () => released.push('hangar'));
    cpu.addEventListener('dispose', () => released.push('source'));
    live.addEventListener('dispose', () => released.push('chart'));
    old.dispose();
    expect(released).toEqual(['hangar']);
    live.dispose();
    expect(released).toEqual(['hangar', 'chart']);
  }
});

describe('Registered finishes', () => {
  const finishes = [
    'freight-steel', 'habitat-ceramic', 'heat-shield',
    'pad-concrete', 'combat-armour', 'road-asphalt',
  ] as const;

  it.each(finishes)('preserves both slope channels and wraps a missing normal on %s', (kind) => {
    const height = level.slice();
    height.set([52, 52, 52, 255]);
    const { relief, wear } = sampleMachining(plate, n, kind, height);
    expect(relief[4]).toBeLessThan(128);
    expect(relief[(n - 1) * 4]).toBeGreaterThan(128);
    expect(relief[n * 4 + 1]).toBeGreaterThan(128);
    expect(relief[n * (n - 1) * 4 + 1]).toBeLessThan(128);
    expect(wear[0]).toBeLessThan(wear[4]!);
    const normal = new Uint8ClampedArray(relief);
    const dark = rgba(27, 21, 64);
    const measured = sampleMachining(dark, n, kind, height, normal);
    expect(measured.relief).toEqual(relief);
    expect(sampleMachining(dark, n, kind, undefined, normal).relief).toEqual(relief);
    expect(sampleMachining(dark, n, kind).relief[2]).toBe(255);
  });

  it('distinguishes a polished oil stain from a pit in the apron', () => {
    const colour = plate.slice();
    colour.set([89, 84, 79, 255]);
    const { relief, wear } = sampleMachining(colour, n, 'pad-concrete', level);
    expect(wear[1]).toBeLessThan(wear[5]!);
    expect(wear[0]).toBe(wear[4]);
    expect([...relief.slice(0, 4)]).toEqual([128, 128, 255, 255]);
  });
});
