/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§16–18, 28–29, 32 | docs/ANIMATION.md §31 | docs/DAT.md §14.215 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.226 | docs/MANUAL_PLAN.md §10.204 | docs/AUDIO_PLAN.md §20 */
import { DIPLOMATIC_BONUS_PINGS, DIPLOMATIC_BONUS_SHARES } from '@atg/shared';
import { paint as p, TAU } from '../atelier';
import { cycle, slide } from '../architecture/civicMotion';
import { up } from '../architecture/motionPlan';
import { ProductionLine } from '../architecture/stroke';
import { factory } from './factoryStation';
import { desk, towards } from './sectionDetails';

/** A short waveguide feeds a flared mouth. The vanes move together
 * on the horizontal bearing above the enamel pedestal. */
function horn(line: ProductionLine, side: number) {
  const a = line.kit, x = side * .222, y = .394, z = -.024;
  line.fixed('hailHorns', () => {
    a.drum(p.slate,[x,.096,z],.141,.024,.135,12);
    a.drum(p.brass,[x,.115,z],.108,.014,.108,20);
    a.drum(p.pearl,[x,.184,z],.092,.124,.068,12);
    a.drum(p.cobalt,[x,.251,z],.08,.01,.08,16);
    for (let k = 0; k < 8; k++) {
      const t = TAU*k/8, u = Math.sin(t), v = Math.cos(t);
      a.beam(p.brass,[x+.092*u,.122,z+.092*v],[x+.068*u,.246,z+.068*v],.006);
    }
  });
  line.turn('hailHorns/' + side, [x,.256,z], up, -.47,.47,
    q => side * (.18 + .29 * Math.sin(cycle(q.time,6))), () => {
      a.drum(p.steel,[x,.265,z],.076,.018,.076,16);
      a.box(p.cobalt,[x,.312,z-.03],[.058,.083,.084]);
      a.drum(p.ochre,[x,y,z-.063],.048,.118,.049,16,towards);
      a.drum(p.carbon,[x,y,z-.116],.038,.036,.038,16,towards);
      a.drum(p.pearl,[x,y,z+.03],.051,.078,.115,20,towards);
      a.drum(p.glass,[x,y,z+.07],.106,.004,.106,20,towards);
      a.hoop(p.brass,[x,y,z+.071],.115,.009,[0,0,0]);
      a.hoop(p.mint,[x,y,z+.074],.073,.005,[0,0,0]);
      for (let k = 0; k < 3; k++) {
        const t = TAU * k / 3;
        a.beam(p.frost,[x+Math.sin(t)*.115,y+Math.cos(t)*.115,z+.071],[x,y,z+.145],.004);
      }
      a.drum(p.steel,[x,y,z+.14],.022,.032,.015,12,towards);
      a.lamp(p.ice,[x,y,z+.158],[.012,.012,.004]);
    });
}

/** One marked band per built level. The marks are sockets for calls
 * and shares. They do not count sent or remaining messages. */
function switchboard(line: ProductionLine) {
  const a = line.kit;
  line.fixed('hailBank', () => {
    a.box(p.carbon,[-.115,.133,.294],[.548,.098,.165]);
    a.box(p.pearl,[-.115,.182,.294],[.568,.032,.18]);
    a.box(p.glass,[-.115,.201,.294],[.534,.006,.152]);
    for (let l = 0; l < line.level; l++) for (let j = 0; j < DIPLOMATIC_BONUS_PINGS; j++)
      a.drum(j % 5 ? p.frost : p.ochre,[-.353 + .04 * j,.21,.342 - .047*l],.013,.014,.01,8);
    for (const x of [-.361,.13]) a.lamp(p.amber,[x,.145,.378],[.021,.01,.005]);
  });
  line.fixed('grantKeys', () => {
    for (let l = 0; l < line.level; l++) for (let j = 0; j < DIPLOMATIC_BONUS_SHARES; j++) {
      const x = .066 + .051*j, z = .342 - .047*l;
      a.box(p.brass,[x,.213,z],[.039,.02,.034]);
      a.box(p.mint,[x,.226,z],[.034,.006,.03]);
    }
  });
  slide(line,'hailBank/test', [.369,0,0], 10, () => {
    a.box(p.steel,[-.356,.232,.294],[.014,.016,.18]);
    a.lamp(p.ice,[-.356,.242,.294],[.01,.004,.09]);
  });
}

/** A second tier tests the open channels. The high arch is a further
 * routing stage, independent of the diplomatic status of the world. */
function relay(line: ProductionLine) {
  const a = line.kit;
  line.fixed('linkRack', () => {
    a.box(p.slate,[0,.1,-.314],[.705,.032,.149]);
    for (const s of [-1,1]) {
      a.box(p.pearl,[.297*s,.35,-.314],[.063,.48,.082]);
      a.box(p.cobalt,[.297*s,.349,-.27],[.035,.388,.01]);
      a.box(p.brass,[.297*s,.59,-.314],[.074,.029,.092]);
    }
    a.box(p.steel,[0,.461,-.314],[.55,.181,.045]);
    for (let k = -4; k <= 4; k++) {
      a.box(p.glass,[k*.057,.458,-.286],[.05,.142,.011]);
      a.lamp(k%3 ? p.blue : p.amber,[k*.057,.509,-.277],[.027,.007,.007]);
    }
    for (const y of [.37,.55]) a.box(p.brass,[0,y,-.273],[.558,.014,.022]);
  });
  for (const s of [-1,1]) slide(line, 'linkRack/shutter' + s, [s*.145,0,0], 4, () => {
    a.box(p.pearl,[s*.066,.46,-.251],[.104,.181,.018]);
    for (const y of [.42,.46,.5]) a.box(p.cobalt,[s*.066,y,-.24],[.075,.012,.005]);
  }, s*.13);
  if (line.level < 3) return;
  line.fixed('relayArch', () => {
    for (const s of [-1,1])
      a.beam(p.pearl,[.297*s,.603,-.314],[.111*s,.739,-.314],.031,.02);
    a.box(p.cobalt,[0,.738,-.314],[.243,.041,.09]);
    a.drum(p.brass,[0,.768,-.314],.09,.019,.082,24);
  });
  line.turn('relayArch/head',[0,.78,-.314],up,-Math.PI,Math.PI,q=>cycle(q.time,6),()=>{
    a.drum(p.steel,[0,.801,-.314],.063,.047,.063,16);
    for (const s of [-1,1]) {
      a.box(p.frost,[s*.078,.81,-.314],[.067,.046,.045]);
      a.lamp(p.ice,[s*.105,.811,-.289],[.013,.027,.006]);
    }
    a.drum(p.brass,[0,.838,-.314],.046,.028,.022,12);
  });
}

export const createHailDesk = factory('diplomatic_district', (level,a) => {
  const line = new ProductionLine(a,level);
  for (const side of [-1,1]) horn(line,side);
  switchboard(line);
  if (level >= 2) relay(line);
  desk(line,'civicDesk',[.274,.084,.368]);
  return line;
},'civicDeck');
