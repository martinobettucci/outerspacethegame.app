/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§24–27 | docs/ANIMATION.md §30 | docs/DAT.md §14.210 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.221 | docs/MANUAL_PLAN.md §10.199 | docs/AUDIO_PLAN.md §19 */
import { paint as p, type XYZ } from '../atelier';
import { bench } from '../architecture/yardBench';
import { axial, both, pulley } from '../architecture/yardLine';
import { sector } from '../architecture/yardStock';
import { desk } from './sectionDetails';
import { assemblyFloor } from './yardStation';

export const createArcLine = assemblyFloor('stargate_yard', (line, fit) => {
  const a = line.kit, y = .294, z = -.047;
  // Radial pads on the outside of the bend. The inner face of each
  // pad meets the outer face of one stave, even on the end slopes.
  line.fixed('sectorBed', () => {
    a.box(p.carbon,[0,.111,z],[.724,.054,.282]);
    a.box(p.steel,[0,.154,z],[.671,.032,.221]);
    for (let i = -5; i <= 5; i++) {
      const t = i*.152, rot: XYZ = [0,0,t];
      const at = (r: number, d = 0): XYZ => [r*Math.sin(t),y+.424-r*Math.cos(t),z+d];
      a.box(p.slate,at(.469),[.068,.064,.185],rot);
      a.box(p.brass,at(.4305),[.058,.013,.149],rot);
      a.drum(p.frost,at(.47,.1),.017,.015,.017,10,axial);
      a.drum(p.joint,at(.47,.11),.008,.005,.008,6,axial);
      for (const s of both) {
        const seat = at(.493,s*.066);
        a.beam(i%2 === 0 ? p.cobalt : p.steel, [seat[0]*.9,.167,seat[2]],seat,.018,.024,false,8);
      }
    }
    for (const s of both) {
      a.box(p.ochre,[s*.345,.179,.093],[.047,.19,.04]);
      a.beam(p.slate,[s*.343,.27,.09],[s*.322,.359,.02],.015);
    }
  });
  const piece = fit.part;
  if (piece?.kind === 'sector') line.seat('sectorBed/part', () => sector(a,[0,y,z],piece,true));
  line.fixed('arcRoll', () => {
    a.box(p.slate,[0,.136,.096],[.353,.104,.089]);
    a.box(p.ochre,[0,.189,.096],[.27,.079,.081]);
    a.drum(p.carbon,[0,.206,.142],.052,.016,.052,16,axial);
    for (const s of both) {
      a.box(p.steel,[s*.166,.11,.187],[.062,.052,.11]);
      a.box(p.pearl,[s*.166,.154,.174],[.046,.036,.047]);
      a.drum(p.brass,[s*.166,.182,.174],.015,.043,.015,8,axial);
    }
  });
  pulley(line, 'arcRoll/wheel',[0,.206,.18],.113,.06,6);
  line.indicator('arcRoll',[.166,.152,.201],[.025,.012,.005]);

  line.fixed('sectorHead', () => {
    a.box(p.carbon,[0,.122,-.3],[.267,.076,.184]);
    a.box(p.cobalt,[0,.384,-.301],[.13,.448,.112]);
    a.box(p.slate,[0,.623,-.294],[.198,.038,.153]);
    for (const s of both) {
      a.drum(p.frost,[s*.071,.451,-.226],.015,.37,.015,10);
      a.drum(p.brass,[s*.071,.263,-.226],.022,.028,.022,10);
      a.beam(p.steel,[s*.113,.134,-.366],[s*.041,.536,-.322],.013);
    }
    for (let i = 0; i < 7; i++) a.box(p.ice,[0,.33+i*.04,-.243],[.056,.008,.004]);
  });
  line.slide('sectorHead/ram', () => {
    a.box(p.steel,[0,.55,-.176],[.17,.094,.069]);
    a.box(p.ochre,[0,.552,-.072],[.108,.06,.154]);
    for (const s of both) a.box(p.pearl,[s*.052,.563,-.067],[.014,.049,.169]);
    a.drum(p.carbon,[0,.507,z],.05,.034,.05,12);
    a.drum(p.brass,[0,.491,z],.039,.016,.034,12);
    a.drum(p.glass,[0,.48,z],.024,.006,.024,12);
    a.box(p.slate,[0,.555,.008],[.088,.017,.007]);
  });
  bench(line,'callerBench',[.271,.084,.359],fit.article);
  desk(line,'yardDesk',[-.327,.084,.392]);

  if (line.level >= 2) {
    line.fixed('sectorFeed', () => {
      a.box(p.slate,[-.347,.113,-.274],[.191,.058,.232]);
      for (const s of both) {
        const x = -.347+s*.061;
        a.box(p.steel,[x,.429,-.296],[.041,.574,.062]);
        a.box(p.pearl,[x,.454,-.26],[.018,.474,.01]);
        a.box(p.cobalt,[x,.7,-.29],[.054,.06,.09]);
      }
      a.box(p.slate,[-.347,.743,-.285],[.195,.026,.106]);
      for (let i = 0; i < 6; i++)
        a.beam(p.ochre, [-.407,.156+i*.091,-.32],[-.287,.247+i*.091,-.32],.009);
      a.drum(p.brass,[-.347,.76,-.28],.036,.022,.031,16);
    });
    line.slide('sectorFeed/lift', () => {
      a.box(p.cobalt,[-.347,.298,-.226],[.156,.098,.058]);
      a.box(p.pearl,[-.347,.332,-.201],[.181,.026,.092]);
      for (const s of both) {
        a.box(p.ochre,[-.347+.064*s,.357,-.193],[.028,.024,.05]);
        a.drum(p.brass,[-.347+.064*s,.36,-.159],.01,.018,.01,8,axial);
      }
      a.box(p.glass,[-.347,.291,-.195],[.098,.023,.004]);
    });
  }
  if (line.level === 3) {
    line.fixed('rimSight', () => {
      a.drum(p.slate,[.325,.124,-.295],.099,.08,.096,16);
      a.drum(p.pearl,[.325,.47,-.295],.059,.612,.048,16);
      for (let i = 0; i < 5; i++)
        a.drum(p.cobalt,[.325,.388+i*.085,-.295],.064,.028,.064,16);
      a.box(p.slate,[.325,.781,-.162],[.144,.034,.38]);
      for (const s of both) a.beam(p.brass,[.325+s*.039,.578,-.293],[.325+s*.054,.77,-.178],.012);
      a.drum(p.ochre,[.325,.754,-.043],.054,.02,.054,12);
    });
    line.spin('rimSight/scope',[.325,.698,-.043],[0,1,0],8,() => {
      a.drum(p.carbon,[.325,.733,-.043],.036,.022,.036,12);
      a.box(p.pearl,[.325,.69,-.043],[.192,.064,.075]);
      for (const s of both) {
        a.drum(p.cobalt,[.325+s*.069,.649,-.043],.029,.018,.026,12);
        a.drum(p.glass,[.325+s*.069,.636,-.043],.02,.008,.02,12);
      }
      a.box(p.terra,[.389,.69,-.002],[.038,.052,.007]);
    });
  }
});
