/** @verifies docs/BACKLOG.md#O4-26 | docs/GAME_BOOK.md §22 | docs/DESIGN_GUIDE.md §10.4 | docs/BALANCE_LOG.md Round 86 */
/** @verifies docs/BACKLOG.md#O6 | docs/OVERHAUL.md §O6.2–§O6.5 | docs/DAT.md §14 | docs/GAME_BOOK.md §15/§22 | docs/DESIGN_GUIDE.md §1/§3.2/§10.4 */
/** @verifies This test file verifies: docs/BACKLOG.md §P3 “Junk fields” and “Salvage claims”; docs/GAME_BOOK.md §6/§22; docs/DESIGN_GUIDE.md §8.8/§10.4. */
/** Champs de junk (GB §22, DG §10.4) — cellule, décroissance, hasard. */
import { describe, expect, it } from 'vitest';
import {
  CLAIM_HOURS,
  CLAIM_RADIUS_PC,
  CLAIM_RIG_COST,
  evalJunkAmount,
  isLiveJunk,
  JUNK_DECAY_KEEP_PER_DAY,
  JUNK_FIELD_EPSILON_T,
  JUNK_HIT_HP_PER_T,
  JUNK_HIT_MAX_HP,
  JUNK_LAST_POINT_DAYS,
  JUNK_LAST_POINT_SHARE,
  junkCellOf,
  junkHitHp,
  junkHitLeaves,
  junkWearDrive,
  junkWearHpPerDay,
  junkWearMost,
} from './junk.js';

describe('junkCellOf — grille fixe de 0,5 pc', () => {
  it('mappe les coordonnées à leur cellule (négatifs compris)', () => {
    expect(junkCellOf(0)).toBe(0);
    expect(junkCellOf(0.49)).toBe(0);
    expect(junkCellOf(0.5)).toBe(1);
    expect(junkCellOf(1234.74)).toBe(2469);
    expect(junkCellOf(-0.2)).toBe(-1);
  });
});

describe('evalJunkAmount — a field keeps 98.5 % of its mass each day', () => {
  it('thins without a step, never below zero, never backwards', () => {
    const day = 86_400_000;
    expect(JUNK_DECAY_KEEP_PER_DAY).toBe(0.985);
    expect(evalJunkAmount(30, 0, 0)).toBe(30);
    expect(evalJunkAmount(30, 0, day)).toBeCloseTo(29.55, 9);
    expect(evalJunkAmount(30, 0, 10 * day)).toBeCloseTo(30 * 0.985 ** 10, 9);
    expect(evalJunkAmount(0, 0, day)).toBe(0);
    expect(evalJunkAmount(30, day, 0)).toBe(30);
  });

  it('is gone at 0.1 T or less', () => {
    expect(JUNK_FIELD_EPSILON_T).toBe(0.1);
    expect(isLiveJunk(0.1)).toBe(false);
    expect(isLiveJunk(0.1001)).toBe(true);
  });
});

describe('junkHitHp — one hit per landing, take-off or crossing', () => {
  it('is proportional to the tonnes, up to the ceiling', () => {
    expect(junkHitHp(20)).toBeCloseTo(20 * JUNK_HIT_HP_PER_T, 12);
    expect(junkHitHp(40)).toBeCloseTo(2 * junkHitHp(20), 12);
    expect(junkHitHp(100_000)).toBe(JUNK_HIT_MAX_HP);
    expect(junkHitHp(0)).toBe(0);
    expect(junkHitHp(-5)).toBe(0);
    // The dust that the chart no longer shows costs nothing.
    expect(junkHitHp(JUNK_FIELD_EPSILON_T)).toBe(0);
  });

  it('counts plating in a common field and in the densest one', () => {
    for (const tons of [20, 100_000]) {
      expect(junkHitHp(tons, ['ballast_shielding'])).toBeCloseTo(junkHitHp(tons) / 2, 12);
      expect(junkHitHp(tons, ['ballast_shielding_enhanced'])).toBeCloseTo(junkHitHp(tons) / 4, 12);
    }
  });

  it('always leaves the last hull point, and never heals', () => {
    expect(junkHitLeaves(70, junkHitHp(1000))).toBe(70 - JUNK_HIT_MAX_HP);
    expect(junkHitLeaves(2, junkHitHp(1000))).toBe(1);
    expect(junkHitLeaves(1, junkHitHp(1000))).toBe(1);
    expect(junkHitLeaves(0.4, junkHitHp(1000))).toBe(0.4);
    expect(junkHitLeaves(70, 0)).toBe(70);
  });
});

describe('junkWearHpPerDay — the wear in orbit is a share of the hit', () => {
  it('keeps one ratio to the hit at every mass and with every plating', () => {
    const ratio = junkWearHpPerDay(20) / junkHitHp(20);
    expect(ratio).toBeGreaterThan(0);
    expect(ratio).toBeLessThan(0.1);
    for (const tons of [0.05, 1, 20, 59, 61, 9000]) for (const fit of [[], ['ballast_shielding'], ['ballast_shielding_enhanced']])
      expect(junkWearHpPerDay(tons, fit)).toBeCloseTo(junkHitHp(tons, fit) * ratio, 12);
  });

  it('stores the mass it stands for, even above the ceiling', () => {
    expect(junkWearDrive(6000)).toBeCloseTo(100 * junkWearDrive(60), 9);
    expect(Math.min(junkWearDrive(6000), junkWearMost())).toBe(junkWearHpPerDay(6000));
    expect(Math.min(junkWearDrive(3), junkWearMost())).toBe(junkWearHpPerDay(3));
  });

  it('gives the last hull point sixty days in the densest field', () => {
    expect(JUNK_LAST_POINT_DAYS).toBe(60);
    expect(1 / (junkWearMost() * JUNK_LAST_POINT_SHARE)).toBeCloseTo(60, 9);
  });
});

describe('claim rig (GB §6, DG §8.8) — constantes [TUNE]', () => {
  it('25 steelL + 5 gold, 2 h, proximité 1 pc [TUNE-v1]', () => {
    expect(CLAIM_RIG_COST).toEqual({ steel_l: 25, gold: 5 });
    expect(CLAIM_HOURS).toBe(2);
    expect(CLAIM_RADIUS_PC).toBe(1);
  });
});

it('merges and continuously decays by game days regardless of clock speed',()=>{
  for(const speed of [1,60,3600,24000]){
    const day=86_400_000/speed;
    const remainder=evalJunkAmount(100,0,day,speed);
    expect(remainder).toBeCloseTo(98.5,10);
    expect(evalJunkAmount(remainder+10,day,day*1.5,speed)).toBeCloseTo(108.5*Math.sqrt(.985),10);
  }
});
