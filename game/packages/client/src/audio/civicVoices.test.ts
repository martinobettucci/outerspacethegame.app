/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§16–18, 28–29, 32 | docs/ANIMATION.md §31 | docs/DAT.md §14.215 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.226 | docs/MANUAL_PLAN.md §10.204 | docs/AUDIO_PLAN.md §20 */
/** @verifies docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§16–18, 28–29, 32 | docs/ANIMATION.md §31 | docs/DAT.md §14.215 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.226 | docs/MANUAL_PLAN.md §10.204 | docs/AUDIO_PLAN.md §20 */
import { AMBIENCE_MAX_VOICES, PART_LOOPS, type PartSound } from '@atg/shared';
import { Box3, Vector3 } from 'three';
import { expect, it } from 'vitest';
import type { PlanetBuilding, PlanetDetail } from '../api';
import { BuildingDrive, type DriveFrame } from '../scenes/three/architecture/buildingDrive';
import { civicAt, civicWork } from '../scenes/three/architecture/civicWork';
import { machineMotion, machineSweeps } from '../scenes/three/architecture/motionPlan';
import { disposeTree } from '../scenes/three/atelier';
import { assembly, civicCases, civicPlant, civicWorld, date } from '../scenes/three/civicCases';
import { partsOf } from '../scenes/three/jointSkin';
import { machine, placed } from '../scenes/three/productionCases';
import { quayDeck } from '../scenes/three/quayDeck';
import { instant } from '../scenes/three/yardCases';
import { monitorMix } from '../scenes/three/worksite/microphone';
import { readWorksite } from '../scenes/three/worksite/site';
import { WorkLens } from '../scenes/three/worksite/workLens';
import { aimMix } from './aimMix';
import { localIndustry, siteVoices } from './locations';

