/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §04 | docs/ANIMATION.md §27 | docs/DAT.md §14.184 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.184 | docs/MANUAL_PLAN.md §10.161 */
import { coat, paint as p, TAU, type Atelier, type XYZ } from '../atelier';
import { beat, grow, heat, hold, length, passage, slide, steelOf, wound } from '../architecture/factoryCycles';
import { face } from '../architecture/motionPlan';
import { ProductionLine } from '../architecture/stroke';
import { factory } from './factoryStation';
import { desk, towards } from './sectionDetails';
import { fumeX, fumeZ, passX, passY, passZ, shaftX, shaftZ, skipX } from './factoryBearings';

const sides = [-1, 1];
const x = shaftX, z = shaftZ, brick = 0xa4593a, pale = 0xc98a5e;
const pool = .262, seat = .332, pitch = .074, throat = .69;
const mouth = -.165, end = .425, billet = .16;

/** The back of a round lining. Leave the working side open. */
function course(a: Atelier, y: number, r: number, h: number, colour: (i: number) => Parameters<Atelier['box']>[0], thick = .02, half = 6) {
  const step = TAU / 20;
  for (let i = -half; i <= half; i++) {
    const t = i * step;
    a.box(colour(i), [x + r * Math.sin(t), y, z - r * Math.cos(t)], [2 * r * Math.tan(step / 2) - .002, h, thick], [0, -t, 0]);
  }
}

function furnace(line: ProductionLine, fuel: number) {
  const a = line.kit;
  line.fixed('burden', () => {
    a.drum(p.carbon, [x, .118, z], .172, .068, .162, 16);
    for (let k = 0; k < 8; k++) {
      const t = TAU * (k + .5) / 8;
      a.box(p.slate, [x + .165 * Math.sin(t), .118, z + .165 * Math.cos(t)], [.034, .068, .02], [0, t, 0]);
    }
    a.drum(coat.refractory(brick), [x, .206, z], .145, .108, .145, 16);
    for (let k = 0; k < 3; k++) course(a, .28 + k * .03, .128, .028, i => coat.refractory((i + k) % 2 ? brick : pale));
    for (let k = 0; k < 8; k++) course(a, .358 + k * .037, .126, .035, i => coat.refractory((i + k) % 3 ? brick : pale), .018);
    course(a, .2965, .146, .073, () => p.slate, .012);
    for (let k = 0; k < 4; k++) course(a, .3665 + k * .083, .142, .08, i => Math.abs(i) === 6 ? p.ochre : p.pearl, .01);
    for (const y of [.338, .504, .663]) course(a, y, .152, .014, () => p.brass, .012);
    // Blast main and its inlets behind the hearth.
    for (let i = -5; i < 3; i++) {
      const s = TAU * i / 20, t = TAU * (i + 1) / 20, r = .176;
      a.beam(p.brass, [x + r * Math.sin(s), .392, z - r * Math.cos(s)], [x + r * Math.sin(t), .392, z - r * Math.cos(t)], .014, .014, false, 8);
      if (i % 2) a.beam(p.steel, [x + r * Math.sin(s), .388, z - r * Math.cos(s)], [x + .152 * Math.sin(s), .345, z - .152 * Math.cos(s)], .009, .006, false, 8);
    }
    for (const s of sides) {
      a.box(p.slate, [x + s * .146, .4, z + .056], [.014, .62, .022]);
      a.box(p.ochre, [x + s * .146, .56, z + .069], [.01, .16, .005]);
    }
  });
  // Metal and slag stand below the charge. They cool with the motor.
  line.fixed('burden', () => {
    a.drum(p.ochre, [x, pool + .028, z], .112, .056, .112, 14, undefined, true);
    a.drum(p.amber, [x, pool + .06, z], .108, .008, .1, 14, undefined, true);
  });
  const { share } = steelOf(fuel === steelOf('steel_h').fuel ? 'steel_h' : 'steel_l');
  const bed = (y: number) => {
    const r = .11, ore = pitch * share;
    a.drum(0x874732, [x, y + ore / 2, z], r, ore - .001, r * .985, 11);
    a.drum(fuel, [x, y + ore + (pitch - ore) / 2, z], r * .985, pitch - ore - .001, r * .96, 11);
    for (let k = 0; k < 7; k++) {
      const t = -1.2 + k * .4;
      a.rock(k % 3 ? 0xa86547 : 0xe29b62, [x + .101 * Math.sin(t), y + ore * (k % 2 ? .3 : .68), z + .101 * Math.cos(t)], [.012, .0085, .012], [k, .3 * k, .2]);
      a.rock(fuel, [x + .098 * Math.sin(t + .2), y + ore + (pitch - ore) / 2, z + .098 * Math.cos(t + .2)], [.013, (pitch - ore) * .26, .013], [0, k, 0]);
    }
  };
  // The lowest pair melts at the rate at which the rest comes down.
  for (let i = 0; i < 4; i++) {
    const y = seat + pitch * i;
    if (!i) grow(line, 'burden/bed0', [x, y, z], q => 1 - heat.sink(beat(q)), () => bed(y));
    else slide(line, 'burden/bed' + i, [0, -pitch, 0], [0, 0, 0], q => [0, -pitch * heat.sink(beat(q)), 0], () => bed(y));
  }
  const top = seat + 3 * pitch;
  grow(line, 'burden/fresh', [x, top, z], q => passage(beat(q), 12.4, 14.2), () => bed(top));
}

