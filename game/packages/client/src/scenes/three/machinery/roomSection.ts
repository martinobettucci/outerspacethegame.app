/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§09, 10, 12 | docs/ANIMATION.md §24 | docs/DAT.md §14.172 | docs/DESIGN_SYSTEM_APP.md §14.173 | docs/MANUAL_PLAN.md §10.151 */
import { coat, paint as p, TAU, type Atelier, type XYZ } from '../atelier';
import { face } from '../architecture/motionPlan';
import { ProductionLine, stroke, type Track } from '../architecture/stroke';
import { person, sleepers, station } from './serviceStation';

const first = .098, pitch = .19, front: XYZ = [Math.PI/2,0,0];
const oak = 0xc98d5a, tile = 0x8bc4b9, linen = 0xf2dfa8;
const sides = [-1,1];

// The utility floor is a real stop. At the top, two winding drums store
// the length paid out above the cabin. The open face looks out on +Z.
function shaft(line: ProductionLine) {
  const a = line.kit, x = -.349, z = .087, rise = pitch * line.level;
  const roof = first + .14, axle = first + rise + .181;
  const path: Track = { keys: [[0,0,0,0], [2,0,0,0], [6,0,rise,0],
    [9,0,rise,0], [13,0,0,0], [14,0,0,0]] };
  line.fixed('liftShaft', () => {
    a.box(p.carbon,[x,(axle+.084)/2,-.01],[.164,axle-.084,.017]);
    // A landing across the front of the risers bridges the gap at each
    // stop. Leave the car's sill clear over the full height of the shaft.
    for (let i=0;i<=line.level;i++) {
      const y = first+i*pitch;
      a.box(p.steel,[-.295,y-.007,.2],[.258,.014,.078]);
      a.box(p.ochre,[-.295,y-.006,.241],[.258,.007,.004]);
      for (const u of [-.42,-.295,-.17]) {
        a.box(p.brass,[u,y+.031,.237],[.004,.062,.004]);
        a.lamp(p.amber,[u,y-.007,.244],[.013,.005,.003]);
      }
      for (const h of [.029,.062]) a.box(p.frost,[-.295,y+h,.237],[.255,.003,.004]);
      a.box(p.slate,[x,y+.058,-.023],[.14,.095,.009]);
      for (const d of sides)
        a.bar(p.steel,[x-.064*d,y+.011,-.029],[x+.064*d,y+.102,-.029],.004);
      a.box(p.ochre,[x,y+.122,-.024],[.134,.012,.014]);
    }
    for (const s of sides) {
      const rail = x+s*.069;
      a.box(p.steel,[rail,(axle+.084)/2,z],[.009,axle-.084,.019]);
      a.box(p.brass,[rail,(axle+.084)/2,z+.011],[.006,axle-.084,.003]);
      for (let i=0;i<=line.level;i++) {
        const y = first+i*pitch;
        a.box(p.slate,[rail,y+.069,.036],[.012,.013,.087]);
        a.lamp(p.amber,[rail,y+.016,.101],[.008,.018,.006]);
      }
    }
    a.box(p.ochre,[x,axle+.029,z],[.168,.01,.154]);
    for (const dx of [-.027,.027]) {
      a.box(p.carbon,[x+dx,axle,.032],[.034,.046,.039]);
      a.drum(p.steel,[x+dx,axle,.062],.008,.021,.008,10,front);
    }
    for (let i=0;i<5;i++) a.box(p.joint,[x-.052+.026*i,axle+.029,z+.079],[.012,.011,.003],[0,0,-.32]);
  });
  line.travel('liftShaft/car',path,() => {
    a.box(p.ochre,[x,first-.004,z],[.126,.008,.148]);
    a.box(p.cobalt,[x,first+.067,.019],[.123,.134,.009]);
    a.box(p.steel,[x,roof-.004,z],[.126,.008,.022]);
    a.box(p.carbon,[x,roof-.006,.15],[.121,.006,.009]);
    a.lamp(p.amber,[x,roof-.01,.15],[.093,.002,.008]);
    for (const s of sides) {
      a.box(p.steel,[x+s*.059,roof-.006,z],[.007,.008,.146]);
      a.box(p.brass,[x+s*.059,first+.067,.151],[.006,.134,.006]);
      a.box(p.joint,[x+s*.058,first+.027,z],[.006,.054,.132]);
      a.box(p.ice,[x+s*.058,first+.057,z],[.007,.005,.132]);
    }
  });
  const foot: XYZ = [x,first,z+.014];
  line.move('liftShaft/resident',{ kind:'travel',low:[0,0,0],high:[0,rise,0],track:path },(j,q) => {
    const y = stroke(path,q.time).y, show = q.pressure > 0;
    j.transform(show ? 0 : x, y + (show ? 0 : first), show ? 0 : foot[2], Number(show));
  },() => person(a,foot,false));
  for (const s of sides) {
    const u = x+s*.027, end = u+s*.022;
    line.move('liftShaft/fall'+s,{ kind:'column',floor:roof,track:path },
      (j,q) => j.stretch(1,axle,1-stroke(path,q.time).y/(axle-roof)), () =>
        a.drum(p.brass,[end,(roof+axle)/2,z],.0015,axle-roof,.0015,8));
    line.turn('liftShaft/spool'+s,[u,axle,z],face,0,TAU,
      q => s*stroke(path,q.time).y/.0205, () => {
        a.drum(p.steel,[u,axle,z],.0205,.029,.0205,20,front);
        a.drum(p.brass,[u,axle,z+.016],.018,.003,.018,16,front);
        a.box(p.black,[u,axle,z+.019],[.031,.006,.003]);
        a.drum(p.ice,[u,axle,z+.022],.006,.004,.006,6,front);
      });
  }
}

