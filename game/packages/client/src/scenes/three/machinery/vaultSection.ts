/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§09, 10, 12 | docs/ANIMATION.md §24 | docs/DAT.md §14.172 | docs/DESIGN_SYSTEM_APP.md §14.173 | docs/MANUAL_PLAN.md §10.151 */
import { coat, paint as p, TAU, type Atelier, type XYZ } from '../atelier';
import { front, Handling, sides, type handlingPose } from '../architecture/handling';
import { face, up } from '../architecture/motionPlan';
import { TRIP } from '../architecture/stockReadings';
import { person, sleepers, station } from './serviceStation';

type Bulk = 'solid' | 'liquid' | 'gas';
const circuits = [
  ['solid', 'cutBin', -.30, .332, .650, .21, p.amber, p.ochre],
  ['liquid', 'mixTank', 0, .316, .575, .18, p.blue, p.cobalt],
  ['gas', 'pressureCell', .30, .348, .635, .20, 0x7ad097, p.mint],
] as const;
const phase = (kind: Bulk, cycles: number) => (q: ReturnType<typeof handlingPose>) =>
  q.kind === kind ? TAU * cycles * q.pulse / TRIP : 0;

// The front halves have been removed along a diameter. The section of
// the reserve is against the back wall, clear of the exposed tool and
// visible on either side of it. The cut edges show the two skins.
function vessels(line: Handling) {
  const a = line.kit;
  for (const [kind, name, x, foot, rim, height, ink, enamel] of circuits) {
    const floor = foot+.018, mid = (foot+rim)/2, gauge = x-.124;
    line.fixed(name,() => {
      for (let i=0;i<10;i++) {
        const angle = Math.PI*(i+.5)/10;
        a.box(i%2 ? p.slate : p.steel, [x+.127*Math.cos(angle),mid,-.127*Math.sin(angle)],
          [.009,rim-foot,.041],[0,angle,0]);
      }
      for (const y of [foot+.006,rim-.006])
        a.hoop(enamel,[x,y,0],.128,.01,[-Math.PI/2,0,0],false,Math.PI);
      for (const s of sides) {
        const u = x+s*.124;
        a.box(enamel,[u,mid,.035],[.019,rim-foot,.072]);
        a.box(p.pearl,[u,mid,.074],[.006,rim-foot,.008]);
        for (const y of [foot+.03,mid,rim-.03])
          a.drum(p.brass,[u,y,.082],.006,.008,.006,6,front);
      }
      // Read the same level down the cut edge when the shaft hides
      // the back of the vessel. Graduations stay fixed when empty.
      a.box(p.joint,[gauge,floor+height/2,.089],[.025,height+.006,.009]);
      for (let i=0;i<=6;i++)
        a.box(p.frost,[gauge-.01,floor+i*height/6,.095],[i%3 ? .006 : .01,.0025,.004]);
      a.box(p.joint,[x,floor+height/2,-.083],[.16,height+.011,.014]);
      for (let i=0;i<=6;i++)
        a.box(p.ice,[x+.081,floor+height*i/6,-.057],[i%3 ? .009 : .017,.003,.008]);
      // The inlet and relief pipes split on the reverse side,
      // one circuit per vessel. Two hoops retain the barrel staves.
      for (let i=0;i<10;i++) {
        const angle = Math.PI*(i+.5)/10;
        for (const y of [mid-.066,mid+.066])
          a.box(p.brass,[x+.133*Math.cos(angle),y,-.133*Math.sin(angle)],
            [.007,.008,.043],[0,angle,0]);
      }
      const u = x+.046;
      a.drum(enamel,[u,(foot+rim)/2,-.16],.015,rim-foot,.015,10);
      for (const y of [foot+.017,rim-.017]) {
        a.beam(enamel,[u,y,-.159],[u,y,-.107],.015);
        a.drum(p.brass,[u,y,-.159],.019,.009,.019,10);
      }
      a.box(p.carbon,[x-.02,mid,-.145],[.093,.126,.024]);
      a.drum(p.frost,[x-.02,mid+.019,-.164],.036,.016,.036,16,front);
      a.drum(p.black,[x-.02,mid+.019,-.174],.03,.004,.03,16,front);
      for (let i=0;i<5;i++) {
        const angle = Math.PI*i/4;
        a.box(i ? p.pearl : p.terra,[x-.02+.023*Math.cos(angle),mid+.019+.023*Math.sin(angle),-.177],
          [.009,.004,.002],[0,0,angle]);
      }
      a.box(p.brass,[x-.02,mid-.037,-.159],[.072,.022,.005]);
      a.lamp(ink,[x-.02,mid-.037,-.163],[.051,.009,.003]);
      a.drum(enamel,[x,foot-.007,0],.118,.014,.134,24);
      a.drum(p.steel,[x,foot, .056],.031,.012,.026,16);
      a.drum(p.carbon,[x,rim+.008,.056],.026,.016,.03,16);
      a.box(enamel,[x,rim+.009,.035],[.268,.018,.105]);
      a.box(p.black,[x,rim+.009,.089],[.11,.013,.004]);
      a.lamp(ink,[x,rim+.009,.092],[.084,.005,.002]);
    });
    line.move(name+'/contents',{kind:'column',floor},(j,q) => j.stretch(1,floor,q.levels[kind]),() => {
      a.box(ink,[gauge+.003,floor+height/2,.097],[.012,height,.005]);
      a.box(ink,[x,floor+height/2,-.062],[.144,height,.022]);
      a.box(p.ice,[x,floor+height-.003,-.049],[.144,.006,.003]);
    });
  }
}

