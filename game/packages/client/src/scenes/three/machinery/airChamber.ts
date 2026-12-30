/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§16–18, 28–29, 32 | docs/ANIMATION.md §31 | docs/DAT.md §14.215 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.226 | docs/MANUAL_PLAN.md §10.204 | docs/AUDIO_PLAN.md §20 */
import { paint as p, TAU, type XYZ } from '../atelier';
import { cycle, fitted, slide } from '../architecture/civicMotion';
import { face, up } from '../architecture/motionPlan';
import { ProductionLine } from '../architecture/stroke';
import { factory } from './factoryStation';
import { desk, jacket, towards } from './sectionDetails';

/** Slice the pressure casing on the inspection side. Leave a complete
 * annulus between the two bearings for the rotating vanes. */
function chamber(line: ProductionLine) {
  const a = line.kit, x = -.082, z = -.051;
  line.fixed('airShell', () => {
    a.drum(p.slate,[x,.11,z],.234,.052,.223,24);
    a.drum(p.ochre,[x,.146,z],.22,.02,.22,24);
    a.drum(p.carbon,[x,.166,z],.198,.02,.19,24);
    jacket(a,[x,.389,z],.202,.464);
    for (const s of [-1,1]) {
      a.box(p.steel,[x+s*.186,.388,z+.092],[.023,.46,.025]);
      a.lamp(p.ice,[x+s*.186,.396,z+.107],[.008,.282,.005]);
    }
    for (const y of [.271,.496,.611])
      a.hoop(p.brass,[x,y,z],.21,.011,[Math.PI/2,0,0],false,Math.PI*2);
  });
  line.turn('swirlHead/vanes',[x,.183,z],up,-Math.PI,Math.PI,q=>cycle(q.time,2.5),()=>{
    a.drum(p.mint,[x,.19,z],.162,.028,.162,24);
    for (let k=0; k<12; k++) {
      const t = TAU*k/12;
      a.box(k%3 ? p.steel : p.pearl,[x+.112*Math.sin(t),.225,z+.112*Math.cos(t)],
        [.013,.047,.084],[0,t+.34,0]);
    }
    a.drum(p.brass,[x,.236,z],.072,.068,.047,16);
    a.drum(p.black,[x,.276,z],.052,.012,.052,16);
    a.drum(p.frost,[x,.298,z],.037,.032,.018,12);
  });
  const heart: XYZ = [x,.429,z];
  fitted(line,'airField',heart,q=>q.civic?.piece === 'field',()=>{
    a.ball(p.plasma,heart,[.083,.095,.083],true);
    for (let k=0;k<3;k++) {
      const t = TAU*k/3;
      a.hoop(p.ice,heart,.104,.004,[.47,t,.25],true);
    }
    a.beam(p.blue,[x,.318,z],[x,.349,z],.005,.014,true);
  });
}

function intake(line: ProductionLine) {
  const a = line.kit, x = -.126, y = .212, z = .336;
  line.fixed('airInlet', () => {
    a.box(p.slate,[x,.105,z-.033],[.438,.042,.217]);
    for (const s of [-1,1]) {
      const u = x + s*.111;
      a.drum(p.cobalt,[u,y,z-.033],.102,.099,.094,16,towards);
      a.drum(p.carbon,[u,y,z+.022],.092,.011,.092,20,towards);
      a.hoop(p.ochre,[u,y,z+.036],.092,.009,[0,0,0]);
      a.beam(p.frost,[u,y,z-.081],[u,y,.127],.049,.038,false,12);
    }
  });
  for (const s of [-1,1]) {
    const u = x + s*.111;
    line.turn('airInlet/' + s,[u,y,z+.043],face,-Math.PI,Math.PI,q=>s*cycle(q.time,5/6),()=>{
      a.drum(p.brass,[u,y,z+.044],.021,.028,.021,12,towards);
      for (let k=0;k<7;k++) {
        const t = TAU*k/7;
        a.box(k ? p.pearl : p.mint,[u+.048*Math.cos(t),y+.048*Math.sin(t),z+.043],
          [.062,.023,.009],[0,0,t+.22]);
      }
    });
  }
}

function returnLine(line: ProductionLine) {
  const a = line.kit, x = .294, z = -.048;
  line.fixed('airReturn', () => {
    a.box(p.carbon,[x,.108,z],[.24,.048,.367]);
    for (const side of [-1,1]) {
      const u = x + .068*side;
      a.drum(p.mint,[u,.27,z],.055,.282,.055,16);
      a.ball(p.pearl,[u,.411,z],[.055,.046,.055]);
      for (const y of [.16,.302,.395]) a.drum(p.brass,[u,y,z],.06,.018,.06,16);
      a.beam(p.frost,[u,.426,z],[u,.54,z],.017);
      a.beam(p.frost,[u,.54,z],[u,.54,-.307],.017);
      a.beam(p.ochre,[u,.54,-.307],[.065,.54,-.307],.017);
    }
    a.beam(p.frost,[.065,.54,-.307],[.012,.54,-.205],.017);
    a.box(p.steel,[x,.265,z+.089],[.213,.236,.024]);
    a.box(p.glass,[x,.265,z+.103],[.153,.191,.005]);
    for (let i=0;i<6;i++) a.box(p.frost,[x-.057,.185+i*.032,z+.108],[.023,.005,.004]);
  });
  slide(line,'airReturn/level',[0,.145,0],5,()=>{
    a.lamp(p.blue,[x+.009,.195,z+.111],[.096,.018,.007]);
  });
}

function injector(line: ProductionLine) {
  const a = line.kit, x = -.082, z = -.051;
  line.fixed('airCrown', () => {
    a.drum(p.pearl,[x,.644,z],.211,.045,.147,24);
    a.drum(p.carbon,[x,.68,z],.141,.03,.127,24);
    for (let i=0; i<10; i++) {
      const t = TAU*i/10;
      a.beam(p.ochre,[x+.139*Math.sin(t),.656,z+.139*Math.cos(t)],
        [x+.079*Math.sin(t),.807,z+.079*Math.cos(t)],.01);
    }
    a.drum(p.steel,[x,.808,z],.1,.033,.1,18);
    a.drum(p.brass,[x,.844,z],.083,.04,.055,18);
    a.lamp(p.plasma,[x,.871,z],[.051,.014,.051]);
  });
  slide(line,'airCrown/nozzle',[0,-.022,0],4,()=>{
    a.drum(p.brass,[x,.596,z],.075,.034,.052,20);
    a.drum(p.cobalt,[x,.576,z],.051,.014,.041,16);
    a.lamp(p.ice,[x,.565,z],[.044,.008,.044]);
  });
}

export const createAirChamber = factory('terraformer', (level,a) => {
  const line = new ProductionLine(a,level);
  chamber(line);
  intake(line);
  if (level >= 2) returnLine(line);
  if (level >= 3) injector(line);
  desk(line,'civicDesk',[.267,.084,.368]);
  return line;
},'civicDeck');
