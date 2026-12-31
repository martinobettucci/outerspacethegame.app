/** @verifies docs/BACKLOG.md#O4-27 | docs/COMBAT.md §32 | docs/DAT.md §14.224 | docs/DESIGN_SYSTEM_APP.md §14.235 | docs/MANUAL_PLAN.md §10.212 */
/** @spec docs/BACKLOG.md#O1-67 | docs/GAME_BOOK.md §22 | docs/DAT.md §14.83 | docs/DESIGN_SYSTEM_APP.md §14.100 | docs/MANUAL_PLAN.md §10.82 */
/** @verifies docs/BACKLOG.md#O1-67 | docs/GAME_BOOK.md §22 | docs/DAT.md §14.83 | docs/DESIGN_SYSTEM_APP.md §14.100 | docs/MANUAL_PLAN.md §10.82 */
import { describe, expect, it } from 'vitest';
import type { DerelictView, GalaxyBody, JunkFieldView } from '../api';
import { arcBeads, arcPoint, debrisFamilies, debrisFamily, drawClosedCargo, fieldWorld } from './debrisField';
import { chartFootprints, fieldRadius, recoveryPlots, type FieldSky } from './three/chartLayout';
import { orbitLane, orbitReach, outerRing } from './three/chartOrbit';
import { PlanCamera } from './three/orbit';
import { hiddenArc } from './three/signalBerths';
import { scopeClearance } from './three/telescope';

const body = (id: string, x: number, y: number, bodyType = 'planet') =>
  ({ id, name: id, x, y, bodyType, size: 'm' }) as unknown as GalaxyBody;
const field = (id: string, x: number, y: number, amountT = 20) => ({ id, x, y, amountT }) as JunkFieldView;
const world = body('velix', 500, 500);

describe('Family of a field', () => {
  it('comes from the identifier alone and uses all five families', () => {
    const seen = Array.from({ length: 400 }, (_, i) => debrisFamily('field-' + i));
    expect(new Set(seen)).toEqual(new Set(debrisFamilies));
    for (const family of debrisFamilies) expect(seen.filter((f) => f === family).length).toBeGreaterThan(40);
    expect(debrisFamily('field-7')).toBe(debrisFamily('field-7'));
  });
});

describe('World of a field', () => {
  it('is the nearest planet within one parsec, never a star or a black hole', () => {
    const sky = [body('sun', 500, 500, 'star'), body('pit', 500, 500, 'black_hole'), body('b', 500.9, 500), body('a', 500.2, 500)];
    expect(fieldWorld({ x: 500, y: 500 }, sky)?.id).toBe('a');
    expect(fieldWorld({ x: 500, y: 501 }, [world])?.id).toBe('velix');
    expect(fieldWorld({ x: 500, y: 501.01 }, [world])).toBeUndefined();
  });
});

const PLATE = { x: 0, y: 70, w: 130, h: 22 };
function chart(zoom: number, over: Partial<FieldSky> = {}, bodies = [world], width = 1440, height = 900) {
  const rig = new PlanCamera({ minZoom: 0.04, maxZoom: 8, tilt: 46, minTilt: 24, maxTilt: 78, x: 500, z: 500, zoom });
  rig.resize(width, height, Math.min(width / 138, height / 96));
  const discs = chartFootprints(rig, bodies);
  const sky: FieldSky = {
    bodies, discs: new Map(discs.map((d) => [d.id, d.r])), rings: new Map([['velix', [30, 30, 24]]]), berth: 12,
    plates: new Map(), panels: [], kept: new Map(), ...over,
  };
  return { rig, discs, sky };
}

