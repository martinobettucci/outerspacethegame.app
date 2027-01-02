/** @verifies docs/BACKLOG.md#O4-17 | docs/COMBAT.md §28 | docs/ANIMATION.md §14 | docs/DESIGN_SYSTEM_APP.md §14.77 | docs/MANUAL_PLAN.md §10.57 | docs/DAT.md §14.58 */
import { describe, expect, it, vi } from 'vitest';
import * as T from 'three';
import { failover, flightFraction } from './stage';
import { bayHeight, teamBay } from './outpost';
import { infantryTeam } from './infantryTeam';
import { DROPSHIP_HOLD_METRICS as deck } from './dropshipHold';
import { acquisitionLoss } from '../../src/scenes/three/pictureSignal';
import { opening, seekOffset, sortie } from './landing';

describe('continuous descent', () => {
  it('keeps tuning noise off paused footage and resolves it only on a live time axis', () => {
    for (const t of [0, 100, 5700, 6000, 6100, 6220, 6440, 12450, 0, 6090, Number.NaN]) {
      expect(acquisitionLoss(t, 6000, true)).toBe(0);
    }
    expect(acquisitionLoss(0, 0, false)).toBe(0);
    expect(acquisitionLoss(30, 6000, false)).toBe(0);
    expect(acquisitionLoss(6000, 6000, false)).toBe(1);
    expect(acquisitionLoss(6220, 6000, false)).toBe(0.5);
    expect(acquisitionLoss(6440, 6000, false)).toBe(0);
  });
  it('resumes at the selected pose, including when the ramp is already open', () => {
    for (const trial of [true, false]) {
      const frames = sortie({ ...opening, trial, prepare: true });
      const fractions = frames.flatMap((f) => [0, 0.25, 0.5, 0.75, 1].map((t) => flightFraction(f, t)));
      expect(fractions).toEqual([...fractions].sort((a, b) => a - b));
      expect(fractions.at(-1)).toBe(trial ? 1 : 0.41);
      for (const f of frames) {
        const selected = seekOffset(f, false);
        expect(seekOffset(f, true)).toBe(0);
        if (f.kind === 'depart' || f.kind === 'touch' || f.kind === 'task')
          expect(selected).toBe(f.duration);
        if (f.kind === 'volley') expect(selected).toBeGreaterThan(0);
        expect(flightFraction(f, Math.min(1, (selected + 100) / f.duration))).toBeGreaterThanOrEqual(
          flightFraction(f, selected / f.duration),
        );
      }
    }
  });
  it('stops issuing draws after an asynchronous error without repeating the loss event', () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    try {
      const draw = vi.fn((frame: number) => {
        if (frame > 1) throw Error('interrupted draw');
      });
      const lost = vi.fn();
      const push = failover(draw, lost);
      push(1);
      expect(lost).not.toHaveBeenCalled();
      push(2);
      push(3);
      expect(draw).toHaveBeenCalledTimes(2);
      expect(lost).toHaveBeenCalledOnce();
      expect(error).toHaveBeenCalledOnce();
    } finally {
      error.mockRestore();
    }
  });
  it('keeps soldiers aboard until they actually walk down the sloped ramp', () => {
    expect(bayHeight(0)).toBe(deck.floorY);
    expect(bayHeight(deck.rampTipX - teamBay)).toBeCloseTo(deck.rampTipY, 6);
    const team = infantryTeam(44, bayHeight),
      flat = infantryTeam(44);
    const test = (actor: ReturnType<typeof infantryTeam>) =>
      actor.group.getObjectByName('infantry:boot') as T.InstancedMesh;
    const m = new T.Matrix4(),
      v = new T.Vector3(),
      a = test(team),
      b = test(flat);
    try {
      for (let i = 0; i <= 24; i++) {
        team.tick(i / 10, i / 24, 'advance', true);
        flat.tick(i / 10, i / 24, 'advance', true);
        for (let boot = 0; boot < 12; boot++) {
          a.getMatrixAt(boot, m);
          v.setFromMatrixPosition(m);
          b.getMatrixAt(boot, m);
          expect(v.y - m.elements[13]!).toBeCloseTo(bayHeight((i * 3.2) / 24 + v.x), 2);
        }
      }
    } finally {
      team.dispose();
      flat.dispose();
    }
  });
});
