/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/AUDIO_PLAN.md §15 | docs/MOVEMENTS.md §§04–07, 23 | docs/ANIMATION.md §27 | docs/DAT.md §14.184 */
import type { PartSound, RoomHit } from '@atg/shared';
import type { PlanetBuilding } from '../api';
import type { DriveFrame } from '../scenes/three/architecture/buildingDrive';
import { batch, biting, dig, heat, hold, passage, pile, repair } from '../scenes/three/architecture/factoryCycles';
import {
  coreXs, cutY, fillX, fillY, fillZ, flareX, flareZ, fumeX, fumeZ, gemX, gemZ, hoistY, hoistZ, jigY, jigZ,
  passX, passY, passZ, pressX, reelX, shakeY, shakeZ, shaftX, shaftZ, skipX, stillAX, stillAZ, stillBX, stillBZ,
  turretX, turretY, turretZ, vatX, vatZ,
} from '../scenes/three/machinery/factoryBearings';

type Place = [x: number, y: number, z: number];
export interface Microphone {
  loop(clip: PartSound, at: Place, motion: number, share: number, name?: string): void;
  strike(hit: RoomHit, at: Place, mark: boolean): void;
}
/** Speed of a stroke at this moment. One is its fastest, over `run` seconds. */
const pace = (stroke: (t: number) => number, t: number, run: number) =>
  Math.min(1, Math.abs(stroke(t + .02) - stroke(Math.max(0, t - .02))) / .04 * run / 1.5);