function circulation(line: ProductionLine) {
  const a = line.kit, top = first + line.level*pitch+.143;
  line.fixed('risers',() => {
    a.box(p.joint,[-.216,(top+.084)/2,.077],[.072,top-.084,.041]);
    for (const [x,tint] of [[-.238,p.cobalt],[-.211,p.terra],[-.185,p.frost]] as const) {
      a.drum(tint,[x,(top+.084)/2,.119],.01,top-.084,.01,12);
      for (let i=0;i<=line.level;i++) {
        const y = first+i*pitch;
        a.drum(p.brass,[x,y+.018,.119],.0125,.011,.0125,10);
        a.beam(tint,[x,y+.077,.119],[x,y+.077,-.114],.008);
        a.beam(tint,[x,y+.077,-.114],[-.112,y+.077,-.114],.008);
      }
    }
    // Leave the return manifold on the reverse face. Each branch
    // terminates at the extract grille of an actual floor.
    for (const [x,colour] of [[-.116,p.cobalt],[-.077,p.terra]] as const) {
      a.beam(colour,[x,.161,-.111],[x,.161,-.258],.011);
      a.drum(colour,[x,(top+.161)/2,-.258],.011,top-.161,.011,10);
      for (let floor=0;floor<=line.level;floor++) {
        const y = first+floor*pitch;
        a.drum(p.brass,[x,y+.128,-.258],.0145,.011,.0145,10);
        a.box(p.steel,[x,y+.084,-.247],[.03,.013,.036]);
        a.beam(colour,[x,y+.128,-.258],[x,y+.128,-.222],.008);
      }
    }
    a.box(p.joint,[.202,(top+.084)/2,-.253],[.084,top-.084,.044]);
    for (let floor=0;floor<=line.level;floor++) {
      const y = first+floor*pitch;
      a.box(p.steel,[.202,y+.13,-.253],[.094,.018,.055]);
      a.box(p.frost,[.072,y+.107,-.237],[.147,.091,.014]);
      a.box(p.carbon,[.072,y+.107,-.246],[.131,.077,.006]);
      for (let i=0;i<6;i++) a.box(p.steel,[.072,y+.076+i*.012,-.253],[.117,.005,.014],[.31,0,0]);
      a.box(p.cobalt,[-.012,y+.031,-.252],[.155,.019,.027]);
      a.box(p.brass,[.114,y+.031,-.251],[.104,.036,.034]);
      a.lamp(p.amber,[.114,y+.031,-.271],[.076,.007,.006]);
    }
    a.box(p.glass,[-.238,(top+.117)/2,.134],[.017,top-.117,.008]);
    for (const y of [.107,top]) a.box(p.ochre,[-.236,y,.133],[.029,.015,.029]);
  });
  const length = top-.171;
  line.move('risers/water',{kind:'travel',low:[0,0,0],high:[0,length,0]},(j,q) =>
    j.stretch(1,.129, q.pressure ? 1 : 0, (q.time*.19 % length)),() =>
      a.box(p.blue,[-.238,.142,.144],[.012,.026,.004]));
  line.fixed('stairwell',() => {
    for (let floor=0;floor<line.level;floor++) {
      const d = floor%2 ? 1 : -1;
      const foot = first+floor*pitch;
      const tread = .021, step = pitch/15;
      for (let i=0;i<15;i++) {
        const z = d*(i-7)*tread, y = foot+(i+1)*step;
        a.box(p.frost,[.346,y-.004,z],[.128,.008,tread]);
        a.box(oak,[.346,y-.004,z-d*.0105],[.129,.008,.003]);
        if (!(i%3)) a.beam(p.brass,[.405,y,z],[.405,y+.066,z],.0025);
      }
      a.bar(p.brass,[.405,foot+.066,-d*.168],[.405,foot+.066+16*step,d*.168],.0035,8);
      for (const x of [.292,.4]) a.beam(p.carbon,[x,foot,-d*.162],[x,foot+pitch-.012,d*.155],.007);
      a.box(coat.cladding(p.pearl),[.345,foot+pitch-.007,d*.197],[.16,.014,.081]);
      a.box(p.ochre,[.345,foot+pitch-.006,d*.239],[.16,.006,.004]);
      for (const u of [.273,.34,.405])
        a.box(p.brass,[u,foot+pitch+.033,d*.233],[.004,.066,.004]);
      for (const y of [.032,.066]) a.box(p.frost,[.346,foot+pitch+y,d*.233],[.149,.004,.004]);
      a.bar(p.brass,[.405,foot+pitch+.066,d*.233],[.405,foot+pitch+.066,d*.152],.0035);
      a.lamp(p.amber,[.384,foot+pitch-.007,d*.242],[.036,.007,.002]);
    }
    a.box(p.steel,[.345,.091,.197],[.16,.014,.081]);
    for (const z of [-.23,.23]) {
      a.box(p.slate,[.418,(top-.077+.084)/2,z],[.014,top-.077-.084,.014]);
      a.lamp(p.ice,[.418,top-.077,z],[.016,.005,.016]);
    }
  });
}

