/** @spec docs/BACKLOG.md#O1-92 | docs/MOVEMENTS.md §§H01–H13 | docs/ANIMATION.md §32 | docs/DAT.md §14.221 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.143, 14.144, 14.190, 14.232 | docs/MANUAL_PLAN.md §10.210 | docs/AUDIO_PLAN.md §21 */
/** @verifies docs/BACKLOG.md#O1-92 */
import { describe, expect, it } from 'vitest';
import { hull } from '../testkit/fixtures';
import { sampleBurn } from '../scenes/three/burn';
import { engineNoise, hullSound } from './locations';

const at = { x: 0.18, y: -0.02 };
const hot = sampleBurn(5, 0.46, 60, 32, 'flight', false);
describe('The hull and its heat have the same interlock', () => {
  it('cuts a wreck, a carried hull, custody, an empty paying tank and an empty watch, even with cached heat', () => {
    for (const change of [
      { status: 'derelict' }, { status: 'warehoused' }, { status: 'cargo' },
      { custody: 'packing' as const }, { custody: 'sealed' as const },
      { crewCount: 0 }, { fuel: {} }, { status: 'docked', followShipId: 'host' },
      { hull: { hp: 0, maxHp: 10, wearPerDay: 0 } },
    ]) {
      for (const monitor of [true, false]) {
        const points = engineNoise(hull(change), hot, at, true, monitor);
        expect(points.filter(p => p.power > 0), JSON.stringify(change)).toHaveLength(0);
      }
    }
  });

  it('weakens a damaged service without double payment for integrity', () => {
    const s = hull({ hullCategory: 'combat', hullSize: 'l' });
    expect(hullSound(s)).toBe('combat_l');
    const damaged = { ...s, hull: { ...s.hull, hp: 35 } };
    expect(engineNoise(damaged, hot, at, false)[0]!.power)
      .toBeCloseTo(engineNoise(s, hot, at, false)[0]!.power * 0.35);
  });
});

import { OrthographicCamera } from 'three';
import { hullNoise } from './hullVoices';
import { HullDrive } from '../scenes/three/hullDrive';
import { buildVessel } from '../scenes/three/vessels';
import { disposeTree } from '../scenes/three/atelier';
import { mountHull } from '../scenes/three/hullMechanism';
import type { ShipView } from '../api';

function near(s: ShipView, check: (play: (ship: ShipView, t: number, detail?: number, held?: boolean) =>
  ReturnType<typeof hullNoise>, camera: OrthographicCamera) => void) {
  const d = new HullDrive(), model = buildVessel(s), paint = mountHull(model);
  const lens = new OrthographicCamera(-3, 3, 3, -3, 0.1, 100);
  lens.position.set(0, 0, 6);
  try {
    check((ship, t, detail = 1, held = false) => {
      const f = d.sample(ship, t * 1000, t, held);
      paint(f);
      lens.lookAt(0, 0, 0);
      lens.updateMatrixWorld();
      return hullNoise(ship, f, at, true, true, t * 1000, { model, camera: lens, detail });
    }, lens);
  } finally { disposeTree(model); }
}

it('pools radiator blades and turret trains, projects them, and keeps only the bed far away', () => {
  const s = hull({ hullCategory: 'combat', hullSize: 'l' });
  near(s, (play, lens) => {
    const sounds = play(s, 1);
    expect(sounds.filter(x => x.clip === 'vent')).toHaveLength(2);
    expect(sounds.filter(x => x.clip === 'room/servo')).toHaveLength(1);
    expect(sounds.some(x => x.clip === 'wheel')).toBe(true);
    expect(new Set(sounds.map(x => x.id)).size).toBe(sounds.length);
    const aft = sounds.find(x => x.clip === 'vent' && x.x < 0)!;
    lens.position.z = -6;
    expect(play(s, 2, 1, true).find(x => x.id === aft.id)!.x).toBeCloseTo(-aft.x);
    expect(play(s, 3, 0)).toHaveLength(1);
    expect(play({ ...s, status: 'derelict' }, 4).some(x => x.power > 0)).toBe(false);
  });
});

it('hears the hatch and the jibs only on their own strokes', () => {
  const s = hull({ hullSize: 'l', status: 'docked', dockedBodyId: 'w', cargo: { ore: 1 } });
  const next = { ...s, cargo: { ore: 4 } };
  near(s, play => {
    const heard = (reading: ShipView, t: number) => play(reading, t).map(x => x.clip);
    expect(heard(s, 0)).not.toContain('shutter');
    heard(next, 0.1);
    expect(heard(next, 0.5)).toContain('shutter');
    expect(heard(next, 1.5)).toContain('wheel');
    expect(heard(next, 2.7)).not.toContain('shutter');
    expect(heard(next, 3.5)).toContain('shutter');
    expect(heard(next, 4.5)).toEqual(['cargo_l', 'vent']);
  });
});

it('hears a probe at its own hinges and cuts its pump at the deadline even on hold', () => {
  for (const probeLevel of [1, 2, 3]) {
    const s = hull({ hullCategory: 'probe', hullSize: null, probeLevel, crewCount: 0,
      transfer: { targetId: 'b', unitsPlanned: 2, fuelType: 'cold', endsAt: new Date(2000).toISOString() } });
    near(s, play => {
      const points = play(s, 1).map(x => x.clip);
      expect(points.includes('room/servo')).toBe(true);
      expect(points.includes('wheel')).toBe(probeLevel > 1);
      expect(points.includes('bottle')).toBe(probeLevel === 3);
      expect(play(s, 2, 1, true).map(x => x.clip)).not.toContain('bottle');
    });
  }
});

it('runs the collector and the recovery drums only on a live order, once per line', () => {
  const s = hull({ hullSize: 'l', status: 'idle', harvestRig: true, claimRig: true,
    accessories: ['harvest_rig', 'claim_rig', 'salvage_grapnel'] });
  const active = { ...s, harvestingStarId: 'star', claimingTargetId: 'wreck', claimsAt: new Date(3000).toISOString() };
  near(s, play => {
    const voices = (ship: ShipView, t: number, held = false) => play(ship, t, 1, held)
      .map(x => x.clip).filter(k => k === 'cable' || k === 'pump' || k === 'crystal_extractor').sort();
    expect(voices(s, 0)).toEqual([]);
    expect(voices(active, 1)).toEqual(['cable', 'pump']);
    expect(voices(active, 3, true)).toEqual(['pump']);
    expect(voices({ ...active, status: 'stranded' }, 4, true)).toEqual([]);
    const pull = { ...active, status: 'hovering', noxWork: {
      id: 'winch', world: 'w', started: 5000, due: 6000, target: 2, delivered: 1 } };
    expect(voices(pull, 5)).toEqual(['crystal_extractor']);
    expect(voices(pull, 6)).toEqual([]);
  });
});