function charging(line: ProductionLine, fuel: number) {
  const a = line.kit;
  line.fixed('bell', () => {
    for (const s of sides) a.box(p.steel, [x + s * .118, throat + .016, z - .02], [.02, .034, .19]);
    course(a, throat + .016, .124, .034, () => p.steel, .012, 4);
    course(a, throat - .002, .103, .01, () => p.steel, .03, 4);
    course(a, throat + .058, .13, .05, i => Math.abs(i) === 5 ? p.ochre : p.frost, .008, 5);
    a.box(p.slate, [x, .877, z - .075], [.03, .03, .19]);
    for (const s of sides) a.beam(p.slate, [x + s * .1, throat + .084, z - .115], [x, .866, z - .15], .008);
    a.drum(p.brass, [x, .861, z], .016, .034, .016, 10);
  });
  slide(line, 'bell', [0, -.044, 0], [0, 0, 0], q => [0, -.044 * heat.bell(beat(q)), 0], () => {
    a.drum(p.brass, [x, throat + .02, z], .083, .04, .022, 14);
    a.drum(p.steel, [x, throat - .004, z], .083, .008, .083, 14);
    a.beam(p.frost, [x, throat + .04, z], [x, .84, z], .007, .007, false, 8);
  });
  // Six lumps wait on the cap, ride it down, then slide off its edge.
  for (let k = 0; k < 6; k++) {
    const t = -1.25 + k * .5, u = Math.sin(t), v = Math.cos(t), r = .055, at: XYZ = [x + r * u, throat + .037, z + r * v];
    grow(line, 'bell/lump' + k, at, q => {
      const s = beat(q);
      return passage(s, 7.6, 8.2) - passage(s, 12.5, 12.9);
    }, () => a.rock(k % 3 ? 0xa86547 : fuel, at, [.013, .011, .013], [k, .4, .3 * k]), {
      low: [-.05, -.12, -.05], high: [.05, 0, .05],
      at: q => {
        const s = beat(q), out = .042 * passage(s, 11.6, 12);
        return [out * u, -.044 * passage(s, 11, 11.6) - .072 * passage(s, 12, 12.5), out * v];
      },
    });
  }
}

