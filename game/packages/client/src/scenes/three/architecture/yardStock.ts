/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.243 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.115, 14.237, 14.246 | docs/ANIMATION.md §43 | docs/MANUAL_PLAN.md §10.220 | docs/AUDIO_PLAN.md §13 */
/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§24–27 | docs/ANIMATION.md §30 | docs/DAT.md §14.210 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.221 | docs/MANUAL_PLAN.md §10.199 | docs/AUDIO_PLAN.md §19 */
import { GEAR, HULLS } from '@atg/shared';
import { paint as p, type Atelier, type XYZ } from '../atelier';
import { HULL_METRES } from '../sideview/sidePlan';
import { axial, both, lengthwise } from './yardLine';
import type { Workpiece } from './yardOrders';
import { slipMetres } from './yardTravel';

/** A bare keel on the blocks, nose to the right. The frame, outer plating
 * and empty sockets distinguish the family. Never infer a fitted weapon,
 * a cargo load or an engine choice from the name of the ship. */
export function hull(a: Atelier, [x, y, z]: XYZ, part: Extract<Workpiece, { kind: 'hull' }>, close: boolean) {
  const { category, size } = part, def = HULLS[`${category}_${size}`];
  const l = HULL_METRES[size] / slipMetres, r = l * .083, h = y + r + .02;
  const skin = category === 'combat' ? p.frost : category === 'civil' ? p.pearl : p.ochre;
  const at = (u: number, v = 0, w = 0): XYZ => [x + u*l, h + v*r, z + w*r];
  a.box(p.carbon, [x, y + .011, z], [l*.73, .022, 1.12*r]);
  a.drum(p.slate, at(-.041), r, l*.696, r, 12, lengthwise);
  a.beam(skin, at(.305), at(.5), r, r*.22, false, 12);
  a.beam(p.glass, at(.24, .81), at(.37, .52), r*.56, r*.25, false, 8);
  a.box(skin, at(-.36), [l*.105, 1.61*r, 2.45*r]);
  for (let i = 0; i < def.slots.engine; i++) {
    const d = (i - (def.slots.engine - 1)/2) * 1.25;
    a.beam(p.steel, at(-.41, 0, d), at(-.494, 0, d), r*.49, r*.61, false, 12);
    a.beam(p.joint, at(-.494, 0, d), at(-.5, 0, d), r*.46, r*.46, false, 12);
  }
  if (close) for (let i = -3; i <= 3; i++)
    a.drum(i % 2 ? p.frost : p.brass, at(i*.09), 1.04*r, .009, 1.04*r, 12, lengthwise);
  if (category === 'combat') {
    for (const s of both) {
      // One open wing shows the spars and the opposing wing takes skin.
      for (let i = 0; i < (close ? 5 : 2); i++) {
        const d = i/(close ? 4 : 1);
        a.beam(d ? p.steel : p.brass, at(.2 - d*.47, 0, s*.78), at(-.19 - d*.17, 0, s*2.85),
          r*.14, r*.073, false, 6);
      }
      a.beam(p.pearl, at(-.37, 0, 2.85*s), at(-.13, 0, 2.85*s), .19*r, .1*r);
      if (s < 0 || !close) for (let i = 0; i < 4; i++) {
        const u = (i + .5)/4;
        a.box(skin, at(-.04 - .23*u, .06, s*(.88 + 1.87*u)), [l*(.45-.30*u), r*.18, r*.51]);
      }
    }
    for (let i = 0; i < def.slots.weapon; i++)
      a.drum(p.cobalt, at(-.185 + i*.107, 1.03), r*.47, r*.22, r*.4, 8);
    if (size === 'l') {
      a.box(p.pearl, at(-.29,1.05), [.14*l, r*.7, 1.2*r]);
      a.box(p.glass, at(-.27,1.51), [.1*l, r*.22, 1.1*r]);
    }
  } else if (category === 'cargo') {
    const bays = size === 's' ? 1 : size === 'm' ? 2 : 3;
    for (const s of both) {
      a.box(p.ochre, at(-.055, .8, s*1.36), [l*.66, r*.24, r*.26]);
      a.box(p.steel, at(-.055, -.77, s*1.36), [l*.66, r*.25, r*.26]);
      for (let i = 0; i <= bays; i++) {
        const u = -.38 + i*.65/bays;
        a.box(skin, at(u, 0, s*1.36), [.014, r*1.53, r*.29]);
        if (close && i < bays)
          a.beam(p.brass, at(u, -.67, s*1.36), at(u+.65/bays, .67, s*1.36), .005);
      }
    }
  } else {
    a.box(p.pearl, at(-.02, .76), [l*.49, r*.68, 1.58*r]);
    for (const s of both) {
      a.beam(p.mint, at(-.32, .62, s*.94), at(.24, .62, s*.94), r*.16);
      for (let i = 0; i < (close ? 8 : 4); i++)
        a.box(p.glass, at(-.216 + i*(close ? .056 : .112), .84, s*.8), [l*.038, r*.27, .01]);
    }
  }
}

