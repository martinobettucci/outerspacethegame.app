/** @spec docs/BACKLOG.md#O1-122 | docs/DAT.md §14.238 | docs/DESIGN_SYSTEM_APP.md §§14.206, 14.237 | docs/ANIMATION.md §41 */
/** @verifies docs/BACKLOG.md#O1-122 | docs/DAT.md §14.238 | docs/DESIGN_SYSTEM_APP.md §§14.206, 14.237 | docs/ANIMATION.md §41 */
import { describe, expect, it } from 'vitest';
import { Atelier } from '../atelier';
import { build } from '../architecture/refinery';
import { BULB, bulbsAt, COLUMN_A, COLUMN_B, DECK, UPPER } from './refineryPlan';
import { sampleRefinery } from './sampleRoom';
import { underSky } from './standby';

const levels = [1, 2, 3] as const;
const scale = 24, height = (y: number) => scale * (y - 0.08);

/** Take the sizes from the actual map geometry, before it is batched. */
function model(level: number) {
  const seen: { shape: string; at: readonly number[]; size: readonly number[] }[] = [], kit = new Atelier();
  for (const shape of ['drum', 'box', 'beam', 'ball', 'lamp'] as const) {
    const real = (kit[shape] as (...a: unknown[]) => unknown).bind(kit);
    (kit as unknown as Record<string, unknown>)[shape] = (...a: unknown[]) => {
      seen.push({ shape, at: a[1] as number[], size: [a[2], a[3], a[4]].flat().filter((v) => typeof v === 'number') as number[] });
      return real(...a);
    };
  }
  build(level, kit);
  return seen;
}

describe('the refinery on the apron', () => {
  it.each(levels)('level %i stands in the weather even when stopped', (level) => {
    expect(underSky(sampleRefinery(level, 0))).toBe(true);
  });

  it.each(levels)('level %i keeps the two drums at their full height and distance', (level) => {
    const caps = model(level).filter((p) => p.shape === 'ball' && p.size[0]! > 0.04 && p.size[1]! < p.size[0]!);
    expect(caps).toHaveLength(2);
    for (const [i, drum] of [COLUMN_A, COLUMN_B].entries()) {
      expect(drum.top).toBeCloseTo(height(caps[i]!.at[1]!), 6);
      expect(drum.radius).toBeCloseTo(caps[i]!.size[0]! * scale, 6);
    }
    const [a, b] = [caps[0]!.at, caps[1]!.at];
    expect(COLUMN_B.x - COLUMN_A.x).toBeCloseTo(scale * Math.hypot(a[0]! - b[0]!, a[2]! - b[2]!), 6);
  });

  it.each(levels)('level %i has exactly the tanks and galleries of the colony', (level) => {
    const shapes = model(level);
    const tanks = shapes.filter((p) => p.shape === 'ball' && p.size[0]! > 0.08);
    expect(bulbsAt(level)).toHaveLength(tanks.length);
    for (const tank of tanks) {
      expect(BULB.y).toBeCloseTo(height(tank.at[1]!), 6);
      expect(BULB.radius).toBeCloseTo(tank.size[0]! * scale, 6);
    }
    const decks = shapes.filter((p) => p.shape === 'drum' && p.size[0]! > 0.09 && p.size[1] === 0.01);
    expect(decks.map((p) => height(p.at[1]!))).toEqual([DECK.y, DECK.y, UPPER.y].slice(0, level).map((y) => expect.closeTo(y, 6)));
  });
});
