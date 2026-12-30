/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§16–18, 28–29, 32 | docs/ANIMATION.md §31 | docs/DAT.md §14.215 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.226 | docs/MANUAL_PLAN.md §10.204 | docs/AUDIO_PLAN.md §20 */
import { HABITAT } from '@atg/shared';
import { paint as p, TAU, type Atelier, type XYZ } from '../atelier';
import { fitted, slide } from '../architecture/civicMotion';
import { ProductionLine } from '../architecture/stroke';
import { factory } from './factoryStation';
import { across, desk, towards } from './sectionDetails';

/** Two lines of saddles leave an open channel for the reactor.
 * The section is one bay of the habitat, at the scale of the crew. */
function cradles(line: ProductionLine) {
  const a = line.kit;
  line.fixed('hullStocks', () => {
    for (const x of [-.293,0,.293]) {
      a.box(p.carbon,[x,.098,0],[.133,.028,.496]);
      a.box(p.steel,[x,.14,0],[.103,.056,.441]);
      for (const s of [-1,1]) {
        a.box(p.ochre,[x,.186,s*.165],[.086,.036,.091]);
        a.box(p.cobalt,[x,.16,s*.229],[.083,.095,.033]);
      }
    }
    for (const z of [-.165,.165]) {
      a.box(p.slate,[0,.218,z],[.742,.028,.092]);
      for (let k=-2; k<=2; k++) a.lamp(p.amber,[.143*k,.219,z+Math.sign(z)*.048],[.047,.012,.004]);
    }
  });
  line.fixed('seamTrack', () => {
    for (const s of [-1,1]) {
      a.box(p.frost,[s*.391,.152,.257],[.048,.136,.096]);
      a.box(p.ochre,[s*.391,.221,.257],[.06,.02,.1]);
    }
    a.box(p.carbon,[0,.175,.273],[.773,.046,.039]);
    a.box(p.brass,[0,.205,.273],[.766,.014,.026]);
  });
  slide(line,'seamTrack/head',[.624,0,0],12,()=>{
    a.box(p.mint,[-.312,.236,.273],[.087,.048,.062]);
    a.drum(p.brass,[-.312,.273,.273],.027,.058,.027,12,towards);
    a.beam(p.frost,[-.312,.273,.247],[-.312,.273,.204],.013,.005);
    a.lamp(p.blue,[-.312,.273,.198],[.008,.008,.006]);
  });
}

/** An installed colonizer retains its octagonal seed vault, glazed
 * tiers and tie rods. The small sled is 1.92 m across. */
function core(a: Atelier, [x,y,z]: XYZ) {
  a.box(p.slate,[x,y+.006,z],[.128,.012,.104]);
  a.drum(p.pearl,[x,y+.022,z],.05,.021,.045,8);
  a.drum(p.mint,[x,y+.047,z],.043,.032,.044,8);
  a.drum(p.brass,[x,y+.066,z],.047,.008,.047,8);
  a.drum(p.glass,[x,y+.088,z],.044,.036,.024,8);
  a.drum(p.brass,[x,y+.113,z],.025,.014,.009,8);
  for (let k=0;k<4;k++) {
    const t = TAU*k/4, c = Math.cos(t), s = Math.sin(t);
    a.beam(p.frost,[x+.044*c,y+.069,z+.044*s],[x+.024*c,y+.106,z+.024*s],.003);
  }
}