/** A building section, with the sawn face of each slab picked out in
 * ochre. Remove the roof over the last room. At intermediate floors
 * pull the cut edge back to the furniture so the storey below is legible. */
function room(line: ProductionLine, floor: number, tag: string, colour: number) {
  const a = line.kit, y = first+pitch*floor, left = -.166, right = .268;
  const edge = floor > 1 ? .178 : .205;
  line.fixed(tag,() => {
    a.box(p.carbon,[.051,y-.009,(edge-.232)/2],[.434,.01,edge+.232]);
    a.box(coat.cladding(p.pearl),[.051,y-.002,(edge-.232)/2],[.434,.004,edge+.232]);
    a.box(p.ochre,[.051,y-.007,edge+.002],[.434,.014,.005]);
    a.box(colour,[.051,y+.088,-.22],[.434,.176,.02]);
    for (const x of [left,right]) {
      a.box(p.carbon,[x,y+.088,-.215],[.015,.176,.021]);
      a.box(p.steel,[x,y+.088,.173],[.011,.176,.014]);
      a.box(p.brass,[x,y+.088,.182],[.005,.176,.004]);
    }
    for (let i=0;i<3;i++) {
      const x = -.091+i*.14;
      a.box(p.joint,[x,y+.112,-.206],[.124,.097,.012]);
      a.box(p.glass,[x,y+.112,-.198],[.112,.084,.005]);
      a.lamp(floor ? p.amber : p.ice,[x,y+.113,-.194],[.102,.071,.003]);
      for (const offset of [-.023,.023]) a.box(p.slate,[x+offset,y+.111,-.191],[.005,.085,.003]);
      a.box(p.pearl,[x,y+.067,-.186],[.12,.007,.026]);
    }
    a.box(p.slate,[.051,y+.17,-.206],[.434,.012,.048]);
    a.box(colour,[.051,y+.172,.173],[.441,.008,.017]);
    a.lamp(p.amber,[.051,y+.166,.173],[.395,.004,.009]);
    for (const x of [-.154,.255]) a.box(p.frost,[x,y+.165,-.019],[.015,.013,.4]);
  });
  return y;
}

