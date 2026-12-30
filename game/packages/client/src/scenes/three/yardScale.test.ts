/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§24–27 | docs/ANIMATION.md §30 | docs/DAT.md §14.210 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.221 | docs/MANUAL_PLAN.md §10.199 | docs/AUDIO_PLAN.md §18 */
/** @verifies docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§24–27 | docs/ANIMATION.md §30 | docs/DAT.md §14.210 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.221 | docs/MANUAL_PLAN.md §10.199 | docs/AUDIO_PLAN.md §18 */
import { CRYSTAL_RESOURCES, HULLS, UNITS } from '@atg/shared';
import { Box3, Vector3, type Object3D } from 'three';
import { expect, it } from 'vitest';
import { yardKeys, yardOrders } from './architecture/yardOrders';
import { slipMetres } from './architecture/yardTravel';
import { disposeTree } from './atelier';
import { partsOf } from './jointSkin';
import { HULL_METRES } from './sideview/sidePlan';
import { articles, productionOrders, ticket, yardCases, yardPlant, yardWorld } from './yardCases';
import { plotOf, sectionOf } from './yardModels';

function pieces(model: Object3D, suffix: string) {
  return partsOf(model).filter(p => p.name.endsWith(suffix)).map(p => {
    const pos = p.geometry.getAttribute('position').array;
    return new Box3().setFromArray(pos.subarray(3*p.first,3*(p.first+p.count)));
  });
}
const extent = (boxes: Box3[]) => boxes.reduce((all,p) => all.union(p),new Box3());
const size = (box: Box3) => box.getSize(new Vector3());
const close = (u: number,v: number) => Math.abs(u-v) < .000001;
const shape = (boxes: Box3[]) => boxes.map(b => [...b.min,...b.max].map(n => n.toFixed(5)).join('/')).sort().join(',');

it.each(yardCases)('puts both feet of the $key $recipe L$level operator on a real floor at scale', async ({key,level,recipe}) => {
  const b = yardPlant(key,level,recipe), actor = await sectionOf(b), floor = actor.group.children[0]!;
  try {
    actor.tick(0,1,false);
    const worker = extent(pieces(floor,'yardDesk/worker')), scale = key === 'shipyard' ? slipMetres : 15;
    expect(size(worker).y*scale).toBeCloseTo(1.74,5);
    const base = pieces(floor,key === 'shipyard' ? 'yardDesk' : 'yardDeck');
    const boots = pieces(floor,'yardDesk/worker').filter(p => close(p.min.y,worker.min.y));
    expect(boots.length).toBe(2);
    for (const boot of boots) expect(base.some(pad => close(pad.max.y,boot.min.y) &&
      pad.min.x <= boot.min.x && pad.max.x >= boot.max.x && pad.min.z <= boot.min.z && pad.max.z >= boot.max.z)).toBe(true);
    actor.tick(1,0,true);
    expect(size(extent(pieces(floor,'yardDesk/worker'))).length()).toBe(0);
  } finally { actor.dispose(); }
});

// Check the fittings independently on the two actual meshes. A shape
// change requires real vertices, irrespective of the name or paint.
it.each(yardKeys)('%s shows each family and grade on the ordered seat in both views', async key => {
  const b = yardPlant(key), shapes = [new Set<string>(),new Set<string>()];
  const main = productionOrders(b).filter(o => !o.subject?.shared);
  const benches = key === 'weapon_foundry' ? [] : articles(b);
  for (const job of [...main,...benches]) {
    const world = yardWorld(b,[job]), { fit } = yardOrders(b,world), plot = plotOf(b,world), actor = await sectionOf(b,world);
    try {
      for (const [i,view] of [plot,actor.group.children[0]!].entries()) {
        const blocks = pieces(view,fit.article ? '/article' : '/part');
        const count = shapes[i]!, lengths = size(extent(blocks));
        expect(blocks.length).toBeGreaterThan(1);
        const stamp = shape(blocks);
        expect(count.has(stamp),JSON.stringify(fit)).toBe(false);
        count.add(stamp);
        if (fit.article) {
          const metres = lengths.multiplyScalar(key === 'shipyard' ? slipMetres : 15);
          expect(metres.x).toBeGreaterThan(1.8);
          expect(metres.x).toBeLessThan(2.2);
          expect(metres.y).toBeLessThan(2.1);
        } else if (fit.part?.kind === 'hull') {
          const { category,size: grade } = fit.part, hull = HULLS[`${category}_${grade}`];
          expect(lengths.x*slipMetres).toBeCloseTo(HULL_METRES[grade],5);
          const mouths = blocks.filter(p => close(p.min.x*slipMetres,-.5*HULL_METRES[grade]));
          expect(mouths.length).toBe(hull.slots.engine);
          const r = HULL_METRES[grade]*.083/slipMetres;
          expect(blocks.filter(p => close(size(p).y,r*.22) && close(size(p).x,r*.94)).length).toBe(hull.slots.weapon);
        } else if (fit.part?.kind === 'unit') {
          const panels = blocks.filter(p => close(size(p).x,.034) && close(size(p).y,.075));
          expect(panels).toHaveLength(2*fit.part.level);
          expect(lengths.x*15).toBeGreaterThan(5);
          expect(lengths.x*15).toBeLessThan(8);
        }
      }
    } finally { actor.dispose(); disposeTree(plot); }
  }
  for (const group of shapes) {
    expect(group.size).toBe(main.length+benches.length);
    if (key === 'shipyard') expect(main).toHaveLength(Object.keys(HULLS).length);
    if (key === 'military_district') expect(main).toHaveLength(Object.values(UNITS).reduce((sum,u) => sum+u.levels,0));
  }
});

it('takes the crystal on a sector from this order and leaves the unpriced seats neutral', async () => {
  const b = yardPlant('stargate_yard'), seen = [new Set<string>(),new Set<string>()];
  for (const crystal of [...CRYSTAL_RESOURCES,undefined]) {
    const job = ticket(b,'gate','gate');
    if (crystal) job.price[crystal] = 100;
    const world = yardWorld(b,[job]), plot = plotOf(b,world), actor = await sectionOf(b,world);
    try {
      for (const [i,view] of [plot,actor.group.children[0]!].entries()) {
        const colours = partsOf(view).filter(p => p.name.endsWith('/part')).flatMap(p =>
          Array.from(p.geometry.getAttribute('color').array.subarray(3*p.first,3*p.first+3)));
        seen[i]!.add(colours.join('/'));
      }
    } finally { disposeTree(plot); actor.dispose(); }
  }
  for (const palette of seen) expect(palette.size).toBe(CRYSTAL_RESOURCES.length+1);
});