function bay(line: ProductionLine) {
  const a = line.kit;
  fitted(line,'hullFrame',[0,.232,0],q=>!!q.civic?.piece,()=>{
    for (const s of [-1,1]) {
      const z = s*.148;
      a.box(p.steel,[0,.244,z],[.718,.024,.083]);
      a.box(p.ochre,[0,.324,z],[.718,.024,.083]);
      for (let k=-2;k<=2;k++) {
        const x = .143*k;
        a.box(p.pearl,[x,.345,s*.122],[.135,.018,.119]);
        for (const d of [-1,1]) a.beam(p.frost,[x,.255,z],[x+d*.063,.313,z],.007);
      }
    }
    for (const x of [-.285,0,.285])
      a.box(p.cobalt,[x,.292,0],[.042,.027,.293]);
  });
  const row = HABITAT.price.cores / 2;
  for (let i=0; i<HABITAT.price.cores; i++) {
    const base: XYZ = [(i%row-(row-1)/2)*.143,.354,i<row ? .122 : -.122];
    fitted(line,'hullCores/' + i,base,q=>(q.civic?.cores ?? 0) > i,()=>core(a,base));
  }
  fitted(line,'reactorPod',[0,.3055,0],q=>q.civic?.piece === 'lift',()=>{
    a.box(p.slate,[0,.316,0],[.38,.021,.082]);
    a.drum(p.frost,[0,.38,0],.055,.349,.055,16,across);
    for (let k=-2;k<=2;k++)
      a.drum(k%2 ? p.cobalt : p.brass,[.063*k,.38,0],.059,.024,.059,16,across);
    for (const s of [-1,1])
      a.drum(p.mint,[s*.188,.38,0],.038,.036,.038,12,across);
  });
}

function gauge(line: ProductionLine) {
  const a = line.kit, x = -.259, z = -.337;
  line.fixed('moduleGauge', () => {
    a.box(p.slate,[x,.105,z],[.24,.042,.148]);
    a.box(p.pearl,[x,.375,z],[.135,.507,.064]);
    a.box(p.carbon,[x,.401,z+.037],[.113,.42,.015]);
    for (let i=0;i<10;i++)
      a.box(p.ochre,[x-.032,.213+i*.041,z+.046],[.029,.01,.004]);
    a.box(p.cobalt,[x,.644,z],[.166,.045,.105]);
  });
  slide(line,'moduleGauge/slide',[0,.305,0],10,()=>{
    a.box(p.steel,[x+.031,.239,z+.066],[.055,.066,.043]);
    a.box(p.brass,[x+.079,.239,z+.094],[.129,.032,.024]);
    a.lamp(p.ice,[x+.136,.239,z+.11],[.012,.013,.008]);
  });
}

function beam(line: ProductionLine) {
  const a = line.kit;
  line.fixed('hullBridge', () => {
    for (const s of [-1,1]) {
      const x = s*.402;
      a.box(p.slate,[x,.099,-.078],[.084,.03,.452]);
      a.box(p.cobalt,[x,.431,-.116],[.056,.647,.144]);
      a.box(p.pearl,[x,.434,-.036],[.061,.618,.024]);
      a.beam(p.brass,[x,.113,.113],[x,.59,-.033],.014);
      a.box(p.ochre,[x,.741,-.01],[.084,.05,.255]);
    }
    a.box(p.steel,[0,.749,0],[.744,.044,.114]);
    a.box(p.pearl,[0,.784,0],[.849,.026,.153]);
    for (let i=-5;i<=5;i++)
      a.box(i%2 ? p.ochre : p.carbon,[.067*i,.749,.06],[.034,.029,.006],[0,0,-.36]);
  });
  slide(line,'hullBridge/trolley',[.54,0,0],12,()=>{
    a.box(p.ochre,[-.27,.696,0],[.137,.062,.141]);
    a.drum(p.slate,[-.27,.69,.072],.024,.012,.024,12,towards);
    for (const s of [-1,1]) {
      const x = -.27+s*.04;
      a.beam(p.steel,[x,.665,0],[x,.563,0],.006);
      a.box(p.terra,[x,.544,0],[.018,.048,.044]);
    }
    a.box(p.frost,[-.27,.566,0],[.112,.024,.052]);
    a.lamp(p.ice,[-.27,.568,.03],[.028,.012,.008]);
  });
}

export const createHabitatBerth = factory('artificial_planet_yard', (level,a) => {
  const line = new ProductionLine(a,level);
  cradles(line);
  bay(line);
  if (level >= 2) gauge(line);
  if (level >= 3) beam(line);
  desk(line,'civicDesk',[.251,.084,.404]);
  return line;
},'civicDeck');
