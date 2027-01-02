/** @verifies docs/BACKLOG.md#O2 | docs/FLIGHT.md §12/§13 | docs/GAME_BOOK.md §6/22 | docs/DESIGN_GUIDE.md §3.5/8.8/10.4 | docs/DESIGN_SYSTEM_APP.md §14.13/14.28–14.29 | docs/MANUAL_PLAN.md §10.7 | docs/OVERHAUL.md §O6.16 */
import { expect, describe, it, vi } from 'vitest';
import * as T from 'three';
import { CLAIM_HOURS } from '@atg/shared';
import { recoveryLines, mooringProgress } from './recoveryLines';
describe('Recovery at the plotted berth', () => {
  const ship = {
    id: 'c',
    claimingTargetId: 't',
    claimsAt: new Date(CLAIM_HOURS * 3600000).toISOString(),
    accessories: [],
  };
  const anchor = new T.Vector3(512001, 2, 500000);
  const sources = new Map([['c', { anchor }]]);
  const target = { id: 't', x: 511994, y: 500000 };
  it('clips an absolute clock without authorizing the result', () => {
    expect(mooringProgress(100, 50, 45)).toBe(0);
    expect(mooringProgress(100, 50, 75)).toBe(0.5);
    expect(mooringProgress(100, 50, 200)).toBe(1);
    expect(mooringProgress(100, 0, 100)).toBe(0);
  });
  it('keeps one live tether per active claim until the server removes it', () => {
    const scene = new T.Scene(),
      set = recoveryLines(scene);
    set.update([ship], [target], 3600);
    set.tick(sources, 3000, 5, false);
    const group = scene.children[0]!;
    expect(group.position).toEqual(anchor);
    set.update([ship], [target], 3600);
    set.tick(sources, 1e9, 0, true);
    expect(scene.children).toEqual([group]);
    const mesh = group.getObjectByProperty('isMesh', true) as T.Mesh;
    const spy = vi.spyOn(mesh.geometry, 'dispose');
    set.update([ship], [], 3600);
    expect(scene.children).toHaveLength(0);
    expect(spy).toHaveBeenCalledOnce();
  });
  it('allows the confirmed catch to finish after the field is gone, never on a hidden ship or with reduced motion', () => {
    const scene = new T.Scene(),
      set = recoveryLines(scene);
    for (const reason of ['time', 'gone', 'motion']) {
      set.scoop(ship.id, target, 10);
      set.update([ship], [], 1);
      set.tick(sources, 35, 0.025, false);
      expect(scene.children[0]?.position).toEqual(anchor);
      set.tick(
        reason === 'gone' ? new Map() : sources,
        reason === 'time' ? 2000 : 100,
        0.09,
        reason === 'motion',
      );
      expect(scene.children).toHaveLength(0);
    }
  });
});
