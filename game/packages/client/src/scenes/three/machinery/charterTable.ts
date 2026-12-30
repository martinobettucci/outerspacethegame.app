/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§16–18, 28–29, 32 | docs/ANIMATION.md §31 | docs/DAT.md §14.215 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.226 | docs/MANUAL_PLAN.md §10.204 | docs/AUDIO_PLAN.md §20 */
import { paint as p, TAU } from '../atelier';
import { cycle, slide } from '../architecture/civicMotion';
import { up } from '../architecture/motionPlan';
import { ProductionLine } from '../architecture/stroke';
import { factory } from './factoryStation';
import { desk, towards } from './sectionDetails';

/** A blank reading surface under the bridge. Only the test lines
 * engraved in the glass are public, even after ratification. */
function charter(line: ProductionLine) {
  const a = line.kit;
  line.fixed('charterGlass', () => {
    for (const x of [-.338,.175]) {
      a.box(p.joint,[x,.098,.064],[.126,.028,.45]);
      a.box(p.cobalt,[x,.165,.064],[.084,.126,.391]);
      a.box(p.brass,[x,.167,.262],[.057,.086,.011]);
      for (const z of [-.085,.211]) a.box(p.slate,[x,.159,z],[.107,.11,.027]);
    }
    a.box(p.pearl,[-.081,.241,.064],[.702,.038,.452]);
    a.box(p.carbon,[-.081,.265,.064],[.588,.01,.349]);
    a.box(p.glass,[-.081,.276,.064],[.5,.012,.327]);
    for (const s of [-1,1]) {
      a.box(p.brass,[-.081+s*.249,.283,.064],[.008,.004,.328]);
      for (let k=0; k<6; k++)
        a.box(p.mint,[-.081+.123*s,.284,-.048+.036*k],[.162,.003,.008]);
      for (const x of [-.397,.235]) a.lamp(p.ice,[x,.262,.064+s*.121],[.022,.004,.045]);
    }
  });
  line.fixed('charterReader', () => {
    for (const z of [-.136,.264]) {
      a.box(p.steel,[-.081,.28,z],[.649,.04,.027]);
      a.box(p.brass,[-.081,.304,z],[.646,.008,.024]);
      for (const x of [-.391,.229]) a.box(p.ochre,[x,.299,z],[.032,.078,.043]);
    }
  });
  slide(line,'charterReader/scan',[.486,0,0],12,()=>{
    for (const z of [-.136,.264]) {
      a.box(p.cobalt,[-.324,.335,z],[.061,.054,.047]);
      a.drum(p.brass,[-.324,.337,z+.025],.016,.005,.016,12,towards);
    }
    a.box(p.frost,[-.324,.362,.064],[.057,.03,.454]);
    a.box(p.black,[-.324,.336,.064],[.036,.022,.343]);
    a.lamp(p.blue,[-.324,.322,.064],[.026,.006,.326]);
    for (const z of [-.068,.064,.196]) a.lamp(p.ice,[-.324,.38,z],[.016,.006,.045]);
  });
}

/** Read the dies on a revolving rack. They never touch a document. */
function seals(line: ProductionLine) {
  const a = line.kit, x = .354, z = -.044;
  line.fixed('sealRack', () => {
    a.box(p.carbon,[x,.101,z],[.154,.034,.318]);
    a.drum(p.pearl,[x,.278,z],.086,.32,.067,8);
    a.drum(p.cobalt,[x,.448,z],.082,.02,.082,12);
    for (const s of [-1,1]) a.beam(p.brass,[x+s*.063,.118,z+.113],[x+s*.051,.415,z+.04],.009);
    a.lamp(p.amber,[x,.316,z+.083],[.064,.037,.008]);
  });
  line.turn('sealRack/dies',[x,.462,z],up,-Math.PI,Math.PI,q=>cycle(q.time,12),()=>{
    a.drum(p.brass,[x,.468,z],.099,.02,.101,24);
    a.drum(p.slate,[x,.526,z],.084,.102,.084,8);
    a.drum(p.pearl,[x,.585,z],.096,.016,.088,16);
    for (let i=0; i<8; i++) {
      const t = TAU*i/8;
      a.box(i%2 ? p.ochre : p.frost,[x+.084*Math.sin(t),.526,z+.084*Math.cos(t)],
        [.037,.041,.013],[0,t,Math.PI/4]);
    }
    a.drum(p.brass,[x,.616,z],.044,.046,.017,8);
  });
}

function archive(line: ProductionLine) {
  const a = line.kit;
  line.fixed('charterFiles', () => {
    a.box(p.slate,[-.072,.106,-.319],[.702,.044,.197]);
    a.box(p.cobalt,[-.072,.426,-.35],[.638,.6,.098]);
    for (const x of [-.39,.246])
      a.box(p.pearl,[x,.446,-.31],[.05,.64,.164]);
    for (let k=0; k<6; k++) {
      const y = .18+.1*k;
      a.box(p.brass,[-.072,y-.043,-.299],[.595,.012,.12]);
      for (const x of [-.239,.095]) {
        a.box(p.frost,[x,y,-.28],[.235,.071,.084]);
        a.box(p.carbon,[x,y+.01,-.234],[.136,.013,.012]);
        a.lamp(k%2 ? p.amber : p.ice,[x,y-.015,-.234],[.04,.008,.005]);
      }
    }
    a.box(p.pearl,[-.072,.746,-.312],[.69,.041,.18]);
    a.box(p.brass,[-.072,.746,-.216],[.053,.053,.014],[0,0,Math.PI/4]);
    a.box(p.black,[-.072,.42,-.263],[.058,.59,.049]);
  });
  slide(line,'charterFiles/lift',[0,.48,0],12,()=>{
    a.box(p.ochre,[-.072,.182,-.22],[.067,.073,.037]);
    a.box(p.steel,[-.072,.182,-.194],[.163,.041,.018]);
    for (const x of [-.135,-.009]) a.lamp(p.blue,[x,.182,-.18],[.028,.018,.01]);
  });
}

export const createCharterTable = factory('faction_hq', (level,a) => {
  const line = new ProductionLine(a,level);
  charter(line);
  if (level >= 2) seals(line);
  if (level >= 3) archive(line);
  desk(line,'civicDesk',[.35,.084,.368]);
  return line;
},'civicDeck');