/** Seat a complete chassis at its ordered grade. Wheels rest on the shoes.
 * The orbital gun has a long reinforced tube, the anti-air cradle twin
 * launch rails and the combined tank both a barrel and launch rails. */
export function unit(a: Atelier, [x, y, z]: XYZ, part: Extract<Workpiece, {kind: 'unit'}>, close: boolean) {
  const { key, level } = part, tank = key.startsWith('tank');
  const twin = key === 'turret_heavy', orbital = key === 'cannon';
  const air = key === 'tank_antiair', dual = key === 'tank_combined';
  const skin = dual ? p.ochre : air ? p.cobalt : orbital ? p.pearl : twin ? p.terra : 0x7d8960;
  if (tank) {
    for (const s of both) {
      a.box(p.joint, [x, y+.05, z+s*.109], [.406, .1, .078]);
      for (let j = 0; j < (close ? 6 : 4); j++) {
        const u = x - .165 + j*(close ? .066 : .11);
        a.drum(p.steel, [u,y+.048,z+s*.147], .031,.009,.031,10,axial);
        if (close) a.drum(skin, [u,y+.048,z+s*.154], .018,.006,.018,8,axial);
      }
      if (close) for (let j = -5; j <= 5; j++)
        a.box(p.carbon, [x + j*.036, y+.102, z+s*.115], [.029,.004,.064]);
      a.box(skin,[x,y+.117,z+.115*s],[.414,.021,.081]);
    }
    a.box(skin, [x, y+.092, z], [.412,.105,.17]);
    a.box(p.slate, [x+.156, y+.145, z], [.062,.053,.138], [0,0,-.42]);
    if (close) for (let i = 0; i < 5; i++)
      a.box(p.joint, [x-.186+i*.014, y+.147, z], [.007,.005,.14]);
  } else {
    a.drum(p.carbon,[x,y+.022,z], .161, .044, .15,16);
    a.drum(skin,[x,y+.076,z],.15,.064,.121,12);
    a.drum(p.slate,[x,y+.125,z],.105,.034,.105,16);
    if (close) for (let i = 0; i < 10; i++) {
      const t = Math.PI*i/5;
      a.drum(p.brass,[x+.137*Math.sin(t),y+.066,z+.137*Math.cos(t)],.009,.055,.008,6);
    }
  }
  // An extra armour band per grade, on the actual upper body.
  const centre = x - (orbital ? .058 : .031), height = twin ? .101 : .08;
  a.drum(p.joint,[centre,y+.151,z],.084,.019,.084,12);
  a.box(skin, [centre, y+.16+height/2,z], [orbital ? .193 : .157,height,.162]);
  for (const s of both) for (let i = 0; i < level; i++) {
    a.box(i ? p.brass : p.pearl, [centre-.052+i*.047,y+.20,z+s*.089], [.034,.075,.016]);
    a.box(i ? p.steel : p.glass, [centre-.052+i*.047,y+.205,z+s*.098], [.021,.018,.002]);
  }
  if (!air) for (const d of twin ? [-.039,.039] : [0]) {
    const rise = orbital ? .113 : .036;
    const start: XYZ = [centre+.065, y+.211, z+d], tip: XYZ = [x+(orbital ? .295 : .268), y+.211+rise, z+d];
    a.beam(p.steel,start,tip,orbital ? .047 : .022,orbital ? .027 : .013,false,10);
    a.beam(p.carbon,[tip[0]-.042,tip[1]-rise*.14,tip[2]],tip,orbital ? .034 : .019);
    if (orbital) for (const s of both)
      a.beam(p.brass, [centre+.067,y+.2,z+s*.053], [x+.17,y+.264,z+s*.034], .009);
  }
  if (air || dual) for (const s of both) {
    a.box(p.slate, [centre, y+.279, z+s*.059], [.185,.061,.061], [0,0,.37]);
    a.box(p.terra, [centre+.09, y+.314, z+s*.059], [.015,.048,.048], [0,0,.37]);
  }
  if (close && !air && !dual) {
    a.drum(p.carbon,[centre-.025,y+.169+height,z],.039,.018,.039,12);
    a.box(p.glass,[centre+.009,y+.182+height,z],[.032,.021,.051]);
  }
}

