/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§24–27 | docs/ANIMATION.md §30 | docs/DAT.md §14.210 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.221 | docs/MANUAL_PLAN.md §10.199 | docs/AUDIO_PLAN.md §19 */
import { paint as p, type XYZ } from '../atelier';
import { axial, both, pulley, type YardLine } from './yardLine';
import { article } from './yardStock';

type Bench = 'fittingBench' | 'callerBench' | 'armourTest';

/** The three small testers have their own drive and a stock-sized seat.
 * The origin is at the centre of the base. The drive stands on the left. */
export function bench(line: YardLine, name: Bench, [x, y, z]: XYZ, key?: string, k = 1, close = true) {
  const a = line.kit;
  const at = (u: number, v: number, w = 0): XYZ => [x+k*u,y+k*v,z+k*w];
  const box = (c: number, pos: XYZ, w: number, h: number, d: number) => a.box(c,pos,[k*w,k*h,k*d]);
  line.fixed(name, () => {
    box(p.carbon,at(0,.01),.293,.02,.168);
    if (name === 'callerBench') {
      a.drum(p.cobalt,at(.055,.058),.074*k,.076*k,.061*k,12);
      a.drum(p.brass,at(.055,.101),.08*k,.01*k,.08*k,12);
    } else {
      box(name === 'armourTest' ? p.mint : p.ochre,at(.055,.059),.152,.078,.131);
      box(p.slate,at(.055,.102),.175,.008,.153);
    }
    box(p.steel,at(-.086,.089,-.026),.103,.138,.084);
    box(p.pearl,at(-.086,.174,-.026),.108,.032,.087);
    a.drum(p.joint,at(-.086,.101,.02),.023*k,.008*k,.023*k,10,axial);
    if (close) {
      for (const d of both) box(p.brass,at(.055+d*.079,.12),.012,.028,.132);
      for (let i = 0; i < 3; i++) box(p.joint,at(-.086,.164+.009*i,-.071),.071,.004,.004);
    }
  });
  line.indicator(name,at(-.086,.176,.02),[k*.071,k*.011,k*.004],'bench',p.amber);
  pulley(line, name + '/spindle', at(-.086,.101,.042), .049*k, .036*k, 3, 'bench');
  if (key) line.seat(name + '/article', () => article(a, at(.055,.106), key, k));
}