function fan(line: ProductionLine, tag: string, at: XYZ, r: number, speed: number) {
  const a = line.kit, [x,y,z] = at;
  line.fixed(tag,() => {
    a.drum(p.joint,[x,y,z-.03],r*1.14,.034,r*1.14,24,front);
    a.drum(p.steel,[x,y,z-.01],.008,.006,.008,10,front);
    a.hoop(p.brass,[x,y,z],r*1.1,.003,[0,0,0]);
    for (const s of sides) {
      a.box(p.steel,[x+s*r*1.12,y,z+.006],[.006,.012,.038]);
      a.bar(p.frost,[x-r,y+s*.019,z+.018],[x+r,y+s*.019,z+.018],.0025,6);
    }
  });
  line.turn(tag+'/wheel',at,face,0,TAU,q => q.time*speed,() => {
    a.drum(p.ochre,at,.013,.014,.011,14,front);
    for (let i=0;i<7;i++) {
      const t = TAU*i/7;
      a.box(i ? p.pearl : p.terra,[x+.55*r*Math.cos(t),y+.55*r*Math.sin(t),z],
        [.77*r,.017,.007],[.39,0,t]);
    }
  });
}

function plant(line: ProductionLine) {
  const a = line.kit, y = room(line,0,'switchboard',p.slate);
  line.fixed('airPlant', () => {
    a.box(p.steel,[.172,y+.07,.018],[.16,.14,.12]);
    a.box(p.cobalt,[.172,y+.073,.081],[.15,.135,.006]);
    a.box(p.glass,[.172,y+.145,-.057],[.11,.018,.193]);
    for (let i=0;i<9;i++) a.box(p.frost,[.172,y+.142,-.14+i*.018],[.105,.023,.004]);
  });
  fan(line,'airPlant',[.172,y+.072,.131],.054,4.6);
  line.fixed('booster',() => {
    a.box(p.slate,[-.103,y+.009,.064],[.112,.018,.146]);
    a.drum(p.cobalt,[-.103,y+.068,.05],.047,.113,.047,16,front);
    for (let i=0;i<3;i++) a.drum(p.brass,[-.103,y+.068,.01+i*.043],.05,.006,.05,16,front);
    a.beam(p.cobalt,[-.103,y+.1,.036],[-.103,y+.141,.036],.01);
    a.beam(p.cobalt,[-.103,y+.141,.036],[-.238,y+.141,.036],.01);
    a.beam(p.cobalt,[-.238,y+.141,.036],[-.238,y+.141,.119],.01);
    for (const s of sides) a.box(p.steel,[-.103+.028*s,y+.025,.05],[.015,.019,.066]);
    a.hoop(p.steel,[-.103,y+.068,.122],.047,.003,[0,0,0]);
    a.drum(p.steel,[-.103,y+.068,.111],.009,.009,.009,10,front);
  });
  line.turn('booster/wheel',[-.103,y+.068,.121],face,0,TAU,q => -q.time*3.1,() => {
    for (let i=0;i<6;i++) {
      const t = i*TAU/6;
      a.box(i ? p.blue : p.ochre,[-.103+.022*Math.sin(t),y+.068+.022*Math.cos(t),.12],
        [.009,.034,.007],[0,0,-t]);
    }
    a.drum(p.brass,[-.103,y+.068,.122],.013,.013,.013,10,front);
  });
  line.fixed('switchboard',() => {
    a.box(p.steel,[.019,y+.074,.076],[.098,.148,.115]);
    a.box(p.carbon,[.019,y+.079,.135],[.089,.123,.006]);
    for (let i=0;i<3;i++) {
      a.lamp(i===2 ? p.amber : p.blue,[.019,y+.12-i*.028,.139],[.058,.01,.004]);
      for (const s of sides) a.box(p.black,[.018+s*.018,y+.035,.143],[.02,.024,.011]);
    }
  });
}