/** A routing board has two connector banks. The upgrades have a heavy
 * sleeve and the number of stiffening collars of their respective grade. */
export function weapon(a: { [K in 'box' | 'beam' | 'drum']: (...args: Parameters<Atelier[K]>) => void },
  [x, y, z]: XYZ, key: string, close: boolean, stage: 1 | 2 | 3 = 3) {
  const grade = GEAR[key]!.level;
  if (!grade) {
    a.box(p.carbon,[x,y+.011,z],[.39,.022,.175]);
    a.box(p.mint,[x,y+.028,z],[.373,.012,.16]);
    if (stage === 1) return;
    for (const s of both) {
      a.box(p.slate,[x+s*.147,y+.051,z],[.049,.034,.144]);
      if (stage === 3) for (let i = -2; i <= 2; i++)
        a.box(p.brass,[x+s*.177,y+.052,z+i*.027],[.038,.017,.013]);
      if (close && stage === 3) for (const d of [-.048,-.023,.023,.048])
        a.box(p.amber,[x+s*.09,y+.034,z+d],[.065,.003,.006]);
    }
    a.box(p.joint,[x,y+.051,z],[.116,.034,.104]);
    a.box(p.steel,[x,y+.07,z],[.083,.004,.077]);
    return;
  }
  const r = grade === 2 ? .058 : .073;
  a.box(p.slate,[x-.052,y+.015,z],[.295,.03,.118]);
  // Butt the sleeves against the central tube. A tube running under
  // a thinner tapered end would show through its facets.
  const h = y + r + .017;
  a.beam(p.frost,[x-.225,h,z],[x-.125,h,z],r,r*.91,false,16);
  a.drum(p.carbon,[x+.0125,h,z],r-.01,.275,r-.01,16,lengthwise);
  if (stage === 1) return;
  for (let i = 0; i < grade; i++) {
    const u = x-.095+i*.075;
    a.drum(p.brass,[u,y+r+.017,z],r,.025,r,16,lengthwise);
    if (close) for (const s of both)
      a.box(p.ochre,[u,y+r+.017,z+s*r],[.02,.024,.01]);
  }
  if (stage === 2) return;
  a.beam(p.steel,[x+.15,h,z],[x+.225,h,z],r*.91,r*.8,false,16);
  a.drum(p.joint,[x+.227,h,z],r*.65,.004,r*.65,16,lengthwise);
}

/** A forming shoe and its matching sector are segments of concentric
 * circles. The price tells which crystal this particular host contributes. */
export function sector(a: Atelier, [x,y,z]: XYZ, part: Extract<Workpiece, {kind:'sector'}>, close: boolean) {
  const colour = part.crystal === 'crystal_hot' ? p.terra : part.crystal === 'crystal_cold' ? p.blue
    : part.crystal === 'crystal_nox' ? p.plasma : part.crystal === 'crystal_temperate' ? p.mint : p.glass;
  for (let i = -5; i <= 5; i++) {
    const t = i*.152, rot: XYZ = [0,0,t];
    const at = (r: number, d = 0): XYZ => [x + r*Math.sin(t), y + .424 - r*Math.cos(t), z+d];
    a.box(i % 2 ? p.frost : p.pearl, at(.393), [.057,.062,.105], rot);
    a.box(i % 2 ? p.carbon : p.brass, at(.394,.057), [.043,.045,.009], rot);
    if (i % 2 === 0) {
      a.box(colour, at(.352), [.039,.024,.075], rot);
      if (close) a.box(p.steel, at(.394,.063), [.028,.019,.005], rot);
    }
    if (close) a.box(p.cobalt,at(.375,-.056),[.041,.02,.008],rot);
  }
}

