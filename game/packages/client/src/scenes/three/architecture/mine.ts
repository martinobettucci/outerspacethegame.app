/** @spec docs/BACKLOG.md#O1-90 | docs/BACKLOG.md#O1-91 | docs/AUDIO_PLAN.md §15 | docs/ASSET_PIPELINE.md §10.18 | docs/MOVEMENTS.md §§01–03 | docs/DAT.md §14.170 */
/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§02, 03 | docs/ANIMATION.md §23 | docs/DAT.md §14.168 | docs/DESIGN_SYSTEM_APP.md §14.169 | docs/MANUAL_PLAN.md §10.148 */
import { paint as p, TAU, type Atelier, type XYZ } from '../atelier';
import { ease, face, up } from './motionPlan';
import { ProductionLine, stroke, type Track } from './stroke';
import { oreBay, outlets } from './handoff';

const x = -.245, z = -.09, crown = .695, radius = .05, east: XYZ = [1, 0, 0];
const cross: XYZ = [0, 0, Math.PI / 2], towards: XYZ = [Math.PI / 2, 0, 0];
const sides = [-1, 1];
type Cut = [stone: number, vein: number, facets: number, width: number, height: number, cap: number];
const seam: Record<string, Cut> = {
  ore: [0xa86547, 0xe59a50, 7, .028, .035, .66],
  carbon: [0x273342, 0x51677b, 5, .033, .023, .84],
  lithium: [0xc6808b, 0xffc7ba, 6, .024, .044, .55],
  sulfur: [0xf8ce39, 0xe49e26, 8, .03, .031, .42],
  gold: [0xffcd48, 0xffe698, 4, .031, .027, .73],
  uranium: [0x73984b, 0xbddb6a, 5, .025, .04, .35],
  aluminium: [0x9caab5, 0xe3edef, 8, .031, .023, .93],
  phosphor: [0xda7435, 0xffab68, 6, .03, .032, .8],
  silicon: [0x655a93, 0xaca5da, 4, .025, .045, .18],
};

/** A fractured charge, with a different footprint, cleavage and height for
 * each concession. Its flat underside is carried by the skip or the belt. */
function charge(a: Atelier, [stone, vein, n, r, h, cap]: Cut, u: number, y: number, v: number, scale = 1) {
  const size = r * scale, height = h * scale;
  a.drum(stone, [u, y + height * .37, v], size, height * .74, size * cap, n);
  a.drum(vein, [u, y + height * .87, v], size * cap, height * .26, size * cap * .41, n);
}

export const lift: Track = { keys: [[0, 0, 0, 0], [2, 0, 0, 0], [5, 0, .22, 0],
  [6.8, 0, .22, 0], [9.8, 0, 0, 0], [16, 0, 0, 0]] };
export const rockPath = (): Track => ({
  anchor: [x, .21, z],
  keys: [[0, 0, 0, 0, 0], [1.5, 0, 0, 0, 0], [2, 0, 0, 0, 1], [5, 0, .22, 0, 1],
    [7.5, .368, .22, 0, 1], [7.9, .368, .22, 0, 0], [16, 0, 0, 0, 0]],
});

