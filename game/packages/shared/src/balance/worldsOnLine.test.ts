/** @verifies docs/BACKLOG.md#O2-47 | docs/FLIGHT.md §29 | docs/BALANCE_LOG.md Round 32 */
import { describe, expect, it } from 'vitest';
import { worldsOnLine } from './worldsOnLine.js';

const START = { x: 0, y: 0 };
const END = { x: 10, y: 0 };

describe('worldsOnLine', () => {
  it('meets a world exactly at the radius', () => {
    expect(worldsOnLine(START, END, [{ x: 5, y: 1 }], 1)).toEqual([{ x: 5, y: 1 }]);
  });

  it('does not meet a world just outside the radius', () => {
    expect(worldsOnLine(START, END, [{ x: 5, y: 1.0001 }], 1)).toEqual([]);
  });

  it('excludes the worlds at both ends of the leg', () => {
    expect(
      worldsOnLine(START, END, [
        { x: 0, y: 0 },
        { x: 10, y: 0 },
      ], 1),
    ).toEqual([]);
  });

  it('meets nothing on a zero-length leg', () => {
    expect(worldsOnLine(START, START, [{ x: 0, y: 0 }, { x: 0.5, y: 0 }], 1)).toEqual([]);
  });

  it('returns two worlds in order along the leg', () => {
    const far = { name: 'far', x: 7, y: 0 };
    const near = { name: 'near', x: 3, y: 0 };
    expect(worldsOnLine(START, END, [far, near], 1)).toEqual([near, far]);
  });

  it('does not meet a world behind the start', () => {
    expect(
      worldsOnLine(START, END, [
        { x: -5, y: 0 },
        { x: -0.5, y: 0 },
      ], 1),
    ).toEqual([]);
  });
});
