/** @spec docs/BACKLOG.md#O1-122 | docs/DAT.md §14.236 | docs/DESIGN_SYSTEM_APP.md §§14.222, 14.237 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.211 | docs/DESIGN_SYSTEM_APP.md §14.222 */
import type * as T from 'three';
import type { Counter, MarketFacts } from '../../../interior/market';
import type { Kit } from './kit';
import { pallet } from './machines';
import { COUNTER, SCALES, TROUBLE } from './marketPlan';
import { arc, tone } from './marketShell';
import type { Matter } from './matter';
import { pipe } from './waterLine';
import { barrier, floodlight, glow, lens, scaffold } from './waterWorks';

/** The lamps of a site keep their light when the square sleeps, as in the water plant. */
const NIGHT = 34;

/** What tells a state at first sight, in the first view and off the ways of everybody. */
export function siteProps(k: Kit, { state, damaged }: Pick<MarketFacts, 'state' | 'damaged'>, lit: boolean) {
  const { x, z, hx, hz } = TROUBLE;
  if (damaged || state === 'repair') {
    k.part('split pipe', () => {
      pipe(k, tone.cobalt, [[x - 0.7, 0.02, z - 0.1], [x - 0.7, 0.8, z - 0.1], [x + 0.7, 0.8, z - 0.1], [x + 0.7, 0.02, z - 0.1]], 0.11);
      k.rod('paint', 0xc8381c, [x - 0.18, 0.8, z - 0.1], [x + 0.18, 0.8, z - 0.1], 0.16, 0.16, 20);
      k.box('shade', 0x0c1114, [x + 0.38, 0.83, z], [0.26, 0.035, 0.04], { rot: [0, 0, 0.25], bevel: 0 });
    });
    barrier(k, x, z, hx, hz, lit ? 7 : NIGHT);
  }
  if (state === 'works') {
    // An arch on its cradle, still in its wrapping: it is not in its place yet.
    k.part('new arch', () => {
      for (const s of [-0.5, 0.5]) k.box('concrete', 0x8a6a45, [x + s, 0.09, z], [0.16, 0.18, 0.7]);
      arc(k, 'panel', tone.pearl, [x, 0.36, z], 0.62, 0.11, 0, Math.PI, 14); for (const a of [0.7, 1.57, 2.44]) k.rod('paint', tone.terra, [x + Math.cos(a) * 0.62 - 0.03, 0.36 + Math.sin(a) * 0.62, z], [x + Math.cos(a) * 0.62 + 0.03, 0.36 + Math.sin(a) * 0.62, z], 0.16, 0.16, 16);
    });
    k.part('building stores', () => k.at([x + 5.1, 0, z + 0.8], 0, (a) => { pallet(a, 1.5, 1.05); for (let i = 0; i < 3; i++) for (const s of [-0.34, 0.34]) a.box('panel', i % 2 ? tone.cobalt : tone.pearl, [s, 0.3 + i * 0.3, 0], [0.62, 0.28, 0.86]); }));
    barrier(k, x, z, hx, hz, NIGHT);
    floodlight(k, x + 1.28, z + 1.15, NIGHT);
  }
  if (state === 'works' || state === 'repair') { scaffold(k, x - 2.45, z + 0.2, 1.4, 0.8, [1.5, 3], NIGHT); floodlight(k, x - 1.3, z + 1.1, NIGHT); }
}

/** The lamps of a stop: two amber ones over a counter at its limit, a red frame round a pan that nothing can fill. */
export function stopLamps(m: Matter, root: T.Group, X: readonly number[], counters: readonly Counter[], lit: boolean) {
  counters.forEach((c, i) => {
    const S = X[i]!, stop = 'stop' in c ? c.stop : null;
    if (!lit || !stop) return;
    const o = lens(m, root, `Lamp ${stop} ${i + 1}`, (k) => {
      if (stop === 'limit') for (const s of [-1, 1]) k.rod('beacon', glow(0xffa21c), [S + s * 1.02, COUNTER.hood + 0.41, COUNTER.z + 0.1], [S + s * 1.02, COUNTER.hood + 0.62, COUNTER.z + 0.1], 0.11, 0.08, 18);
      else {
        const t = 0.07, w = 1.72, low = 0.4, h = 1.95, x = S + SCALES.arm, z = SCALES.z + SCALES.half + 0.04, ink = glow(0xff2f20).multiplyScalar(0.55);
        for (const s of [-1, 1]) { k.box('beacon', ink, [x + (s * (w - t)) / 2, low + h / 2, z], [t, h, 0.03], { bevel: 0 }); k.box('beacon', ink, [x, low + h / 2 + (s * (h - t)) / 2, z], [w - 2 * t, t, 0.03], { bevel: 0 }); }
      }
    });
    o.visible = true;
  });
}