const low = .205, rise = .575;
function skip(line: ProductionLine, fuel: number) {
  const a = line.kit, u = skipX, crown = .889;
  line.fixed('skipway', () => {
    for (const s of sides) {
      a.box(p.slate, [u + .034, .486, z + s * .058], [.018, .804, .014]);
      a.box(p.ochre, [u + .034, .5, z + s * .05], [.01, .72, .002]);
      for (let k = 0; k < 7; k++) a.box(p.steel, [u + .046, .18 + k * .1, z + s * .058], [.006, .02, .022]);
    }
    a.box(p.slate, [u + .034, .9, z], [.026, .024, .13]);
    for (const s of sides) a.box(p.terra, [u + .008, .902, z + s * .034], [.07, .022, .012]);
    a.box(p.carbon, [u, .124, z], [.1, .08, .13]);
    a.box(p.ochre, [u, .162, z + .066], [.09, .008, .003]);
    a.box(p.steel, [x + .135, throat + .072, z], [.05, .006, .08], [0, 0, .28]);
    // Two bins hold the ore and the second input, in the proportions of the batch.
    const { share } = steelOf(fuel === steelOf('steel_h').fuel ? 'steel_h' : 'steel_l'), wide = .2;
    let left = u + .075;
    for (const [i, part] of [share, 1 - share].entries()) {
      const w = wide * part, m = left + w / 2;
      a.box(i ? p.mint : p.terra, [m, .276, -.408], [w - .004, .2, .008]);
      for (const s of sides) a.box(p.steel, [m + s * (w / 2 - .005), .276, -.345], [.006, .2, .118]);
      a.box(p.slate, [m, .18, -.345], [w - .016, .008, .118]);
      a.box(p.glass, [m, .216, -.286], [w - .018, .064, .005]);
      a.box(i ? fuel : 0x874732, [m, .251, -.346], [w - .02, .13, .11]);
      for (let k = 0; k < (i ? 6 : 12); k++) a.rock(i ? (k % 2 ? fuel : steelOf('steel_l').spark) : k % 3 ? 0xa86547 : 0xe29b62,
        [left + w * (.2 + .6 * (k % (i ? 2 : 4)) / (i ? 1 : 3)), .32 + .01 * (k % 2), -.378 + .032 * Math.floor(k / (i ? 2 : 4))], [.016, .014, .015], [k, .2 * k, .3]);
      for (const s of sides) a.box(p.carbon, [m + s * (w / 2 - .012), .13, -.345], [.012, .092, .1]);
      left += w;
    }
    a.beam(p.steel, [u + .09, .192, -.33], [u + .03, .19, -.262], .012, .012, false, 8);
  });
  line.fixed('skipway/cable', () => a.beam(p.joint, [u + .003, crown + .001, z], [u + .034, .899, z - .001], .0025, .0025, false, 6));
  line.turn('skipway/sheave', [u - .024, crown, z], face, -rise / .024, 0, q => -rise * heat.skip(beat(q)) / .024, () => {
    a.drum(p.brass, [u - .024, crown, z], .024, .022, .024, 14, towards);
    a.drum(p.steel, [u - .024, crown, z], .008, .05, .008, 8, towards);
    for (let k = 0; k < 3; k++) a.box(p.carbon, [u - .024 + .014 * Math.cos(k * TAU / 3), crown + .014 * Math.sin(k * TAU / 3), z + .0125], [.008, .008, .003], [0, 0, k * TAU / 3]);
  });
  slide(line, 'skipway/tub', [0, 0, 0], [0, rise, 0], q => [0, rise * heat.skip(beat(q)), 0], () => {
    a.box(p.steel, [u, low - .021, z], [.05, .006, .084]);
    for (const s of sides) a.box(p.ochre, [u, low + .003, z + s * .041], [.05, .044, .005]);
    a.box(p.ochre, [u + .0235, low + .003, z], [.004, .044, .078]);
    a.beam(p.slate, [u, low + .024, z - .04], [u, low + .05, z], .003);
    a.beam(p.slate, [u, low + .024, z + .04], [u, low + .05, z], .003);
  });
  const hook = low + .0545;
  line.move('skipway/rope', { kind: 'column', floor: hook }, (j, q) =>
    j.stretch(1, crown - .02, 1 - rise * heat.skip(beat(q)) / (crown - .02 - hook)),
  () => a.beam(p.joint, [u, hook, z], [u, crown - .02, z], .0025, .0025, false, 6));
  const start: XYZ = [u - .002, low - .016, z];
  grow(line, 'skipway/load', start, q => heat.aboard(beat(q)) - (beat(q) < 8 ? passage(beat(q), 7.4, 7.9) : 0), () => {
    for (let k = 0; k < 5; k++) a.rock(k % 3 ? 0xa86547 : fuel, [u - .008 + .012 * (k % 2), low - .006 + .002 * (k % 3), z - .026 + .013 * k], [.011, .0095, .009], [k, .2, .4 * k]);
  }, { low: [-.15, 0, 0], high: [0, rise, 0], at: q => {
    const t = beat(q), over = heat.tip(t);
    return [-.1 * over, rise * heat.skip(Math.min(t, 6.2)) + .024 * hold(over, 0, .35, .7, 1.01) - .004 * over, 0];
  } });
}

