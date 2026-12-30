/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§24–27 | docs/ANIMATION.md §30 | docs/DAT.md §14.210 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.221 | docs/MANUAL_PLAN.md §10.199 | docs/AUDIO_PLAN.md §18 */
import type { XYZ } from '../atelier';

export const slipMetres = 33;
export const cycleAt = (seconds: number, phase: number) => seconds + 15.7 * phase;

// The point of the bearing at rest, its complete stroke and the time
// between two visits to this end. Picture and local recording share them.
function rail(at: XYZ, span: XYZ, seconds: number, delay = 0) {
  return { at, span, seconds, delay };
}

function trolley(s: number) {
  const d = (s > 0 ? .241 : .252) * Math.SQRT1_2;
  return rail([s*(d-.356),(s > 0 ? .799 : .699)-.025,d-.37],[s*.096,0,.096],12,s > 0 ? 1 : 7);
}

export const rails = {
  bridge: rail([-.283,.498,0],[.566,0,0],12),
  portHoist: trolley(1),
  starboardHoist: trolley(-1),
  upperGauge: rail([-.1285,.549,.364],[.257,0,0],12,3),
  'keelReader/slide': rail([-.296,.219,.222],[.592,0,0],12),
  'highBridge/head': rail([-.245,.613,-.036],[.49,0,0],12,3),
  crownFeed: rail([-.068,.887,-.011],[.136,0,0],8),
  'sectorHead/ram': rail([0,.55,-.176],[0,-.076,0],4,1),
  'sectorFeed/lift': rail([-.347,.298,-.226],[0,.27,0],8),
  caliper: rail([-.255,.535,.011],[.51,0,0],8),
  'boreGauge/reader': rail([-.227,.502,-.1095],[.454,0,0],8),
  'inspection/slide': rail([-.062,.168,.112],[.389,0,0],8),
  'pitProbe/slide': rail([-.204,.2335,.226],[.408,0,0],8),
  heightTest: rail([.173,.574,.282],[0,-.031,0],4,1),
  'proofFrame/yoke': rail([0,.715,-.054],[0,-.076,0],4,1),
};
export type Rail = keyof typeof rails;
export const angleAt = (t: number, period: number, delay = 0) => 2 * Math.PI * (t - delay) / period;
export const travelAt = (angle: number) => .5 - .5 * Math.cos(angle);
