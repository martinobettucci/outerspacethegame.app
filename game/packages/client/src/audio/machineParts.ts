/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§16–18, 28–29, 32 | docs/ANIMATION.md §31 | docs/DAT.md §14.215 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.226 | docs/MANUAL_PLAN.md §10.204 | docs/AUDIO_PLAN.md §20 */
/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§11, 19–21 | docs/ANIMATION.md §28 | docs/DAT.md §14.208 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.219 | docs/MANUAL_PLAN.md §10.197 | docs/AUDIO_PLAN.md §18 */
/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§24–27 | docs/ANIMATION.md §30 | docs/DAT.md §14.210 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.221 | docs/MANUAL_PLAN.md §10.199 | docs/AUDIO_PLAN.md §19 */
/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§11, 19–21 | docs/ANIMATION.md §28 | docs/DAT.md §14.208 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.219 | docs/MANUAL_PLAN.md §10.197 | docs/AUDIO_PLAN.md §17 */
/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§08, 13–15, 22 | docs/ANIMATION.md §29 | docs/DAT.md §14.209 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.220 | docs/MANUAL_PLAN.md §10.198 */
/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§04–07, 23 | docs/ANIMATION.md §27 | docs/DAT.md §14.184 */
/** @spec docs/BACKLOG.md#O1-105 | docs/MOVEMENTS.md §§01–03, 30–31 | docs/ANIMATION.md §25 | docs/DAT.md §14.175 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.176 | docs/MANUAL_PLAN.md §10.153 */
/** @spec docs/BACKLOG.md#O1-90 | docs/BACKLOG.md#O1-91 | docs/AUDIO_PLAN.md §15 | docs/ASSET_PIPELINE.md §10.18 | docs/MOVEMENTS.md §§01–03 | docs/DAT.md §14.170 */
import { BASIC_RESOURCES, GENERIC_MINE, type PartSound, type RoomHit } from '@atg/shared';
import type { PlanetBuilding } from '../api';
import { cropsOf } from '../scenes/three/crops';
import type { DriveFrame } from '../scenes/three/architecture/buildingDrive';
import { hatch, tray } from '../scenes/three/architecture/farm';
import { relief } from '../scenes/three/architecture/gasworks';
import { releaseAngle, sorterAngle } from '../scenes/three/architecture/genericMine';
import { coupling, gasDraw, gate, oreStream, outlets, truckPath } from '../scenes/three/architecture/handoff';
import { beltPitch, beltRuns, drillDepth, lift } from '../scenes/three/architecture/mine';
import { ease } from '../scenes/three/architecture/motionPlan';
import { processPose, stroke, type Track } from '../scenes/three/architecture/stroke';
import { coupling as tanker, sampling, waterCycle } from '../scenes/three/architecture/waterDrive';
import {
  bitY, boreZ, coolingX, coolingY, coolingZ, crownY, crushY, crushZ,
  bladeZ, filterZ, harvestX, pitHeight, pistonX, pistonY, pistonZ, sampleX, separatorX, shaftZ,
  ventX, ventY, ventZ,
} from '../scenes/three/machinery/sectionBearings';
import { channelZ, mainZ } from '../scenes/three/architecture/waterParts';
import { rounds, walk } from '../scenes/three/architecture/waterShift';
import { isFlight } from '../scenes/three/architecture/flightService';
import { flightVoices } from './flightVoices';
import { isTradeSite } from '../tradeSites';
import { isYard } from '../scenes/three/architecture/yardOrders';
import { isCivic } from '../scenes/three/architecture/civicWork';
import { civicVoices } from './civicVoices';
import { yardVoices } from './yardVoices';
import { tradeVoices } from './tradeVoices';
import { factoryVoices } from './factoryVoices';
import type { Contact } from './machineContacts';
import type { Emission } from './listeningDesk';

type Place = [x: number, y: number, z: number, house?: boolean];
export type PartCamera = {
  inspect: boolean;
  detail: number;
  selected: boolean;
  /** Set on the building aimed at: the place from which its parts are near. */
  aim?: { x: number; y: number };
  project(...place: Place): { x: number; y: number };
};

