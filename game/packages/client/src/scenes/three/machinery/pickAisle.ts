/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§09, 10, 12 | docs/ANIMATION.md §24 | docs/DAT.md §14.172 | docs/DESIGN_SYSTEM_APP.md §14.173 | docs/MANUAL_PLAN.md §10.151 */
import { coat, paint as p, TAU, type Atelier, type XYZ } from '../atelier';
import { front, Handling, sides } from '../architecture/handling';
import { face, up } from '../architecture/motionPlan';
import { stroke, type Track } from '../architecture/stroke';
import { person, sleepers, station } from './serviceStation';

const first = .19, pitch = .152, entry = -.396, press = -.245, lift = -.06, bay = .345;
const lane = .072, rack = -.18, across = bay-lift, feed = lift-entry, depth = rack-lane;

// The place on the receiving shelf is always clear. Occupied bins show
// the last reading. The box on the line shows a change in that reading,
// never an extra article added to the total.
function carton(a: Atelier, [x,y,z]: XYZ, cool: boolean, transit = false) {
  const panel = coat.freight(transit ? p.terra : cool ? p.mint : p.cobalt,x,.016);
  a.box(panel,[x,y+.03,z],[.078,.06,.062]);
  a.box(transit ? p.amber : p.steel,[x,y+.061,z],[.078,.002,.062]);
  for (const s of sides) {
    a.box(cool || transit ? p.ice : p.amber,[x+s*.023,y+.031,z],[.006,.062,.066]);
    a.box(p.joint,[x,y+.006,z+s*.032],[.074,.008,.002]);
  }
  a.box(p.pearl,[x,y+.041,z+.0315],[.024,.013,.001]);
  a.box(p.brass,[x,y+.041,z+.0325],[.009,.005,.001]);
}

function racks(line: Handling) {
  const a = line.kit, slots = 6*(line.level+1)-1;
  for (let row=0; row<=line.level; row++) {
    const owner = row < 2 ? 'rackAisle' : row === 2 ? 'secondTier' : 'coldRoom';
    const y = first+pitch*row, count = row === line.level ? 5 : 6;
    line.fixed(owner,() => {
      const bottom = row ? y-.034 : .084, top = y+.118;
      for (let n=0;n<7;n++) {
        const x = -.414+.138*n;
        for (const z of [-.244,-.111]) {
          a.box(p.carbon,[x,(bottom+top)/2,z],[.012,top-bottom,.016]);
          a.box(p.frost,[x,y-.01,z+.01],[.018,.032,.005]);
          if (!row) a.box(p.ochre,[x,.098,z],[.024,.028,.028]);
        }
        a.box(p.steel,[x,top-.006,rack],[.013,.012,.155]);
      }
      const centre = count === 6 ? 0 : -.069, width = count*.138;
      a.box(row === 3 ? p.mint : p.ochre,[0,y-.006,-.265],[.832,.011,.014]);
      for (const side of sides) {
        a.box(p.steel,[side*.414,(bottom+top)/2,-.26],[.014,top-bottom,.021]);
        a.box(p.carbon,[side*.415,y+.058,-.268],[.036,.068,.017]);
        a.lamp(p.amber,[side*.416,y+.081,-.279],[.02,.007,.005]);
      }
      a.box(p.slate,[centre,y-.008,rack],[width,.016,.147]);
      a.box(row === 3 ? p.ice : p.ochre,[centre,y-.009,-.103],[width,.015,.008]);
      for (let i=0;i<6;i++) {
        const x = -.345+.138*i;
        a.box(i%2 ? p.joint : p.slate,[x,y+.049,-.255],[.136,.135,.006]);
        // Rear bracing, stops and a feed to each bank of rollers.
        for (const side of sides)
          a.bar(p.steel,[x-side*.064,y,-.263],[x+side*.064,y+.11,-.263],.005);
        a.box(p.brass,[x,y+.055,-.267],[.027,.023,.006]);
        a.box(p.frost,[x,y+.106,-.266],[.061,.012,.007]);
        if (i<count) a.box(p.pearl,[x,y-.008,-.097],[.037,.009,.004]);
      }
    });
    for (let n=0;n<count;n++) {
      const x = -.345+.138*n, id = row*6+n;
      line.move(owner+'/bin'+id,{kind:'travel',low:[0,0,0],high:[0,0,0]},(j,q) => {
        const k = Number(id >= q.levels.items*slots);
        j.transform(x*k,y*k,rack*k,1-k);
      },() => carton(a,[x,y,rack],row === 3));
    }
  }
}

