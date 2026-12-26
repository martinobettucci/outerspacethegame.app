/** @spec docs/BACKLOG.md#O1-76 | docs/DAT.md §14.96 */
/** @verifies docs/BACKLOG.md#O1-76 | docs/DAT.md §14.96 | docs/DESIGN_SYSTEM_APP.md §14.115 */
import { describe, expect, it } from 'vitest';
import { firstGrade, Governor, grades } from './quality';

const feed = (g: Governor, ms: number, count: number) => Array.from({ length: count }, () => g.frame(ms)).filter(Boolean);

describe('quality of the picture', () => {
  it('starts from the device, without a question to the player', () => {
    expect(firstGrade({ coarse: false, card: 'ANGLE (NVIDIA GeForce RTX 3060)' })).toBe('full');
    expect(firstGrade({ coarse: true, card: 'Apple GPU' })).toBe('light');
    expect(firstGrade({ coarse: false, card: 'Adreno (TM) 610' })).toBe('light');
    expect(firstGrade({ coarse: false, card: 'Intel Iris', memory: 2 })).toBe('light');
    expect(firstGrade({ coarse: false, card: 'Google SwiftShader' })).toBe('spare');
  });
  it('steps down one grade at a time while pictures stay slow, and never back up', () => {
    const g = new Governor('full');
    expect(feed(g, 60, 200)).toEqual(['light']);
    expect(feed(g, 10, 400)).toEqual([]);
    expect(feed(g, 120, 200)).toEqual(['spare']);
    expect(feed(g, 300, 400)).toEqual([]);
  });
  it('forgives a page left in the background and a few late pictures', () => {
    const g = new Governor('full');
    for (let i = 0; i < 600; i++) expect(g.frame(i % 5 ? 16 : 900)).toBeNull();
    for (let i = 0; i < 600; i++) expect(g.frame(i % 5 ? 16 : 200)).toBeNull();
  });
  it('asks less of the card at each step', () => {
    const { full, light, spare } = grades;
    for (const k of ['ratio', 'samples', 'shade', 'dust', 'mirror', 'pools', 'glows'] as const) {
      expect(light[k]).toBeLessThanOrEqual(full[k]);
      expect(spare[k]).toBeLessThanOrEqual(light[k]);
    }
    expect(full.pace).toBeLessThan(light.pace);
  });
});
