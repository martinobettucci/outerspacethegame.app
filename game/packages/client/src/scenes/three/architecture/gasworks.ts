/** @spec docs/BACKLOG.md#O1-90 | docs/BACKLOG.md#O1-91 | docs/AUDIO_PLAN.md §15 | docs/ASSET_PIPELINE.md §10.18 | docs/MOVEMENTS.md §§01–03 | docs/DAT.md §14.170 */
/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§02, 03 | docs/ANIMATION.md §23 | docs/DAT.md §14.168 | docs/DESIGN_SYSTEM_APP.md §14.169 | docs/MANUAL_PLAN.md §10.148 */
import { paint as p, TAU, type Atelier, type XYZ } from '../atelier';
import { gasBay, gasDraw } from './handoff';
import { ease, face } from './motionPlan';
import { ProductionLine } from './stroke';

const sides = [-1, 1], front: XYZ = [Math.PI / 2, 0, 0];
const tint: Record<string, number> = { hydrogen: 0x478bbc, oxygen: 0x46bdb3, deuterium: 0x8c79bc };
const polar = (x: number, y: number, z: number, radius: number, t: number): XYZ =>
  [x + radius * Math.cos(t), y, z + radius * Math.sin(t)];

/** Vacuum jacket, feet and ladder sit outside the pressure wall. The
 * window on the near side shows flow, never a guess at the stored gas. */
function vessel(line: ProductionLine, id: string, x: number, z: number, r: number, top: number, colour: number) {
  const a = line.kit;
  line.fixed(id, () => {
    a.as('footing', () => a.drum(p.slate, [x, .102, z], 1.15*r, .036, 1.08*r, 12));
    for (let i = 0; i < 6; i++)
      a.beam(p.steel, polar(x,.12,z,r* .89,i*TAU/6), polar(x,.208,z,r*.72,i*TAU/6), .008);
    a.drum(p.pearl, [x, (top+.19)/2, z], r, top-.19, r, 24);
    a.drum(p.steel, [x, .173, z], .58*r, .034, r, 16);
    a.ball(p.frost, [x, top, z], [r, r*.52, r], false, true);
    for (const y of [.205, top-.023]) {
      a.drum(colour, [x, y, z], r+.005, .029, r+.005, 20);
      a.drum(p.brass, [x, y+.014, z], r+.006, .004, r+.006, 20);
    }
    const crown = top + r*.52;
    a.drum(p.brass, [x, crown, z], .026, .035, .02, 12);
    a.drum(p.steel, [x, crown+.018, z], .021, .01, .021, 12);
    for (const s of sides) {
      a.beam(p.steel, [x+s*.015,.24,z+r], [x+s*.015,top-.05,z+r], .004);
      a.beam(p.steel, [x-r-.01,.117,z+s*.018], [x-r-.01,top-.012,z+s*.018], .003);
    }
    a.box(p.glass, [x,(top+.19)/2,z+r], [.022, top-.296, .005]);
    for (let i = 0; .139 + .029*i < top-.014; i++)
      a.bar(p.frost, [x-r-.01,.139+i*.029,z-.018], [x-r-.01,.139+i*.029,z+.018], .002);
    for (let i = 0; i < 6; i++) a.box(p.brass, [x+.015,.267 + i*.04,z+r+.005], [.009, .004, .004]);
  });
  const windows = id === 'column' ? [[.25, .389], [.47, .662]] as const : [[.25, top-.055]] as const;
  for (const [low, high] of windows)
    line.flow(id + '/riser' + x + '/' + low, [x,low,z+r+.009], [x,high,z+r+.009], .009, x);
}