function pit(line: ProductionLine, cut: Cut, close: boolean) {
  const a = line.kit;
  line.fixed('face', () => {
    // Recessed benches surround the mouth. The open front of the bench
    // exposes the lower seat while the plot keeps its stair and parapet.
    a.as('footing', () => {
      a.drum(p.slate, [x, .097, z], .202, .026, .199, 12);
      a.drum(p.joint, [x, .115, z], .127, .01, .122, 12);
    });
    for (let tier = 0; tier < 3; tier++) for (let i = 0; i < 12; i++) {
      if (close && (i < 2 || i > 10)) continue;
      const t = TAU * i / 12, r = .108 + tier * .036, h = .023 + tier * .026;
      const u = x + r * Math.sin(t), v = z + r * Math.cos(t);
      a.box(i % 4 === tier ? cut[0] : [0x67564a, 0x887563, 0x62544b][tier]!,
        [u, .11 + h / 2, v], [r * .54, h, .038], [0, t, 0]);
      a.box(i % 3 ? cut[0] : cut[1], [u, .11 + h, v], [r * .36, .003, .012], [0, t, 0]);
      if (tier === 2 && i % 2) {
        const y = .11 + h;
        a.beam(p.steel, [u, y, v], [u, y + .044, v], .003);
        a.bar(p.ochre, [u, y + .044, v], [x + r * Math.sin(t + TAU / 6), y + .044, z + r * Math.cos(t + TAU / 6)], .003);
      }
    }
    for (let i = 0; i < 6; i++)
      a.box(p.frost, [-.407 + i * .014, .19 - i * .012, -.084], [.015, .005, .044]);
    for (const sign of sides) {
      a.bar(p.ochre, [-.414, .23, z + sign * .026], [-.332, .161, z + sign * .026], .003);
      for (const [u, y] of [[-.414, .23], [-.332, .161]] as const)
        a.beam(p.steel, [u, y - .043, z + sign * .026], [u, y, z + sign * .026], .003);
    }
    for (const [u, v] of [[-.08, -.242], [-.15, -.305], [-.219, -.32]] as const) {
      a.drum(0x756258, [u, .114, v], .043, .06, .033, 7);
      charge(a, cut, u, .144, v, .88);
    }
  });
}

function hoist(line: ProductionLine, cut: Cut, close: boolean) {
  const a = line.kit;
  line.fixed('lift', () => {
    for (const s of sides) {
      const u = x + s * .075;
      for (const v of [-.311, -.17, -.012]) {
        a.box(p.steel, [u, .38, v], [.018, .57, .018]);
        a.box(p.ochre, [u, .196, v], [.029, .042, .027]);
      }
      a.box(p.slate, [u, .653, -.162], [.022, .032, .368]);
      for (let i = 0; i < 3; i++) {
        const y = .194 + i * .147;
        for (const v of [-.311, -.012]) {
          a.beam(p.terra, [x - .072, y, v], [x + .072, y + .147, v], .005);
          if (!close || v < -.1) a.beam(p.steel, [x + .072, y, v], [x - .072, y + .147, v], .005);
        }
        a.bar(p.ochre, [u, y, -.311], [u, y + .147, -.17], .006);
        if (s < 0 || i === 2) a.bar(p.steel, [u, y, -.17], [u, y + .147, -.012], .006);
      }
      for (const v of [-.311, -.143]) {
        a.box(p.terra, [u, .679, v], [.024, .061, .041]);
        a.drum(p.brass, [u, crown, v], .021, .034, .021, 12, cross);
        a.drum(p.black, [u + s * .018, crown, v], .01, .006, .01, 8, cross);
      }
      for (let i = 0; i < 15; i++)
        a.bar(p.frost, [x - .094, .22 + i * .029, -.272], [x - .094, .22 + i * .029, -.231], .002);
      a.bar(p.steel, [x - .094, .171, -.251 + s * .02], [x - .094, .676, -.251 + s * .02], .003);
      a.lamp(p.amber, [u, .714, -.143], [.018, .009, .019]);
    }
    // Glazed control booth beside the winder.
    a.box(p.slate, [-.389, .301, -.281], [.086, .34, .114]);
    a.box(p.ochre, [-.389, .48, -.281], [.103, .024, .135]);
    a.box(p.glass, [-.389, .516, -.281], [.094, .052, .123]);
    a.box(p.frost, [-.389, .55, -.281], [.104, .017, .137]);
    for (const v of [-.328, -.295, -.262, -.229])
      a.lamp(p.ice, [-.437, .519, v], [.004, .028, .022]);
    for (let i = 0; i < 5; i++)
      a.box(p.steel, [-.391, .55, -.331 + .025*i], [.07, .023, .006]);
  });

  line.fixed('winch/cable', () => {
    // Circumscribe the sheave with tangents. Straight chords would
    // cut through its rim. The last tangent meets the changing fall.
    const r = radius + .003, turn = Math.PI / 16;
    const corner = (i: number): XYZ => {
      const t = (i + .5) * turn, d = r / Math.cos(turn/2);
      return [x, crown + d*Math.cos(t), -.143 + d*Math.sin(t)];
    };
    a.beam(p.carbon,[x,crown+r,-.311],corner(0),.003,.003,false,8);
    for (let i = 1; i < 8; i++) a.bar(p.carbon,corner(i-1),corner(i),.0025,8);
    a.beam(p.carbon,corner(7),[x,crown,z],.003,.003,false,8);
  });
  for (const [id, v] of [['drum', -.311], ['sheave', -.143]] as const) {
    line.turn('winch/' + id, [x, crown, v], east, -4.4, 0,
      q => -stroke(lift, q.time).y / radius, () => {
        a.drum(p.carbon, [x, crown, v], radius, .052, radius, 20, cross);
        for (const sign of sides) {
          a.drum(p.brass, [x + .032 * sign, crown, v], radius, .012, radius, 20, cross);
          a.drum(p.steel, [x + .048 * sign, crown, v], .012, .02, .012, 10, cross);
          for (let i = 0; i < 5; i++) {
            const t = TAU * i / 5;
            a.box(i ? p.slate : p.pearl, [x + .04 * sign, crown + .03 * Math.cos(t), v + .03 * Math.sin(t)],
              [.004, .03, .01], [t, 0, 0]);
          }
        }
      });
  }
  line.travel('lift/skip', lift, () => {
    a.box(p.steel, [x, .204, z], [.112, .012, .091]);
    for (const s of sides) {
      a.box(p.ochre, [x, .221, z + .042*s], [.112, .022, .006]);
      for (const u of [-.05, .05])
        a.beam(p.terra, [x + u, .21, z + .043*s], [x, .29, z + .043*s], .004);
    }
    a.box(p.slate, [x, .296, z], [.023, .012, .096]);
    a.lamp(p.amber, [x, .296, z + .05], [.02, .008, .004]);
  });
  line.move('winch/fall', { kind: 'column', floor: .302, track: lift },
    (joint, q) => joint.stretch(1, crown, 1 - stroke(lift, q.time).y / (crown - .302)),
    () => a.beam(p.black, [x, .302, z], [x, crown, z], .003, .003, false, 8));
  line.travel('lift/rock', rockPath(), () => a.as('detail', () => charge(a, cut, x, .21, z)));
}

