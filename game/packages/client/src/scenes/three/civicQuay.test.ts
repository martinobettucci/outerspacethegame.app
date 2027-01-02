/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§16–18, 28–29, 32 | docs/ANIMATION.md §31 | docs/DAT.md §14.215 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.226 | docs/MANUAL_PLAN.md §10.204 | docs/AUDIO_PLAN.md §20 */
/** @verifies docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§16–18, 28–29, 32 | docs/ANIMATION.md §31 | docs/DAT.md §14.215 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.226 | docs/MANUAL_PLAN.md §10.204 | docs/AUDIO_PLAN.md §20 */
import { Box3, Mesh, MeshBasicMaterial } from 'three';
import { expect, it } from 'vitest';
import { landPlots } from '@atg/shared';
import { civicAt, civicLevel } from './architecture/civicWork';
import { BuildingDrive } from './architecture/buildingDrive';
import { civicPlant, civicWorld, date } from './civicCases';
import { instant } from './yardCases';
import { disposeTree } from './atelier';
import { siteActivity } from './siteActivity';
import { equipped, progressOf, readWorksite, siteSignature } from './worksite/site';
import { quayInspection } from './worksite/civicQuay';

const changes = [
  { status: 'constructing', level: 1, upgradeTo: null },
  { status: 'constructing', level: 1, upgradeTo: 2 },
  { status: 'constructing', level: 2, upgradeTo: 3 },
  { status: 'demolishing', level: 3, upgradeTo: null },
  { status: 'demolishing', level: 2, upgradeTo: null },
  { status: 'demolishing', level: 1, upgradeTo: null },
] as const;

it.each(changes)('separates the retained shore from the cell under works · $status L$level to $upgradeTo', change => {
  const b = { ...civicPlant('artificial_land', change.level), ...change, tileIndex: null,
    startedAt: date(0), completesAt: date(1000) };
  const n = landPlots(b), w = civicWorld(b);
  w.land = { ...w.land!, plots: n, powered: !!n, outAt: date(980) };
  const site = readWorksite(w,b,3600), motor = new BuildingDrive(.071);
  const parcel = siteActivity(b,w);
  expect(parcel.use).toBe('works');
  expect(parcel.load).toBe(1);
  expect(parcel.civic?.load).toBe(Number(!!n));
  expect(civicLevel(b)).toBe(Math.max(1,n));
  if (n) {
    const standing = readWorksite(w,{ ...b, level: n, status: 'active' },3600);
    expect(siteSignature(site)).toEqual(siteSignature(standing));
  }
  for (const ms of [125,500,875]) {
    const now = instant + ms, { stage } = progressOf(site,now);
    expect(equipped(site,now)).toBe(n > 0 || stage === 'semi');
    const view = quayInspection(b,stage,'temperate')!;
    try {
      const wheels = view.frame.children.filter(m => m.name === 'pump-wheel');
      expect(wheels).toHaveLength(n);
      expect(!!view.frame.userData.machines.crane).toBe(stage !== 'grounds');
      const fit = new Box3().setFromObject(view.root,true);
      expect(fit.min.y).toBeGreaterThanOrEqual(-1e-6);
      expect(Math.max(-fit.min.x,-fit.min.z,fit.max.x,fit.max.z)).toBeLessThan(.47);
      const step = (s: number, when: number) => {
        const f = motor.sample(s,1,false,b,undefined,undefined,civicAt(site.civic!,when));
        view.tick(s,undefined,false,f.activity,f);
        return wheels.map(o => o.rotation.z);
      };
      const t = ms/100;
      const before = step(t,now), after = step(t+.17,now);
      if (n) expect(after).not.toEqual(before);
      const off = step(t+.2,instant+980);
      expect(off).toEqual(after);
      view.root.traverse(o => {
        if (o instanceof Mesh && o.material instanceof MeshBasicMaterial) expect(o.material.color.getHex()).toBe(0);
      });
    } finally { disposeTree(view.root); }
  }
});
