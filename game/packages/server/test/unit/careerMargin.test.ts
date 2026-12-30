/** @spec docs/BACKLOG.md#O6-95 | docs/DAT.md §14.196 */
/** @verifies docs/BACKLOG.md#O6-95 | docs/DAT.md §14.196 */
import { describe, expect, it } from 'vitest';
import { careerWindow } from '../../src/db/careerMargin.js';

const day = 1000;
/** A window of 200 game days that ends at instant 200 000. */
const open = () => careerWindow('civil', 0, 200 * day, day);

describe('the margin line of a prepared career', () => {
  it('counts the days left from the instant the story only waits', () => {
    const window = open();
    window.reach(150 * day);
    window.arrived();
    window.reach(180 * day);
    window.reach(200 * day);
    expect(window.line()).toEqual(
      { career: 'civil', windowDays: 200, readyDay: 150, fixedDays: 0, daysLeft: 50, margin: '25.0 %' });
  });

  it('leaves out the days the story still needs for its fixed last steps', () => {
    const window = open();
    window.reach(150 * day);
    window.arrived(12 * day);
    window.reach(200 * day);
    expect(window.line()).toMatchObject({ readyDay: 150, fixedDays: 12, daysLeft: 38, margin: '19.0 %' });
  });

  it('keeps the tightest of several stories on the same clock', () => {
    const window = open();
    window.reach(100 * day);
    window.arrived();
    window.reach(188 * day);
    window.arrived();
    window.reach(190 * day);
    window.arrived(-0);
    expect(window.line()).toMatchObject({ readyDay: 190, daysLeft: 10, margin: '5.0 %' });
    const early = open();
    early.reach(100 * day);
    early.arrived(80 * day);
    early.reach(150 * day);
    early.arrived();
    expect(early.line()).toMatchObject({ readyDay: 100, fixedDays: 80, daysLeft: 20 });
  });

  it('measures a story that starts later over its own days', () => {
    const window = open();
    // Founded at day 100: thirty days left out of its hundred, not of two hundred.
    window.reach(170 * day);
    window.arrived(0, 100 * day);
    expect(window.line()).toMatchObject({ windowDays: 100, readyDay: 70, daysLeft: 30, margin: '30.0 %' });
    // The first story, ready earlier, keeps less of its own time and counts.
    const both = open();
    both.reach(170 * day);
    both.arrived();
    both.arrived(0, 100 * day);
    expect(both.line()).toMatchObject({ windowDays: 200, daysLeft: 30, margin: '15.0 %' });
  });

  it('reads a final jump to the end as the wait of a written story', () => {
    const window = open();
    window.reach(120 * day);
    window.reach(200 * day);
    expect(window.line()).toMatchObject({ readyDay: 120, daysLeft: 80 });
  });

  it('reads a jump a little past the end, real time having run on, as the same wait', () => {
    const window = open();
    window.reach(120 * day);
    window.reach(200 * day + 40);
    expect(window.line()).toMatchObject({ readyDay: 120, daysLeft: 80 });
  });

  it('counts to the last instant reached when the story stops before its end', () => {
    const window = open();
    window.reach(30 * day);
    expect(window.line()).toMatchObject({ readyDay: 30, daysLeft: 170 });
  });
});
