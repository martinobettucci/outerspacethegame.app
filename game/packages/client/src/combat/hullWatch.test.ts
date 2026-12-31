/** @spec docs/BACKLOG.md#O1-92 | docs/MOVEMENTS.md §§H01–H13 | docs/ANIMATION.md §32 | docs/DAT.md §14.221 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.143, 14.144, 14.190, 14.232 | docs/MANUAL_PLAN.md §10.210 | docs/AUDIO_PLAN.md §21 */
/** @verifies docs/BACKLOG.md#O1-92 */
import { expect, it } from 'vitest';
import type { CombatShip, ShipContact } from '@atg/shared';
import { Mesh } from 'three';
import { disposeTree } from '../scenes/three/atelier';
import { partsOf } from '../scenes/three/jointSkin';
import { PlanCamera } from '../scenes/three/orbit';
import { liveEncounter, type Actor } from './encounter';
import { assembleActor } from './encounterActors';

const vessel = { name: 'Visible', id: 'my', category: 'combat', size: 'm', status: 'idle',
  crew: 3, fuel: 10, hp: 100, maxHp: 100, stats: {}, accessories: [], upgrades: {} } as unknown as CombatShip;

function observe(actor: Actor) {
  const view = assembleActor(actor, -1, false), rig = new PlanCamera({ yaw: 0, tilt: 30 });
  rig.resize(600, 400, 55);
  const bulbs = new Set<Mesh['geometry']>();
  view.stand.traverse(node => { if (node instanceof Mesh && node.name === 'lamps') bulbs.add(node.geometry); });
  const lit = (name: string) => partsOf(view.stand).some(p => bulbs.has(p.geometry) && p.name === name &&
    p.geometry.getAttribute('color').array.slice(3*p.first, 3*(p.first+p.count)).some(n => n > 0));
  const pose = (t: number, lost = false, held = false) => {
    view.pose(t, 0, 0, lost, held);
    if (!('sound' in view)) throw Error('A ship must have an acoustic reading');
    return view.sound('left', rig.camera, 3, true, true);
  };
  return { view, lit, pose };
}

it('uses only reported ship motion on the battery sight, and loses it with the actor', () => {
  const { view, pose, lit } = observe(liveEncounter({ ...vessel, status: 'transit', fuel: 0 }).left);
  try {
    expect(pose(1).map(p => p.clip)).toContain('hot');
    expect(lit('window')).toBe(true);
    expect(lit('fire')).toBe(true);
    expect(pose(2, true)).toEqual([]);
    expect(lit('fire')).toBe(false);
    expect(pose(3, false, true).some(p => p.power > 0)).toBe(true);
  } finally { disposeTree(view.stand); }
});

it('carries condition, fuel and watch without exposing private data or creating a voyage from a silhouette', () => {
  const target = { category: 'combat', size: 'l', status: 'transit', tier: 0, name: 'Visitor',
    id: 'foreign', ownerName: 'Owner' } as ShipContact;
  const seen = liveEncounter({ ...vessel, hp: 50 }, target);
  expect(JSON.stringify(seen.right)).not.toMatch(/Owner|foreign|fuel|crew|upgrade|accessor/);
  const half = observe(seen.left), full = observe(liveEncounter(vessel).left), shadow = observe(seen.right!);
  try {
    expect(half.pose(1)[0]!.power).toBeCloseTo(.5 * full.pose(1)[0]!.power);
    expect(shadow.pose(1).map(p => p.clip)).toContain('hot');
    expect(shadow.lit('window')).toBe(false);
  } finally { for (const actor of [half, full, shadow]) disposeTree(actor.view.stand); }
  const receipt: Actor = { name: 'Old', figure: { kind: 'ship', model: { hullCategory: 'combat', hullSize: 's' } } };
  for (const entry of [receipt, ...[{ fuel: 0 }, { crew: 0 }, { hp: 0 }, { status: 'stranded' }]
    .map(change => liveEncounter({ ...vessel, ...change }).left)]) {
    const { view, pose } = observe(entry);
    try {
      expect(pose(1).some(p => p.power > 0)).toBe(false);
      view.stand.traverse(node => {
        if (node instanceof Mesh && node.name === 'lamps')
          expect(node.geometry.getAttribute('color').array.every((v: number) => !v)).toBe(true);
      });
    } finally { disposeTree(view.stand); }
  }
});

it('holds the actor’s attained attitude as well as the joints when the sight stops', () => {
  const { view, pose } = observe(liveEncounter(vessel).left);
  try {
    const frame = () => {
      view.stand.updateMatrixWorld(true);
      const carrier = view.stand.getObjectByName('combat-m')!;
      return carrier.matrixWorld.toArray();
    };
    pose(1);
    const a = frame();
    pose(1.5);
    const b = frame();
    expect(a).not.toEqual(b);
    pose(2, false, true);
    expect(frame()).toEqual(b);
    expect(pose(3, false, true).some(v => v.power > 0)).toBe(true);
    expect(frame()).toEqual(b);
  } finally { disposeTree(view.stand); }
});