// The sound reads the same distances and times as the marked hubs.
// The first leg moves the charge, the second makes up a whole number of pitches.
export const beltRuns = {
  high: { length: .345, links: 7, pitches: 10, charge: .368, feed: 5, feedTime: 2.5, coast: 8, coastTime: 6 },
  low: { length: .204, links: 4, pitches: 5, charge: .15, feed: 8, feedTime: 1.4, coast: 10, coastTime: 4 },
};
type Run = (typeof beltRuns)[keyof typeof beltRuns];
export const beltPitch = (run: Run) => (run.length - .036) / run.links;
export function beltTravel(run: Run, time: number) {
  const pitch = beltPitch(run), t = time % 16, turns = Math.floor(time / 16);
  return turns * run.pitches * pitch + run.charge * ease((t - run.feed) / run.feedTime)
    + (run.pitches * pitch - run.charge) * ease((t - run.coast) / run.coastTime);
}

/** Strands travel in opposite directions. Each tread disappears inside
 * the end shoe and comes back on the underside. The common displacement
 * also turns the two marked hubs at the pitch radius. */
function belt(line: ProductionLine, u: number, y: number, v: number, alongX: boolean, id: string) {
  const run = alongX ? beltRuns.high : beltRuns.low, { length } = run;
  const a = line.kit;
  const point = (at: number, rise: number, side = 0): XYZ =>
    alongX ? [u + at, y + rise, v + side] : [u + side, y + rise, v + at];
  const size = (run: number, h: number, width: number): XYZ => alongX ? [run, h, width] : [width, h, run];
  const mid = length / 2, span = length - .036, pitch = beltPitch(run);
  const displacement = (time: number) => beltTravel(run, time);
  line.fixed(id, () => {
    a.box(p.steel, point(mid, -.0015), size(length, .003, .012));
    a.box(p.carbon, point(mid, -.009), size(length, .012, .075));
    a.box(p.carbon, point(mid, -.035), size(length, .006, .075));
    for (const sign of sides) {
      a.box(p.ochre, point(mid, -.02, sign * .045), size(length, .02, .009));
      for (const at of [.044, length - .044]) {
        a.box(p.steel, point(at, (.084 - y - .03) / 2, sign * .044), size(.014, y - .114, .012));
        a.box(p.slate, point(at, .096 - y, sign * .044), size(.035, .024, .023));
      }
      a.bar(p.steel, point(.044, -.046, sign * .044), point(length - .044, -.18, sign * .044), .004);
    }
  });
  const wheel = .0215;
  for (const stop of [.025, length - .025]) {
    const pivot = point(stop, -wheel);
    line.turn(id + '/wheel' + stop, pivot, alongX ? face : east, -Math.PI, Math.PI,
      q => (alongX ? -1 : 1) * displacement(q.time) / wheel, () => {
        for (const side of [-1, 1]) {
          a.drum(p.steel, point(stop, -wheel, .05025*side), .006, .0015, .006, 8, alongX ? towards : cross);
          a.drum(p.slate, point(stop, -wheel, .057*side), wheel, .012, wheel, 12, alongX ? towards : cross);
          a.drum(p.brass, point(stop, -wheel, .064*side), .009, .004, .009, 8, alongX ? towards : cross);
          a.box(p.frost, point(stop, -.009, .064*side), size(.005, .012, .002));
        }
      });
  }
  for (const s of [1, -1]) for (let i = 0; i < (alongX ? 7 : 4); i++) {
    const pos = point(.018, s > 0 ? -.0015 : -.0395);
    const axis = alongX ? 0 : 2;
    const strand = { axis, pitch, index: i, count: alongX ? 7 : 4, start: pos[axis] } as const;
    line.move(id + '/tread' + s + '/' + i,
      { kind: 'travel', low: [0, 0, 0], high: size(span, 0, 0), strand },
      (joint, q) => {
        const d = (span + pitch * i + s * (displacement(q.time) % span)) % span;
        const k = ease(Math.min(d, span - d) / .012);
        joint.stretch(axis, pos[axis], k, d);
      }, () => {
        for (const sign of sides) a.box(i % 2 ? p.frost : p.brass,
          point(.018, s > 0 ? -.0015 : -.0395, sign * .021), size(.012, .003, .026));
      });
  }
}

