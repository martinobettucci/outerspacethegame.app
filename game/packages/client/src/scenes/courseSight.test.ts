/** @verifies docs/BACKLOG.md#O1-64 | docs/FLIGHT.md §8/9/21 | docs/GAME_BOOK.md §4 | docs/DESIGN_SYSTEM_APP.md §14.96 | docs/MANUAL_PLAN.md §10.78 */
import { describe, expect, it } from 'vitest';
import { openGlass } from './courseSight';

const box = (left: number, top: number, width: number, height: number) => ({ left, top, width, height, bottom: top + height });
const chart = box(170, 64, 1110, 470);

describe('open glass beside the review', () => {
  it('stops at the sheet, the reading and the zoom desk', () => {
    expect(openGlass(chart, box(480, 33, 780, 470), 1280, box(185, 74, 220, 50), box(170, 437, 260, 78)))
      .toEqual({ left: 0, right: 310, top: 60, bottom: 373 });
  });
  it('uses the full height when the instruments leave too little', () => {
    expect(openGlass(chart, box(480, 33, 780, 470), 1280, box(185, 74, 220, 200), box(170, 300, 260, 78)))
      .toMatchObject({ top: 0, bottom: 470 });
  });
  it('uses the whole chart when the sheet covers it', () => {
    expect(openGlass(chart, box(20, 30, 760, 800), 820)).toEqual({ left: 0, top: 0, right: 1110, bottom: 470 });
    expect(openGlass(chart, undefined, 1440)).toEqual({ left: 0, top: 0, right: 1110, bottom: 470 });
  });
});