const turn = 2 * Math.PI;
// Speed of the eased stroke, as a fraction of its speed at mid-travel.
function speed(t: number, from: number, to: number) {
  const u = (t - from) / (to - from);
  return u > 0 && u < 1 ? 4 * u * (1 - u) : 0;
}
function travel(track: Track, time: number) {
  const { keys } = track, t = time % keys[keys.length - 1]![0];
  let fastest = 0, current = 0;
  for (let i = 1; i < keys.length; i++) {
    const a = keys[i - 1]!, b = keys[i]!;
    if (a[1] === b[1] && a[2] === b[2] && a[3] === b[3]) continue;
    const pace = Math.hypot(b[1] - a[1], b[2] - a[2], b[3] - a[3]) / (b[0] - a[0]);
    fastest = Math.max(fastest, pace);
    if (t > a[0] && t < b[0]) current = pace * speed(t, a[0], b[0]);
  }
  return fastest ? current / fastest : 0;
}
function beltSpeed(which: keyof typeof beltRuns, t: number) {
  const leg = beltRuns[which];
  const feed = leg.charge / leg.feedTime;
  const coast = (leg.pitches * beltPitch(leg) - leg.charge) / leg.coastTime;
  return speed(t, leg.feed, leg.feed + leg.feedTime) + coast / feed * speed(t, leg.coast, leg.coast + leg.coastTime);
}

const lorry = [truckPath(false), truckPath(true)] as const;
const slides = [gate(0, false), gate(0, true), gate(1, true)] as const;
const streams = [oreStream(0, false), oreStream(0, true), oreStream(1, true)] as const;

/** Local bearings are in the same X,Y,Z frame as the casting. Both views
 * read the joint's time, never elapsed game time or the audio clock. */
