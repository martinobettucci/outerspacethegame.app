/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§24–27 | docs/ANIMATION.md §30 | docs/DAT.md §14.210 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.221 | docs/MANUAL_PLAN.md §10.199 | docs/AUDIO_PLAN.md §18 */
import { paint as p, type XYZ } from '../atelier';
import { bench } from '../architecture/yardBench';
import { axial, both, lengthwise, pulley, type YardLine } from '../architecture/yardLine';
import { hull } from '../architecture/yardStock';
import { slipMetres } from '../architecture/yardTravel';
import { assemblyFloor } from './yardStation';

const rear = -.036;

/** On this longer floor the service cubicle, handrail and worker follow
 * the length of the hull. The worker's soles stay on the raised step. */
function rigger(line: YardLine) {
  const x = -.326, y = .126, z = .376, a = line.kit;
  line.fixed('yardDesk', () => {
    a.box(p.carbon,[x,.101,.347],[.221,.034,.18]);
    a.box(p.steel,[x,.122,.347],[.23,.008,.19]);
    a.box(p.frost,[x,y+.015,z-.039],[.115,.03,.038]);
    a.box(p.slate,[x,y+.033,z-.039],[.126,.006,.04]);
    for (const s of both) {
      a.box(p.glass,[x+s*.028,y+.044,z-.053],[.052,.022,.006],[-.18,0,0]);
      a.lamp(p.amber,[x+s*.028,y+.045,z-.049],[.032,.004,.002]);
      for (const d of both) a.drum(p.brass,[x+s*.11,.144,.35+d*.084],.0025,.036,.0025,6);
      a.beam(p.ochre,[x+s*.11,.162,.266],[x+s*.11,.162,.434],.003);
    }
    for (let i = 0; i < 4; i++) a.box(p.frost,[x+.123+i*.013,.119-i*.01,.355],[.014,.01,.071]);
  });
  line.move('yardDesk/worker',{kind:'travel',low:[0,0,0],high:[0,0,0]},(joint,q) => {
    const off = Number(!q.engaged);
    joint.transform(off*x,off*y,off*z,1-off);
  },() => {
    const at = (u: number,v: number,w = 0): XYZ => [x+u/slipMetres,y+v/slipMetres,z+w/slipMetres];
    for (const s of both) {
      a.box(p.black,at(.14*s,.06,-.035),[.0056,.12/slipMetres,.315/slipMetres]);
      a.beam(p.cobalt,at(.14*s,.12),at(.105*s,.83),.0024,.0033);
      a.beam(p.ochre,at(.18*s,1.3),at(.285*s,1,-.12),.0026);
      a.beam(p.ochre,at(.285*s,1,-.12),at(.232*s,1.1,-.45),.0023);
    }
    a.drum(p.ochre,at(0,1.045),.0064,.019,.007,8);
    a.drum(p.ice,at(0,1.19),.0072,.002,.0072,8);
    a.drum(p.frost,at(0,1.494),.0042,.009,.0042,8);
    a.drum(p.amber,at(0,1.68),.0056,.12/slipMetres,.004,10);
    a.box(p.glass,at(0,1.51,-.137),[.007,.003,.0015]);
  });
}

