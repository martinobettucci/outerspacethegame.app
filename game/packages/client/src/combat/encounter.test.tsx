/** @verifies docs/BACKLOG.md#O4-11 | docs/COMBAT.md §22 | docs/ANIMATION.md §10 | docs/ASSET_PIPELINE.md §10.5 | docs/DESIGN_SYSTEM_APP.md §14.71 | docs/DAT.md §14.50 | docs/MANUAL_PLAN.md §10.50 */
/** @verifies docs/BACKLOG.md#O6-34 | docs/DESIGN_GUIDE.md §1 | docs/OVERHAUL.md §O6.34 | docs/DESIGN_SYSTEM_APP.md §14.56 | docs/MANUAL_PLAN.md §10.34 | docs/DAT.md §2.7 */
/** @verifies docs/BACKLOG.md#O4 | docs/COMBAT.md §2/§3/§4/§7/§8 | docs/OVERHAUL.md §O1 | docs/DESIGN_SYSTEM.md §6/§9 | docs/DESIGN_SYSTEM_APP.md §5/§6/§14 | docs/MANUAL_PLAN.md §6 */
/** @verifies docs/BACKLOG.md#O4 | docs/COMBAT.md §2/§3/§4/§8 | docs/DESIGN_SYSTEM_APP.md §5/§14 | docs/MANUAL_PLAN.md §6 */
import * as T from 'three';
/** @verifies docs/BACKLOG.md#O1 | docs/AUDIO_PLAN.md §8–10 | docs/DESIGN_SYSTEM_APP.md §14.19–14.20 | docs/ASSET_PIPELINE.md §10.7–10.8 | docs/DAT.md §14.3–14.4 | docs/MANUAL_PLAN.md §10 | docs/OVERHAUL.md §O6.11–O6.12 */
import type {ReactNode} from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { AudioProvider } from '../audio/useAudio';
import { it, describe, expect } from 'vitest';
import {
  combatStats,
  type CombatReport,
  type CombatShip,
  type GroundVehicle,
  type ShipContact,
} from '@atg/shared';
import { disposeTree } from '../scenes/three/atelier';
import { PlanCamera } from '../scenes/three/orbit';
import { copy, format } from './copy';
import {
  IMPACT_AT,
  BURST_END,
  appearanceKey,
  exchangeFrame,
  inspectUnit,
  liveEncounter,orbitalEncounter,
  replayEncounter,
} from './encounter';
import { assembleActor } from './encounterActors';
import { batteryPath } from './encounterFire';
import { EncounterStage } from './EncounterStage';
import { ReportDetail } from './CombatReports';

const ship: CombatShip = {
  id: 'home',
  name: 'Farside',
  size: 'm',
  category: 'combat',
  status: 'idle',
  crew: 3,
  fuel: 40,
  x: 0,
  y: 0,
  protected: false,
  bodyId: null,
  engineType: 'hot',
  accessories: ['trim_vanes'],
  upgrades: { weapon: 2 },
  hp: 180,
  maxHp: 180,
  containers: 0,
  used: 0,
  freight: [],
  installing: null,
  anchored: false,
  occupied: false,
  posture: 'respond',
  retaliate: true,
  priority: 'focus',
  evade: true,
  stats: combatStats({
    category: 'combat',
    size: 'm',
    fuel: 40,
    crew: 3,
    anchored: false,
    externalObs: false,
    upgrades: { weapon: 2 },
  }),
};
const visitor: ShipContact = {
  id: 'foreign',
  name: 'Dawn',
  ownerName: 'Guest',
  size: 's',
  category: 'combat',
  status: 'idle',
  x: 1,
  y: 0,
  protected: false,
  tier: 0,
};
const report: CombatReport = {
  id: '34',
  eventAt: 1200,
  kind: 'lost',
  title: 'Destroyed · Dawn',
  detail: 'A recorded exchange',
  incident: 'test',
  round: 2,
  hits: [
    {
      source: 'Farside',
      target: 'Dawn',
      damage: 39,
      replay: {
        from: { kind: 'ship', ownId: 'home', category: 'combat', size: 'm' },
        to: { kind: 'ship', category: 'combat', size: 's' },
        sourceLost: false,
        targetLost: true,
        returnDamage: 12,
      },
    },
  ],
};
const battery: GroundVehicle = {
  id: 'turret-2',
  name: 'Guard',
  key: 'turret_light',
  level: 2,
  size: 's',
  status: 'installed',
  powered: true,
  own: true,
  warehouse: false,
  posture: 'respond',
  priority: 'focus',
  transitionAt: null,
  serviceAt: null,
  hp: 210,
};