function crushing(line: ProductionLine, cut: Cut, close: boolean) {
  const a = line.kit, twin = line.level > 1;
  belt(line, x + .056, .43, z, true, 'belt');
  line.fixed('jaw', () => {
    const reach = twin ? .319 : .139, u = twin ? .235 : .145;
    // The intake is open on the left. The falling charge is hidden by a
    // fixed hood before the lower split into one or two running lanes.
    for (const s of sides) {
      a.box(p.terra, [u, .479, z + s * .054], [reach, .096, .011]);
      a.box(p.steel, [u, .41, z + s * .074], [reach, .058, .009]);
      for (let i = 0; i < (twin ? 9 : 4); i++)
        a.box(p.frost, [.09 + i * .035, .484, z + s * .061], [.006, .068, .004]);
    }
    a.box(p.black, [u, .528, z], [reach, .015, .13]);
    for (const side of sides) a.box(p.ochre, [u, .54, z + .057 * side], [reach, .014, .012]);
    if (!close) a.box(p.slate, [u, .359, z], [reach, .054, .13]);
    for (const leg of [.085, twin ? .384 : .205]) {
      a.box(p.steel, [leg, .249, -.19], [.021, .33, .022]);
      a.box(p.terra, [leg, .345, -.15], [.022, .036, .107]);
      a.box(p.steel, [leg, .357, -.03], [.018, .046, .075]);
    }
  });
  outlets.slice(0, twin ? 2 : 1).forEach((cx, i) => {
    const id = i === 0 ? 'hopper' : 'split';
    const pivot: XYZ = [cx, .402, .002];
    line.fixed(id, () => {
      a.box(p.carbon, [cx, .407, -.014], [.132, .079, .013]);
      a.box(p.ochre, [cx, .461, -.018], [.135, .017, .024]);
      a.lamp(p.amber, [cx, .459, -.004], [.09, .008, .005]);
      a.box(p.slate, [cx, .34, -.011], [.072, .023, .044]);
      for (const s of sides) {
        a.box(p.steel, [cx + s * .063, .199, .28], [.014, .23, .019]);
        a.box(p.slate, [cx + s * .063, .092, .28], [.033, .016, .034]);
      }
      a.drum(p.steel, [cx, .271, .29], .025, .049, .066, 10);
      a.drum(i ? p.ochre : p.terra, [cx, .315, .29], .066, .052, .066, 10);
      for (const h of [.293, .341]) a.drum(p.brass, [cx, h, .29], .072, .01, .072, 10);
      a.drum(p.joint, [cx, .348, .29], .061, .005, .061, 10);
      for (let j = 0; j < 8; j++) {
        const t = TAU * j / 8;
        a.box(p.steel, [cx + .065 * Math.sin(t), .32, .29 + .065 * Math.cos(t)], [.008, .046, .007], [0, t, 0]);
      }
      // A shield over the nose leaves room for the incoming cut.
      a.box(p.terra, [cx, .404, .215], [.096, .012, .079]);
      for (const s of sides) a.box(p.steel, [cx + s * .044, .38, .234], [.008, .052, .031]);
    });
    line.fixed(id + '/bearing', () =>
      a.drum(p.joint, [cx, .402, -.00575], .009, .0035, .009, 10, towards));
    line.turn('jaw/roll' + i, pivot, face, -Math.PI, Math.PI, q => (i ? 1 : -1) * TAU * q.time / 2.5, () => {
      a.drum(p.steel, pivot, .029, .012, .029, 16, towards);
      a.drum(p.brass, [cx, .402, .011], .011, .008, .011, 8, towards);
      for (let j = 0; j < 8; j++) {
        const t = TAU * j / 8;
        a.box(j ? p.slate : p.pearl, [cx + .025*Math.cos(t), .402 + .025*Math.sin(t), .006], [.018, .009, .009], [0, 0, t]);
      }
    });
    belt(line, cx, .355, .012, false, id);
    const offset = i * 16;
    line.travel(id + '/fines', {
      anchor: [cx, .355, .037],
      keys: [[0, 0, 0, 0, 0], [7.6+offset, 0, 0, 0, 0], [8+offset, 0, 0, 0, 1],
        [9.4+offset, 0, 0, .15, 1], [9.7+offset, 0, 0, .15, 0], [twin ? 32 : 16, 0, 0, 0, 0]],
    }, () => a.as('detail', () => charge(a, cut, cx, .355, .037, .57)));
  });
}

