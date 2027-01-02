/** @spec docs/BACKLOG.md#O5-36 | docs/DAT.md §14.157 | docs/DESIGN_GUIDE.md §4.1 */
/** @verifies docs/BACKLOG.md#O5-36 | docs/DAT.md §14.157 | docs/DESIGN_GUIDE.md §4.1 */
/** @verifies docs/BACKLOG.md#O5-28 | docs/DESIGN_SYSTEM_APP.md §14.149 | docs/DAT.md §14.143 */
/** @verifies docs/BACKLOG.md#O1-81 | docs/DESIGN_SYSTEM_APP.md §14.138 | docs/DAT.md §14.142 */
import { describe, expect, it } from 'vitest';
import { BUILD_HOURS_BY_LEVEL, DEMOLISH_HOURS, RETOOL_HOURS, nextInstantRetoolMs, INSTANT_RETOOL_WINDOW_HOURS } from './buildings.js';
import { builtShare, nextStageAt, ruleWorksMs, WORKS_SHARES, worksStage } from './works.js';

const start = Date.parse('2027-01-01T00:00:00Z');
const site = (status: string, more = {}) => ({
  status,
  startedAt: new Date(start).toISOString(),
  completesAt: new Date(start + 1000).toISOString(),
  ...more,
});

describe('The stage of the works', () => {
  it('reads the table of the rule, limits included', () => {
    expect(WORKS_SHARES).toEqual({ structure: 0.25, semi: 0.6 });
    for (const [share, stage] of [[0, 'grounds'], [0.2499, 'grounds'], [0.25, 'structure'], [0.5999, 'structure'], [0.6, 'semi'], [1, 'semi']] as const)
      expect(worksStage(site('constructing'), start + share * 1000), String(share)).toBe(stage);
  });
  it('is finished only when the works are closed, and never for a retooling', () => {
    expect(worksStage(site('constructing'), start + 99_000)).toBe('semi');
    expect(worksStage(site('active', { completesAt: null, startedAt: null }), start)).toBe('finished');
    expect(worksStage(site('retooling'), start + 300)).toBe('finished');
  });
  it('reads the table backwards for a demolition', () => {
    for (const [share, stage] of [[0, 'semi'], [0.39, 'semi'], [0.41, 'structure'], [0.74, 'structure'], [0.76, 'grounds'], [1, 'grounds']] as const)
      expect(worksStage(site('demolishing'), start + share * 1000), String(share)).toBe(stage);
  });
  it('takes an unfinished building down from what was reached', () => {
    expect(worksStage(site('demolishing', { worksFrom: 0.3 }), start)).toBe('structure');
    expect(worksStage(site('demolishing', { worksFrom: 0.3 }), start + 200)).toBe('grounds');
    expect(worksStage(site('demolishing', { worksFrom: 0.1 }), start)).toBe('grounds');
  });
  it('follows the work done and not the clock of the building', () => {
    const works = (state: 'running' | 'waiting' | 'held', doneMs: number, more = {}) =>
      site('constructing', { works: { state, totalMs: 1000, doneMs, asOf: new Date(start + 500).toISOString(), ...more } });
    expect(builtShare(works('running', 100), start + 650)).toBe(0.25);
    expect(builtShare(works('waiting', 100), start + 9_000)).toBe(0.1);
    expect(worksStage(works('held', 600), start)).toBe('semi');
    expect(nextStageAt(works('running', 100), start + 500)).toBe(start + 650);
    expect(nextStageAt(works('waiting', 100), start + 500)).toBeNull();
    // It stops before the next stage: nothing is promised, and nothing is built after.
    const short = works('running', 100, { stop: { at: new Date(start + 600).toISOString() } });
    expect(nextStageAt(short, start + 500)).toBeNull();
    expect(builtShare(short, start + 9_000)).toBe(0.2);
  });
  it('has no opinion without a start', () => {
    for (const patch of [{ startedAt: null }, { startedAt: undefined }, { startedAt: 'x' }, { completesAt: null }]) {
      expect(builtShare(site('constructing', patch), start)).toBeNull();
      expect(worksStage(site('constructing', patch), start)).toBe('semi');
    }
  });
  it('says when the picture changes next', () => {
    expect(nextStageAt(site('constructing'), start)).toBe(start + 250);
    expect(nextStageAt(site('constructing'), start + 250)).toBe(start + 600);
    expect(nextStageAt(site('constructing'), start + 600)).toBe(start + 1000);
    expect(nextStageAt(site('demolishing'), start)).toBe(start + 400);
    expect(nextStageAt(site('demolishing'), start + 400)).toBe(start + 750);
    expect(nextStageAt(site('demolishing', { worksFrom: 0.5 }), start)).toBe(start + 500);
    expect(nextStageAt(site('retooling'), start)).toBeNull();
  });
  it('gives works without a start the duration of the rule', () => {
    const hour = 3_600_000;
    expect(ruleWorksMs({ status: 'constructing', level: 1 }, 1)).toBe(BUILD_HOURS_BY_LEVEL[0] * hour);
    expect(ruleWorksMs({ status: 'constructing', level: 2, upgradeTo: 3 }, 1)).toBe(BUILD_HOURS_BY_LEVEL[2] * hour);
    expect(ruleWorksMs({ status: 'demolishing', level: 3 }, 3600)).toBe((DEMOLISH_HOURS * hour) / 3600);
    expect(ruleWorksMs({ status: 'retooling', level: 3 }, 1)).toBe(RETOOL_HOURS * hour);
  });
});

it.each([1, 60, 3600])('opens the world window exactly at its boundary at ×%i', scale => {
  const end = start + INSTANT_RETOOL_WINDOW_HOURS * 3_600_000 / scale;
  expect(nextInstantRetoolMs(null, scale, 1)).toBe(1);
  expect(nextInstantRetoolMs(start, scale, end - 1)).toBe(end);
  expect(nextInstantRetoolMs(start, scale, end)).toBe(end);
  expect(nextInstantRetoolMs(start, scale, end + 1)).toBe(end + 1);
});
