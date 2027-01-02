/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§02, 03 | docs/ANIMATION.md §23 | docs/DAT.md §14.168 | docs/DESIGN_SYSTEM_APP.md §14.169 | docs/MANUAL_PLAN.md §10.148 */
import { paint as p, TAU, type Atelier, type XYZ } from '../atelier';
import { PLAIN_FIELD, type Crop } from '../crops';
import { face } from './motionPlan';
import { ProductionLine, type Track } from './stroke';

const sides = [-1, 1], mainX = -.265;
export const hatch: Track = { keys: [[0,0,0,0], [1,0,0,0], [3,0,.092,0],
  [13,0,.092,0], [15,0,0,0], [16,0,0,0]] };
export const tray: Track = { keys: [[0,0,0,0], [3.5,0,0,0], [7,0,0,.196],
  [9,0,0,.196], [12.5,0,0,0], [16,0,0,0]] };

function transfer(line: ProductionLine, x: number, close: boolean) {
  const a = line.kit;
  line.fixed('shutter', () => {
    // Open side pockets replace the solid podium in the path of a tray.
    for (const sign of sides) {
      a.box(p.steel, [x + sign*.069,.187,.246], [.012,.206,.038]);
      a.box(p.ochre, [x + sign*.07,.187,.267], [.007,.155,.006]);
      a.box(p.slate, [x + sign*.038,.093,.259], [.018,.018,.357]);
      a.box(p.brass, [x + sign*.038,.103,.259], [.009,.002,.354]);
      a.box(p.black, [x + sign*.038,.111,.428], [.019,.016,.009]);
      if (close) for (let i = 0; i < 7; i++)
        a.box(p.frost, [x + sign*.051,.096,.285+i*.022], [.012,.006,.008]);
    }
    a.box(p.glass, [x,.19,.076], [.136,.203,.01]);
    a.box(p.carbon, [x,.242,.277], [.13,.09,.009]);
    a.lamp(p.lime, [x,.257,.283], [.099,.009,.003]);
    for (let i = 0; i < 4; i++) a.box(p.frost, [x,.212+i*.008,.282], [.086,.003,.004]);
  });
  line.travel('shutter/door', hatch, () => {
    a.box(p.mint, [x,.149,.246], [.12,.084,.013]);
    for (let i = 0; i < 5; i++)
      a.box(p.steel, [x,.128+.012*i,.254], [.112,.004,.004]);
    a.box(p.ochre, [x,.114,.254], [.119,.01,.004]);
    a.lamp(p.amber, [x,.18,.257], [.055,.006,.003]);
  });
  line.travel('shutter/tray', tray, () => {
    const z = .164;
    a.box(p.steel, [x,.109,z], [.105,.01,.108]);
    a.box(p.terra, [x,.121,z], [.103,.014,.1]);
    a.box(p.joint, [x,.128,z], [.093,.003,.09]);
    a.lamp(p.lime, [x,.12,z+.052], [.044,.007,.003]);
    for (const s of sides) a.box(p.brass, [x + s*.05,.132,z], [.005,.009,.101]);
    a.as('detail', () => {
      for (const side of sides) for (const end of sides) {
        const u = x + side*.022, v = z + end*.021;
        if (line.food === 'food_1') {
          a.drum(p.ochre,[u,.144,v],.014,.031,.011,7);
          a.drum(p.brass,[u,.16,v],.011,.012,.002,7);
        } else if (line.food === 'food_2') {
          a.drum(p.mint,[u,.136,v],.017,.014,.014,6);
          a.drum(p.red,[u,.148,v],.014,.016,.01,8);
        } else {
          a.drum(p.glass,[u,.142,v],.017,.026,.017,10);
          a.drum(p.pearl,[u,.157,v],.019,.005,.019,10);
        }
      }
    });
  });
}

/** Plant geometry has a single root on the bed. The stems and their fruit
 * move as one, with a small delay down the row. Culture vats stay bolted. */