function screw(line: Handling) {
  const a = line.kit, x = -.3, z = .056;
  line.fixed('feedScrew',() => {
    a.drum(coat.freight(p.ochre,x,.022),[x,.301,0],.045,.034,.118,12);
    a.drum(p.joint,[x,.276,0],.042,.016,.042,12);
    a.drum(p.carbon,[x,.687,z],.05,.038,.045,12);
    for (let i=0;i<8;i++) {
      const t = TAU*i/8;
      a.box(p.frost,[x+.047*Math.cos(t),.687,z+.047*Math.sin(t)],[.006,.028,.012],[0,-t,0]);
    }
    a.drum(p.ochre,[x,.711,z],.05,.01,.037,12);
  });
  line.turn('feedScrew/auger',[x,.338,z],up,0,TAU,phase('solid',6),() => {
    a.drum(p.steel,[x,.494,z],.013,.312,.013,16);
    // Four flights. Lap the heel of each strip under the next tread.
    for (let i=0;i<80;i++) {
      const t = TAU*i/20, y = .355+i*.00348;
      a.box(i%20 < 2 ? p.terra : p.amber,
        [x+.037*Math.cos(t),y,z+.037*Math.sin(t)],[.053,.007,.021],[0,-t,0]);
    }
  });
  if (line.level < 2) return;
  line.fixed('screenDeck',() => {
    for (const s of sides) {
      a.box(p.steel,[x+s*.112,.721,.006],[.014,.106,.106]);
      a.box(p.black,[x,.773,.007+s*.081],[.281,.018,.015]);
      a.box(p.ochre,[x,.799,.007+s*.081],[.281,.035,.015]);
    }
    a.box(p.joint,[x,.834,-.077],[.265,.042,.016]);
    for (let i=-3;i<=3;i++)
      a.box(p.amber,[x+.032*i,.831,-.067],[.015,.026,.004],[0,0,-.34]);
  });
  const shake = phase('solid',17);
  line.move('screenDeck/grille',{kind:'travel',low:[-.014,0,0],high:[.014,0,0]},(j,q) =>
    j.shift(.014*Math.sin(shake(q)),0,0), () => {
    for (const s of sides) a.box(p.ochre,[x+s*.12,.787,.007],[.01,.026,.145]);
    for (let i=-6;i<=6;i++) a.box(p.frost,[x+.018*i,.778,.007],[.009,.008,.14]);
    for (let i=-2;i<=2;i++) a.box(p.steel,[x,.787,.007+.026*i],[.24,.01,.006]);
  });
}