/** An assembly on the small spindle's table. The body, blade, fork or
 * array identifies the article. Extra side rails brace enhanced pieces. */
export function article(a: Atelier, [x,y,z]: XYZ, item: string, scale: number) {
  const key = item.replace(/_enhanced$/, ''), def = GEAR[item]!;
  const at = (u: number, v: number, w = 0): XYZ => [x+scale*u,y+scale*v,z+scale*w];
  const box = (c: number, pos: XYZ, w: number, h: number, d: number, rot?: XYZ) =>
    a.box(c,pos,[w*scale,h*scale,d*scale],rot);
  const drum = (c: number, u: number, v: number, w: number, r: number, h: number, rot?: XYZ) =>
    a.drum(c,at(u,v,w),r*scale,h*scale,r*scale,10,rot);
  box(p.steel,at(0,.006),.127,.012,.095);
  if (key !== item) for (const s of both)
    box(p.brass,at(0,.024,s*.051),.14,.043,.01);
  if (def.level) {
    const n = def.level;
    if (def.slot === 'cargo') {
      for (const s of both) {
        box(p.ochre, at(0,.073,s*.033),.12,.01,.012);
        for (let j = 0; j <= n; j++)
          box(p.pearl,at((j/n-.5)*.11,.04,s*.033),.011,.056,.011);
      }
    } else for (let i = 0; i < n; i++) {
      const u = (i-(n-1)/2)*.041;
      if (def.slot === 'fuel') {
        drum(p.mint,u,.046,0,.019,.068);
        drum(p.steel,u,.085,0,.013,.01);
      } else if (def.slot === 'armor') {
        const height = .012 + .0345*Math.cos(.17) + .0115*Math.sin(.17);
        box(p.frost,at(u,height),.023,.069,.083,[0,0,-.17]);
      } else if (def.slot === 'obs') {
        drum(p.pearl,u,.036,0,.012,.048);
        drum(p.glass,u,.07,0,.018,.024,axial);
      } else {
        drum(p.carbon,u,.03,0,.018,.079,axial);
        drum(p.terra,u,.03,.037,.019,.012,axial);
      }
    }
  } else if (key === 'stargate_caller') {
    drum(p.frost,0,.046,0,.012,.068);
    a.beam(p.pearl,at(0,.067,-.02),at(0,.09,.007),.012*scale,.045*scale,false,12);
    a.beam(p.brass,at(0,.09,.007),at(0,.108,.031),.005*scale);
  } else if (key === 'gyro_stabilizers' || key === 'gravity_sling') {
    drum(p.slate,0,.025,0,.032,.026);
    a.hoop(p.brass,at(0,.071),.046*scale,.007*scale,[0,0,0]);
    for (const s of both) a.beam(p.steel,at(s*.025,.071),at(s*.047,.071),.004*scale);
    if (key === 'gyro_stabilizers') a.hoop(p.mint,at(0,.071),.032*scale,.006*scale,[.85,0,0]);
    else for (const s of both) drum(p.cobalt,s*.022,.069,0,.012,.073,axial);
  } else if (key === 'ballast_shielding' || key === 'trim_vanes') {
    for (const s of both) for (const u of [-.034,.034])
      box(key === 'trim_vanes' ? p.pearl : p.ochre,at(u,.049,s*.019),
        .052,.075,key === 'trim_vanes' ? .007 : .029,[s*.22,0,0]);
  } else if (key === 'jump_primer') {
    drum(p.carbon,0,.05,0,.032,.076);
    for (let i = 0; i < 4; i++) drum(p.brass,0,.022+i*.018,0,.04,.008);
  } else if (key === 'escape_thrusters') {
    for (const s of both) a.beam(p.cobalt,at(.031*s,.04,-.042),at(.031*s,.04,.042),.018*scale,.029*scale,false,12);
  }
}
