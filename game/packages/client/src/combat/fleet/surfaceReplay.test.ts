/** @verifies docs/BACKLOG.md#O4-22 | docs/COMBAT.md §25 | docs/DAT.md §14.91 | docs/DESIGN_SYSTEM_APP.md §14.107 */
/** @verifies docs/BACKLOG.md#O4-13 | docs/COMBAT.md §24 | docs/ANIMATION.md §11 | docs/DAT.md §14.53 | docs/DESIGN_SYSTEM_APP.md §14.73 | docs/MANUAL_PLAN.md §10.52 */
import { describe, expect, it } from 'vitest';
import * as T from 'three';
import type { CombatReport, CombatWatch, CombatSilhouette } from '@atg/shared';
import { english } from '../copy';
import { surfaceEndpoint, sightRadius } from '../planetSight';
import { historicalShots, type Entry } from './formation';

const site: Entry = {
  id: 'surface',
  wing: 1,
  title: 'Triton',
  tag: 'G',
  kind: 'Surveyed site',
  figure: {
    kind: 'planet',
    site: { id: 'world', x: 10, y: 15, size: 'm', climate: 'temperate', artificial: false },
  },
};
const gun: CombatSilhouette = { kind: 'screen' };
const visitor: CombatSilhouette = { kind: 'ship', ownId: 'v', category: 'combat', size: 'l' };
const report: CombatReport = {
  id: 'last',
  incident: 'raid',
  kind: 'round',
  title: 'Salvo',
  detail: '',
  eventAt: 100,
  round: 7,
  hits: [
    {
      source: 'visitor',
      target: 'private',
      damage: 40,
      marks: [-1, 1],
      replay: { from: visitor, to: gun, sourceLost: false, targetLost: true, returnDamage: 25 },
    },
    {
      source: 'private',
      target: 'visitor',
      damage: 25,
      marks: [2, -1],
      replay: { from: gun, to: visitor, sourceLost: true, targetLost: false, returnDamage: 40 },
    },
  ],
};
const battle: CombatWatch = {
  id: 'raid',
  mode: 'raid',
  side: 'attack',
  round: 7,
  nextAt: 1200,
  world: { id: 'world', name: 'Triton' },
  ships: ['v'],
  contacts: [],
  ground: [],
  targets: [],
  last: report,
};
const live = { battle, own: [] as Entry[], opposing: [site] };

describe('O4.13 · instant surface replay', () => {
  it.each([false, true])(
    'keeps only one world without disclosing or conflating its sources, fr=%s',
    (fr) => {
      const movie = historicalShots(report, english, fr, live);
      expect(movie.units.map((u) => u.tag)).toEqual(['A1', 'G']);
      expect(movie.units[1]?.figure).toEqual(site.figure);
      expect(movie.lost).toEqual([]);
      expect(movie.shots).toEqual([
        { from: 'v', to: 'surface', afterMs: 0, lethal: false },
        { from: 'surface', to: 'v', afterMs: 0, lethal: false },
      ]);
      expect(JSON.stringify(movie)).not.toContain('private');
      expect(report.hits[0]?.replay?.targetLost).toBe(true);
      expect(report.hits[0]?.marks).toEqual([-1, 1]);
      expect(report.hits[1]?.marks).toEqual([2, -1]);
    },
  );
  it('identifies only the same active site on both openers', () => {
    const watch: CombatWatch = { ...battle, mode: 'screen', side: 'defense' };
    expect(historicalShots(report, english, false, { ...live, battle: watch }).units.at(-1)).toEqual(site);
    for (const change of [
      { mode: 'duel' },
      { side: 'defense' },
      { id: 'other' },
      { last: undefined },
      { last: { ...report, id: 'before' } },
      { world: { id: 'remote', name: 'Triton' } },
    ] as Partial<CombatWatch>[]) {
      const movie = historicalShots(report, english, false, { ...live, battle: { ...battle, ...change } });
      expect(movie.units.some((u) => u.figure?.kind === 'planet')).toBe(false);
      expect(movie.units.map((u) => u.id)).toEqual(['v', 'film/1', 'film/2']);
    }
    expect(historicalShots(report, english, true).units.some((u) => u.figure?.kind === 'planet')).toBe(
      false,
    );
    expect(
      historicalShots(report, english, true, { ...live, opposing: [] }).units.some(
        (u) => u.figure?.kind === 'planet',
      ),
    ).toBe(false);
  });
  it('keeps the call sign of a site without a survey', () => {
    const area: Entry = { ...site, kind: 'Surface defense', figure: { kind: 'screen' } };
    const film = historicalShots(report, english, false, { ...live, opposing: [area] });
    expect(film.units.map((u) => u.tag)).toEqual(['A1', 'G']);
    expect(film.units[1]).toEqual(area);
    expect(film.lost).toEqual([]);
    expect(JSON.stringify(film)).not.toContain('private');
  });
  it('never destroys the globe on a building hit', () => {
    const first = report.hits[0]!;
    const hit: CombatReport = {
      ...report,
      hits: [{ ...first, replay: { ...first.replay!, to: { kind: 'structure' } } }],
    };
    const film = historicalShots(hit, english, true, { ...live, battle: { ...battle, last: hit } });
    expect(film.lost).toEqual([]);
    expect(film.shots).toHaveLength(1);
    expect(film.shots[0]).toMatchObject({ to: 'surface', lethal: false });
  });
  it('keeps an installed unit and its own call sign distinct from the site', () => {
    const target: CombatSilhouette = { kind: 'unit', ownId: 'tower', key: 'turret_light', level: 1 };
    const hit: CombatReport = {
      ...report,
      hits: [
        {
          ...report.hits[0]!,
          replay: {
            ...report.hits[0]!.replay!,
            to: target,
            from: { kind: 'ship', category: 'combat', size: 'l' },
          },
        },
      ],
    };
    const film = historicalShots(hit, english, false, {
      ...live,
      battle: { ...battle, side: 'defense', last: hit },
      own: [{ id: 'tower', title: 'Turret', tag: 'G2', kind: 'Ground', wing: -1 }],
    });
    expect(film.units[1]).toMatchObject({
      id: 'tower',
      tag: 'G2',
      figure: { kind: 'unit', key: 'turret_light' },
    });
    expect(film.lost).toEqual(['tower']);
  });
  it.each([true, false])(
    'keeps both directions on the near limb of any positioned globe, artificial=%s',
    (artificial) => {
      const center = new T.Vector3(-3.3, 1, 7.6),
        start = center.clone();
      const a = new T.Vector3(),
        b = new T.Vector3();
      for (let i = 0; i < 48; i++) {
        const target = new T.Vector3(Math.cos(i) * 8, 0.03, Math.sin(i) * 8).add(center);
        const r = sightRadius(artificial) * (i % 2 ? 0.79 : 1);
        expect(surfaceEndpoint(a, center, target, r, true)).toBe(a);
        surfaceEndpoint(b, center, target, r, false);
        expect(a.distanceTo(center)).toBeCloseTo(r, 10);
        expect(b.distanceTo(center)).toBeCloseTo(r, 10);
        expect(a.distanceTo(target)).toBeLessThan(center.distanceTo(target));
        expect(b.distanceTo(target)).toBeLessThan(center.distanceTo(target));
        expect(a.distanceTo(b)).toBeGreaterThan(r * 0.4);
        expect(center).toEqual(start);
      }
      expect(surfaceEndpoint(a, center, center, 0, true)).toEqual(center);
      expect(surfaceEndpoint(a, center, center, 1, true).distanceTo(center)).toBe(1);
    },
  );
});
