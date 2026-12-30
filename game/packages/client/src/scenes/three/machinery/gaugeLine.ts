/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§24–27 | docs/ANIMATION.md §30 | docs/DAT.md §14.210 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.221 | docs/MANUAL_PLAN.md §10.199 | docs/AUDIO_PLAN.md §18 */
import { paint as p } from '../atelier';
import { axial, both } from '../architecture/yardLine';
import { weapon } from '../architecture/yardStock';
import { desk } from './sectionDetails';
import { assemblyFloor } from './yardStation';

export const createGaugeLine = assemblyFloor('weapon_foundry', (line, fit) => {
  const a = line.kit;
  line.fixed('weaponSeat', () => {
    for (const s of both) {
      a.box(p.carbon,[s*.218,.102,.056],[.16,.036,.414]);
      a.box(p.terra,[s*.218,.152,.04],[.113,.064,.295]);
      for (let i = 0; i < 3; i++)
        a.box(p.brass,[s*.218,.132+i*.019,.19],[.094,.009,.006]);
    }
    a.box(p.slate,[0,.196,.059],[.637,.024,.37]);
    a.box(p.steel,[0,.222,.042],[.619,.028,.239]);
    a.box(p.joint,[0,.239,.042],[.495,.006,.187]);
    for (const s of both) {
      a.box(p.frost,[s*.271,.26,.042],[.041,.048,.221]);
      a.box(p.ochre,[s*.25,.27,.042],[.01,.028,.18]);
      a.drum(p.brass,[s*.271,.291,.042],.017,.014,.017,6);
      a.box(p.ochre,[0,.221,.042+s*.158],[.618,.026,.034]);
      for (let i = -7; i <= 7; i++)
        a.box(i % 2 ? p.joint : p.pearl,[i*.038,.235,.042+s*.158],[.011,.002,.033], [0,s*.45,0]);
    }
    a.box(p.carbon,[0,.146,.19],[.24,.076,.079]);
    for (let i = 0; i < 4; i++) a.box(p.steel,[0,.131+i*.013,.233],[.219,.005,.007]);
  });
  const piece = fit.part;
  if (piece?.kind === 'weapon') line.seat('weaponSeat/part', () => weapon(a,[0,.242,.042],piece.key,true));

  // The head rides the face of the straight guide. The open space below
  // its lower window clears even the largest barrel collars.
  line.fixed('boreGauge', () => {
    for (const s of both) {
      a.box(p.carbon,[s*.259,.272,-.183],[.059,.376,.071]);
      a.box(p.frost,[s*.259,.298,-.183],[.068,.183,.081]);
      a.box(p.ochre,[s*.259,.464,-.183],[.076,.046,.09]);
      a.box(p.terra,[s*.309,.502,-.142],[.032,.094,.1]);
    }
    a.box(p.joint,[0,.502,-.179],[.604,.075,.059]);
    for (const s of both) a.box(p.frost,[0,.502+s*.024,-.142],[.585,.012,.015]);
  });
  line.slide('boreGauge/reader', () => {
    const x = -.227;
    a.box(p.carbon,[x,.502,-.1095],[.121,.089,.05]);
    a.box(p.ochre,[x,.504,-.015],[.091,.055,.139]);
    a.drum(p.slate,[x,.502,.043],.064,.079,.059,10);
    a.drum(p.frost,[x,.454,.043],.043,.017,.05,12);
    a.drum(p.brass,[x,.436,.043],.035,.019,.035,12);
    a.drum(p.glass,[x,.422,.043],.023,.009,.023,12);
    for (const s of both) a.box(p.terra,[x+s*.048,.504,-.025],[.012,.013,.124]);
    a.box(p.ice,[x,.498,.105],[.044,.013,.005]);
  });
  line.indicator('boreGauge',[-.309,.507,-.089],[.021,.061,.006], 'main',p.amber);

  line.fixed('coilBank', () => {
    a.box(p.slate,[-.108,.109,-.33],[.546,.05,.183]);
    for (let i = 0; i < 3; i++) {
      const x = -.28+i*.17;
      a.drum(p.carbon,[x,.152,-.33],.073,.036,.065,16);
      a.drum(p.terra,[x,.372,-.33],.047,.404,.047,12);
      for (let j = 0; j < 10; j++)
        a.drum(j % 3 ? p.brass : p.ochre,[x,.204+j*.035,-.33],.061,.019,.061,12);
      a.drum(p.frost,[x,.569,-.33],.066,.038,.06,16);
      a.drum(p.brass,[x,.607,-.33],.024,.038,.024,12);
    }
    a.beam(p.brass,[-.31,.62,-.33],[.092,.62,-.33],.013);
    for (const z of [-.25,.04]) a.drum(p.slate,[-.38,.165,z],.05,.162,.042,10);
    for (let i = 0; i < 3; i++) {
      const x = -.412+i*.032;
      a.beam(p.brass,[x,.233,-.26],[x,.29,-.15],.011);
      a.beam(p.brass,[x,.29,-.15],[x,.236,.06],.011);
    }
  });
  desk(line,'yardDesk',[.336,.084,.401]);
  if (line.level >= 2) {
    line.fixed('trueLamp', () => {
      a.box(p.slate,[.361,.115,-.306],[.158,.062,.185]);
      a.drum(p.terra,[.361,.4,-.314],.059,.508,.054,12);
      for (const h of [.172,.636]) a.drum(p.frost,[.361,h,-.314],.069,.048,.069,12);
      a.box(p.pearl,[.361,.679,-.154],[.12,.038,.397]);
      a.beam(p.brass,[.361,.446,-.287],[.361,.664,-.029],.015);
      a.box(p.slate,[.354,.723,-.194],[.05,.05,.247]);
      a.drum(p.carbon,[.361,.642,.011],.046,.036,.046,16);
    });
    line.spin('trueLamp/head',[.361,.581,.011],[0,1,0],6,() => {
      a.drum(p.steel,[.361,.606,.011],.032,.036,.032,12);
      a.box(p.cobalt,[.361,.574,.011],[.136,.032,.06]);
      for (const s of both) a.drum(p.glass,[.361+s*.048,.544,.011],.018,.028,.024,12);
      a.box(p.ochre,[.411,.575,.043],[.022,.025,.004]);
    });
  }
  if (line.level === 3) {
    line.fixed('fumeWheel', () => {
      for (const x of [-.37,.153]) {
        a.box(p.carbon,[x,.412,-.399],[.045,.656,.049]);
        a.box(p.brass,[x,.689,-.362],[.041,.092,.032]);
      }
      a.box(p.steel,[-.108,.724,-.327],[.576,.104,.126]);
      a.box(p.pearl,[-.108,.796,-.326],[.585,.04,.16]);
      a.drum(p.carbon,[-.108,.765,-.259],.137,.085,.134,24,axial);
      a.drum(p.brass,[-.108,.765,-.211],.12,.011,.12,24,axial);
      for (const s of both) for (let i = 0; i < 4; i++)
        a.box(p.joint,[-.108+s*.205,.692+i*.023,-.263],[.113,.012,.011]);
    });
    line.spin('fumeWheel/fan',[-.108,.765,-.19],[0,0,1],1.6,() => {
      for (let i = 0; i < 7; i++) {
        const t = i*Math.PI*2/7;
        a.box(i === 0 ? p.ochre : p.frost,[-.108+.068*Math.cos(t),.765+.068*Math.sin(t),-.19],
          [.087,.031,.015],[0,0,t+.21]);
      }
      a.drum(p.slate,[-.108,.765,-.18],.031,.033,.031,12,axial);
      a.drum(p.pearl,[-.108,.765,-.157],.018,.013,.018,8,axial);
    });
  }
});
