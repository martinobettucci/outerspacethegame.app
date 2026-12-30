/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§11, 19–21 | docs/ANIMATION.md §28 | docs/DAT.md §14.208 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.219 | docs/MANUAL_PLAN.md §10.197 | docs/AUDIO_PLAN.md §17 */
import type { PlanetBuilding } from '../api';
import { flightCycles as drive } from '../scenes/three/architecture/flightCycles';
import type { ProcessPose } from '../scenes/three/architecture/stroke';
import type { Microphone } from './factoryVoices';

type Place = [number, number, number, boolean?];
type Ear = {
  [K in 'loop' | 'run']: (clip: Parameters<Microphone[K]>[0], place: Place, motion: number, share: number, id: string) => void;
};

// A sinusoidal stroke reaches both end stops at zero speed. Use the
// fraction read by the guide itself, including independently locked tools.
const pace = (fraction: number) => 2 * Math.sqrt(Math.max(0, fraction * (1-fraction)));
const terminal = (r: number, y: number, f: number): Place =>
  [(r+f) * Math.SQRT1_2, y, (f-r) * Math.SQRT1_2, true];

// The optical head sits on the main bearing, above its elevation axis.
function skyFeed(q: ProcessPose, focus: number): Place {
  const pitch = .838 - drive.elevation(q), yaw = Math.PI / 4 + drive.sky(q);
  const tilt = .344 + .004 * focus;
  const r = tilt * Math.cos(pitch) - .081;
  return [r * Math.sin(yaw), .484 + tilt * Math.sin(pitch), r * Math.cos(yaw)];
}

/** One audible drive per linkage. In the yard the exposed gear takes
 * the place of its housing. Separate tools keep their own positions. */
export function flightVoices({ key, level }: PlanetBuilding, q: ProcessPose, inspect: boolean, { loop, run }: Ear) {
  const { flight } = q;
  if (key === 'spaceport') {
    run('wheel', inspect ? [0,.383,-.204] : terminal(0,.855,-.36), 1,.42,'watch');
    for (const sign of [-1,1]) {
      if (sign > 0 && level < 3) continue;
      loop('vent', terminal(sign*.064,.803,-.31), Math.abs(Math.cos(drive.weather(q))), .17,'portDish-' + sign);
    }
    if (!flight?.occupied) return;
    for (let i = 0; i < flight.berths.length; i++) {
      if (!(flight.occupied & (1 << i))) continue;
      const tier = Math.floor(i/2), sign = i%2 ? 1 : -1;
      if (tier >= level) continue;
      const reach = drive.gate(q,i);
      const at: Place = inspect ? [sign*(.214+tier*.046),.198+.154*tier,.204-.24*tier+.079*reach]
        : tier === 0 ? terminal(sign*.215,.245,.35)
        : terminal(sign*(tier === 1 ? .36 : .125), tier === 1 ? .368 : .5, (tier === 1 ? .03 : .051) + .033*reach);
      loop(tier || inspect ? 'slide' : 'vent', at, pace(reach), .38, 'berth-' + i);
    }
  } else if (key === 'probe_pad') {
    const wing = pace(drive.wing(q)), crane = drive.crane(q);
    if (inspect) for (const sign of [-1,1])
      loop('vent', [sign*.14,.323,.084], wing,.32,'hinge-' + sign);
    else for (let i = 0; i < 3; i++)
      loop('vent', [.08+.054*Math.cos(i*2*Math.PI/3),.537,-.04+.054*Math.sin(i*2*Math.PI/3)], wing,.28,'hinge-' + i);
    // Both umbilicals ride the movement of the same travelling tackle.
    loop('sampler', [.08+.054*crane,.789,-.04,true], pace(crane),.41,'spreader');
    if (level >= 2 && (!flight || flight.grade >= 2)) {
      const t = drive.lens(q);
      loop('sampler', inspect ? [-.08+.16*t,.56,-.275] : [-.04+.084*t,.353,-.359], pace(t),.4,'lens');
    }
    if (level >= 3 && (!flight || flight.grade >= 3))
      loop('slide', inspect ? [.338,.715,-.204] : [.095,.46,-.063], pace(drive.jaws(q)),.35,'anchor');
  } else if (key === 'telescope') {
    run('wheel', inspect ? [-.147,.352,.026] : [0,.364,0], 1,.41,'skyRing');
    const focus = drive.focus(q);
    loop('vent', [0,.486,0,true], Math.abs(Math.cos(2*Math.PI*q.time/20)),.23,'pitch');
    loop('sampler', inspect ? [-.149+.216*focus,.26,.249] : skyFeed(q,focus), pace(focus),.32,'focus');
    if (level >= 2) {
      if (inspect) run('wheel', [.253,.473,.011], 1,.31,'filter');
      loop('vent', [.325,.251,-.31,true], Math.abs(Math.cos(drive.weather(q))),.23,'weather');
    }
    if (level >= 3) {
      const scan = drive.scan(q);
      loop(inspect ? 'sampler' : 'vent', inspect ? [-.234+.468*scan,.699,-.24] : [-.337,.251,.06], pace(scan),.37,'scan');
    }
  } else if (key === 'obs_station') {
    const sweep = Math.abs(Math.cos(2*Math.PI*q.time/12));
    loop('wheel', inspect ? [-.12,.257,.086] : [0,.308,0], sweep,.44,'sight');
    loop('vent', [0,.523,0,true], Math.abs(Math.cos(2*Math.PI*q.time/16)),.24,'tilt');
    const yaw = Math.PI / 4 + drive.sight(q);
    loop('shutter', [.14*Math.sin(yaw),.38,.14*Math.cos(yaw),true], pace(drive.focus(q)),.27,'shutters');
    loop('slide', [-.42,.637,0,true], pace(drive.focus(q)),.17,'mast');
    if (level >= 2) {
      const base = drive.baseline(q);
      loop('sampler', inspect ? [-.21+.421*base,.5,-.314] : [0,.68,-.42], pace(base),.34,'baseline');
    }
    if (level >= 3) {
      if (inspect) run('wheel', [.273,.705,-.047], 1,.26,'relay');
      loop('slide', [-.354,.81,-.354,true], pace(drive.relayLift(q)),.27,'spire');
    }
  }
}