const render = (element: ReactNode) => renderToStaticMarkup(<AudioProvider>{element}</AudioProvider>);

describe('Encounter imagery and report disclosure', () => {
  it('omits uncertain loadouts and does not infer a nearby visitor from only a name', () => {
    const scene = liveEncounter(ship, visitor, report);
    expect(scene.distance).toBe(1);
    expect(scene.flash).toEqual({
      stamp: '34/0',
      round: 2,
      damage: 39,
      counter: 12,
      leftLost: false,
      rightLost: true,
    });
    expect(scene.left.figure).toMatchObject({ model: { engineType: 'hot', upgrades: { weapon: 2 } } });
    expect(appearanceKey(scene)).toBe(appearanceKey(liveEncounter({ ...ship, x: 1 }, visitor)));
    expect(JSON.stringify(scene.right)).not.toMatch(/upgrades|engineType|accessories|foreign|Guest/);
    const screened = liveEncounter(ship, {
      ...visitor,
      tier: 3,
      manifest: {
        cargo: { ore: 40 },
        items: [],
        units: [],
        accessories: ['ballast_shielding'],
        upgrades: { armor: 2 },
        hp: 41,
        maxHp: 78,
        harvesting: false,
        engineType: 'cold',
      },
    });
    expect(appearanceKey(screened)).not.toBe(appearanceKey(scene));
    expect(JSON.stringify(screened.right)).toContain('ballast_shielding');
    expect(JSON.stringify(screened.right)).not.toMatch(/ore|cargo|hp|harvesting/);
    expect(
      liveEncounter(ship, visitor, report, [visitor, { ...visitor, id: 'same-name' }]).flash,
    ).toBeUndefined();
    expect(liveEncounter({ ...ship, id: 'other' }, visitor, report).flash).toBeUndefined();
    expect(liveEncounter(ship, { ...visitor, size: 'l' }, report).flash).toBeUndefined();
  });

  it('orients return damage relative to the selected ship or mounted weapon', () => {
    const ground: CombatReport = {
      ...report,
      hits: [
        {
          source: 'Dawn',
          target: 'Guard',
          damage: 10,
          replay: {
            from: { kind: 'ship', category: 'combat', size: 's' },
            to: { kind: 'unit', key: 'turret_light', level: 2, ownId: 'turret-2' },
            sourceLost: true,
            targetLost: false,
            returnDamage: 56,
          },
        },
      ],
    };
    const scene = inspectUnit('turret_light', 2, battery, ground);
    expect(scene.flash).toMatchObject({ damage: 56, counter: 10, leftLost: false, rightLost: true });
    expect(scene.right?.name).toBe('Dawn');
    expect(inspectUnit('turret_light', 2, battery, report).flash).toBeUndefined();
    expect(inspectUnit('cannon', 1).left.figure).toMatchObject({ status: 'preview', powered: false });
    expect(replayEncounter(ground, 0)?.flash).toMatchObject({
      damage: 10,
      counter: 56,
      leftLost: true,
      rightLost: false,
    });
    expect(replayEncounter(ground, -1)).toBeNull();
    expect(
      replayEncounter({ ...ground, hits: [{ source: 'Old', target: 'Signal', damage: 10 }] }, 0),
    ).toBeNull();
  });

  it('keeps coarse silhouettes, hit labels and actual damage visible to keyboard users', () => {
    const html = render(<EncounterStage shot={replayEncounter(report, 0)!} />);
    for (const phrase of [
      copy.camera,
      copy.cameraKeys,
      copy.reconstructed,
      copy.pause,
      copy.expand,
      copy.replay,
      copy.lost,
      format.damage(39),
      format.damage(12),
      'tabindex="0"',
    ])
      expect(html).toContain(phrase);
    const detail = render(<ReportDetail report={report} entries={[report]} choose={() => undefined} />);
    expect(detail).toContain(format.shot(0, 'Farside', 'Dawn'));
    const legacy = { ...report, hits: [{ source: 'Legacy', target: 'Hull', damage: 4 }] };
    const old = render(<ReportDetail report={legacy} entries={[legacy]} choose={() => undefined} />);
    expect(old).toContain('Legacy');
    expect(old).not.toContain('canvas');
  });

  it('builds actual multipart meshes and finite projectile coordinates without a browser', () => {
    const scene = liveEncounter(ship, visitor, report);
    const left = assembleActor(scene.left, -1, true);
    const right = assembleActor(scene.right!, 1, true);
    const ground = assembleActor(inspectUnit('turret_light', 2, battery).left, -1, false);
    const stages = [left, right, ground];
    const shot = batteryPath(left.muzzle, right.bow, 0x88ccee, 9);
    try {
      const rig = new PlanCamera({ yaw: 47, tilt: 26 });
      rig.resize(520, 305, 59);
      const project = (vec: T.Vector3) => rig.project(vec.x, vec.z, vec.y);
      expect(project(left.bow).x).toBeLessThan(project(right.bow).x);
      for (const member of stages) {
        member.pose(0.31, 0.1, 0.3, false, false);
        const box = new T.Box3().setFromObject(member.stand);
        expect(box.isEmpty()).toBe(false);
        expect(
          [
            ...member.bow.toArray(),
            ...member.muzzle.toArray(),
            ...box.min.toArray(),
            ...box.max.toArray(),
          ].every(Number.isFinite),
        ).toBe(true);
        expect(member.stand.children.length).toBeGreaterThan(2);
      }
      const flight = exchangeFrame(0.45);
      expect(flight.flight).toBe(true);
      shot.update(flight, false, false);
      expect(shot.root.visible).toBe(false);
      for (const time of [0.21, 0.45, IMPACT_AT, IMPACT_AT + 0.15, IMPACT_AT + 0.8]) {
        shot.update(exchangeFrame(time), true, true);
        expect(shot.root.visible).toBe(true);
        shot.root.updateMatrixWorld(true);
        shot.root.traverse((part) => expect(part.matrixWorld.elements.every(Number.isFinite)).toBe(true));
      }
      const cloud = shot.root.getObjectByName('Plasma envelope') as T.Mesh<
        T.PlaneGeometry,
        T.ShaderMaterial
      >;
      expect(cloud.material.depthTest).toBe(true);
      expect(cloud.material.depthWrite).toBe(false);
      for (const dt of [-0.001, 0, 0.4, 1.14, 1.16, 0.22]) {
        shot.update(exchangeFrame(IMPACT_AT + dt), true, false);
        expect(cloud.visible).toBe(dt >= 0 && dt < 1.15);
        expect(cloud.material.uniforms.t!.value).toBeCloseTo(dt);
      }
      const ordinary = cloud.material.uniforms.span!.value;
      shot.update(exchangeFrame(IMPACT_AT + 0.22), true, true);
      expect(cloud.material.uniforms.span!.value).toBeGreaterThan(ordinary);
      expect(exchangeFrame(IMPACT_AT).blast).toBe(1);
      expect(exchangeFrame(IMPACT_AT + 0.5).blast).toBe(0);
      shot.update(exchangeFrame(BURST_END), true, true);
      expect(shot.root.visible).toBe(false);
      right.pose(1, 0, 0, true, false);
      expect(right.stand.children.every((part) => !part.visible)).toBe(true);
    } finally {
      for (const member of stages) disposeTree(member.stand);
      disposeTree(shot.root);
    }
  });

  it('keeps real-time planning independent from the display and replay clocks', () => {
    expect(format.orderTime(1 / 6, 60)).toBe('10 min in game · 10 s real time');
    expect(format.lineTime(36_000, 100)).toBe('1 h in game · 36 s real time');
    expect(format.physical(2, 60)).toContain('2 min');
    expect(format.pulse(60)).toContain('1 s');
    expect(format.pulse(600)).toContain('100 ms');
    expect(format.pulse(600)).toContain('1 min in game');
    expect(format.physical(2, 60) + format.pulse(600)).not.toMatch(/×|speed/i);
  });
});

it('refuses to stage the previous ship, its hit or a different planet when the hovered site changes',()=>{
 const world={id:'w',name:'Ornev',ownerName:'Host',x:10,y:2,appearance:{climate:'cold',size:'m' as const,artificial:false},raidLock:null,occupyLock:null}
 const local={...ship,bodyId:'w',status:'hovering' as const}
 const view=orbitalEncounter(local,world)
 expect(view.right?.name).toBe('Ornev')
 expect(view.right?.figure.kind).toBe('planet')
 expect(view.flash).toBeUndefined()
 expect(orbitalEncounter({...local,status:'idle'},world).right).toBeUndefined()
 expect(orbitalEncounter({...local,bodyId:'another'},world).right).toBeUndefined()
 expect(orbitalEncounter(local).right).toBeUndefined()
 expect(appearanceKey(view)).not.toBe(appearanceKey(liveEncounter(local,visitor,report)))
})
