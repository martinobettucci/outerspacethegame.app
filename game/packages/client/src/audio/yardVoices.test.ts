/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§24–27 | docs/ANIMATION.md §30 | docs/DAT.md §14.210 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.221 | docs/MANUAL_PLAN.md §10.199 | docs/AUDIO_PLAN.md §18 */
/** @verifies docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§24–27 | docs/ANIMATION.md §30 | docs/DAT.md §14.210 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.221 | docs/MANUAL_PLAN.md §10.199 | docs/AUDIO_PLAN.md §18 */
import { AMBIENCE_MAX_VOICES, PART_LOOPS, type HullSize, type PartSound } from '@atg/shared';
import { Box3, Vector3 } from 'three';
import { expect, it } from 'vitest';
import type { PlanetBuilding } from '../api';
import { BuildingDrive, type DriveFrame } from '../scenes/three/architecture/buildingDrive';
import { machineMotion, machineSweeps } from '../scenes/three/architecture/motionPlan';
import { yardKeys, yardOrders } from '../scenes/three/architecture/yardOrders';
import { disposeTree } from '../scenes/three/atelier';
import { partsOf } from '../scenes/three/jointSkin';
import { loaded, productionOrders, yardCases, yardPlant, yardWorld } from '../scenes/three/yardCases';
import { plotOf, sectionOf } from '../scenes/three/yardModels';
import { aimMix } from './aimMix';
import { localIndustry, siteVoices } from './locations';
import { monitorMix } from '../scenes/three/worksite/microphone';
import { readWorksite } from '../scenes/three/worksite/site';
import { WorkLens } from '../scenes/three/worksite/workLens';

const silent: [RegExp, string][] = [
  [/^yardDesk\/worker$/, 'The operator stands at the console.'],
  [/^bearing-/, 'The rollers travel with the audible rim.'],
  [/^vent\/.+\/0.265$/, 'The two slats of each vent share a linkage.'],
];
const voices: [RegExp, PartSound][] = [
  [/^(bridge|portHoist|starboardHoist|sectorHead\/ram|heightTest|proofFrame\/yoke)$/, 'slide'],
  [/^(keelReader\/slide|highBridge\/head|upperGauge|crownFeed|boreGauge\/reader|caliper|inspection\/slide|pitProbe\/slide)$/, 'sampler'],
  [/^sectorFeed\/lift$/, 'cable'],
  [/^(feed[AB]|plateStand\/(lower|upper))$/, 'rolling'],
  [/^vent\/.+\/0.2$/, 'vent'],
  [/^(cooling\/.*|extractor|fumeWheel\/fan)$/, 'fan'],
  [/^(former|arcRoll\/wheel|rimTracker|rimSight\/scope|trueLamp\/head|align|aimReader\/turret|sighting|radar)$/, 'wheel'],
  [/^(callerBench|fittingBench|armourTest)\/spindle$/, 'wheel'],
];
const centre = { x: 0, y: 0, selected: true };

function listen(b: PlanetBuilding, frame: DriveFrame, inspect: boolean, staffed = true, duty = frame.activity) {
  const anchors: Vector3[] = [];
  const { sources, contacts } = siteVoices(b,staffed,duty,false,centre,centre,0,1,frame,{
    inspect, selected: true, detail: 1, aim: centre,
    project(x,y,z) { anchors.push(new Vector3(x,y,z)); return { x, y: y-.4 }; },
  });
  return { sources: sources.filter(s => s.power > 0), contacts, anchors };
}

function fixture(b: PlanetBuilding, size?: HullSize) {
  const orders = loaded(b);
  if (size) orders[0] = productionOrders(b).find(o => o.subject?.size === size)!;
  return yardWorld(b,orders);
}

const cases = yardCases.flatMap(f => (f.key !== 'shipyard' ? [undefined] : f.level === 3 ? ['s','m','l'] : ['s','m'])
  .map(size => ({ ...f, size: size as HullSize | undefined })));