function kitchen(line: ProductionLine) {
  const a = line.kit, y = room(line,1,'kitchen',tile);
  line.fixed('kitchen',() => {
    // Tall cold cabinet, worktop, twin hobs and a range hood.
    a.box(tile,[-.096,y+.075,-.092],[.108,.15,.104]);
    for (const [dy,h] of [[.046,.084],[.121,.056]] as const) {
      a.box(p.pearl,[-.096,y+dy,-.035],[.102,h,.011]);
      a.box(p.brass,[-.061,y+dy,-.025],[.006,.032,.006]);
    }
    a.box(oak,[.108,y+.027,-.085],[.276,.054,.121]);
    a.box(p.pearl,[.108,y+.058,-.084],[.283,.008,.127]);
    for (let i=0;i<4;i++) {
      const x = .006+i*.067;
      a.box(p.mint,[x,y+.03,-.022],[.061,.046,.006]);
      a.box(p.brass,[x,y+.044,-.016],[.028,.004,.006]);
    }
    for (const x of [.139,.197]) a.drum(p.carbon,[x,y+.064,-.074],.023,.004,.023,12);
    a.box(p.carbon,[.169,y+.139,-.075],[.061,.055,.048]);
    a.box(p.steel,[.169,y+.113,-.075],[.14,.014,.1]);
    a.lamp(p.amber,[.169,y+.104,-.027],[.115,.005,.006]);
    a.drum(p.terra,[.138,y+.078,-.073],.021,.025,.02,16);
    a.drum(p.steel,[.138,y+.092,-.073],.022,.004,.01,16);
    a.box(p.glass,[.028,y+.063,-.072],[.073,.003,.052]);
    a.beam(p.brass,[.03,y+.063,-.115],[.03,y+.099,-.115],.0035);
    a.beam(p.brass,[.03,y+.099,-.115],[.03,y+.099,-.074],.0035);
    a.beam(p.brass,[.03,y+.099,-.074],[.03,y+.088,-.074],.0035);
  });
  line.fixed('dining',() => {
    const x = .048, z = .112;
    a.box(p.cobalt,[x,y+.002,z],[.332,.004,.158]);
    a.box(oak,[x,y+.052,z],[.164,.008,.096]);
    for (const side of sides) {
      for (const d of sides)
        a.box(p.brass,[x+side*.067,y+.026,z+d*.036],[.008,.044,.008]);
      a.drum(p.pearl,[x+side*.051,y+.058,z],.022,.004,.019,12);
      a.drum(p.frost,[x+side*.121,y+.031,z],.029,.008,.029,12);
      a.drum(p.slate,[x+side*.121,y+.017,z],.008,.026,.008,10);
      a.box(tile,[x+side*.144,y+.055,z],[.01,.048,.052]);
    }
    a.drum(p.mint,[x,y+.068,z],.012,.024,.009,10);
    a.box(p.steel,[x,y+.172,.144],[.016,.008,.068]);
    a.beam(p.carbon,[x,y+.169,z],[x,y+.133,z],.0025);
    a.drum(p.terra,[x,y+.122,z],.035,.023,.011,14);
    a.lamp(p.amber,[x,y+.109,z],[.047,.005,.03]);
  });
}