function tapping(line: ProductionLine, heavy: boolean) {
  const a = line.kit, start = z + .128, lip = passZ - .055, high = pool + .012, fallTo = passY + .052;
  const slope = Math.atan2(high - .012 - (fallTo + .02), lip - start), mid = (start + lip) / 2, run = Math.hypot(lip - start, high - .012 - fallTo - .02);
  const level = (high - .012 + fallTo + .02) / 2;
  line.fixed('taphole', () => {
    for (const s of sides) {
      a.box(coat.refractory(brick), [x + s * .062, high + .012, z + .128], [.06, .084, .03]);
      a.box(p.slate, [x + s * .034, high + .042, z + .15], [.008, .13, .012]);
      const from = start + .034, side = (from + lip) / 2, drop = (side - mid) * Math.tan(slope), long = run * (lip - from) / (lip - start);
      a.box(p.carbon, [x + s * .026, level - .004 - drop, side], [.01, .026, long], [slope, 0, 0]);
      a.box(p.brass, [x + s * .026, level + .012 - drop, side], [.012, .005, long], [slope, 0, 0]);
      a.box(p.slate, [x + s * .022, (level + .084) / 2 - .012, mid + .012], [.012, level - .11, .012]);
    }
    a.box(coat.refractory(pale), [x, high + .046, z + .128], [.062, .016, .03]);
    a.box(coat.refractory(brick), [x, high - .02, z + .128], [.062, .02, .03]);
    a.box(coat.refractory(pale), [x, level - .012, mid], [.042, .008, run], [slope, 0, 0]);
    a.box(p.ochre, [x, high + .105, z + .15], [.08, .012, .016]);
  });
  slide(line, 'taphole/gate', [0, 0, 0], [0, .046, 0], q => [0, .046 * heat.gate(beat(q)), 0], () => {
    a.box(p.steel, [x, high + .014, z + .15], [.058, .046, .008]);
    a.box(p.terra, [x, high + .014, z + .156], [.03, .014, .005]);
    a.beam(p.frost, [x, high + .037, z + .15], [x, high + .052, z + .15], .005, .005, false, 8);
  });
  const from: XYZ = [x, high - .008, start + .036];
  // The bright skin follows the bed of the channel and stops at its lip.
  grow(line, 'taphole/metal', from, q => q.engaged * heat.pour(beat(q)), () => {
    a.box(p.amber, [x, level - .0045, mid + .016], [.028, .005, run - .034], [slope, 0, 0], true);
  });
  const drop: XYZ = [x, fallTo + .02, lip + .012];
  grow(line, 'taphole/pour', drop, q => q.engaged * hold(beat(q), 2.6, 2.9, 5.9, 6.3), () =>
    a.beam(p.amber, [x, fallTo - .006, lip + .012], drop, .007, .009, true, 8));
  line.fixed('caster', () => {
    const front = passZ + .062, back = passZ - .062;
    a.box(p.carbon, [x + .005, .13, passZ], [.18, .092, .136]);
    a.box(p.brass, [x + .005, passY - .003, passZ], [.18, .006, .13]);
    for (const v of [front, back]) {
      a.box(p.brass, [x + .005, passY + .022, v], [.18, .044, .012]);
      for (let k = 0; k < 6; k++) a.box(p.slate, [x - .068 + k * .029, passY + .022, v + (v === front ? .008 : -.008)], [.012, .036, .005]);
    }
    a.box(p.brass, [x - .08, passY + .022, passZ], [.012, .044, .112]);
    // The dividers name the grade: three slim strands or one deep slab.
    if (!heavy) for (const s of sides) a.box(p.steel, [x + .005, passY + .018, passZ + s * .019], [.16, .036, .008]);
    a.beam(p.mint, [x - .06, .118, front + .02], [x + .07, .118, front + .02], .007, .007, false, 8);
    for (const u of [x - .06, x + .07]) a.beam(p.mint, [u, .118, front + .02], [u, passY + .01, front + .008], .006, .006, false, 8);
  });
  const lanes = heavy ? [0] : [-.038, 0, .038], width = heavy ? .1 : .024, tall = .028;
  length(line, 'caster/melt', 1, passY, tall, q => [passY, passY + tall * heat.cast(beat(q))], { low: [0, 0, 0], high: [0, 0, 0] }, () => {
    for (const v of lanes) a.lamp(p.ochre, [x + .003, passY + tall / 2, passZ + v], [.148, tall, width]);
  });
  return { lanes, width, tall };
}