const silent: [RegExp, string][] = [
  [/^civicDesk\/worker$/, 'The operator stands beside the controls.'],
  [/^(pennant|standard)\//, 'The breeze moves the cloth without a drive.'],
  [/^(airField|plasma|airReturn\/level)$/, 'Light has no separate motor.'],
  [/^(hullFrame|hullCores\/\d+|reactorPod)$/, 'Fitted pieces rest on the stocks.'],
  [/^pile\w+\/rods$/, 'The yoke carries the pair of rods.'],
  [/^flow-pump\w+$/, 'The water moves with the pump wheel.'],
  [/^cellBank\/needle$/, 'The pointer follows pressure.'],
];
const voices: [RegExp, PartSound][] = [
  [/^(hailHorns\/.+|relayArch\/head|beacon\/.+|roundel|feeGear\/wheel|watch\/.+|sealRack\/dies)$/, 'wheel'],
  [/^(linkRack\/shutter.+|consulate\/.+)$/, 'shutter'],
  [/^(hailBank\/test|feeRule\/reader|charterReader\/scan|seamTrack\/head)$/, 'sampler'],
  [/^feeDrum\/shaft$/, 'rolling'],
  [/^(roofFan|exchanger|duct|airInlet)\//, 'fan'],
  [/^(charterFiles\/lift|hullBridge\/trolley)$/, 'cable'],
  [/^(swirlHead\/vanes|compressor\/\d+)$/, 'compressor'],
  [/^(airCrown\/nozzle|moduleGauge\/slide|spotter\/\d+|pile\w+\/yoke)$/, 'slide'],
  [/^shell$/, 'orbital'],
  [/^(quayWheel\/\d+|pump\w+\/wheel)$/, 'pump'],
];
const centre = { x: 0, y: 0, selected: true };

it.each(civicCases)('ties the recordings of $key L$level to the moving bearings in both views', async ({key,level}) => {
  const b = civicPlant(key,level), w = civicWorld(b);
  const state = civicWork(b,w), plot = placed(b), actor = await machine(b);
  const deck = key === 'artificial_land' ? quayDeck({ plots: level, works: null, climate: 'temperate',
    link: { x: .24, z0: -.92, z1: -.55 } }) : undefined;
  try {
    for (const [model,inspect] of [[plot,false],[actor.group.children[0]!,true]] as const) {
      const expected = new Map<string,string>([[b.id,key]]), heard = new Map<string,string>();
      for (const name of machineSweeps(model)!.keys()) {
        const recording = voices.filter(([rule]) => rule.test(name));
        const quiet = silent.filter(([rule]) => rule.test(name));
        expect(recording.length + quiet.length, name).toBe(1);
        if (!recording[0]) continue;
        expect(PART_LOOPS).toContain(recording[0][1]);
        expected.set(b.id + '.' + name, recording[0][1]);
      }
      const drive = new BuildingDrive(.133), run = machineMotion(model)!, pieces = partsOf(model);
      for (let k=0; k<=160; k++) {
        const time = k/10;
        const frame = drive.sample(time,state.load,false,b,undefined,undefined,state);
        const anchors: Vector3[] = [];
        const { sources, contacts } = siteVoices(b,true,state.load,false,centre,centre,instant,1,frame,{
          inspect, selected: true, detail: 1, aim: centre,
          project(x,y,z) { anchors.push(new Vector3(x,y,z)); return { x: x/3, y: y-.4 }; },
        },state);
        if (sources.length > AMBIENCE_MAX_VOICES || new Set(sources.map(s => s.id)).size !== sources.length ||
            sources.length !== anchors.length + 1 || contacts.length) throw Error('Unexpected voices ' + k);
        const mix = aimMix(sources,2,new Set(),AMBIENCE_MAX_VOICES,inspect ? 'inspect' : 'near');
        for (const s of sources) if (mix.some(v => v.id === s.id && v.gain > 0)) heard.set(s.id,s.clip);
        if (k % 7 !== 0) continue;
        run(frame,.7,false);
        for (const [i,point] of anchors.entries()) {
          const id = sources[i+1]!.id.slice(b.id.length+1), box = new Box3(), v = new Vector3();
          if (!inspect && deck) {
            // The colony uses the full deck, the rear pad a scale model.
            const wheel = deck.group.children.filter(o => o.name === 'pump-wheel')[Number(id.split('/')[1])]!;
            box.setFromObject(wheel, true);
          } else for (const p of pieces) if (p.name === id) {
            const a = p.geometry.getAttribute('position');
            for (let j=p.first; j<p.first+p.count; j++) box.expandByPoint(v.fromBufferAttribute(a,j));
          }
          if (box.distanceToPoint(point) > .00001) throw Error(id + ' off the moving tool at ' + time);
        }
      }
      expect(heard, inspect ? 'floor' : 'plot').toEqual(expected);
    }
  } finally { disposeTree(plot); actor.dispose(); if (deck) disposeTree(deck.group); }
});

function ears(b: PlanetBuilding, w: PlanetDetail, ms: number, motor?: DriveFrame | number) {
  const lens = new WorkLens(.92,.8);
  lens.select('machine');
  lens.resize(900,600);
  const pins = Array.from({ length: w.tiles+5 }, () => ({ x: 450, y: 300, top: 100 }));
  const site = readWorksite(w,b,1);
  return [monitorMix(site, lens, ms, motor).points,
    localIndustry({ ...w, buildings: [b] }, pins, 900,600,b.id,ms,1, () => motor,
      { zoom: 4, project: () => pins[0] }).sources].map(set => set.filter(p => p.power > 0));
}

it.each(civicCases)('cuts $key L$level on a stale or held picture', ({key, level}) => {
  const b = { ...civicPlant(key,level), tileIndex: key === 'artificial_land' ? null : 0 };
  const w = civicWorld(b);
  if (key === 'artificial_land') {
    w.population = 0;
    w.land!.outAt = date(100);
  }
  const state = civicWork(b, w), motor = new BuildingDrive(.11);
  motor.still = true;
  const frame = motor.sample(0,state.load,true,b,undefined,undefined,state);
  for (const old of [frame, 1, undefined]) {
    const active = ears(b,w,instant,old);
    expect(active.every(set => set[0]?.clip === key)).toBe(true);
    const empty = { ...b, workforce: 0 };
    const off = w.land ? { ...w, land: { ...w.land, powered: false } } : w;
    expect(ears(empty, off, instant, old)).toEqual([[],[]]);
    if (state.next) {
      const due = civicAt(state,state.next).next ?? state.next;
      expect(ears(b,w,due-1,old).every(set => set.length > 0)).toBe(true);
      expect(ears(b,w,due,old)).toEqual([[],[]]);
    }
    expect(frame.activity).toBe(1);
  }
});

it('keeps only the pumps on the retained plots during works and separates the builder', () => {
  const b = { ...civicPlant('artificial_land'), tileIndex: null, status: 'demolishing' as const };
  const w = civicWorld(b);
  const site = { ...b, works: assembly(b) };
  const drive = new BuildingDrive(.21).sample(0,1,false,b,undefined,undefined,civicWork(b,w));
  for (const side of ears(site,w,instant,drive)) {
    expect(side.filter(p => p.clip === 'pump')).toHaveLength(2);
    expect(side.filter(p => p.clip === 'building')).toHaveLength(1);
  }
  for (const side of ears({ ...site, works: { ...site.works, state: 'suspended' } },w,instant,drive))
    expect(side.filter(p => p.clip === 'building')).toHaveLength(0);
});

it('hears the slide only in motion and in view', () => {
  const b = civicPlant('faction_hq'), w = civicWorld(b), state = civicWork(b,w);
  const listen = (seconds: number, x: number) => {
    const motor = { phase: 0, seconds, activity: 1, pressure: 1, engaged: 1, civic: state };
    const mix = siteVoices(b,true,1,false,centre,centre,instant,1,motor,{
      inspect: true, selected: true, detail: 1, aim: centre, project: () => ({x, y: 0}),
    },state);
    return aimMix(mix.sources,4,new Set(),AMBIENCE_MAX_VOICES,'inspect').some(v => v.id.endsWith('/scan'));
  };
  expect(listen(3,0)).toBe(true);
  expect(listen(3,1.1)).toBe(false);
  for (const t of [0,6,12]) expect(listen(t,0)).toBe(false);
});