// Centrifugal pumps have an exposed shaft, a spiral of vanes and an
// outlet at the top. The flat back plate is the end of the motor.
function pump(line: Handling, name: string, y: number, z: number) {
  const a = line.kit;
  line.fixed(name,() => {
    a.drum(p.cobalt,[0,y,z-.04],.053,.08,.063,16,front);
    a.drum(p.joint,[0,y,z-.004],.058,.008,.058,20,front);
    a.hoop(p.ochre,[0,y,z+.013],.055,.006,[0,0,0]);
    a.beam(p.cobalt,[0,y+.056,z-.017],[.09,y+.056,z-.017],.012);
    a.beam(p.frost,[.038,y+.056,z-.017],[.054,y+.056,z-.017],.016);
  });
  line.turn(name+'/impeller',[0,y,z],face,0,TAU,phase('liquid',name === 'circulator' ? 8 : 6), () => {
    a.drum(p.brass,[0,y,z+.012],.014,.024,.01,12,front);
    for (let i=0;i<6;i++) {
      const t = i*TAU/6;
      a.box(i ? p.blue : p.ice,[.026*Math.cos(t),y+.026*Math.sin(t),z+.009],[.034,.009,.013],[0,0,t+.21]);
    }
  });
}

function liquid(line: Handling) {
  const a = line.kit, z = .056;
  pump(line,'pumpGallery',.163,.095);
  line.fixed('mixTank',() => {
    a.drum(p.joint,[0,.274,0],.091,.012,.091,16);
    a.drum(p.cobalt,[0,.291,0],.069,.022,.11,20);
    a.drum(p.brass,[0,.28,0],.073,.007,.073,20);
  });
  line.fixed('agitator',() => {
    a.drum(p.cobalt,[0,.615,z],.045,.044,.038,16);
    a.drum(p.pearl,[0,.639,z],.039,.006,.039,16);
    for (let i=-2;i<=2;i++) a.box(p.steel,[.012*i,.612,z+.039],[.005,.028,.013]);
  });
  line.turn('agitator/paddles',[0,.322,z],up,0,TAU,phase('liquid',3),() => {
    a.drum(p.steel,[0,.4485,z],.009,.253,.009,12);
    for (const [y,axis] of [[.378,0],[.497,Math.PI/2]] as const) {
      a.drum(p.brass,[0,y,z],.016,.031,.016,8);
      for (const s of sides) {
        a.box(p.cobalt,[s*.04*Math.cos(axis),y,z-s*.04*Math.sin(axis)],[.063,.012,.014],[0,axis,0]);
        a.box(s < 0 ? p.pearl : p.blue,[s*.056*Math.cos(axis),y,z-s*.056*Math.sin(axis)],
          [.036,.057,.012],[0,axis,s*.28]);
      }
    }
  });
  if (line.level < 3) return;
  pump(line,'circulator',.753,.041);
  line.fixed('circulator',() => {
    for (const s of sides) {
      const x = s*.09;
      a.drum(p.cobalt,[x,.705,.024],.012,.224,.012,12);
      for (const y of [.61,.689,.798]) a.drum(p.brass,[x,y,.024],.016,.012,.016,10);
      a.box(p.steel,[s*.063,.68,.019],[.059,.024,.033]);
      a.box(p.carbon,[s*.126,.711,-.08],[.012,.272,.014]);
    }
    a.beam(p.cobalt,[-.09,.753,.024],[-.046,.753,.024],.012);
    a.box(p.cobalt,[0,.84,-.041],[.266,.021,.143]);
    a.box(p.frost,[0,.842,.033],[.202,.009,.005]);
  });
}