const feed: Track = { keys: [[0, 0, 0, 0], [1, 0, -.036, 0], [2, 0, -.036, 0],
  [3, 0, 0, 0], [8, 0, 0, 0], [9, 0, -.036, 0], [10, 0, -.036, 0], [11, 0, 0, 0], [16, 0, 0, 0]] };
export const drillDepth = (time: number) => -stroke(feed, time).y;

function drill(line: ProductionLine, u: number, cut: Cut, second: boolean) {
  const a = line.kit, v = .191, id = second ? 'collector' : 'drill';
  line.fixed(id, () => {
    a.drum(p.slate, [u, .11, v], .079, .052, .075, 10);
    a.drum(cut[0], [u, .148, v], .059, .024, .048, 8);
    for (const s of sides) {
      a.box(p.steel, [u + .063*s, .266, v], [.014, .341, .022]);
      for (const h of [.22, .344]) a.box(p.ochre, [u + .063*s, h, v], [.019, .046, .026]);
    }
    a.box(p.terra, [u, .439, v], [.15, .034, .065]);
    a.lamp(p.ice, [u, .438, v + .034], [.069, .017, .004]);
    // Open gland with lateral guides around the vertical feed.
    for (const s of sides) {
      a.box(p.carbon, [u + .028*s, .373, v], [.009, .099, .036]);
      a.box(p.ochre, [u, .373, v + .026*s], [.056, .099, .011]);
    }
  });
  const pivot: XYZ = [u, .196, v];
  line.move(id + '/bit', { kind: 'turn', axis: up, pivot, low: -Math.PI, high: Math.PI, track: feed },
    (joint, q) => {
      joint.shift(0, -drillDepth(q.time), 0);
      joint.turn(pivot, up, (second ? -1 : 1) * TAU * q.time * .6);
    }, () => {
      a.drum(p.steel, [u, .315, v], .012, .196, .012, 10);
      a.drum(p.brass, [u, .209, v], .003, .026, .019, 8);
      for (let i = 0; i < 6; i++)
        a.box(i === 5 ? p.terra : p.frost, [u, .225 + .011*i, v], [.046, .008, .012], [0, i * .78, 0]);
    });
  for (let i = 0; i < 5; i++) {
    const px = u + (i % 2 ? 1 : -1) * (.008 + i * .007), pz = v + .044;
    line.move(id + '/dust' + i, { kind: 'travel', low: [0, 0, 0], high: [0, .075, .016] },
      (joint, q) => {
        const t = q.time % 8 - 1;
        const r = (t + i * .2 + 1) % 1;
        const k = q.engaged * ease(t * 7) * ease((1 - t)*7) * ease(r*5) * ease((1-r)*4);
        joint.transform((1-k)*px, (1-k)*.171 + r*.075, (1-k)*pz + r*.016, k);
      }, () => a.as('detail', () => a.drum(i % 2 ? cut[1] : p.frost, [px, .171, pz], .006, .011, .004, 5)));
  }
}