function neck(line: ProductionLine, gas: string, colour: number) {
  const a = line.kit;
  line.fixed(gas, () => {
    // The thin high neck, fork and return are legible in silhouette.
    const tip = (x: number, y: number, z: number) => {
      a.drum(p.steel, [x,y,z], .022,.03,.016,12);
      a.drum(colour, [x,y+.018,z], .027,.013,.027,12);
      a.drum(p.ice, [x,y+.028,z], .018,.007,.018,12,undefined,true);
    };
    if (gas === 'oxygen') {
      for (const s of sides) {
        const x = .1 + .057*s;
        a.beam(p.steel, [.1,.655,-.12], [x,.723,-.12], .018);
        a.drum(colour, [x,.748,-.12], .016,.066,.016,12);
        tip(x,.786,-.12);
      }
    } else if (gas === 'deuterium') {
      const centre = .161;
      a.beam(p.brass, [.1,.655,-.12], [.1,.743,-.12], .017);
      for (let i = 0; i < 10; i++) {
        const bend = (t: number): XYZ => [centre - .061*Math.cos(t), .743+.061*Math.sin(t), -.12];
        a.beam(i % 2 ? p.frost : colour, bend(i * Math.PI/10), bend((i+1) * Math.PI/10), .018, .018, false, 10);
      }
      a.beam(p.brass, [.222,.743,-.12], [.222,.531,-.12], .017);
      a.beam(colour, [.222,.531,-.12], [.167,.531,-.12], .017);
      for (let i = 0; i < 5; i++) a.drum(p.steel, [.222,.57 + i*.021,-.12], .026,.009,.026,10);
    } else {
      a.drum(colour, [.1,.742,-.12], .027,.152,.013,16);
      for (let i = 0; i < 4; i++) a.drum(p.steel, [.1,.695+i*.023,-.12], .032,.008,.032,12);
      tip(.1,.826,-.12);
    }
    a.beam(p.brass, [.1,.568,-.12], [.1,.568,-.3], .018);
    a.beam(colour, [.1,.568,-.3], [.32,.568,-.3], .018);
    a.beam(p.brass, [.32,.568,-.3], [.32,.614,-.3], .018);
    a.beam(p.brass, [.1,.15,-.12], [.1,.15,.06], .013);
    a.beam(p.steel, [.1,.15,.06], [-.28,.15,.06], .014);
    a.beam(p.brass, [-.28,.15,.06], [-.28,.15,.16], .014);
  });
  line.flow(gas + '/feed', [.12,.59,-.3], [.29,.59,-.3]);
}

/** A compressor has an open guide. The piston moves between two faces
 * while the shaft is enclosed by a pair of upper and lower cheeks. */
