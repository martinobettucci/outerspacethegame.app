/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§24–27 | docs/ANIMATION.md §30 | docs/DAT.md §14.210 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.221 | docs/MANUAL_PLAN.md §10.199 | docs/AUDIO_PLAN.md §18 */
import type { PartSound } from '@atg/shared';
import type { PlanetBuilding } from '../api';
import type { DriveFrame } from '../scenes/three/architecture/buildingDrive';
import { yardAt, YardShafts, type YardReading } from '../scenes/three/architecture/yardOrders';
import { angleAt, cycleAt, rails, slipMetres, travelAt, type Rail } from '../scenes/three/architecture/yardTravel';
import type { XYZ } from '../scenes/three/atelier';

// A listening pass may fall between the instant a supply is exhausted
// and the next paint. Cut just that shaft without stepping either clock.
export function yardSound(reading: YardReading, ms: number, motor?: number | DriveFrame) {
  const live = yardAt(reading, ms);
  if (!live.load || motor === undefined) return live.load;
  if (typeof motor === 'number') return Math.min(motor, live.load);
  const old = motor.yard;
  if (!old || (old.mainOn === (live.main?.speed ?? 0) && old.benchOn === (live.bench?.speed ?? 0))) return motor;
  const yard = new YardShafts();
  yard.main = old.main;
  yard.bench = old.bench;
  yard.medium = old.medium;
  yard.large = old.large;
  yard.size = old.size;
  yard.mainOn = Math.min(old.mainOn, live.main?.speed ?? 0);
  yard.benchOn = Math.min(old.benchOn, live.bench?.speed ?? 0);
  return { ...motor, yard, activity: Math.max(yard.mainOn, yard.benchOn) };
}

type Sound = (clip: PartSound, at: XYZ, motion: number, share: number,
  name: string, shaft: { activity: number }) => void;

/** The map and the section have different local bearings. The point on
 * a straight guide follows the joint, including the rest at either end.
 * The small bench has a separate rate and can work on its own. */
export function yardVoices({ key, level }: PlanetBuilding, { phase, yard }: DriveFrame,
  inside: boolean, { loop, run }: { loop: Sound; run: Sound }) {
  if (!yard) return;
  if (yard.benchOn) {
    const bench = { activity: yard.benchOn };
    if (key === 'shipyard') {
      const k = 15 / slipMetres;
      run('wheel',[.338-.086*k,.084+.101*k,(inside ? .365 : .368)+.042*k],1,.32,'fittingBench/spindle',bench);
    } else if (key === 'stargate_yard')
      run('wheel',inside ? [.185,.185,.401] : [-.086,.185,.25],1,.32,'callerBench/spindle',bench);
    else if (key === 'military_district')
      run('wheel',inside ? [.141,.185,.401] : [-.378,.185,.373],1,.32,'armourTest/spindle',bench);
  }
  if (!yard.mainOn) return;
  const shaft = { activity: yard.mainOn }, t = cycleAt(yard.main,phase);
  function slide(name: Rail, clip: PartSound, weight: number, time = t) {
    const { at: [x,y,z], span: [a,b,c], seconds, delay } = rails[name];
    const angle = angleAt(time,seconds,delay), path = travelAt(angle);
    loop(clip,[x+path*a,y+path*b,z+path*c],Math.abs(Math.sin(angle)),weight,name,shaft);
  }

  if (key === 'shipyard') {
    if (inside) slide('keelReader/slide','sampler',.44);
    else {
      slide('bridge','slide',.36);
      slide('portHoist','slide',.21);
      slide('starboardHoist','slide',.21);
    }
    if (level >= 2 && yard.size === 'm') {
      if (inside) {
        run('rolling',[.149,.237,-.304],1,.29,'plateStand/lower',shaft);
        run('rolling',[.149,.391,-.304],1,.29,'plateStand/upper',shaft);
      } else {
        run('rolling',[.108,.271,-.299],1,.24,'feedA',shaft);
        run('rolling',[.214,.271,-.299],1,.24,'feedB',shaft);
      }
    }
    if (level >= 3 && yard.size === 'l')
      slide(inside ? 'highBridge/head' : 'upperGauge','sampler',.32,cycleAt(yard.large, phase));
  } else if (key === 'stargate_yard') {
    if (inside) {
      run('wheel',[0,.206,.18],1,.38,'arcRoll/wheel',shaft);
      slide('sectorHead/ram','slide',.42);
      if (level >= 2) slide('sectorFeed/lift','cable',.32);
      if (level >= 3) run('wheel',[.325,.698,-.043],1,.19,'rimSight/scope',shaft);
    } else {
      run('wheel',[0,.5,0],1,.48,'former',shaft);
      if (level >= 2) slide('crownFeed','sampler',.34);
      if (level >= 3) run('wheel',[.377,.612,.356],1,.19,'rimTracker',shaft);
    }
  } else if (key === 'weapon_foundry') {
    slide(inside ? 'boreGauge/reader' : 'caliper','sampler',.46);
    if (inside) {
      if (level >= 2) run('wheel',[.361,.581,.011],1,.27,'trueLamp/head',shaft);
      if (level >= 3) run('fan',[-.108,.765,-.19],1,.34,'fumeWheel/fan',shaft);
    } else {
      const speed = Math.abs(Math.sin(angleAt(t,4)));
      for (const x of [-.35,-.17,.01]) loop('vent',[x,.2,-.109],speed,.17,'vent/'+x+'/0.2',shaft);
      if (level >= 2) run('wheel',[-.36,.738,-.33],1,.21,'align',shaft);
      if (level >= 3) run('fan',[-.037,.652,-.209],1,.37,'extractor',shaft);
    }
  } else if (key === 'military_district') {
    slide(inside ? 'pitProbe/slide' : 'inspection/slide','sampler',.48);
    if (level >= 2) {
      if (inside) run('wheel',[.382,.573,-.086],1,.25,'aimReader/turret',shaft);
      else run('wheel',[.063,.447,-.12],1,.23,'sighting',shaft);
    }
    if (level >= 3) {
      slide(inside ? 'proofFrame/yoke' : 'heightTest','slide',.33);
      if (!inside) {
        run('wheel',[-.24,.867,-.24],1,.15,'radar',shaft);
        for (const z of [-.3,-.365]) run('fan',[.205,.31,z],1,.18,'cooling/'+z,shaft);
      }
    }
  }
}
