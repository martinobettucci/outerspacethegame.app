/** @spec docs/BACKLOG.md#O2-55 | docs/GAME_BOOK.md §4 | docs/DESIGN_GUIDE.md §9.2 | docs/DAT.md §14.177 */
/** @verifies docs/BACKLOG.md#O2-55 | docs/GAME_BOOK.md §4 | docs/DESIGN_GUIDE.md §9.2 | docs/DAT.md §14.177 */
/** @verifies docs/BACKLOG.md#O1-65 | docs/GAME_BOOK.md §4 | docs/DAT.md §14.81 | docs/DESIGN_SYSTEM_APP.md §14.97 */
import { describe, expect, it } from 'vitest';
import { radarGroupState, RADAR_QUIET_MINUTES, hullRadar, radarRunning, telescopeRangePc } from './radar.js';

describe('radar range of a hull', () => {
  it('gives every ship its own reach, and the mirror extends it', () => {
    for (const hullCategory of ['personal', 'cargo', 'combat', 'civil'])
      expect(hullRadar({ hullCategory }), hullCategory).toEqual({ radiusPc: 20, telescopeLevel: 0 });
    expect(hullRadar({ hullCategory: 'cargo', accessories: ['signal_mirror'] }).radiusPc).toBe(60);
    expect(hullRadar({ hullCategory: 'cargo', accessories: ['signal_mirror_enhanced'] }).radiusPc).toBe(100);
  });
  it('takes the range of a probe from its level, never from an accessory', () => {
    expect(hullRadar({ hullCategory: 'probe' })).toEqual({ radiusPc: 60, telescopeLevel: 0 });
    for (const probeLevel of [2, 3])
      expect(hullRadar({ hullCategory: 'probe', probeLevel, accessories: ['signal_mirror_enhanced'] }))
        .toEqual({ radiusPc: telescopeRangePc(1), telescopeLevel: 1 });
    expect(telescopeRangePc(0)).toBe(60);
    expect(telescopeRangePc(3)).toBe(660);
  });
  it('keeps watch in flight and stops aboard a carrier or without a crew', () => {
    expect(radarRunning('transit')).toBe(true);
    expect(radarRunning('hovering', 'carrier')).toBe(true);
    expect(radarRunning('docked')).toBe(true);
    expect(radarRunning('docked', 'carrier')).toBe(false);
    for (const status of ['derelict', 'under_construction', 'destroyed']) expect(radarRunning(status), status).toBe(false);
  });
});

it('distinguishes every group setting from an empty group, and keeps the proposed short silence', () => {
  expect(radarGroupState([])).toBe('empty');
  expect(radarGroupState([{ on: true }])).toBe('on');
  expect(radarGroupState([{ on: false }])).toBe('off');
  expect(radarGroupState([{ on: true }, { on: false }])).toBe('mixed');
  expect(RADAR_QUIET_MINUTES).toBe(1);
});