function gas(line: Handling) {
  const a = line.kit, x = .30, z = .056;
  line.fixed('pressureCell',() => {
    // A pressure head, its bolted flange and the line to the relief.
    a.drum(p.mint,[x,.675,0],.121,.044,.084,24);
    a.drum(p.pearl,[x,.703,0],.084,.012,.038,24);
    a.drum(p.steel,[x,.717,0],.027,.016,.027,12);
    for (let i=0;i<14;i++) {
      const t = TAU*i/14;
      a.drum(p.brass,[x+.124*Math.cos(t),.653,.124*Math.sin(t)],.006,.011,.006,6);
    }
    a.drum(p.mint,[x,.31,0],.067,.048,.118,20);
    a.drum(p.brass,[x,.277,0],.052,.018,.052,16);
  });
  line.fixed('compressorRod',() => {
    for (const s of sides) {
      a.box(p.steel,[x+s*.069,.4915,z],[.012,.287,.043]);
      a.box(p.frost,[x+s*.069,.4915,z+.024],[.009,.287,.005]);
      for (const y of [.371,.615])
        a.box(p.mint,[x+s*.096,y,z],[.044,.019,.025]);
    }
  });
  const compress = phase('gas',5);
  line.move('compressorRod/ram',{kind:'travel',low:[0,0,0],high:[0,.106,0]},(j,q) =>
    j.shift(0,.053*(1-Math.cos(compress(q))),0), () => {
    a.box(p.brass,[x,.375,z],[.126,.019,.044]);
    a.drum(p.steel,[x,.431,z],.014,.098,.014,16);
    a.drum(p.steel,[x,.49,z],.057,.02,.057,20);
    a.drum(p.joint,[x,.5015,z],.059,.003,.059,20);
    a.drum(p.amber,[x,.506,z],.059,.006,.056,20);
    a.drum(p.black,[x,.375,z+.026],.009,.008,.009,8,front);
  });
  if (line.level < 3) return;
  const y = .807;
  line.fixed('gasCooler',() => {
    a.box(p.carbon,[x,y,-.021],[.255,.147,.068]);
    a.box(p.mint,[x,.728,0],[.263,.012,.128]);
    for (let i=-8;i<=8;i++)
      a.box(p.frost,[x+i*.014,y,.021],[.005,.139,.016]);
    for (const s of sides) {
      a.drum(p.mint,[x+s*.109,.692,-.053],.012,.086,.012,10);
      a.box(p.steel,[x+s*.123,y,.03],[.012,.147,.064]);
      a.box(p.pearl,[x,y+s*.075,.015],[.255,.01,.095]);
    }
    a.hoop(p.mint,[x,y,.054],.066,.006,[0,0,0]);
    a.drum(p.joint,[x,y,.038],.017,.018,.017,12,front);
  });
  line.turn('gasCooler/fan',[x,y,.047],face,0,TAU,phase('gas',11),() => {
    a.drum(p.ochre,[x,y,.06],.014,.026,.011,12,front);
    for (let i=0;i<7;i++) {
      const t = TAU*i/7;
      a.box(i ? p.mint : p.amber,[x+.033*Math.cos(t),y+.033*Math.sin(t),.056],
        [.043,.016,.006],[0,0,t+.21]);
    }
  });
}

