/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§16–18, 28–29, 32 | docs/ANIMATION.md §31 | docs/DAT.md §14.215 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.226 | docs/MANUAL_PLAN.md §10.204 | docs/AUDIO_PLAN.md §20 */
import type { PartSound } from '@atg/shared';
import type { PlanetBuilding } from '../api';
import { cycle, jackTracks, pileIds, pileX, pumpIds, sweep } from '../scenes/three/architecture/civicMotion';
import { civicLevel } from '../scenes/three/architecture/civicWork';
import { stroke, type Track } from '../scenes/three/architecture/stroke';
import type { XYZ } from '../scenes/three/atelier';
import { PUMP } from '../scenes/three/quayDeck';
import type { Microphone } from './factoryVoices';

type Pickup = Pick<Microphone, 'run' | 'loop'> & { travel(track: Track, time: number): number };
const diagonal = (x: number, y: number, z: number, start = 0): XYZ =>
  [start + (x+z)*Math.SQRT1_2, y, start + (z-x)*Math.SQRT1_2];

/** Use the phase of the visible shaft. A slider's speed is the sine
 * of the phase of its cosine stroke, zero at both reversals. */
export function civicVoices(b: PlanetBuilding, t: number, inside: boolean, { run, loop, travel }: Pickup) {
  const level = civicLevel(b), sides = [-1, 1];
  function guide(id: string, clip: PartSound, start: XYZ, path: XYZ, period: number, share: number, phase = 0) {
    const k = sweep(t, period, phase);
    loop(clip, [start[0]+k*path[0], start[1]+k*path[1], start[2]+k*path[2]],
      Math.abs(Math.sin(cycle(t, period, phase))), share, id);
  }
  switch (b.key) {
    case 'diplomatic_district':
      if (inside) {
        for (const s of sides) {
          loop('wheel', [s*.222,.265,-.024], Math.abs(Math.cos(cycle(t,6))), .24, 'hailHorns/' + s);
          if (level >= 2) guide('linkRack/shutter' + s, 'shutter', [s*.066,.46,-.251], [s*.145,0,0], 4, .18, s*.13);
        }
        guide('hailBank/test', 'sampler', [-.356,.232,.294], [.369,0,0], 10, .42);
        if (level >= 3) run('wheel', [0,.801,-.314], 1, .23, 'relayArch/head');
      } else for (const s of sides) {
        if (level >= 2) guide('consulate/' + s, 'shutter', diagonal(s*.45,.116,.358,-.26), [0,.012,0], 4, .35, s*.25);
        if (level >= 3) run('wheel', diagonal(s*.35,.68,.15,-.26), 1, .26, 'beacon/' + s);
      }
      break;
    case 'casino':
      if (inside) {
        run('rolling', [-.108,.317,-.047], 1, .48, 'feeDrum/shaft');
        if (level >= 2) run('wheel', [.311,.384,.076], 1, .28, 'feeGear/wheel');
        if (level >= 3) guide('feeRule/reader', 'sampler', [-.225,.728,-.3], [.45,0,0], 10, .32);
      } else {
        run('wheel', diagonal(0,.325,.2), 1, .47, 'roundel');
        if (level >= 3) for (const s of sides)
          run('fan', diagonal(.34*Math.sin(s*.84),.357,.34*Math.cos(.84)-.5), 1, .22, 'roofFan/' + s);
      }
      break;
    case 'faction_hq':
      if (inside) {
        guide('charterReader/scan', 'sampler', [-.324,.362,.064], [.486,0,0], 12, .48);
        if (level >= 2) run('wheel', [.354,.462,-.044], 1, .31, 'sealRack/dies');
        if (level >= 3) guide('charterFiles/lift', 'cable', [-.072,.182,-.22], [0,.48,0], 12, .3);
      } else for (const s of sides) {
        if (level >= 2) for (const i of [0,1])
          run('fan', [s*.385,.22,-.323+i*.073], 1, .18, 'exchanger/' + s + '/' + i);
        if (level >= 3)
          loop('wheel', [s*.385,.226,.12], Math.abs(Math.cos(cycle(t,10,s*.12))), .24, 'watch/' + s);
      }
      break;
    case 'terraformer':
      if (inside) {
        run('compressor', [-.082,.19,-.051], 1, .38, 'swirlHead/vanes');
        for (const s of sides) run('fan', [-.126+s*.111,.212,.38], 1, .25, 'airInlet/' + s);
        if (level >= 3) guide('airCrown/nozzle', 'slide', [-.082,.596,-.051], [0,-.022,0], 4, .29);
      } else {
        const polar = (a: number, r: number, y: number, d: number): XYZ =>
          [Math.cos(a)*r-Math.sin(a)*d, y, Math.sin(a)*r+Math.cos(a)*d];
        for (const [i,n] of [3,7,5].slice(0, level >= 2 ? 3 : 2).entries())
          run('compressor', polar(n*Math.PI/4,.434,.145,.045), 1, .23, 'compressor/' + i);
        if (level >= 2) for (let i=0; i<4; i++)
          run('fan', polar(i*Math.PI/2,.345,.235,(i===0 || i===3) ? .074 : -.074), 1, .15, 'duct/' + i);
      }
      break;
    case 'artificial_planet_yard':
      if (inside) {
        guide('seamTrack/head', 'sampler', [-.312,.236,.273], [.624,0,0], 12, .43);
        if (level >= 2) guide('moduleGauge/slide', 'slide', [-.228,.239,-.271], [0,.305,0], 10, .32);
        if (level >= 3) guide('hullBridge/trolley', 'cable', [-.27,.696,0], [.54,0,0], 12, .37);
      } else {
        run('orbital', [0,.53,0], 1, .52, 'shell');
        for (let i=0; i<Math.min(level,2); i++) {
          const a = i ? -Math.PI/4 : 3*Math.PI/4;
          const tip = (r: number, y: number): XYZ => [r*Math.sin(a),y,r*Math.cos(a)];
          guide('spotter/' + (i+1), 'slide', tip(.39,.64), tip(-.01,0), 6, .24);
        }
      }
      break;
    case 'artificial_land':
      for (let i=0; i<level; i++) {
        const x = pileX(i,level), track = jackTracks[i]!;
        if (inside) {
          run('pump', [x,.186,.308], 1, .36, pumpIds[i] + '/wheel');
          loop('slide', [x,.476+stroke(track,t).y,.06], travel(track,t), .31, pileIds[i] + '/yoke');
        } else run('pump', [PUMP.x+i,PUMP.y,PUMP.z], 1, .41, 'quayWheel/' + i);
      }
  }
}