function crop(line: ProductionLine, root: XYZ, label: string, index: number) {
  const a = line.kit, [x,y,z] = root;
  if (line.food === 'food_3') {
    line.fixed('crop', () => {
      a.drum(p.steel,[x,y+.004,z],.019,.008,.019,10);
      a.drum(p.glass,[x,y+.028,z],.017,.044,.017,10);
      a.drum(p.pearl,[x,y+.052,z],.02,.007,.02,10);
      a.drum(p.mint,[x,y+.058,z],.013,.005,.009,8);
      a.lamp(p.blue,[x,y+.047,z+.017], [.017,.004,.003]);
    });
    line.flow('crop/' + label, [x,y+.009,z+.021], [x,y+.041,z+.021], .005, index*.15);
    return;
  }
  const span = .083;
  line.turn('crop/' + label, root, face, -span, span,
    q => span * Math.sin(TAU*q.time/4 - index*.46),
    () => a.as('detail', () => {
      if (line.food === 'food_1') {
        for (const k of [-1,0,1]) {
          const h = y + .045 + (k === 0 ? .013 : 0) + index%2*.005;
          const tip: XYZ = [x+k*.011,h,z+.007*k];
          a.beam(0x739449,root,tip,0,.002, false, 4);
          a.beam(k === 0 ? p.amber : p.ochre, tip, [tip[0]+k*.002,h+.012,tip[2]],.005,.006,false,5);
          a.beam(0xffde81, [tip[0]+k*.002,h+.012,tip[2]], [tip[0]+k*.003,h+.023,tip[2]],.006,0,false,5);
        }
      } else {
        a.beam(p.brass,root,[x,y+.036,z],0,.003);
        for (const s of sides) {
          a.beam(index % 2 ? 0x62993a : 0x2d814d, [x,y+.021,z], [x+s*.015,y+.04,z-.004],.012,.006,false,6);
          a.drum(s === 1 ? p.red : p.terra,[x+.008*s,y+.04,z+.009],.009,.013,.007,7);
        }
        a.drum(0x93bd4d,[x,y+.049,z-.005],.014,.019,.004,7);
      }
    }));
}

function terraces(lines: ProductionLine[]) {
  const a = lines[0]!.kit;
  for (let row = 0; row < 4; row++) {
    // The four beds take 4, 2+2 or 2+1+1 feeds in the fitted order.
    const line = lines[row < 2 ? 0 : Math.min(lines.length-1, row-1)]!;
    const y = .301+.031*row, z = .217-.066*row;
    line.fixed('gutter', () => {
      a.box(p.frost, [.171,(y+.29)/2,z],[.514,y-.29,.062]);
      a.box(p.carbon, [.17,y+.003,z], [.49,.006,.054]);
      for (const sign of sides) a.box(p.mint,[.171,y+.005,z + sign*.029], [.511,.01,.005]);
      a.box(p.glass,[.17,y-.006,z+.032],[.481,.01,.006]);
      a.lamp(p.lime, [-.077,y+.009,z], [.012,.008,.046]);
      a.lamp(p.lime, [.419,y+.009,z], [.012,.008,.046]);
      a.drum(p.steel, [.438,(y+.09)/2,z], .009,y-.084,.009,8);
      a.beam(p.brass, [.431,y,z], [.447,y,z], .011);
      a.box(p.brass,[.438,.101,z],[.024,.033,.026]);
    });
    line.flow('gutter/' + row, [.403,y-.005,z+.038], [-.064,y-.005,z+.038], .006, row*.17);
    for (let j = 0; j < 8; j++)
      crop(line, [-.042+j*.061,y+.006,z], row + '/' + j, row*2+j);
  }
}

/** Arches run down Z. The panes between the ribs leave a slot above
 * the beds. The bearing is clear of the glass throughout the stroke. */