export function machineParts(b: PlanetBuilding, frame: DriveFrame, camera: PartCamera) {
  const sources: Emission[] = [], contacts: Contact[] = [];
  const { selected, detail, aim } = camera;
  const { level } = b;
  const pose = processPose(frame), { time } = pose, t = time % 16;
  function loop(clip: PartSound, at: Place, motion: number, share: number,
    name: string = clip, shaft: Pick<DriveFrame, 'activity'> = frame, pitch = 1, steady = false) {
    if (!(motion > 1e-5 && shaft.activity > 0)) return;
    const motor = shaft.activity, rate = pitch * (.74 + .26 * motion * motor);
    sources.push({ ...camera.project(...at), selected, clip, id: b.id + '.' + name,
      from: aim, holds: steady && !!aim, power: .88 * motor, rate, motor, weight: detail * share * motion });
  }
  // A part that turns or blows for as long as its line runs. The others
  // move in strokes, and share the voices that these leave.
  function run(clip: PartSound, at: Place, motion: number, share: number,
    name: string = clip, shaft: Pick<DriveFrame, 'activity'> = frame, pitch = 1) {
    loop(clip, at, motion, share, name, shaft, pitch, true);
  }
  // Also submit the previous side of a contact, so opening the lens on a
  // seated coupling can never start a strike.
  function strike(hit: RoomHit, at: Place, mark: number | boolean) {
    contacts.push({ ...camera.project(...at), selected, hit, id: b.id + '.' + hit, mark: Number(mark), from: aim,
      seconds: frame.seconds, power: .88 * frame.activity, motor: frame.activity, weight: detail });
  }

  function truck(twin: boolean) {
    const track = lorry[twin ? 1 : 0];
    loop('tyres', [-.245 + stroke(track, time).x, camera.inspect ? .115 : .112, .37], travel(track, time), .67);
  }

  function pit() {
    const depth = drillDepth(time), bite = depth / .036;
    const y = (camera.inspect ? bitY : .196) - depth, z = camera.inspect ? boreZ : .191;
    run('drill', [-.08, y, z], 1, .34 + .29 * bite);
    if (level >= 3) run('drill', [-.288, y, z], 1, .26 + .24 * bite, 'collector', frame, .96);
    loop('cable', camera.inspect ? [-.245, crownY, shaftZ - .053] : [-.245, .695, -.143], travel(lift, time), .68);
    loop('belt', camera.inspect ? [-.0165, pitHeight, shaftZ] : [-.0165, .43, -.09], beltSpeed('high', t), .48);
    const twin = level >= 2, active = twin && time % 32 >= 16 ? 1 : 0;
    for (let i = 0; i < (twin ? 2 : 1); i++) {
      const x = outlets[i]!;
      const load = i === active ? ease((t - 7) * 2) * ease((9 - t) * 2) : 0;
      run('crusher', camera.inspect ? [i ? .299 : .145, crushY, crushZ] : [x, .402, .002], 1, .31 + .28 * load, 'jaw' + i, frame, 1 + .03 * i);
      loop('belt', [x, camera.inspect ? .329 : .355, .114], beltSpeed('low', t), .38, 'belt' + i);
    }
    const outlet = twin ? 1 + active : 0;
    const slide = slides[outlet]!, x = outlets[active], { keys } = streams[outlet]!;
    loop('slide', [x + stroke(slide, time).x, .216, .37], travel(slide, time), .6, 'slide' + active);
    const cycle = time % keys[keys.length - 1]![0];
    strike('tip', [x, camera.inspect ? .197 : .189, .37], cycle >= keys[1]![0] && cycle < keys[4]![0]);
    truck(twin);
  }

  function well() {
    for (let i = 0; i < (level >= 3 ? 2 : 1); i++) {
      const x = camera.inspect ? pistonX(i) : i ? .299 : -.015;
      const angle = turn * time / 2.5 + Math.PI * i;
      loop('compressor', [x + .031 * Math.cos(angle), camera.inspect ? pistonY(i) : .246, camera.inspect ? pistonZ : .11],
        Math.abs(Math.sin(angle)), i ? .44 : .57, i ? 'cooler' : 'compressor');
      run('fan', camera.inspect ? [x, pistonY(i) - .155, bladeZ] : [x, .227, .204], 1, .3, 'fan' + i);
    }
    for (let i = 0; i < level; i++) {
      const vent = Math.max(relief(time, frame.engaged, i, false).k, relief(time, frame.engaged, i, true).k);
      loop('relief', camera.inspect ? [ventX(i), ventY(i), ventZ] : [-.33 + i * .06, .475 + i * .06, .18], vent, .38, 'relief' + i);
    }
    loop('slide', [.145, .243 + stroke(coupling, time).y, .37], travel(coupling, time), .44, 'hose');
    strike('coupling', [.145, .207, .37], t >= coupling.keys[2]![0] && t < coupling.keys[3]![0]);
    loop('bottle', camera.inspect ? [.145, .342, .412] : [.145, .322, .403], gasDraw(pose), .57);
    truck(false);
  }

  function separator() {
    const angle = sorterAngle(pose), step = turn / BASIC_RESOURCES.length;
    const gap = Math.abs(angle - step * Math.round(angle / step));
    const flow = frame.engaged * ease(1 - gap / releaseAngle);
    const index = Math.round(angle / step) % BASIC_RESOURCES.length;
    run('separator', camera.inspect ? [separatorX(index, BASIC_RESOURCES.length), .328, .203] :
      [.322 * Math.sin(angle), .38, .322 * Math.cos(angle)], 1,
      .65 + .25 * flow, 'sorter', frame, 1.14);
  }

  function farm() {
    const crops = cropsOf(b)!;
    crops.forEach(({ food, works }, i) => {
      const shaft = frame.lines?.[food] ?? frame;
      if (!(shaft.activity > 0) || (!frame.lines?.[food] && !works)) return;
      const at = processPose(shaft).time;
      const part = (clip: PartSound, place: Place, motion: number, share: number, name: string = clip) =>
        loop(clip, place, motion, share, food + '.' + name, shaft);
      const steady = (clip: PartSound, place: Place, share: number) =>
        run(clip, place, 1, share, food + '.' + clip, shaft);
      // One inlet per line, at the mean of the rows it supplies.
      const last = crops.length - 1;
      const row = i === 0 ? (last ? .5 : 1.5) : last === 1 ? 2.5 : i + 1;
      const x = camera.inspect ? harvestX(i, crops.length) : .17 + (i - last / 2) * .165;
      steady('irrigation', camera.inspect ? [x, .314, .174] : [.17, .296 + .031 * row, .255 - .066 * row], .31);
      part('shutter', [x, (camera.inspect ? .155 : .149) + stroke(hatch, at).y, camera.inspect ? .23 : .246], travel(hatch, at), .65);
      part('tray', [x, camera.inspect ? .118 : .109, (camera.inspect ? .158 : .164) + stroke(tray, at).z], travel(tray, at), .62);
      const swing = Math.abs(Math.sin(turn * at / 8));
      if (i === (last >= 2 ? 2 : 0)) {
        part('vent', camera.inspect ? [-.35, .618, .041] : [-.265, .445, 0], swing, .37);
        if (level >= 3) for (const [j, z] of [-.277, -.099].entries()) {
          const u = (at * .18 / .173 + z - Math.floor(z)) % 1;
          part('dose', camera.inspect ? [j ? .333 : -.333, .533 - .173 * u, -.203] : [.341, .34 - .173 * u, z], ease(u * 7) * ease((1 - u) * 7), .32, 'dose' + j);
        }
      }
      if (level >= 2 && i === (last ? 1 : 0))
        part('vent', camera.inspect ? [-.2, .721, -.218] : [.045, .434, -.19], swing, .36, 'nursery');
    });
  }

  function water() {
    const q = waterCycle(frame, level), cycle = q.time % 24;
    const pause = sampling.traverse;
    // At L3 each half return takes three seconds, the full crossing nine.
    const traverse = speed(cycle, pause, 12) * (level >= 3 ? 2 * (6 - pause) / (12 - pause) : 1);
    const back = level >= 3 ? speed(cycle, 12 + pause, 18) + speed(cycle, 18 + pause, 24)
      : speed(cycle, 12 + pause, 24);
    const x = camera.inspect ? sampleX(q.bridge) : q.bridge;
    const z = camera.inspect ? filterZ : channelZ;
    loop('sampler', [x, .635, z], traverse + back, .56);
    // The lower edge of the tip starts at .520 and the surface is at .495.
    strike('dip', [x, .495, z], .03 * q.dip >= .025);
    run('channel', [camera.inspect ? sampleX(0) : 0, .497, z], 1, .39);
    run('fan', camera.inspect ? [coolingX[0], coolingY, coolingZ] : [.225, .229, .26], 1, .29, 'fan0');
    run('fan', camera.inspect ? [coolingX[1], coolingY, coolingZ] : [.355, .229, .26], 1, .29, 'fan1', frame, 69 / 72);
    if (b.recipe === 'heavy_water') run('return', camera.inspect ? [-.006, .379, .188] : [-.036, .284, .178], 1, .41);
    // The inspection bench opens the pump cases. The taps, trailer and
    // operator stay on the original building, heard only while in frame.
    if (camera.inspect) {
      const push = Math.abs(Math.cos(q.beat));
      loop('pump', [-.144, .37, .279], push, .54, 'pump0');
      if (level >= 2) loop('pump', [-.349, .37, .279], push, .45, 'pump1');
    }
    for (const x of level >= 2 ? [0, .28, -.28] : [0, .28])
      loop('tap', [x, .167, mainZ, true], Math.abs(Math.cos(turn * (q.time / 6 + x))), .39, 'tap' + x);
    const delivery = q.time % 12;
    loop('slide', [-.212, .213 - .024 * q.nozzle, .423, true],
      speed(delivery, tanker.seated - 1, tanker.seated) + speed(delivery, tanker.release, tanker.release + 1), .39, 'nozzle');
    strike('coupling', [-.212, .184, .423, true], q.nozzle === 1);
    const meter = camera.inspect && level >= 3;
    loop('draw', meter ? [.265, .616, .084] : [-.212, .152, .456, true], q.draw, .62);
    const foot = rounds(frame.seconds + 48 * frame.phase);
    strike('tread', [foot.x, walk.deck, foot.z, true], foot.landings);
  }

  if (detail > 0 && frame.activity > 0) {
    if (b.key === 'waterworks') water();
    else if (b.key === 'farm') farm();
    else if (b.key === 'mine') {
      if (b.recipe === GENERIC_MINE.recipe) separator();
      else if (/^extract:(hydrogen|oxygen|deuterium)$/.test(b.recipe ?? '')) well();
      else pit();
    } else if (isFlight(b.key)) flightVoices(b, pose, camera.inspect, { loop, run });
    else if (isCivic(b.key)) civicVoices(b, time, camera.inspect, { loop, run, travel });
    else if (isYard(b.key)) yardVoices(b, frame, camera.inspect, { loop, run });
    else if (isTradeSite(b.key)) tradeVoices(b, time, camera.inspect, { loop, run, strike });
    else factoryVoices(b, frame, time, camera.inspect, { loop, run, strike });
  }
  return { sources, contacts };
}