function conveyor(line: Handling, path: Track) {
  const a = line.kit, radius = feed/(4*TAU);
  line.fixed('infeed',() => {
    for (const s of sides) {
      const z = lane+s*.059;
      a.box(p.ochre,[-.27,.161,z],[.288,.046,.014]);
      a.box(p.joint,[-.27,.151,z+s*.008],[.257,.009,.003]);
      for (const x of [-.401,-.26,-.136]) {
        a.box(p.slate,[x,.111,z],[.021,.054,.021]);
        a.box(p.black,[x,.088,z],[.032,.008,.031]);
      }
    }
    a.box(p.carbon,[-.264,.132,lane],[.28,.012,.109]);
    a.drum(p.cobalt,[-.38,.13,lane+.079],.028,.051,.028,12,front);
    a.drum(p.frost,[-.38,.13,lane+.106],.021,.005,.021,12,front);
  });
  for (let i=0;i<9;i++) {
    const x = entry+i*.033, y = first-radius;
    // The total run makes four complete turns. A dwell under the
    // packing tool stops all the rollers. No reset in the return leg.
    line.turn('infeed/roll'+i,[x,y,lane],face,0,TAU,
      q => -Math.min(feed,stroke(path,Math.min(q.time,3.1)).x)/radius,() => {
        a.drum(i%2 ? p.steel : p.frost,[x,y,lane],radius,.104,radius,16,front);
        a.drum(p.brass,[x,y,lane+.068],.011,.004,.011,12,front);
        a.box(p.black,[x,y,lane+.071],[.003,.015,.002]);
      });
  }
  line.fixed('sortGate',() => {
    for (const s of sides) {
      a.box(p.cobalt,[-.342,.244,lane+s*.059],[.032,.12,.014]);
      a.lamp(p.blue,[-.342,.269,lane+s*.069],[.018,.042,.003]);
    }
    a.box(p.cobalt,[-.342,.309,lane],[.047,.023,.14]);
    a.box(p.glass,[-.342,.31,lane+.071],[.038,.014,.003]);
    a.box(p.frost,[-.342,.296,lane],[.021,.003,.121]);
  });
  line.travel('sortGate/reader',{keys:[[0,0,0,0],[.5,0,0,0],[1.14,0,0,.068],[1.55,0,0,0],[10,0,0,0]]},() => {
    a.box(p.joint,[-.342,.286,lane-.034],[.023,.017,.024]);
    a.lamp(p.blue,[-.342,.275,lane-.034],[.013,.005,.014]);
  });
  if (line.level < 2) return;
  line.fixed('bandPress',() => {
    for (const s of sides) {
      a.box(p.terra,[press,.276,lane+s*.059],[.027,.184,.014]);
      a.box(p.ochre,[press,.298,lane+s*.07],[.021,.062,.004]);
    }
    a.box(p.joint,[press,.373,lane],[.077,.025,.146]);
    a.drum(p.terra,[press,.403,lane],.033,.035,.033,12);
    a.box(p.steel,[press,.425,lane],[.053,.009,.053]);
  });
  const plunge: Track = {keys:[[0,0,0,0],[1.3,0,0,0],[1.64,0,-.045,0],
    [1.76,0,-.045,0],[2.1,0,0,0],[10,0,0,0]]};
  line.move('bandPress/stem',{kind:'column',floor:.278,track:plunge},
    (j,q) => j.stretch(1,.3605,1-stroke(plunge,q.time).y/.0375),() =>
      a.drum(p.frost,[press,.34175,lane],.012,.0375,.012,12));
  line.travel('bandPress/platen',plunge,() => {
    a.box(p.ochre,[press,.305,lane],[.079,.016,.089]);
    a.box(p.carbon,[press,.318,lane],[.058,.01,.063]);
    for (let i=-2;i<=2;i++)
      a.box(p.black,[press+i*.014,.305,lane+.046],[.006,.014,.003],[0,0,-.35]);
  });
}