function vault(line: ProductionLine, wing: boolean, close: boolean) {
  const a = line.kit, x = wing ? .045 : mainX, radius = wing ? .112 : .142;
  const start = wing ? -.344 : -.343, length = wing ? .307 : .69;
  const bays = wing ? 3 : 6, pitch = length / bays, shoulder = wing ? .322 : .303;
  const id = wing ? 'nursery' : 'vent';
  const point = (t: number, z: number, r = radius): XYZ =>
    [x + r*Math.cos(t), shoulder + r*Math.sin(t), z];
  line.fixed(id, () => {
    a.box(p.slate, [x,.144,start + length/2], [radius*2+.019,.12,length]);
    a.box(p.mint, [x,.206,start + length/2], [radius*2+.012,.01,length]);
    for (const sign of sides) {
      const u = x + sign*radius;
      a.box(p.pearl, [u,.254,start+length/2],[.016,.098,length]);
      a.box(p.glass, [u+sign*.009,.246,start+length/2],[.006,.052,length-.006]);
      a.box(p.brass, [u,shoulder,start+length/2],[.021,.011,length+.012]);
      for (let i = 0; i < bays; i++) {
        const v = start+(i+.5)*pitch;
        a.lamp(p.ice,[u+sign*.013,.247,v],[.003,.009,pitch*.68]);
      }
    }
    for (let i = 0; i <= bays; i++) {
      const v = start + i*pitch;
      for (const sign of sides) a.box(p.steel,[x+sign*radius,.246,v],[.023,.154,.011]);
      for (let j = 0; j < 10; j++) {
        const t = j*Math.PI/10, mid = t + Math.PI/20;
        a.bar(j % 2 ? p.frost : p.pearl, point(t,v), point(t+Math.PI/10,v), .007, 6);
        if (i < bays && !close && (j < 2 || j >= 5))
          a.box(j % 3 ? p.glass : 0x457e85, point(mid,v+pitch/2,radius*.987),
            [.005, radius*.311, pitch-.006], [0,0,mid]);
      }
    }
    a.beam(p.steel,[x,shoulder+radius+.006,start],[x,shoulder+radius+.006,start+length],.005);
    for (const v of [start, start+length]) {
      a.box(p.steel, [x,.282,v], [.017,.168,.012]);
      a.box(p.pearl, [x,.307,v], [.022+radius*2,.021,.015]);
      a.lamp(p.amber, [x,.293,v+.009], [.041,.01,.004]);
    }
  });
  const pivot: XYZ = [x+.006, shoulder+radius+.012, start];
  // One bearing on each rib, with a pin carried by the leaf between them.
  const forward: XYZ = [Math.PI/2,0,0];
  line.fixed(id + '/bearing', () => {
    for (let k = 0; k <= bays; k++) {
      const z = start + k*pitch;
      a.box(p.steel,[x+.003,pivot[1]-.004,z],[.011,.01,.009]);
      a.drum(p.brass,[pivot[0],pivot[1],z],.004,.020,.004,8,forward);
    }
  });
  line.turn(id + '/flap', pivot, face, 0, .48,
    q => .24 * (1 - Math.cos(TAU*q.time/8)), () => {
      for (let k = 0; k < bays; k++) {
        const z = start+(k+.5)*pitch;
        a.drum(p.steel,[pivot[0],pivot[1],z],.0025,pitch-.020,.0025,8,forward);
        a.box(p.mint,[x+.049, pivot[1],z],[.086,.008,pitch-.025]);
        a.box(p.frost,[x+.087,pivot[1]+.005,z],[.009,.005,pitch-.021]);
      }
    });
  for (let k = 0; k < bays; k++) {
    for (const s of sides) crop(line,[x+.042*s,.211,start+(k+.5)*pitch], id + '/' + k + '/' + s,k);
  }
  line.flow(id + '/supply', [x-radius-.017,.167,start+.018], [x-radius-.017,.167,start+length-.018], .008);
  line.fixed(id, () => a.beam(p.brass,[x-radius-.008,.167,start],[x-radius-.008,.167,start+length],.005));
}