const ahead = (t: number, stop: number) => mouth + (stop + billet - mouth) * heat.draw(t);
function table(line: ProductionLine, { lanes, width, tall }: ReturnType<typeof tapping>, rolled: boolean) {
  const a = line.kit, r = .017, stop = rolled ? end + .02 : end;
  line.fixed('rollTable', () => {
    for (const s of sides) {
      // The gap in the rails is the seat of the rolling stand.
      for (const [from, to] of [[-.155, .052], [.148, .415]]) {
        a.box(p.slate, [(from! + to!) / 2, passY - .022, passZ + s * .066], [to! - from!, .03, .012]);
        a.box(p.ochre, [(from! + to!) / 2, passY - .022, passZ + s * .0735], [to! - from! - .02, .01, .003]);
      }
      for (const u of [-.12, -.01, .21, .32, .4]) a.box(p.steel, [u, .1145, passZ + s * .066], [.022, .061, .02]);
    }
    // Exit hood and the lengths that have cooled.
    for (const s of sides) a.box(p.pearl, [.432, passY + .02, passZ + s * .07], [.06, .11, .014]);
    a.box(p.terra, [.432, passY + .082, passZ], [.066, .014, .16]);
    a.box(p.carbon, [.458, passY + .03, passZ], [.006, .09, .126]);
    a.box(p.carbon, [.3, .094, .35], [.24, .02, .11]);
    for (const u of [.2, .4]) for (const s of sides) a.box(p.steel, [u, .126, .35 + s * .053], [.012, .058, .008]);
    for (let k = 0; k < 2; k++) for (const v of lanes) a.box(k ? 0x6f7b86 : 0x58646f, [.3 - .012 * k, .104 + .0005 + tall * (.5 + k), .35 + v * .8], [.19, tall - .001, width * .8]);
  });
  const travel = (q: { time: number }) => wound(q, heat.draw) * (stop + billet - mouth);
  for (const [i, u] of [-.128, -.074, -.02, .034, .166, .22, .274, .328, .382].entries()) {
    const pivot: XYZ = [u, passY - r, passZ];
    line.turn('rollTable/roller' + i, pivot, face, -Math.PI, Math.PI, q => -travel(q) / r, () => {
      a.drum(p.frost, pivot, r, .114, r, 12, towards);
      a.drum(p.brass, [u, passY - r, passZ + .0805], .011, .009, .011, 8, towards);
      a.box(p.ochre, [u, passY - r + .008, passZ + .0865], [.004, .008, .003]);
    });
  }
  // A length cannot grow or shrink between two readings: both ends share one pass.
  const limit = rolled ? passX - .031 : end;
  length(line, 'rollTable/billet', 0, mouth, billet, q => {
    const s = ahead(beat(q), stop);
    return [Math.min(limit, Math.max(mouth, s - billet)), Math.min(limit, s)];
  }, { low: [0, 0, 0], high: [end - mouth, 0, 0] }, () => {
    for (const v of lanes) a.lamp(p.ochre, [mouth + billet / 2, passY + tall / 2 + .0004, passZ + v], [billet, tall - .001, width]);
  });
  return stop;
}