function stacker(line: Handling, path: Track) {
  const a = line.kit, rise = pitch*line.level, y = first+rise;
  const table: Track = { keys: [[0,0,0,0],[3.3,0,0,0],[4.55,0,rise,0],[5.8,across,rise,0],
    [7.2,across,rise,0],[8.65,0,rise,0],[9.9,0,0,0],[10,0,0,0]] };
  // The cantilever rides on the back of the mast. The rail and the
  // drive shoes are in front of the cargo, clear even on an empty return.
  const trolley: Track = { keys: table.keys.map(([t,x]) => [t,x,0,0]) };
  line.fixed('stacker',() => {
    for (const z of [.151,.18]) {
      a.box(p.carbon,[.14,.097,z],[.59,.026,.014]);
      a.box(p.steel,[.14,.117,z],[.59,.014,.026]);
      for (let i=0;i<8;i++) a.box(p.brass,[-.14+.078*i,.106,z],[.014,.016,.02]);
    }
    for (const x of [-.143,.424]) a.box(p.terra,[x,.138,.166],[.02,.028,.06]);
    a.box(p.joint,[.14,.0855,.231],[.582,.003,.045]);
    for (let i=0;i<16;i++)
      a.box(p.ochre,[-.128+.036*i,.0875,.231],[.013,.001,.044],[0,-.52,0]);
    for (const x of [-.069,.069,.207,.345]) {
      a.box(p.frost,[x,.086,.293],[.086,.004,.013]);
      a.lamp(p.ice,[x,.089,.293],[.041,.002,.006]);
    }
  });
  line.travel('stacker/mast',trolley,() => {
    a.box(p.carbon,[lift,.136,.166],[.13,.024,.059]);
    for (const s of sides) {
      const x = lift+s*.047;
      a.box(p.ochre,[x,(.148+y+.088)/2,.155],[.018,y+.088-.148,.03]);
      a.box(p.steel,[x,(.148+y+.088)/2,.172],[.007,y+.088-.148,.004]);
      for (let i=0;i<line.level+1;i++) {
        a.box(p.terra,[x,.209+i*pitch,.173],[.018,.027,.005]);
        a.box(p.pearl,[x,.214+i*pitch,.177],[.013,.007,.003]);
      }
      a.drum(p.ochre,[x,.136,.198],.01,.005,.01,8,front);
      a.box(p.joint,[x,.136,.202],[.014,.004,.003]);
    }
    a.box(p.terra,[lift,y+.096,.155],[.131,.016,.034]);
    a.box(p.black,[lift,y+.096,.174],[.07,.009,.004]);
    a.lamp(p.amber,[lift,y+.096,.177],[.051,.004,.003]);
  });
  line.travel('liftTable/platform',table,() => {
    a.box(p.ochre,[lift,first-.006,lane],[.11,.012,.102]);
    for (const s of sides)
      a.box(p.joint,[lift+s*.031,.169,lane],[.016,.018,.102]);
  });
  line.travel('liftTable/shoe',table,() => {
    a.box(p.cobalt,[lift,.174,.1315],[.107,.032,.017]);
    a.box(p.frost,[lift,.18,.146],[.053,.02,.012]);
    a.lamp(p.ice,[lift,.18,.153],[.034,.006,.002]);
  });
  for (const s of sides) {
    const length = y+.088-first;
    line.move('stacker/chain'+s,{kind:'column',floor:first,track:table},(j,q) => {
      const travel = stroke(table,q.time);
      j.shift(travel.x,0,0);
      j.stretch(1,y+.088,1-travel.y/length);
    },() => a.drum(p.brass,[lift+s*.021,first+length/2,.146],.003,length,.003,8));
  }
  line.fixed('transferBed',() => {
    a.box(p.steel,[bay,y-.009,-.114],[.126,.018,.27]);
    a.box(p.carbon,[bay,y-.026,-.058],[.094,.016,.152]);
    for (const s of sides) {
      a.box(p.ochre,[bay+s*.058,y-.009,-.053],[.006,.015,.145]);
      a.bar(p.steel,[bay+s*.052,y-.032,-.006],[bay+s*.052,y-.09,-.116],.008);
    }
  });
  // Side rollers pull the case off the platform. For a withdrawal the
  // same track runs backwards, down to the last turn of the sorter.
  const r = -depth/(3*TAU);
  for (const s of sides) for (const z of [.006,-.079,-.145]) {
    const x = bay+s*(.039+r);
    line.turn('transferBed/drive'+s+'-'+z,[x,y,z],up,0,TAU,
      q => s*stroke(path,Math.min(q.time,7)).z/r,() => {
        a.drum(p.joint,[x,y+.017,z],r,.034,r,16);
        a.drum(p.ochre,[x,y+.036,z],.011,.004,.011,10);
        a.box(p.black,[x,y+.039,z],[.004,.002,.013]);
      });
  }
}