function dosing(line: ProductionLine) {
  const a = line.kit;
  line.fixed('tanks', () => {
    for (const z of [-.277, -.099]) {
      const x = .315;
      a.drum(p.slate, [x,.107,z], .086,.046,.078,12);
      for (let i = 0; i < 4; i++) {
        const t = TAU*i/4;
        a.beam(p.steel, [x+.066*Math.sin(t),.13,z+.066*Math.cos(t)],
          [x+.058*Math.sin(t),.402,z+.058*Math.cos(t)],.007);
      }
      a.drum(p.frost, [x,.382,z], .025,.076,.073,16);
      a.drum(p.pearl, [x,.481,z], .073,.147,.073,20);
      a.ball(p.mint,[x,.553,z], [.073,.051,.073], false,true);
      for (const h of [.426,.548]) a.drum(p.brass,[x,h,z],.076,.012,.076,16);
      a.drum(p.steel,[x,.606,z],.023,.022,.023,12);
      a.lamp(p.amber,[x,.618,z], [.023,.004,.023]);
      a.drum(p.glass, [x,.233,z], .016,.226,.016,8);
      a.beam(p.mint, [x,.151,z], [.438,.151,z],.012);
      a.beam(p.brass,[.438,.151,z], [.438,.151,.02], .008);
      for (const h of [.195,.287,.333]) a.drum(p.brass,[x,h,z],.02,.007,.02,8);
      a.beam(p.steel,[.216,.099,z],[.216,.481,z],.007);
    }
    a.box(p.carbon,[.216,.483,-.188],[.046,.012,.27]);
    a.beam(p.ochre,[.197,.534,-.318],[.197,.534,-.058],.004);
    for (let i = 0; i < 6; i++)
      a.bar(p.steel,[.197,.488,-.318+i*.052],[.197,.534,-.318+i*.052],.003);
    for (let j = 0; j < 11; j++) a.box(p.frost,[.217,.492,-.309+j*.024], [.044,.006,.014]);
  });
  for (const z of [-.277, -.099])
    line.flow('tanks/' + z, [.341,.34,z], [.341,.167,z], .008,z);
}

export function build(level: number, a: Atelier, crops: readonly Crop[] = PLAIN_FIELD, close = false) {
  const plan = new ProductionLine(a, level);
  const fitted = crops.length ? crops : PLAIN_FIELD;
  const lines = fitted.map(({food}) => plan.branch(food));
  const first = lines[0]!, second = lines[1] ?? first, last = lines[2] ?? first;
  plan.fixed('gutter', () => {
    a.box(p.carbon,[.171,.291,.117],[.52,.012,.263]);
    a.box(p.pearl,[.171,.182,.025],[.5,.196,.073]);
    for (const x of [-.081,.42]) {
      a.box(p.steel,[x,.182,.166],[.015,.196,.209]);
      a.box(p.ochre,[x,.19,.273],[.017,.178,.009]);
    }
    a.beam(p.mint, [.438,.151,.014], [.438,.151,.233], .009);
    a.beam(p.brass, [-.265,.137,-.21], [-.265,.137,.018], .008);
    a.beam(p.steel, [-.265,.137,.018], [.438,.137,.018], .009);
    if (!close) {
      for (let j = 0; j < 8; j++)
        a.box(j % 2 ? p.frost : p.steel, [.171,.243,.11+j*.015], [.49,.05,.009]);
    }
  });
  terraces(lines);
  lines.forEach((line,i) => transfer(line,.17 + (i-(lines.length-1)/2)*.165,close));
  vault(last, false, close);
  if (level >= 2) vault(second, true, close);
  if (level >= 3) dosing(last);
  return plan;
}