function sleeping(line: ProductionLine) {
  const a = line.kit, y = room(line,2,'bunks',p.cobalt);
  line.fixed('bunks',() => {
    for (const x of [-.141,.088]) for (const z of [-.058,.145])
      a.box(p.brass,[x,y+.072,z],[.009,.143,.009]);
    for (const h of [.031,.114]) {
      a.box(oak,[-.027,y+h, .045],[.235,.01,.208]);
      a.box(linen,[-.026,y+h+.014,.044],[.223,.018,.191]);
      a.box(p.mint,[.01,y+h+.025,.044],[.145,.005,.19]);
      a.box(p.pearl,[-.105,y+h+.029,.044],[.039,.014,.134]);
    }
    for (const x of [.021,.077]) a.box(p.steel,[x,y+.071,.164],[.005,.142,.006]);
    for (let i=0;i<5;i++) a.box(p.ochre,[.049,y+.019+i*.025,.164],[.055,.005,.006]);
  });
  const wheel: XYZ = [.186,y+.06,.164];
  line.fixed('laundry',() => {
    a.box(p.pearl,[.186,y+.069,.065],[.13,.138,.159]);
    a.drum(p.joint,[.186,y+.06,.148],.053,.007,.053,20,front);
    a.hoop(p.brass,wheel,.054,.003,[0,0,0]);
    a.drum(p.steel,[.186,y+.06,.154],.009,.005,.009,10,front);
    a.lamp(p.ice,[.186,y+.124,.149],[.09,.009,.006]);
    for (const s of sides) a.box(s < 0 ? tile : p.terra,[.186+s*.03,y+.147,.082],[.055,.018,.075]);
  });
  line.turn('laundry/drum',wheel,face,0,TAU,q => q.time*2.35,() => {
    a.drum(p.cobalt,wheel,.047,.015,.047,20,front);
    for (let i=0;i<4;i++) {
      const t = TAU*i/4;
      a.box([p.terra,p.pearl,p.blue,p.amber][i]!,[.186+.028*Math.sin(t),y+.06+.028*Math.cos(t),.175],
        [.029,.017,.007],[0,0,-t]);
    }
  });
}

function commonRoom(line: ProductionLine) {
  const a = line.kit, y = room(line,3,'lounge',p.brass);
  line.fixed('lounge',() => {
    a.box(p.terra,[-.02,y+.019,.015],[.246,.038,.113]);
    a.box(oak,[-.02,y+.055,-.038],[.246,.083,.024]);
    for (let i=0;i<3;i++) {
      const x = -.1+i*.08;
      a.box(i===2 ? linen : p.ochre,[x,y+.042,.023],[.078,.017,.091]);
      a.box(p.terra,[x,y+.074,-.021],[.075,.046,.023],[-.16,0,0]);
    }
    a.box(p.brass,[-.028,y+.021,.148],[.106,.042,.032]);
    a.box(oak,[-.028,y+.043,.148],[.169,.007,.073]);
    a.box(p.frost,[-.059,y+.05,.148],[.055,.006,.04]);
    a.box(p.cobalt,[-.059,y+.054,.148],[.056,.003,.041]);
    for (const s of sides) {
      a.drum(oak,[.118,y+.028,.099+s*.049],.028,.055,.021,10);
      for (let i=0;i<4;i++) a.beam(i%2?p.mint:0x5ca556,[.118,y+.046,.099+s*.049],
        [.118+(i-1.5)*.021,y+.126-.011*i,.099+s*.049+.019*(i%2)],.012,.002);
    }
  });
  line.fixed('heatWheel',() => {
    a.box(p.slate,[.19,y+.076,.011],[.14,.152,.113]);
    for (const x of [.157,.229]) {
      a.drum(p.brass,[x,y+.159,.011],.028,.014,.026,10);
      a.drum(x<.2 ? p.cobalt : p.terra,[x,y+.199,.011],.022,.078,.022,12);
      a.drum(p.steel,[x,y+.238,.011],.028,.011,.029,12);
    }
  });
  fan(line,'heatWheel',[.19,y+.075,.1145],.052,-2.4);
}

export const createHomes = station('residential',(a,level) => {
  const line = new ProductionLine(a,level);
  sleepers(a,-.248,.248);
  shaft(line);
  circulation(line);
  plant(line);
  kitchen(line);
  if (level >= 2) sleeping(line);
  if (level >= 3) commonRoom(line);
  return line;
});
