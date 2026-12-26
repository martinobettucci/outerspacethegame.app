/** @verifies docs/BACKLOG.md#O5 | docs/ARTIFICIAL_WORLDS.md §6 | docs/FLIGHT.md §8/§9 | docs/DAT.md §14.11 | docs/DESIGN_SYSTEM_APP.md §14.27 | docs/MANUAL_PLAN.md §10.5 */
import { gateExitPoint } from './stargates.js';
import { UNIVERSE_SIZE_PC } from './constants.js';
/** @verifies This test file verifies: docs/BACKLOG.md §P3 “Stargates”; docs/GAME_BOOK.md §6; docs/DESIGN_GUIDE.md §9.3–§9.4. */
/** Stargates (GB §6, DG §9.3) — scatter seedé, constantes. */
import { describe, expect, it } from 'vitest';
import {
  STARGATE_BUILD_HOURS,
  STARGATE_SPLIT_COST,
  STARGATE_COST,
  STARGATE_EXIT_SCATTER_MAX_PC,
  stargateExitOffset,
} from './stargates.js';

describe('stargateExitOffset — U(0–15) pc, seedé (shipId, tick)', () => {
  it('déterministe : mêmes entrées, même sortie ; entrées ≠, sorties ≠', () => {
    const a = stargateExitOffset('ship-1', 42);
    expect(stargateExitOffset('ship-1', 42)).toEqual(a);
    expect(stargateExitOffset('ship-1', 43)).not.toEqual(a);
    expect(stargateExitOffset('ship-2', 42)).not.toEqual(a);
  });

  it('borné : ‖offset‖ ≤ 15 pc sur un échantillon large', () => {
    for (let i = 0; i < 200; i++) {
      const { dx, dy } = stargateExitOffset(`s-${i}`, i * 7);
      expect(Math.hypot(dx, dy)).toBeLessThanOrEqual(STARGATE_EXIT_SCATTER_MAX_PC + 1e-9);
    }
  });
});

describe('constantes canon [TUNE]', () => {
  it('coût 250 cells + 400 steelH + 100 crystals ; chantier 48 h [TUNE-v1]', () => {
    expect(STARGATE_COST).toEqual({
      fuel_cells: 250,
      steel_h: 400,
      crystal_any: 100,
    });
    expect(STARGATE_BUILD_HOURS).toBe(48);
    // Moitiés exactes du partage 50/50 (canon).
    expect(STARGATE_SPLIT_COST).toEqual({
      fuel_cells: 125,
      steel_h: 200,
      crystal_any: 50,
    });
  });
});
describe('projecting a gate onto the half-open chart', () => {
  it('reflects both edges of an exact corner and does not change legal scatter', () => {
    const edge = UNIVERSE_SIZE_PC;
    expect(gateExitPoint({ x: 0, y: edge - 1 }, { dx: -2, dy: 1 })).toEqual({ x: 2, y: edge - 2 });
    expect(gateExitPoint({ x: 10, y: 15 }, { dx: -10, dy: -15 })).toEqual({ x: 0, y: 0 });
    expect(gateExitPoint({ x: 100, y: 50 }, { dx: -8, dy: 6 })).toEqual({ x: 92, y: 56 });
  });
  it('keeps the continuous radius for a thousand arrivals on either edge', () => {
    for (let n = 0; n < 1000; n++) {
      const at = { x: n % 2 ? 0 : UNIVERSE_SIZE_PC - 0.0001, y: n % 3 ? 0 : UNIVERSE_SIZE_PC - 0.0001 };
      const offset = stargateExitOffset('dispatch', n);
      const { x, y } = gateExitPoint(at, offset);
      expect(x >= 0 && y >= 0 && x < UNIVERSE_SIZE_PC && y < UNIVERSE_SIZE_PC).toBe(true);
      expect(Math.hypot(x - at.x, y - at.y)).toBeCloseTo(Math.hypot(offset.dx, offset.dy), 8);
    }
  });
});