export function build(level: number, a: Atelier, mineral = 'ore', close = false) {
  const line = new ProductionLine(a, level), cut = seam[mineral] ?? seam.ore!;
  pit(line, cut, close);
  hoist(line, cut, close);
  crushing(line, cut, close);
  drill(line, -.08, cut, false);
  if (level >= 3) {
    drill(line, -.288, cut, true);
    line.fixed('collector', () => {
      for (const x of [-.409, .025]) {
        a.box(p.steel, [x, .297, .254], [.018, .426, .018]);
        a.drum(p.mint, [x, .35, .207], .03, .17, .03, 10);
        a.drum(p.brass, [x, .433, .207], .032, .018, .032, 10);
        a.beam(p.frost, [x, .438, .207], [x, .494, .207], .009);
      }
      for (const v of [.142, .27]) a.box(p.brass, [-.19, .51, v], [.479, .016, .017]);
      for (let k = 0; k < (close ? 4 : 8); k++)
        a.box(k % 2 ? p.frost : p.pearl, [-.389 + k * (close ? .121 : .059), .523, .206], [.055, .012, .151], [0, 0, -.14]);
      for (const x of [-.288, -.08]) {
        a.beam(p.steel, [x, .48, .26], [x, .46, .218], .012);
        a.box(p.carbon, [x, .465, .26], [.098, .032, .02]);
        a.lamp(p.ice, [x, .46, .271], [.088, .019, .004]);
        a.beam(p.steel, [x, .19, .265], [x, .488, .265], .008);
      }
    });
    for (const x of [-.288, -.08])
      line.flow('collector/' + x, [x, .19, .277], [x, .437, .277], .008, 0,
        q => ease((q.time % 8 - 1)*7) * ease((2 - q.time % 8)*7));
  }
  oreBay(line, cut[0], close);
  return line;
}