it.each(cases)('locates every bearing or its reason for silence on $key $recipe L$level $size', async ({key,level,recipe,size}) => {
  const b = yardPlant(key,level,recipe), world = fixture(b,size);
  const reading = yardOrders(b,world), plot = plotOf(b,world), actor = await sectionOf(b,world);
  try {
    for (const [model,inspect] of [[plot,false],[actor.group.children[0]!,true]] as const) {
      const expected = new Map<string,string>([[b.id,key]]), heard = new Map<string,string>();
      for (const name of machineSweeps(model)!.keys()) {
        const recording = voices.filter(([rule]) => rule.test(name));
        const quiet = silent.filter(([rule]) => rule.test(name));
        expect(recording.length + quiet.length, name).toBe(1);
        if (!recording[0]) continue;
        if (/^feed[AB]|^plateStand\//.test(name) && size !== 'm') continue;
        if (/^upperGauge|^highBridge\//.test(name) && size !== 'l') continue;
        expect(PART_LOOPS).toContain(recording[0][1]);
        expected.set(b.id + '.' + name, recording[0][1]);
      }
      const drive = new BuildingDrive(.133), run = machineMotion(model)!, pieces = partsOf(model);
      // A small hull has already carried the bridge forward. The large
      // gauge and the medium rolls still start on their own bearings.
      if (size === 'l' || size === 'm') {
        const first = yardOrders(b,fixture(b,'s'));
        drive.sample(0,first.load,false,b,undefined,first);
        drive.sample(1,first.load,false,b,undefined,first);
      }
      for (let k = 0; k < 24*10; k++) {
        const frame = drive.sample(1+k/10,reading.load,false,b,undefined,reading);
        const { sources, contacts, anchors } = listen(b,frame,inspect);
        if (sources.length > AMBIENCE_MAX_VOICES || new Set(sources.map(s => s.id)).size !== sources.length ||
            sources.length !== anchors.length + 1 || contacts.length) throw Error('Unexpected voices ' + k);
        const mix = aimMix(sources,2,new Set(),AMBIENCE_MAX_VOICES,inspect ? 'inspect' : 'near');
        for (const s of sources) if (mix.some(v => v.id === s.id && v.gain > 0)) heard.set(s.id,s.clip);
        if (k % 9 !== 0) continue;
        run(frame,0,false);
        for (const [i,point] of anchors.entries()) {
          const id = sources[i+1]!.id.slice(b.id.length+1), box = new Box3(), v = new Vector3();
          for (const p of pieces) if (p.name === id) {
            const a = p.geometry.getAttribute('position');
            for (let j = p.first; j < p.first+p.count; j++) box.expandByPoint(v.fromBufferAttribute(a,j));
          }
          if (box.distanceToPoint(point) > .00001) throw Error(id + ' off the moving tool at ' + k);
        }
      }
      expect(heard, inspect ? 'floor' : 'plot').toEqual(expected);
    }
  } finally { disposeTree(plot); actor.dispose(); }
});

it.each(yardKeys)('cuts both perspectives of %s with no crew or no order, even with a stale frame', key => {
  const b = yardPlant(key), reading = yardOrders(b,yardWorld(b));
  const live = new BuildingDrive(0).sample(0,reading.load,false,b,undefined,reading);
  for (const inspect of [true,false]) {
    expect(listen(b,live,inspect,false).sources).toEqual([]);
    expect(listen(b,live,inspect,true,0).sources).toEqual([]);
    const idle = yardOrders(b,yardWorld(b,[]));
    const stopped = new BuildingDrive(0).sample(0,idle.load,false,b,undefined,idle);
    expect(listen(b,stopped,inspect).sources).toEqual([]);
  }
});

it('hears the bench at its own rate and no rail noise at the end of each run', () => {
  const b = yardPlant('shipyard'), reading = yardOrders(b,yardWorld(b));
  reading.bench!.speed = .37;
  const drive = new BuildingDrive(0);
  for (let t = 0; t <= 12; t++) {
    const frame = drive.sample(t,reading.load,false,b,undefined,reading);
    const { sources } = listen(b,frame,true);
    expect(sources.find(s => s.id.endsWith('/spindle'))?.motor).toBe(.37);
    expect(sources.some(s => s.id.endsWith('/slide'))).toBe(t % 6 !== 0);
  }
  reading.main!.speed = 0;
  reading.load = .37;
  const frame = drive.sample(13,reading.load,false,b,undefined,reading);
  for (const inspect of [true,false])
    expect(listen(b,frame,inspect).sources.map(s => s.id)).toEqual([b.id,b.id+'.fittingBench/spindle']);
});

it('the two listeners cut each drive at its own deadline before the next paint', () => {
  const b = { ...yardPlant('shipyard'), tileIndex: 0 }, jobs = loaded(b);
  const world = yardWorld(b, jobs), at = world.serverNowMs;
  jobs.forEach((job,i) => { job.stop = { at: new Date(at + (i+1)*100).toISOString(), goods: ['steel_l'] }; });
  const site = readWorksite(world,b,1), reading = yardOrders(b,world);
  const frame = new BuildingDrive(.15).sample(0, reading.load, false, b, undefined, reading);
  const lens = new WorkLens(.92,.8);
  lens.select('machine');
  lens.resize(900,600);
  const pins = [{ x: 450, y: 300, top: 100 }];
  const active = (points: { id: string; power: number }[]) => points.filter(p => p.power > 0).map(p => p.id);
  for (const motor of [frame, undefined]) {
    const hear = (ms: number) => [
      active(monitorMix(site, lens, ms, motor).points),
      active(localIndustry(world, pins, 900,600,b.id,ms,1, () => motor,
        { zoom: 4, project: () => pins[0] }).sources),
    ];
    for (const ids of hear(at+99)) expect(ids.length).toBeGreaterThan(motor ? 2 : 0);
    for (const ids of hear(at+100))
      expect(ids).toEqual(motor ? [b.id,b.id+'.fittingBench/spindle'] : [b.id]);
    expect(hear(at+200)).toEqual([[],[]]);
    expect(frame.yard!.mainOn).toBeGreaterThan(0);
  }
});