describe('A field near a world', () => {
  it.each([0.04, 0.3, 1, 2.5, 8])('stays outside every ring of the ships at zoom %d', (zoom) => {
    for (const plates of [new Map(), new Map([['velix', PLATE]])])
      for (const crew of [[], [30], Array.from({ length: 40 }, () => 30)]) {
        const { rig, discs, sky } = chart(zoom, { plates, rings: new Map([['velix', crew]]) });
        const [plot] = recoveryPlots(rig, [], [field('f', 500.2, 500.1)], discs, null, sky);
        const disc = discs[0]!,
          hull = crew.length ? 30 : sky.berth;
        expect(plot!.arc).toBeDefined();
        const craft = (crew.length ? crew : [hull]).flatMap((_, i) =>
          Array.from({ length: 90 }, (__, t) =>
            orbitLane(disc, i, Math.max(1, crew.length), hull, t, plates.get('velix'))));
        for (const bead of plot!.beads!) {
          expect(Math.hypot(bead.x - disc.x, bead.y - disc.y)).toBeGreaterThan(disc.r + bead.r);
          for (const c of craft) expect(Math.hypot(bead.x - c.x, bead.y - c.y)).toBeGreaterThan(bead.r + c.r);
        }
      }
  });

  it('keeps clear of names, neighbours, wrecks, other fields and panels when there is room', () => {
    const near = body('near', 514, 497),
      bodies = [world, near];
    const { rig, discs, sky } = chart(1, { panels: [{ x: 0, y: 0, w: 300, h: 900 }] }, bodies);
    const label = { x: discs[1]!.x, y: discs[1]!.y + 60, r: 13 };
    const wreck = { id: 'w', x: 500, y: 490 } as DerelictView;
    const plots = recoveryPlots(rig, [wreck], [field('a', 500, 500), field('b', 500, 500.4)], [...discs, label], null, sky);
    const fields = plots.filter((p) => p.kind === 'junk');
    expect(fields).toHaveLength(2);
    const taken = [discs[1]!, label, plots.find((p) => p.kind === 'wreck')!];
    for (const f of fields)
      for (const bead of f.beads!) {
        for (const t of taken) expect(Math.hypot(bead.x - t.x, bead.y - t.y)).toBeGreaterThan(bead.r + t.r);
        expect(bead.x - bead.r).toBeGreaterThan(300);
      }
    const gaps = fields[0]!.beads!.flatMap((a) => fields[1]!.beads!.map((b) => Math.hypot(a.x - b.x, a.y - b.y) - a.r - b.r));
    expect(Math.min(...gaps)).toBeGreaterThan(0);
  });

  it('leaves the edge of a radar that crosses the orbit', () => {
    const { rig, discs, sky } = chart(1);
    const free = recoveryPlots(rig, [], [field('f', 500, 500)], discs, null, sky)[0]!;
    const at = rig.ground(free.x, free.y);
    // A radar elsewhere whose edge passes through the middle of the arc.
    const scope = { x: at.x + 30, y: at.z, radiusPc: 30 };
    const clear = scopeClearance(rig, scope);
    expect(clear(free)).toBeLessThan(1);
    const moved = recoveryPlots(rig, [], [field('f', 500, 500)], discs, null, { ...sky, kept: new Map(), scope: clear })[0]!;
    for (const bead of moved.beads!) expect(clear(bead)).toBeGreaterThan(bead.r);
  });

  it('keeps its place on a live update and reports its true position', () => {
    const { rig, discs, sky } = chart(1);
    const first = recoveryPlots(rig, [], [field('f', 500.3, 500)], discs, null, sky)[0]!;
    sky.rings = new Map([['velix', [30, 30, 24, 30]]]);
    const next = recoveryPlots(rig, [], [field('f', 500.3, 500, 12)], discs, 'velix', sky)[0]!;
    expect(next.arc!.angle).toBe(first.arc!.angle);
    const truth = rig.project(500.3, 500);
    expect([next.originX, next.originY]).toEqual([truth.x, truth.y]);
  });

  it('steps farther out where a crowded view leaves no room on the first ring', () => {
    const { rig, discs, sky } = chart(0.2);
    const wall = Array.from({ length: 24 }, (_, i) => ({
      x: discs[0]!.x + 84 * Math.cos((i * Math.PI) / 12), y: discs[0]!.y + 84 * Math.sin((i * Math.PI) / 12), r: 13,
    }));
    const [plot] = recoveryPlots(rig, [], [field('f', 500, 500)], [...discs, ...wall], null, sky);
    for (const bead of plot!.beads!)
      for (const t of wall) expect(Math.hypot(bead.x - t.x, bead.y - t.y)).toBeGreaterThan(bead.r + t.r);
  });

  it('is brought into view when a close look at its world hides the orbit', () => {
    const { rig, discs, sky } = chart(8);
    const lay = () => recoveryPlots(rig, [], [field('f', 500, 500)], chartFootprints(rig, [world]), null, sky);
    const plots = lay();
    const away = hiddenArc(plots, 'f', rig);
    expect(discs[0]!.r).toBeGreaterThan(200);
    if (away) {
      const at = rig.ground(away.x, away.y);
      rig.focus(at.x, at.z);
    }
    expect(hiddenArc(lay(), 'f', rig)).toBeUndefined();
    expect(hiddenArc(plots, 'other', rig)).toBeUndefined();
  });

  it('covers its whole arc with discs', () => {
    const { rig, discs, sky } = chart(1);
    const { arc } = recoveryPlots(rig, [], [field('f', 500, 500)], discs, null, sky)[0]!;
    const beads = arcBeads(arc!);
    for (let i = -20; i <= 20; i++) {
      const p = arcPoint(arc!, (arc!.half * i) / 20);
      expect(Math.min(...beads.map((b) => Math.hypot(b.x - p.x, b.y - p.y) - b.r))).toBeLessThan(0);
    }
  });
});