/** The same strokes as the joints. A part at rest gives no sound. */
export function factoryVoices(b: PlanetBuilding, frame: DriveFrame, time: number, inspect: boolean, { loop, strike }: Microphone) {
  const { level } = b, t = time % 16;

  function smelter() {
    const climb = heat.skip(t);
    loop('cable', inspect ? [skipX, .205 + .575 * climb, shaftZ] : [.379 - .35 * climb, .2 + .494 * climb, -.24 + .084 * climb], pace(heat.skip, t, 5), .62, 'skip');
    strike('tip', inspect ? [shaftX, .72, shaftZ] : [-.1, .8, -.12], t >= 7 && t < 9);
    loop('slide', inspect ? [shaftX, .69, shaftZ] : [-.1, .82, -.12], pace(heat.bell, t, .8), .42, 'bell');
    loop('slide', inspect ? [shaftX, .27, shaftZ + .15] : [-.1, .18, .07], pace(heat.gate, t, .8), .5, 'gate');
    if (inspect) {
      loop('belt', [.2, passY, passZ], pace(heat.draw, t, 7.4), .5, 'table');
      if (level >= 2) loop('crusher', [passX, passY, passZ], pace(heat.draw, t, 7.4), .55, 'rolls');
      if (level >= 3) {
        loop('fan', [fumeX, .3, fumeZ + .13], 1, .3);
        loop('relief', [fumeX, .55, fumeZ], hold(t % 4, 0, .15, .2, .5), .3, 'bags');
        loop('relief', [fumeX, .75, fumeZ], hold(t % 8, 5, 5.4, 6.4, 7.2), .3, 'cap');
      }
      return;
    }
    const cross = (s: number) => passage(s, 7, 9) - passage(s, 12.6, 15);
    loop('cable', [.106 + .094 * cross(t), .44, .13], pace(cross, t, 2.2), .5, 'ladle');
    loop('belt', [.165, .12, .39], pace(s => passage(s, 3.4, 15.4), t, 12), .36, 'moulds');
    loop('fan', [-.02, .142, .398], 1, .34);
    for (let i = 0; i < level; i++) {
      const s = (time + 16 - 16 * i / level) % 16;
      loop('slide', [-.285, .327, [-.04, .12, -.2][i]!], pace(u => hold(u, 0, .8, 16 / level - 1, 16 / level), s, 1), .26, 'valve' + i);
    }
    if (level >= 3) loop('relief', [-.1, .9, -.12], heat.bell(t), .34);
  }

  function refinery() {
    const leave = (s: number) => passage(s, 11.6, 15.6);
    if (inspect) {
      loop('channel', [vatX, .3, vatZ], 1, .42, 'stirrer');
      loop('slide', [vatX, .5, vatZ + .1], pace(batch.dip, t, 2), .4, 'cup');
      loop('return', [stillAX, .45, stillAZ], 1, .34, 'first');
      loop('return', [stillBX, .4, stillBZ], 1, .28, 'second');
      loop('slide', [fillX, fillY + .15, fillZ], pace(batch.fill, t, 1.2), .46, 'heads');
      strike('dip', [fillX, fillY + .1, fillZ], batch.fill(t) >= 1);
      loop('bottle', [fillX, fillY + .06, fillZ], pace(batch.charge, t, 5.6), .5);
      loop('tray', [fillX, fillY, fillZ + .1], pace(batch.tray, t, 2), .55);
      if (level >= 2) {
        loop('fan', [.05, .815, -.15], 1, .28, 'condenser');
        loop('dose', [.085, .78, -.245], 1, .26);
      }
      if (level >= 3) {
        loop('fan', [flareX, .2, flareZ + .076], 1, .26, 'blower');
        loop('relief', [flareX, .85, flareZ], hold(time % 8, 3, 3.8, 6.4, 7.4), .36);
      }
      return;
    }
    loop('pump', [.1385, .131, .235], 1, .46);
    loop('cable', [-.02, .42, .045], pace(batch.dip, t, 2), .42, 'cup');
    loop('return', [-.135, .5, -.0875], 1, .28, 'first');
    loop('return', [.07, .45, -.2675], 1, .24, 'second');
    loop('fan', [-.07, .3055, .3], 1, .28);
    loop('tray', [-.255 + .27 * leave(t), .13, .4135], pace(leave, t, 4), .5);
    for (let i = 0; i < level; i++)
      loop('tap', [.2265, .25, [-.1, -.32, .12][i]!], pace(s => hold(s, 9.5, 11, 14.5, 16), (time + 16 - 5 * i) % 16, 1.5), .34, 'valve' + i);
    if (level >= 2) loop('fan', [.24, .1955, .3625], 1, .26, 'exchanger');
    if (level >= 3) loop('relief', [.1, .88, -.4], .5 + .5 * hold(time % 8, 4.6, 5.4, 6.6, 7.8), .34);
  }

  function extractor() {
    const cuts = [dig.one, dig.two, dig.three].slice(0, level);
    loop('separator', inspect ? [gemX, shakeY, shakeZ] : [-.04, .175, -.04], dig.shake(t), .46, 'shaker');
    cuts.forEach((stroke, i) => {
      const reach = stroke(t), bite = biting(reach);
      if (!inspect) {
        loop('slide', [[.31, .2, -.03], [-.36, .2, .12], [.04, .2, -.38]][i] as Place, pace(stroke, t, 1), .42, 'arm' + i);
        const cut = 5.3 + 2.8 * i, ride = (s: number) => passage(s, cut + 1.4, cut + 4.1);
        loop('slide', [-.04, .2, .25], pace(s => passage(s, cut + .35, cut + 1.3), t, 1), .4, 'chute' + i);
        loop('belt', [-.04 - .245 * ride(t), .16, .35], pace(ride, t, 2.7), .4, 'rollers' + i);
        return;
      }
      const side = i === 0 ? 1 : i === 1 ? -1 : 0, at: Place = [gemX + side * .12, i === 2 ? .7 : cutY, gemZ];
      loop('drill', at, 1, .2 + .32 * bite, 'disc' + i);
      loop('slide', at, pace(stroke, t, 1), .38, 'carriage' + i);
      // A piece needs two seconds from the cut to the end of its rollers.
      const from = [5.2, 8, 11][i]!, ride = (s: number) => passage(s, from, from + 2.4);
      loop('belt', [side * .3, .17, .25], pace(ride, t, 2.4), .4, 'rollers' + i);
    });
    if (inspect) {
      loop('slide', [gemX, .25, gemZ], pace(dig.lift, t, 1.8), .44, 'lift');
      loop('slide', [gemX, .32, gemZ + .1], pace(dig.jaws, t, .7), .4, 'jaws');
      strike('coupling', [gemX, .32, gemZ], dig.jaws(t) >= 1);
      if (level >= 3) loop('separator', [gemX, .2, .3], 1, .24, 'comb');
      return;
    }
    loop('fan', [-.336, .602, -.342], 1, .24);
    if (level >= 2) loop('fan', [.389, .462, -.336], 1, .2, 'annex');
  }

  function cells() {
    for (const core of [0, 1, 2]) {
      const press = (s: number) => pile.press(s, core), at: Place = inspect ? [coreXs[core]!, .72, -.3] : [[-.32, -.11, .1][core]!, .7, -.055];
      loop('compressor', at, pace(press, t, .7), .5, 'press' + core);
      if (inspect) loop('dose', [coreXs[core]!, .2, .05], hold(t, 4 * core + .2, 4 * core + .6, 4 * core + 3, 4 * core + 3.6), .34, 'feed' + core);
      else {
        const x0 = [-.265, -.11, .1][core]!, far = .208 - x0, start = 4 * core + 4, ride = (s: number) => passage(s, start + .35, start + 1.1 + far / .18);
        const u = (time + 16 - start) % 16 + start;
        loop('belt', [x0 + far * ride(u), .14, .303], pace(ride, u, .75 + far / .18), .36, 'cells' + core);
      }
    }
    strike('coupling', inspect ? [.2, .5, .1] : [.222, .3, .385], pile.blade(t) >= 1);
    if (!inspect) {
      loop('fan', [-.215, .357, -.218], 1, .26, 'fan0');
      loop('fan', [-.005, .357, -.218], 1, .26, 'fan1');
      return;
    }
    loop('tray', [turretX, turretY, turretZ], pace(pile.turn, t, 2.5), .54);
    loop('belt', [turretX, turretY, turretZ + .1], pace(pile.belt, t, 2.7), .44);
    loop('slide', [turretX, turretY + .15, turretZ], pace(pile.contact, t, .6), .4, 'contacts');
    // The points of the high coil only shine. No recording of a discharge exists.
  }

  function workshop() {
    const seam = (s: number) => repair.along(s) / 2;
    if (inspect) {
      loop('belt', [.2, jigY, jigZ], pace(repair.turn, t, 4), .5, 'jig');
      for (const i of [0, 1, 2].slice(0, level >= 3 ? 3 : 2))
        loop('slide', [.13 * repair.along(t), i === 2 ? .6 : jigY + (i ? -.12 : .12), jigZ + (i ? .12 : -.12)],
          Math.max(pace(seam, t, 5), pace(repair.contact, t, .6)), .36, 'tool' + i);
      if (level >= 2) {
        loop('compressor', [pressX, .3, -.2], pace(repair.ram, t, 1.4), .56, 'press');
        loop('cable', [pressX - .5 * repair.carry(t), hoistY, hoistZ], Math.max(pace(repair.carry, t, 2.8), pace(repair.hook, t, .9)), .5, 'hoist');
        strike('hook', [pressX, .3, hoistZ], repair.lifted(t) > .05);
      }
      if (level >= 3) loop('cable', [reelX, .75, jigZ], pace(seam, t, 5), .26, 'wire');
      return;
    }
    const arms: Place[] = [[.3, .3, -.08], [-.2, .3, .24], [.24, .27, .3]];
    for (let i = 0; i < (level >= 3 ? 3 : 2); i++)
      loop('slide', arms[i]!, pace(repair.contact, (time + 16 - .35 * i) % 16, .6), .44, 'arm' + i);
    loop('slide', [.02, .15, .38], pace(s => hold(s, .2, 1, 9, 10), t, .9), .3, 'case');
    loop('fan', [.13, .5, -.165], 1, .26);
    if (level < 2) return;
    loop('fan', [-.32, .749, -.36], 1, .2, 'roof0');
    loop('fan', [-.09, .749, -.36], 1, .2, 'roof1');
    loop('cable', [.04 - .275 * repair.carry(t), .66, .04], Math.max(pace(repair.carry, t, 2.8), pace(repair.hook, t, .9)), .52, 'crane');
    strike('hook', [.04 - .275 * repair.carry(t), .43, .04], repair.lifted(t) > .05);
  }

  if (b.key === 'smelter') smelter();
  else if (b.key === 'refinery') refinery();
  else if (b.key === 'crystal_extractor') extractor();
  else if (b.key === 'fuelcell_plant') cells();
  else if (b.key === 'workshop' && frame.job !== null) workshop();
}