function stand(line: ProductionLine, { lanes, width, tall }: ReturnType<typeof tapping>, stop: number) {
  const a = line.kit, r = .041, thin = .0155, gain = tall / thin, nip = passX - .0305;
  const upper = passY + thin + r + .0004, lower = passY - r;
  line.fixed('rollStand', () => {
    for (const s of sides) {
      const v = passZ + s * .108;
      for (const u of [passX - .056, passX + .056]) a.box(p.terra, [u, .235, v], [.026, .302, .034]);
      a.box(p.terra, [passX, .395, v], [.138, .034, .036]);
      a.box(p.carbon, [passX, .094, v + s * .01], [.16, .02, .046]);
      for (const y of [lower, upper]) {
        a.box(p.steel, [passX, y, v], [.084, .052, .028]);
        a.box(p.brass, [passX, y, v + s * .016], [.036, .03, .005]);
      }
      a.drum(p.frost, [passX, .345, v], .013, .068, .013, 10);
      a.drum(p.ochre, [passX, .421, v], .026, .018, .026, 10);
    }
    a.box(p.slate, [passX, .421, passZ], [.05, .016, .17]);
    // Two spindles lead back to the drive at the rear.
    a.box(p.cobalt, [passX, .2, -.075], [.13, .17, .1]);
    a.box(p.carbon, [passX, .097, -.075], [.16, .026, .13]);
    for (let k = 0; k < 6; k++) a.box(p.slate, [passX - .05 + k * .02, .29, -.075], [.009, .012, .09]);
    a.lamp(p.amber, [passX - .068, .23, -.05], [.003, .02, .03]);
  });
  const roll = (q: { time: number }) => wound(q, heat.draw) * (stop + billet - mouth) * gain / r;
  for (const [name, y, s] of [['upper', upper, 1], ['lower', lower, -1]] as const) {
    const pivot: XYZ = [passX, y, passZ];
    line.turn('rollStand/' + name, pivot, face, -Math.PI, Math.PI, q => s * roll(q), () => {
      a.drum(p.steel, pivot, r, .18, r, 20, towards);
      for (const v of [-.07, .07]) a.drum(p.brass, [passX, y, passZ + v], r - .003, .006, r - .003, 16, towards);
      a.drum(p.frost, [passX, y, .028], .014, .066, .014, 10, towards);
      a.drum(p.ochre, [passX, y, -.013], .024, .02, .024, 8, towards);
      a.box(p.ice, [passX, y + .03, passZ + .0905], [.006, .014, .002]);
    });
  }
  const reach = stop - nip, longest = billet * gain;
  length(line, 'rollStand/bar', 0, nip, longest, q => {
    const s = ahead(beat(q), stop) - nip;
    return [nip + Math.min(reach, Math.max(0, s - billet) * gain), nip + Math.min(reach, Math.max(0, s) * gain)];
  }, { low: [0, 0, 0], high: [reach, 0, 0] }, () => {
    for (const v of lanes) a.lamp(p.terra, [nip + longest / 2, passY + thin / 2 + .0004, passZ + v], [longest, thin - .001, width]);
  });
}

