/** @spec docs/BACKLOG.md#O1-69 | docs/BROADCAST.md §7.1 | docs/DAT.md §14.109 */
/** @verifies docs/BACKLOG.md#O1-69 | docs/BROADCAST.md §7.1 | docs/DAT.md §14.109 */
import { describe, expect, it } from 'vitest';
import { peoplesByNumber } from './broadcast.js';

describe('Peoples of a founding report', () => {
  it('names one people alone, and leaves out a people with no settler', () => {
    expect(peoplesByNumber({ human: 200 })).toEqual(['human']);
    expect(peoplesByNumber({ human: 0, forged: 0, vess: 12 })).toEqual(['vess']);
  });
  it('lists several from the largest', () => {
    expect(peoplesByNumber({ human: 69, forged: 1, vess: 130 })).toEqual(['vess', 'human', 'forged']);
  });
  it('keeps the order Human, Forged, Vess between equal groups', () => {
    expect(peoplesByNumber({ vess: 50, forged: 50, human: 50 })).toEqual(['human', 'forged', 'vess']);
    expect(peoplesByNumber({ vess: 80, forged: 40, human: 40 })).toEqual(['vess', 'human', 'forged']);
  });
  it('says nothing when nobody is counted', () => {
    expect(peoplesByNumber({})).toEqual([]);
    expect(peoplesByNumber({ human: 0 })).toEqual([]);
  });
});