function gallery(line: Handling) {
  const a = line.kit, foot: XYZ = [-.197,.084,.269];
  line.fixed('pumpGallery',() => {
    a.box(p.carbon,[0,.171,-.139],[.889,.174,.019]);
    a.box(p.steel,[0,.26,-.006],[.899,.016,.312]);
    a.box(p.ochre,[0,.262,.152],[.899,.008,.005]);
    for (const x of [-.434,-.15,.15,.434]) {
      a.box(p.slate,[x,.168,.11],[.022,.168,.069]);
      a.box(p.frost,[x,.164,.147],[.024,.145,.006]);
      a.box(p.joint,[x,.098,.11],[.048,.028,.081]);
      for (const y of [.101,.227]) a.drum(p.brass,[x,y,.154],.006,.008,.006,6,front);
    }
    a.box(p.cobalt,[0,.101,.034],[.122,.034,.127]);
    a.drum(p.cobalt,[.09,.243,.078],.012,.118,.012,10);
    a.beam(p.cobalt,[-.139,.126,.024],[-.045,.126,.024],.016);
  });
  for (const [kind,,x,,,,ink,enamel] of circuits) {
    const u = x-.082, z = .179;
    line.fixed('valveBank',() => {
      a.drum(enamel,[u,.168,.044],.018,.168,.018,12);
      a.drum(p.steel,[u,.09,.044],.03,.012,.03,10);
      a.box(p.steel,[u+.032,.163,.141],[.078,.123,.012]);
      a.box(enamel,[u+.046,.113,.135],[.022,.032,.013]);
      // Follow each valve behind the cut, through the floor of its
      // vessel and back to the exposed flanged intake.
      a.beam(enamel,[u,.211,.044],[u,.211,-.17],.013);
      a.drum(p.brass,[u,.211,-.171],.022,.013,.022,10,front);
      a.beam(enamel,[u,.211,-.164],[x+.065,.211,-.164],.012);
      a.drum(enamel,[x+.065,.165,-.164],.012,.108,.012,10);
      a.drum(p.brass,[x+.065,.113,-.164],.017,.009,.017,10);
      a.drum(p.black,[x+.065,.1,-.164],.024,.026,.024,10);
      if (kind !== 'liquid') {
        a.drum(enamel,[x+.078,.152,.025],.013,.136,.013,10);
        a.beam(enamel,[x+.078,.216,.025],[x+.078,.216,-.13],.013);
        for (const y of [.109,.201])
          a.drum(p.brass,[x+.078,y,.025],.018,.011,.018,10);
        a.drum(p.steel,[x+.078,.116,.085],.016,.12,.016,12,front);
        a.drum(enamel,[x+.078,.116,.146],.022,.013,.022,12,front);
        a.drum(p.joint,[x+.078,.116,.154],.015,.004,.015,12,front);
      }
      for (const y of [.112,.223]) a.drum(p.brass,[u,y,.044],.023,.01,.023,12);
      a.drum(p.steel,[u,.17,.105],.019,.122,.019,12,front);
      a.drum(p.joint,[u,.17,.162],.031,.008,.031,12,front);
      a.box(p.black,[u+.048,.17,.159],[.026,.127,.014]);
      for (let i=-2;i<=2;i++)
        a.box(p.frost,[u+.058,.17+i*.024,.168],[.006,.004,.004]);
      a.lamp(ink,[u,.234,.149],[.029,.007,.004]);
    });
    line.turn('valveBank/'+kind,[u,.17,z],face,0,TAU,q =>
      q.kind === kind ? Math.PI/4*(1-Math.cos(TAU*q.pulse/TRIP)) : 0, () => {
      a.hoop(enamel,[u,.17,z],.028,.004,[0,0,0]);
      a.box(p.ice,[u,.17,z],[.056,.006,.009]);
      a.drum(p.brass,[u,.17,z],.008,.026,.008,8,front);
    });
    line.move('valveBank/'+kind+'Flow',{kind:'travel',low:[0,0,0],high:[0,.094,0]},(j,q) => {
      const active = q.kind === kind && q.carrying;
      const t = active ? q.pulse/TRIP : 0;
      const k = 1-Math.min(1,t*20,(1-t)*20);
      j.transform((u+.046)*k,.123*k+.094*t,z*k,1-k);
    },() => a.box(ink,[u+.046,.123,z],[.014,.017,.007]));
  }
  line.fixed('valveBank',() => {
    a.box(p.slate,[-.197,.119,.216],[.079,.07,.031]);
    a.box(p.steel,[-.197,.158,.216],[.094,.008,.04]);
    a.box(p.black,[-.197,.172,.202],[.088,.032,.009]);
    a.box(p.glass,[-.197,.172,.208],[.074,.023,.003]);
    for (let i=-1;i<=1;i++) {
      a.lamp(i ? p.amber : p.blue,[-.197+i*.02,.172,.211],[.014,.009,.003]);
      a.box(p.ochre,[-.197+i*.02,.164,.227],[.014,.004,.011]);
    }
  });
  line.move('valveBank/worker',{kind:'travel',low:[0,0,0],high:[0,0,0]},(j,q) => {
    const k = Number(!q.carrying);
    j.transform(foot[0]*k,foot[1]*k,foot[2]*k,1-k);
  },() => person(a,foot,true));
}

export const createDepot = station('depot',(a: Atelier,level) => {
  const line = new Handling(a,level);
  sleepers(a,-.187,.323);
  gallery(line);
  vessels(line);
  screw(line);
  liquid(line);
  gas(line);
  return line;
});