function compressor(line: ProductionLine, x: number, second: boolean, close: boolean) {
  const a = line.kit, id = second ? 'cooler' : 'compressor', phase = second ? Math.PI : 0;
  const centre: XYZ = [x, .227, .204];
  line.fixed(id, () => {
    a.box(p.slate, [x,.114,.112], [.264,.06,.154]);
    for (const s of sides) {
      a.box(p.steel, [x+s*.108,.195,.11], [.034,.171,.128]);
      a.box(p.ochre, [x+s*.106,.284,.11], [.044,.014,.128]);
      a.box(p.frost, [x+s*.083,.202,.187], [.012,.121,.016]);
    }
    a.box(p.carbon, [x,.226,.183], [.166,.144,.012]);
    a.drum(p.joint, [x,.227,.191], .074,.007,.074,24,front);
    a.drum(p.frost, [x,.227,.195], .069,.004,.069,24,front);
    a.lamp(p.amber, [x,.289,.191], [.067,.009,.005]);
    if (!close) {
      for (const z of [.049,.172]) a.box(p.terra, [x,.309,z], [.265,.017,.024]);
      for (const u of [-.118,-.09,.09,.118]) a.box(p.steel, [x+u,.312,.11], [.017,.015,.152]);
    } else {
      for (let i = 0; i < 12; i++)
        a.box(i % 3 ? p.steel : p.pearl, [x-.083+.015*i,.265,.06], [.005,.008,.023]);
    }
  });
  line.fixed(id + '/guides', () => {
    for (const s of sides) a.box(p.brass, [x,.246,.11+s*.038], [.182,.012,.01]);
  });
  line.fixed(id + '/guard', () => {
    for (const sign of sides) {
      a.box(p.steel, [x + sign*.073,.227,.203], [.009,.155,.018]);
      a.box(p.ochre, [x,.227 + sign*.073,.203], [.137,.009,.018]);
    }
  });
  line.move(id + '/piston', { kind: 'travel', low: [-.031,0,0], high: [.031,0,0] },
    (joint,q) => joint.shift(.031*Math.cos(TAU*q.time/2.5+phase), 0, 0), () => {
      a.beam(p.steel, [x-.055,.246,.11], [x+.055,.246,.11], .015,.015,false,12);
      a.beam(p.terra, [x-.013,.246,.11], [x+.013,.246,.11], .033,.033,false,16);
      for (const side of sides) a.beam(p.brass, [x+.013*side,.246,.11], [x+.017*side,.246,.11], .029,.029,false,12);
    });
  line.turn(id + '/fan', centre, face, -Math.PI, Math.PI, q => (second ? -1 : 1)*TAU*q.time*1.2, () => {
    for (let i = 0; i < 6; i++) {
      const t = TAU*i/6;
      a.box(i ? p.cobalt : p.terra, [x+.039*Math.cos(t),.227+.039*Math.sin(t),.204],
        [.047,.016,.009], [0,0,t+.21]);
    }
    a.drum(p.brass, centre, .019,.014,.019,12,front);
  });
}

export function relief(time: number, engaged: number, i: number, plume: boolean) {
  const t = (time/2.5 + (i === 2 ? .5 : i * .12)) % 1;
  const u = (t - (plume ? .13 : 0)) / (plume ? .54 : .31);
  const k = engaged * ease(u * 3) * ease((1-u)*2);
  return { u, k };
}

function vents(line: ProductionLine) {
  const a = line.kit;
  line.fixed('relief', () => {
    a.box(p.carbon, [-.28,.131,.163], [.204,.094,.164]);
    a.box(p.terra, [-.28,.208,.163], [.19,.067,.154]);
    a.box(p.frost, [-.28,.246,.163], [.201,.01,.163]);
    a.box(p.glass, [-.28,.205,.241], [.168,.042,.006]);
    for (let j = 0; j < 5; j++) a.lamp(p.ice, [-.348+.033*j,.205,.246], [.023,.023,.005]);
    a.drum(p.brass, [-.281,.288,.251], .044,.018,.044,16,front);
    a.drum(p.pearl, [-.281,.288,.261], .04,.004,.04,16,front);
    for (let i = -4; i <= 4; i++) {
      const t = i*.3;
      a.box(p.black, [-.281+.033*Math.sin(t),.288+.033*Math.cos(t),.264], [.002,.006,.001], [0,0,-t]);
    }
  });
  const dial: XYZ = [-.281,.288,.268];
  line.turn('relief/dial', dial, face, -1.2, 1.2,
    q => 1.2 - 2.4*q.pressure*(.91+.09*Math.sin(TAU*q.time/2.5)),
    () => {
      a.box(p.terra, [-.281,.302,.268], [.005,.032,.004]);
      a.drum(p.black, dial, .005,.01,.005,8,front);
    });
  for (let i = 0; i < line.level; i++) {
    const x = -.33 + i*.06, top = .475 + i*.06;
    line.fixed('relief', () => {
      a.drum(p.steel, [x,(.24+top)/2,.18], .015,top-.24,.015,14);
      for (let h = .275; h < top-.03; h += .046) a.drum(p.brass,[x,h,.18],.019,.009,.019,12);
      a.drum(p.carbon, [x,top-.015,.18], .015,.03,.021,14);
    });
    // The pilot swells over the mouth, followed by pale, cooling exhaust.
    for (const plume of [false, true]) {
      const y = top + (plume ? .045 : .003);
      line.move('relief/' + (plume ? 'vapour' : 'flare') + i,
        { kind: 'travel', low: [0,0,0], high: [0,plume ? .07 : 0,0] },
        (joint, q) => {
          const { u, k } = relief(q.time, q.engaged, i, plume);
          joint.transform(x*(1-k), y*(1-k) + (plume ? ease(u)*.07 : 0), .18*(1-k), k);
        }, () => a.as('detail', () => a.drum(plume ? p.ice : p.amber,
          [x,y+(plume ? .011 : .019),.18], plume ? .013 : .016, plume ? .022 : .038, plume ? .018 : .002, 7, undefined, true)));
    }
  }
}

