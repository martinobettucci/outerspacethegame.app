/** @spec docs/BACKLOG.md#O1-92 | docs/MOVEMENTS.md §§H01–H13 | docs/ANIMATION.md §32 | docs/DAT.md §14.221 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.143, 14.144, 14.190, 14.232 | docs/MANUAL_PLAN.md §10.210 | docs/AUDIO_PLAN.md §21 */
/** @verifies docs/BACKLOG.md#O1-92 */
/** @verifies docs/BACKLOG.md#O1-32 | docs/GAME_BOOK.md §17 | docs/DESIGN_SYSTEM_APP.md §14.44 | docs/MANUAL_PLAN.md §10.23 | docs/OPTIONAL_SERVICES.md §7.4 | docs/ASSET_PIPELINE.md §10 */
import { describe, it, expect } from 'vitest';
import { Box3, Mesh, Vector3 } from 'three';
import { disposeTree } from '../scenes/three/atelier';
import { standardView, adjustView, inspectorKey, orbitBy, exhibit } from './inspectionOrbit';
import type { MobileCard } from './useCustody';

describe('the reserve turntable', () => {
  it('permits a full turn but never the underside of the deck or a singular view', () => {
    let s = standardView;
    for (let n = 0; n < 30; n++) s = adjustView(s, 'right');
    expect(s).toEqual(standardView);
    expect(orbitBy(s, -732, -510, 120)).toEqual({ azimuth: 20, elevation: 7, magnification: 3 });
    expect(orbitBy(s, 364, 79, 0.001)).toEqual({ azimuth: 36, elevation: 83, magnification: 0.7 });
    expect(orbitBy(s, NaN, 1, 1)).toBe(s);
    expect(orbitBy(s, 1, 1, 0)).toBe(s);
    expect(adjustView(orbitBy(s, 44, 9, 2), 'reset')).toBe(standardView);
  });
  it('keeps focus navigation, activation and cancellation free', () => {
    for (const key of ['Enter', 'Tab', ' ', 'Escape', 'PageDown', 'p', 'g', 'constructor', '__proto__'])
      expect(inspectorKey(key)).toBeNull();
    for (const [k, v] of [
      ['ArrowLeft', 'left'],
      ['ArrowUp', 'up'],
      ['ArrowDown', 'down'],
      ['ArrowRight', 'right'],
      ['+', 'in'],
      ['-', 'out'],
      ['Home', 'reset'],
    ])
      expect(inspectorKey(k!)).toBe(v);
  });
  it.each([
    'cargo_s',
    'cargo_m',
    'cargo_l',
    'combat_s',
    'combat_m',
    'combat_l',
    'civil_s',
    'civil_m',
    'civil_l',
    'turret_light',
    'tank_ground',
  ])('fits %s into the same dry dock', (key) => {
    const unit: MobileCard = {
      id: '0307',
      maker: { state: 'unrecorded', name: null, own: false, shareBp: 0 },
      key,
      kind: key.startsWith('t') ? 'unit' : 'ship',
      label: key,
      warehouseTile: 3,
      blocked: null,
      receipt: null,
      vehicle: {
        size: 's',
        hp: 70,
        maxHp: 100,
        berth: null,
        equipment: [],
        fuel: null,
        personnel: 0,
        travellers: 0,
        freight: 0,
        level: 2,
        accessories: [],
        upgrades: {},
      },
    };
    const { body, size } = exhibit(unit);
    try {
      const box = new Box3().setFromObject(body, true);
      const measured = box.getSize(new Vector3());
      expect(measured.distanceTo(size)).toBeLessThan(1e-5);
      expect(Math.max(size.x, size.z)).toBeCloseTo(2);
      expect(box.getCenter(new Vector3()).length()).toBeLessThan(1e-5);
      expect(size.y).toBeGreaterThan(0.1);
      if (unit.kind === 'ship') body.traverse(m => {
        if (m instanceof Mesh && m.name === 'lamps')
          expect(m.geometry.getAttribute('color').array.some((n: number) => n > 0)).toBe(false);
      });
    } finally {
      disposeTree(body);
    }
  });
});