function fumes(line: ProductionLine) {
  const a = line.kit, u = fumeX, v = fumeZ, r = .098, hoodX = .27, fan = u + .026;
  line.fixed('fumeTower', () => {
    a.drum(p.pearl, [hoodX, .345, passZ], .092, .07, .035, 4, [0, Math.PI / 4, 0]);
    a.box(p.ochre, [hoodX, .305, passZ], [.134, .012, .134]);
    for (const s of sides) a.beam(p.slate, [hoodX + s * .06, .31, passZ - .06], [hoodX + s * .06, .09, passZ - .105], .007, .007, false, 6);
    a.beam(p.frost, [hoodX, .376, passZ], [hoodX, .45, passZ - .03], .03, .03, false, 12);
    a.beam(p.frost, [hoodX, .445, passZ - .025], [u - .06, .19, v + .07], .03, .03, false, 12);
    a.drum(p.carbon, [u, .1, v], r + .016, .032, r + .01, 14);
    a.drum(p.slate, [u, .162, v], .03, .092, r, 14);
    const pitch = TAU / 18;
    for (let i = -5; i <= 5; i++) {
      const t = i * pitch;
      a.box(Math.abs(i) === 5 ? p.ochre : p.pearl, [u + r * Math.sin(t), .43, v - r * Math.cos(t)], [2 * r * Math.tan(pitch / 2), .44, .008], [0, -t, 0]);
    }
    for (const y of [.214, .65]) a.drum(p.steel, [u, y, v], r + .004, .012, r + .004, 18);
    a.drum(p.pearl, [u, .678, v], r, .044, .05, 18);
    a.drum(p.slate, [u, .72, v], .04, .04, .04, 14);
    for (const s of sides) a.box(p.steel, [u + s * .052, .765, v], [.008, .13, .014]);
    a.box(p.ochre, [u, .835, v], [.12, .012, .02]);
    a.box(p.carbon, [fan, .3, v + .108], [.084, .084, .02]);
    a.drum(p.brass, [fan, .3, v + .1205], .036, .005, .036, 14, towards);
  });
  // Dust leaves the bags one after the other, on a pulse of clean air.
  for (let k = 0; k < 4; k++) {
    const w = u + .0395 * (k - 1.5), d = v + (k % 3 ? .028 : .002);
    line.move('fumeTower/bag' + k, { kind: 'travel', low: [0, 0, 0], high: [0, 0, 0] },
      (j, q) => j.stretch(1, .64, 1 - .035 * hold((q.time + 4 - k) % 4, 0, .15, .2, .5)), () => {
        a.drum(0xd9d2bd, [w, .435, d], .0185, .37, .0185, 10);
        for (let n = 0; n < 5; n++) a.drum(p.steel, [w, .29 + n * .075, d], 0.0193, .005, .0193, 10);
      });
  }
  const hub: XYZ = [fan, .3, v + .132];
  line.turn('fumeTower/fan', hub, face, -Math.PI, Math.PI, q => -TAU * q.time / 1.25, () => {
    a.drum(p.steel, hub, .011, .016, .011, 10, towards);
    for (let k = 0; k < 6; k++) {
      const t = k * TAU / 6;
      a.box(k ? p.carbon : p.ice, [fan + .022 * Math.cos(t), hub[1] + .022 * Math.sin(t), hub[2]], [.022, .012, .004], [.4, 0, t]);
    }
  });
  slide(line, 'fumeTower/cap', [0, 0, 0], [0, .03, 0], q => [0, .03 * hold(q.time % 8, 5, 5.4, 6.4, 7.2), 0], () => {
    a.drum(p.terra, [u, .7505, v], .046, .02, .02, 14);
    a.beam(p.frost, [u, .76, v], [u, .796, v], .006, .006, false, 8);
  });
}

export function buildHearth(level: number, a: Atelier, recipe?: string | null) {
  const line = new ProductionLine(a, level), steel = steelOf(recipe);
  furnace(line, steel.fuel);
  charging(line, steel.fuel);
  skip(line, steel.fuel);
  const strands = tapping(line, steel.heavy), stop = table(line, strands, level >= 2);
  if (level >= 2) stand(line, strands, stop);
  if (level >= 3) fumes(line);
  desk(line, 'rollTable', [-.02, .084, .385]);
  return line;
}
export const createHearth = factory('smelter', buildHearth);