function coldLeg(line: ProductionLine, colour: number) {
  const a = line.kit, x = -.27, z = -.192;
  vessel(line, 'column', x, z, .107, .756, colour);
  line.fixed('column', () => {
    for (const y of [.403,.677]) {
      a.drum(p.slate,[x,y,z],.14,.011,.14,20);
      for (let i = 0; i < 12; i++) {
        const t = i*TAU/12;
        a.bar(p.steel, polar(x,y,z,.135,t), polar(x,y+.051,z,.135,t), .003);
        a.bar(p.ochre, polar(x,y+.051,z,.135,t), polar(x,y+.051,z,.135,t+TAU/12), .003);
      }
    }
    a.beam(p.steel, [-.077,.116,-.104], [-.077,.752,-.104], .022);
    a.beam(p.terra, [-.077,.752,-.104], [x,.752,-.104], .016);
    for (const y of [.16,.34,.612,.734]) a.drum(p.brass, [-.077,y,-.104], .027,.017,.027,12);
    a.beam(p.steel, [-.077,.356,-.104], [.023,.356,-.104], .013);
  });
  line.flow('column/return', [-.077,.152,-.071], [-.077,.73,-.071], .01);
}

export function build(level: number, a: Atelier, gas = 'hydrogen', close = false) {
  const line = new ProductionLine(a, level), colour = tint[gas] ?? p.cobalt;
  vessel(line, gas, .32, -.3, .094, .535, colour);
  vessel(line, gas, .1, -.12, .095, .6, colour);
  neck(line, gas, colour);
  vents(line);
  compressor(line, -.015, false, close);
  line.fixed('coupler', () => {
    a.beam(p.steel, [.091,.27,.11], [.145,.27,.11], .012);
    a.drum(p.brass, [.145,.302,.11], .013,.071,.013,10);
    a.beam(p.brass, [.145,.33,.11], [.145,.33,.244], .012);
  });
  line.flow('coupler/line', [.145,.347,.115], [.145,.347,.305], .008,0,gasDraw);
  if (level >= 2) coldLeg(line, colour);
  if (level >= 3) {
    vessel(line, 'cooler', .037, -.36, .053, .527, colour);
    vessel(line, 'cooler', .167, -.36, .053, .527, colour);
    compressor(line, .299, true, close);
    line.fixed('cooler', () => {
      for (const x of [.23,.396]) {
        a.box(p.steel, [x,.263,-.073], [.022,.358,.078]);
        a.beam(p.brass, [x,.437,-.073], [x,.437,.052], .012);
        a.beam(p.steel, [x,.438,.052], [x,.273,.052], .012);
      }
      for (let i = 0; i < 17; i++)
        a.box(i % 2 ? p.frost : p.cobalt, [.245 + .0085*i,.314,-.073], [.004,.172,.074]);
      a.beam(p.brass, [.357,.335,-.284], [.357,.335,-.094], .017);
      a.beam(p.steel, [.177,.293,.123], [.11,.293,.123], .012);
    });
    line.flow('cooler/exchanger', [.357,.358,-.182], [.357,.358,-.117], .008);
  }
  gasBay(line, close);
  return line;
}
