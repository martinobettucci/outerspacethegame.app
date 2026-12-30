/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§16–18, 28–29, 32 | docs/ANIMATION.md §31 | docs/DAT.md §14.215 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.226 | docs/MANUAL_PLAN.md §10.204 | docs/AUDIO_PLAN.md §20 */
import { CASINO_HOUSE_BONUS } from '@atg/shared';
import { paint as p, TAU, type XYZ } from '../atelier';
import { cycle, slide } from '../architecture/civicMotion';
import { face } from '../architecture/motionPlan';
import { ProductionLine } from '../architecture/stroke';
import { factory } from './factoryStation';
import { across, desk, towards } from './sectionDetails';

/** A cut calculating drum. The three coloured sleeves turn as one
 * between fixed cheeks. There is no coin feed or wager. */
function drum(line: ProductionLine) {
  const a = line.kit, x = -.108, y = .317, z = -.047;
  line.fixed('feeBearings', () => {
    a.box(p.joint,[x,.098,z],[.636,.028,.4]);
    a.box(p.terra,[x,.12,z],[.628,.016,.385]);
    for (const s of [-1,1]) {
      const u = x + s * .273;
      a.box(p.pearl,[u,.22,z],[.052,.19,.176]);
      for (const d of [-1,1]) {
        a.beam(p.brass,[u,.129,z + d*.14],[u,.307,z + d*.042],.016);
        a.box(p.carbon,[u,.173,z + .09*d],[.034,.058,.01]);
      }
      a.drum(p.slate,[u,y,z],.085,.06,.085,18,across);
      a.drum(p.ochre,[u+s*.034,y,z],.055,.013,.055,16,across);
    }
  });
  line.turn('feeDrum/shaft',[x,y,z],[1,0,0],-Math.PI,Math.PI,q=>cycle(q.time,15),()=>{
    a.drum(p.steel,[x,y,z],.041,.486,.041,12,across);
    a.drum(p.carbon,[x,y,z],.102,.448,.102,24,across);
    for (const s of [-1,1]) {
      a.drum(p.brass,[x+s*.219,y,z],.154,.019,.154,32,across);
      a.drum(p.frost,[x+s*.176,y,z],.129,.062,.129,24,across);
    }
    for (let k = -1; k <= 1; k++) {
      const u = x + k * .093;
      a.drum(k ? p.terra : p.mint,[u,y,z],.141,.088,.141,24,across);
      for (let j = 0; j < 20; j++) {
        const t = TAU*j/20 + k*.15, v = y + .142*Math.sin(t), w = z + .142*Math.cos(t);
        a.box(j%5 ? p.pearl : p.ochre,[u,v,w],[j%5 ? .043 : .078,.009,.006],[-t,0,0]);
      }
    }
  });
}

/** Read the relative increase against the base house fee. A pointer
 * on a detent stays there while the calibration drum runs. */
function index(line: ProductionLine) {
  const a = line.kit, x = -.135, y = .239, z = .292;
  line.fixed('houseIndex', () => {
    a.box(p.slate,[x,.103,z],[.315,.038,.16]);
    a.box(p.steel,[x,.16,z],[.108,.099,.063]);
    a.drum(p.brass,[x,y,z],.13,.061,.13,32,towards);
    a.drum(p.pearl,[x,y,z+.034],.116,.007,.116,32,towards);
    for (let j = -6; j <= 6; j++) {
      const t = j*.18;
      a.box(j%4 === 2 || j%4 === -2 ? p.terra : p.steel,
        [x+.099*Math.sin(t),y+.099*Math.cos(t),z+.04],[.006,.019,.004],[0,0,-t]);
    }
    const angle = -1.08 + 14.4 * CASINO_HOUSE_BONUS * line.level;
    a.box(p.terra,[x+.041*Math.sin(angle),y+.041*Math.cos(angle),z+.046],[.009,.09,.005],[0,0,-angle]);
    a.drum(p.black,[x,y,z+.049],.016,.009,.016,12,towards);
    for (const side of [-1,1]) a.lamp(p.amber,[x+.125*side,.105,z+.083],[.023,.01,.006]);
  });
}

function gear(line: ProductionLine) {
  const a = line.kit, x = .311, y = .384, z = .076;
  line.fixed('feeGear', () => {
    a.box(p.carbon,[x,.105,z],[.204,.042,.301]);
    a.box(p.terra,[x,.253,z-.066],[.112,.255,.071]);
    a.drum(p.steel,[x,y,z-.063],.129,.073,.129,20,towards);
    for (const s of [-1,1])
      a.beam(p.brass,[x+s*.084,.127,z+.105],[x+s*.04,.238,z-.02],.011);
  });
  line.turn('feeGear/wheel',[x,y,z],face,-Math.PI,Math.PI,q=>-cycle(q.time,10),()=>{
    a.drum(p.frost,[x,y,z],.036,.053,.036,12,towards);
    a.hoop(p.brass,[x,y,z],.106,.013,[0,0,0]);
    for (let k = 0; k < 18; k++) {
      const t = TAU*k/18, c = Math.cos(t), s = Math.sin(t);
      a.box(k%6 ? p.brass : p.pearl,[x+c*.124,y+s*.124,z],[.024,.018,.024],[0,0,t]);
      if (!(k%3)) a.beam(p.ochre,[x,y,z],[x+.106*c,y+.106*s,z],.01);
    }
  });
}

function comparator(line: ProductionLine) {
  const a = line.kit;
  line.fixed('feeRule', () => {
    for (const s of [-1,1]) {
      a.box(p.slate,[s*.325,.099,-.324],[.137,.03,.165]);
      a.box(p.pearl,[s*.325,.376,-.324],[.072,.551,.085]);
      a.box(p.brass,[s*.325,.426,-.277],[.047,.438,.013]);
      a.box(p.terra,[s*.325,.677,-.324],[.105,.093,.122]);
    }
    a.box(p.carbon,[0,.64,-.314],[.609,.098,.077]);
    a.box(p.brass,[0,.699,-.314],[.614,.02,.104]);
    for (let k=-10; k<=10; k++)
      a.lamp(k%5 ? p.amber : p.ice,[.026*k,.644,-.272],[.008,k%5 ? .023 : .059,.005]);
  });
  slide(line,'feeRule/reader',[.45,0,0],10,()=>{
    a.box(p.mint,[-.225,.728,-.3],[.08,.038,.136]);
    a.box(p.frost,[-.225,.679,-.233],[.039,.113,.021]);
    a.lamp(p.ice,[-.225,.631,-.219],[.012,.013,.008]);
  });
}

export const createFeeEngine = factory('casino', (level,a) => {
  const line = new ProductionLine(a,level);
  drum(line);
  index(line);
  if (level >= 2) gear(line);
  if (level >= 3) comparator(line);
  const position: XYZ = [.239,.084,.368];
  desk(line,'civicDesk',position);
  return line;
},'civicDeck');