function coldStore(line: Handling) {
  const a = line.kit;
  line.fixed('coldRoom',() => {
    a.box(coat.cladding(p.ice),[0,.781,rack],[.866,.035,.177]);
    for (const s of sides) {
      a.box(p.mint,[s*.423,.697,rack],[.015,.15,.168]);
      a.box(p.frost,[bay+s*.08,.75,-.052],[.012,.21,.038]);
      a.box(p.cobalt,[bay+s*.075,.846,-.1],[.019,.021,.124]);
    }
    for (let i=0;i<5;i++) {
      const x = -.345+i*.138;
      a.box(p.frost,[x,.716,-.244],[.13,.111,.008]);
      a.lamp(p.blue,[x,.756,-.13],[.091,.006,.016]);
      a.box(p.mint,[x,.777,-.088],[.131,.018,.006]);
    }
  });
  line.fixed('coldShutter',() => {
    a.box(p.cobalt,[bay,.864,-.055],[.195,.021,.059]);
    for (const s of sides)
      a.box(p.joint,[bay+s*.068,.749,-.052],[.008,.206,.023]);
    a.drum(p.steel,[bay,.86,-.079],.018,.146,.018,12,[0,0,Math.PI/2]);
  });
  line.travel('coldShutter/door',{keys:[[0,0,0,0],[5.12,0,0,0],[5.85,0,.098,0],
    [7,0,.098,0],[7.83,0,0,0],[10,0,0,0]]},() => {
    a.box(p.mint,[bay,.692,-.052],[.128,.092,.012]);
    for (let i=0;i<5;i++)
      a.box(p.ice,[bay,.657+i*.017,-.043],[.126,.013,.006]);
    a.box(p.terra,[bay,.652,-.038],[.127,.011,.004]);
    a.box(p.cobalt,[bay,.712,-.039],[.04,.018,.002]);
  });
  line.fixed('evaporator',() => {
    for (const s of sides) {
      const x = -.1+s*.142;
      a.drum(p.steel,[x,.85,-.252],.047,.027,.047,16,front);
      a.drum(p.joint,[x,.85,-.268],.038,.006,.038,16,front);
      for (let i=-3;i<=3;i++)
        a.box(p.mint,[x+.01*i,.85,-.276],[.004,.07-.007*Math.abs(i),.01]);
    }
    a.box(p.carbon,[-.117,.85,-.179],[.545,.103,.119]);
    a.box(p.cobalt,[-.117,.905,-.165],[.572,.007,.155]);
    for (let i=0;i<20;i++)
      a.box(p.frost,[-.26+.021*i,.849,-.106],[.009,.082,.026]);
    for (let i=0;i<4;i++)
      a.beam(i%2 ? p.frost : p.mint,[.151,.823+i*.02,-.173],[.241,.823+i*.02,-.173],.008);
    a.drum(p.steel,[-.327,.85,-.106],.047,.027,.047,16,front);
    a.hoop(p.ice,[-.327,.85,-.076],.046,.004,[0,0,0]);
  });
  line.turn('evaporator/fan',[-.327,.85,-.08],face,0,TAU,q => q.time*TAU*.9,() => {
    a.drum(p.amber,[-.327,.85,-.0815],.009,.022,.009,10,front);
    for (let i=0;i<5;i++) {
      const t = TAU*i/5;
      a.box(i ? p.blue : p.ice,[-.327+.023*Math.cos(t),.85+.023*Math.sin(t),-.079],
        [.03,.013,.01],[0,0,t+.21]);
    }
  });
}

function dispatch(line: Handling) {
  const a = line.kit, x = -.344, foot: XYZ = [x,.084,.287];
  line.fixed('dispatch',() => {
    for (const s of sides) {
      a.box(p.ochre,[x+s*.067,.117,.219],[.012,.066,.059]);
      a.box(p.carbon,[x+s*.069,.09,.219],[.019,.012,.066]);
    }
    a.box(p.steel,[x,.154,.219],[.171,.008,.064]);
    a.box(p.joint,[x,.188,.196],[.159,.06,.015]);
    for (let i=-1;i<=1;i++) {
      a.box(p.glass,[x+.05*i,.188,.204],[.044,.047,.003]);
      a.lamp(i ? p.blue : p.lime,[x+.05*i,.188,.206],[.029,.009,.002]);
    }
    for (let i=-3;i<=3;i++)
      a.box(i ? p.frost : p.terra,[x+.018*i,.16,.238],[.014,.004,.014]);
  });
  line.move('dispatch/worker',{kind:'travel',low:[0,0,0],high:[0,0,0]},(j,q) => {
    const k = Number(!q.carrying);
    j.transform(x*k,foot[1]*k,foot[2]*k,1-k);
  },() => person(a,foot,true));
}

export const createWarehouse = station('warehouse',(a,level) => {
  const line = new Handling(a,level), rise = pitch*level, end = bay-entry, stop = press-entry;
  const path: Track = {anchor:[entry,first,lane],keys:[
    [0,0,0,0,0],[.38,0,0,0],[.45,0,0,0],[1.3,stop,0,0],[2.1,stop,0,0],[3.1,feed,0,0],
    [3.3,feed,0,0],[4.55,feed,rise,0],[5.8,end,rise,0],[5.85,end,rise,0],
    [7,end,rise,depth],[7.15,end,rise,depth],[7.55,end,rise,depth,0],[10,0,0,0,0],
  ]};
  sleepers(a,-.276,.329);
  racks(line);
  conveyor(line,path);
  stacker(line,path);
  if (level > 2) coldStore(line);
  dispatch(line);
  line.travel('liftTable/case',path,() => carton(a,[entry,first,lane],false,true));
  return line;
});
