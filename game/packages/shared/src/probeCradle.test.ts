/** @verifies docs/BACKLOG.md#O2-50 | docs/GEAR_CATALOG.md §1 | docs/DAT.md §14.139 */
import { expect, it } from 'vitest';
import { GEAR, fitRefusal } from './items.js';
import { cradleCapacity, cradleStopped, probeAtPad, sameProbeSite } from './probeCradle.js';
import { accessoryNode } from './techtree.js';

it('shares a study and fitting across grades', () => {
  expect(cradleCapacity([])).toBe(0);
  for (const [key, places] of [['probe_cradle', 1], ['probe_cradle_enhanced', 2]] as const) {
    expect(cradleCapacity([key])).toBe(places);
    expect(GEAR[key]).toMatchObject({ slot: 'cargo', fabricator: 'probe_pad', fabricationHours: places * 24 });
    expect(accessoryNode(key)).toEqual(accessoryNode('probe_cradle'));
    expect(fitRefusal(GEAR[key]!, [], {}, { cargo: 1 })).toBeNull();
    expect(fitRefusal(GEAR[key]!, [], {}, { cargo: 0 })).toBeTruthy();
    expect(fitRefusal(GEAR[key]!, ['probe_cradle_enhanced'], {}, { cargo: 4 })).toBeTruthy();
  }
});

it('requires an independent stop and a common point for handling', () => {
  for (const status of ['idle', 'hovering', 'docked']) {
    expect(cradleStopped(status, null)).toBe(true);
    expect(cradleStopped(status, 'host')).toBe(false);
  }
  for (const status of ['transit', 'derelict', 'warehoused', 'stranded']) expect(cradleStopped(status, null)).toBe(false);
  expect(sameProbeSite({ x: 2, y: 3 }, { x: 2, y: 3 })).toBe(true);
  expect(sameProbeSite({ x: 2, y: 3 }, { x: 2, y: 3.1 })).toBe(false);
});

it('distinguishes a world orbit from a carrier pad at the same coordinates', () => {
  const ship = { x: 2, y: 3 };
  const orbit = { ...ship, hullCategory: 'probe', status: 'hovering', hoverBodyId: 'world' };
  const idle = { ...orbit, status: 'idle', hoverBodyId: null };
  expect(probeAtPad(orbit, ship, 'world')).toBe(true);
  expect(probeAtPad(orbit, ship, null)).toBe(false);
  expect(probeAtPad(orbit, ship, 'other')).toBe(false);
  expect(probeAtPad(idle, ship, null)).toBe(true);
  expect(probeAtPad(idle, ship, 'world')).toBe(false);
  expect(probeAtPad({ ...idle, hullCategory: 'civil' }, ship, null)).toBe(false);
});