export const createKeelLine = assemblyFloor('shipyard', (line, fit) => {
  const a = line.kit, part = fit.part?.kind === 'hull' ? fit.part : undefined;
  line.fixed('stocks', () => {
    for (const s of both) {
      a.box(p.carbon,[.008,.109,rear+s*.075],[.782,.05,.062]);
      a.box(p.steel,[.008,.14,rear+s*.075],[.804,.012,.073]);
      for (let j = -5; j <= 5; j++) a.box(p.ochre,[j*.07,.134,rear+s*.113],[.022,.008,.008]);
    }
    for (let i = -3; i <= 3; i++) {
      const x = i*.106;
      a.box(p.slate,[x,.155,rear],[.041,.018,.226]);
      for (const s of both) {
        a.beam(p.brass,[x,.164,rear+s*.082],[x,.196,rear+s*.022],.008);
        a.box(p.pearl,[x,.199,rear+s*.014],[.032,.01,.026]);
      }
    }
  });
  if (part) line.seat('stocks/part', () => hull(a,[0,.204,rear],part,true));
  line.fixed('keelReader', () => {
    for (const x of [-.374,0,.374]) {
      a.box(p.cobalt,[x,.126,.222],[.057,.084,.085]);
      a.box(p.brass,[x,.159,.222],[.066,.018,.093]);
    }
    a.box(p.slate,[0,.184,.222],[.822,.032,.066]);
    for (const s of both) {
      a.box(p.frost,[0,.205,.222+s*.021],[.801,.01,.01]);
      a.box(p.terra,[s*.385,.228,.222],[.034,.056,.076]);
    }
    for (let i = -9; i <= 9; i++)
      a.box(i % 3 ? p.steel : p.pearl,[i*.038,.186,.256],[.006,i % 3 ? .011 : .022,.002]);
  });
  line.slide('keelReader/slide', () => {
    const x = -.296;
    a.box(p.joint,[x,.219,.222],[.13,.018,.066]);
    a.box(p.ochre,[x,.251,.222],[.103,.046,.069]);
    a.box(p.frost,[x,.296,.214],[.057,.044,.047]);
    a.drum(p.steel,[x,.316,.207],.037,.06,.037,16,axial);
    a.drum(p.glass,[x,.316,.172],.027,.01,.027,16,axial);
    a.box(p.carbon,[x,.253,.259],[.082,.019,.006]);
    for (const s of both) a.box(p.amber,[x+s*.027,.253,.263],[.015,.009,.003]);
  });
  line.indicator('keelReader',[.385,.23,.262],[.025,.022,.004]);

  // A cutaway engine stand at the rear of the slipway.
  const motor: XYZ = [-.345,.295,-0.349];
  line.fixed('motorSeat', () => {
    a.box(p.steel,[-.344,.103,-0.361],[.207,.038,.129]);
    for (const s of both) {
      a.box(p.ochre,[-.345+s*.069,.198,-0.356],[.035,.152,.061]);
      a.box(p.carbon,[-.345+s*.069,.288,-0.356],[.041,.029,.088]);
    }
    a.drum(p.slate,motor,.077,.062,.077,18,axial);
    a.drum(p.joint,[-.345,.295,-0.314],.058,.008,.058,18,axial);
  });
  if (fit.engine === 'cold') line.fixed('coldTool', () => {
    for (let i = 0; i < 5; i++)
      a.drum(i%2 ? p.frost : p.cobalt,[-.345,.295,-0.308+i*.009],.058-i*.004,.007,.058-i*.004,16,axial);
    a.drum(p.ice,[-.345,.295,-0.266],.022,.01,.022,12,axial);
    a.box(p.joint,[-.345,.378,-.349],[.179,.021,.063]);
    for (let i = -3; i <= 3; i++) {
      const x = -.345+i*.027, height = .222 - Math.abs(i)*.041;
      a.box(p.cobalt,[x,.388+height/2,-.349],[.014,height,.105]);
      a.box(p.frost,[x,.39+height,-.349],[.016,.005,.107]);
    }
  });
  if (fit.engine === 'hot') line.fixed('hotTool', () => {
    a.beam(p.terra,[-.345,.295,-0.310],[-.345,.295,-0.260],.032,.071,false,16);
    a.drum(p.brass,[-.345,.295,-0.257],.076,.006,.076,16,axial);
    a.drum(p.carbon,[-.345,.295,-0.252],.056,.004,.056,16,axial);
    // The refractory hood has a vertical duct, a throat and a wide rim.
    a.drum(p.carbon,[-.345,.46,-.349],.033,.192,.033,14);
    for (let i = 0; i < 4; i++)
      a.drum(p.brass,[-.345,.391+i*.047,-.349],.042,.016,.042,14);
    a.drum(p.terra,[-.345,.624,-.349],.036,.136,.092,18);
    a.drum(p.brass,[-.345,.698,-.349],.097,.012,.097,18);
    a.drum(p.joint,[-.345,.706,-.349],.083,.004,.083,18);
  });
  if (fit.engine === 'gas') line.fixed('gasTool', () => {
    for (const s of both) {
      const x = -.345+s*.042;
      a.beam(p.mint,[-.345,.295,-0.310],[x,.319,-0.278],.019,.015,false,10);
      a.drum(p.frost,[x,.319,-0.267],.022,.03,.031,10,axial);
      a.drum(p.joint,[x,.319,-0.250],.02,.004,.02,10,axial);
      a.beam(p.brass,[-.345,.343,-.35],[x,.386,-.35],.011);
      a.drum(p.mint,[x,.413,-.35],.035,.059,.035,12);
      a.drum(p.steel,[x,.448,-.35],.037,.011,.037,12);
      a.drum(p.pearl,[x,.464,-.35],.012,.021,.012,10);
    }
  });
  rigger(line);
  bench(line,'fittingBench',[.338,.084,.365],fit.article,15/slipMetres);
  if (line.level >= 2) {
    line.fixed('plateStand', () => {
      a.box(p.cobalt,[.149,.122,-.35],[.37,.076,.166]);
      for (const s of both) {
        const x = .149+s*.148;
        a.box(p.frost,[x,.33,-.36],[.05,.34,.147]);
        a.box(p.ochre,[x,.355,-.282],[.051,.105,.009]);
        a.box(p.slate,[x,.494,-.36],[.068,.048,.155]);
      }
      a.box(p.slate,[.149,.492,-.36],[.251,.039,.127]);
      a.box(p.steel,[.149,.301,-.371],[.24,.272,.059]);
      a.drum(p.brass,[.149,.535,-.364],.019,.322,.019,12,lengthwise);
      for (let i = 0; i < 6; i++) a.box(p.terra,[.043+i*.04,.49,-.293],[.014,.033,.007],[0,0,-.38]);
    });
    for (const s of both) pulley(line,'plateStand/' + (s < 0 ? 'lower' : 'upper'),
      [.149,.314+s*.077,-.304],.072,.075,4*s,'medium');
  }
  if (line.level === 3) {
    line.fixed('highBridge', () => {
      for (const s of both) {
        const x = s*.417;
        a.box(p.carbon,[x,.364,.105],[.046,.56,.061]);
        a.box(p.pearl,[x,.458,.105],[.053,.222,.068]);
        a.beam(p.ochre,[x,.495,.105],[x,.621,-.119],.012);
        a.box(p.steel,[x,.634,-.008],[.06,.04,.325]);
      }
      for (const y of [.64,.738]) a.box(p.ochre,[0,y,rear],[.874,.028,.072]);
      for (let i = 0; i < 10; i++) {
        const x = -.405+i*.081;
        a.beam(p.steel,[x,i%2 ? .647 : .731,rear],[x+.081,i%2 ? .731 : .647,rear],.008);
      }
    });
    line.slide('highBridge/head', () => {
      a.box(p.carbon,[-.245,.613,rear],[.132,.026,.068]);
      a.drum(p.steel,[-.245,.561,rear],.029,.078,.035,12);
      a.box(p.pearl,[-.245,.504,rear],[.116,.036,.099]);
      a.box(p.glass,[-.245,.478,rear],[.087,.016,.083]);
    }, 'large');
  }
});