describe('A field in deep space', () => {
  it('stays a cloud at its true position', () => {
    const { rig, discs, sky } = chart(1);
    const plot = recoveryPlots(rig, [], [field('f', 465, 505)], discs, null, sky)[0]!;
    expect(plot.arc).toBeUndefined();
    expect([plot.x, plot.y]).toEqual([plot.originX, plot.originY]);
    expect(plot.r).toBe(fieldRadius(rig.scale));
  });
  it('leaves the ring of the ships of a world just beyond one parsec', () => {
    const { rig, discs, sky } = chart(0.5);
    const plot = recoveryPlots(rig, [], [field('f', 502, 500)], discs, null, sky)[0]!;
    const disc = discs[0]!;
    expect(plot.arc).toBeUndefined();
    expect(Math.hypot(plot.x - disc.x, plot.y - disc.y)).toBeGreaterThan(outerRing(disc.r, 3, 30) + 30 + plot.r);
  });
  it.each([480, 500])('keeps one mark until the last material is gone at x=%d', x => {
    const { rig, discs, sky } = chart(1);
    const plots = (fields: JunkFieldView[]) => recoveryPlots(rig, [], fields, discs, null, sky);
    const signal = field('f', x, 500, 0);
    const far = plots([signal]);
    expect(far).toHaveLength(1);
    expect(far[0]).not.toHaveProperty('containers');
    expect(!!far[0]!.arc).toBe(x === 500);
    const local = { ...signal, floating: { ore: 0.25 } };
    expect(plots([local])).toMatchObject([{ ...far[0], containers: true, fragments: false }]);
    expect(plots([{ ...local, amountT: 5 }])).toMatchObject([{ ...far[0], containers: true, fragments: true }]);
    expect(plots([])).toEqual([]);
  });
});

it('gives the outer ring that the craft really use', () => {
  for (const count of [0, 1, 9, 40, 120]) {
    const disc = { x: 0, y: 0, r: 40 };
    const reach = Array.from({ length: Math.max(1, count) }, (_, i) => {
      const at = orbitLane(disc, i, Math.max(1, count), 20, 0);
      return Math.hypot(at.x, at.y);
    });
    expect(outerRing(40, count, 20)).toBeCloseTo(Math.max(...reach), 6);
  }
  expect(orbitReach(100, 1, 20)).toBe(100);
});

describe('Closed containers on the flat chart', () => {
  it.each([false, true])('draws the two whole boxes at one mark, loose fragments %s', scattered => {
    const faces: number[][] = [], outlines: number[][] = [];
    let depth = 0, lids = 0;
    const ink = {
      save: () => { depth++; }, restore: () => { depth--; },
      translate: (x: number, y: number) => expect([x, y]).toEqual([80, 60]),
      rotate() {}, scale() {}, moveTo() {}, lineTo() {}, stroke() {}, closePath() {}, beginPath() {},
      fill: () => { lids++; },
      fillRect: (...box: number[]) => faces.push(box), strokeRect: (...box: number[]) => outlines.push(box),
    } as unknown as CanvasRenderingContext2D;
    drawClosedCargo(ink, 80, 60, 22, scattered);
    expect(depth).toBe(0);
    expect(outlines).toHaveLength(2);
    expect(outlines[0]![1]).not.toBe(outlines[1]![1]);
    expect(lids).toBe(4); // A roof and an end on each.
    expect(faces.filter(box => box[2]! > box[3]!)).toEqual(outlines);
    expect(faces.length > outlines.length).toBe(scattered);
  });
});
