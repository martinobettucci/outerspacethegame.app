/** @verifies docs/BACKLOG.md#O4-17 | docs/COMBAT.md §28 | docs/ANIMATION.md §14 | docs/DESIGN_SYSTEM_APP.md §14.77 | docs/MANUAL_PLAN.md §10.57 | docs/DAT.md §14.58 */
import { describe, it, expect } from 'vitest';
import { COMBAT, ALL_UNIT_KEYS, groundFire, type UnitKey } from '@atg/shared';
import { APPROACH_PHASES } from './ApproachSelector';
import { THREAT_ROWS, threatReach, type ThreatWeapon } from './ThreatBands';
import {
  opening,
  approachBalance,
  sortie,
  stopAt,
  deployment,
  reach,
  station,
  carrierHP,
  exposure,
} from './landing';

const named: Record<UnitKey, ThreatWeapon> = {
  turret_light: 'turrets',
  turret_heavy: 'turrets',
  tank_antiair: 'antiAirTank',
  tank_combined: 'combinedTank',
  tank_ground: 'groundTank',
  cannon: 'orbitalCannon',
};
describe('Theatre detents follow weapon reach', () => {
  for (const phase of APPROACH_PHASES)
    for (const key of ALL_UNIT_KEYS) {
      it(phase + ' / ' + key, () => {
        const row = THREAT_ROWS.find((r) => r.weapon === named[key])!;
        for (const trial of [true, false]) {
          expect(threatReach(row, phase, trial) !== 'none').toBe(reach(key, phase, trial) > 0);
          const live = groundFire(key, 1, station[phase], COMBAT.bandPc);
          expect(reach(key, phase, false)).toBe(live);
          if (phase !== 'orbit' || key !== 'cannon') expect(reach(key, phase, trial)).toBe(live);
        }
      });
    }
  it('only extends the cannon with an experimental high lock, at the same inclusive outer radius', () => {
    for (const trial of [true, false]) {
      expect(reach('cannon', 'hover', trial, COMBAT.bandPc + 1e-8)).toBe(0);
      expect(reach('cannon', 'orbit', trial, COMBAT.bandPc + 1e-8)).toBe(0);
      expect(reach('cannon', 'orbit', trial, COMBAT.bandPc) > 0).toBe(trial);
    }
  });
  it('a fire chart cannot override an intact garrison', () => {
    const track = sortie(opening);
    expect(track.at(-1)).toMatchObject({
      kind: 'blocked',
      targets: { tank_ground: deployment.tank_ground },
    });
    expect(track[stopAt(track, 'surface')]?.kind).toBe('blocked');
    expect(
      track.filter((f) => f.phase === 'orbit' && f.exchange).map((f) => f.exchange!.defender),
    ).toEqual(['fighter']);
  });
  it('a lethal hit does not cancel the final return volley or disembark the passengers', () => {
    const track = sortie({ ...opening, trial: true });
    const volley = track.at(-2)!;
    expect(volley.exchange).toMatchObject({
      attacker: 'tank_ground',
      defender: 'tank_ground',
      out: 210,
      incoming: 60,
    });
    expect(volley.hull).toBe(0);
    expect(track.at(-1)?.kind).toBe('loss');
    expect(track[stopAt(track, 'surface')]?.kind).toBe('loss');
    expect(track.some((f) => f.phase === 'surface')).toBe(false);
  });
  const result = approachBalance();
  it('sweeps the complete matrix', () => {
    expect(result.outcomes).toEqual({ loss: 6, blocked: 24, success: 18 });
    expect(new Set(result.all.map((row) => JSON.stringify(row.order))).size).toBe(48);
  });
  for (const { order, frames, last } of result.all)
    it(JSON.stringify(order), () => {
      let hp = carrierHP;
      const contacts = { ...deployment };
      for (const frame of frames) {
        const shot = frame.exchange;
        if (shot) {
          expect(hp).toBeGreaterThan(0);
          expect(contacts[shot.defender]).toBeGreaterThan(0);
          expect(contacts[shot.attacker]).toBeGreaterThan(0);
          const power = shot.defender === 'fighter' ? 55 : reach(shot.defender, frame.phase, order.trial);
          expect(shot.incoming + shot.saved).toBe(power);
          expect(shot.saved > 0).toBe(order.shield);
          hp -= shot.incoming;
          contacts[shot.attacker] -= shot.out;
        }
        expect(frame.hull).toBe(hp);
        expect(frame.targets).toEqual(contacts);
      }
      const ok = order.trial && (order.prepare || order.shield);
      expect(last.kind).toBe(!order.trial ? 'blocked' : ok ? 'success' : 'loss');
      expect(frames.filter((f) => f.kind === 'task')).toHaveLength(
        ok ? exposure[order.objective] - Number(order.veteran) : 0,
      );
      if (ok) {
        expect(hp).toBeGreaterThan(0);
        expect(last.task).toBe(1);
        expect(frames.findIndex((f) => f.kind === 'depart')).toBeGreaterThan(
          frames.findIndex((f) => f.kind === 'touch'),
        );
        for (const phase of APPROACH_PHASES) expect(frames[stopAt(frames, phase)]?.phase).toBe(phase);
      }
    });
});
