/** @verifies docs/BACKLOG.md#O5-40 | docs/DESIGN_GUIDE.md §6.4 | docs/DAT.md §14.183 */
/** @spec docs/BACKLOG.md#O6-90 | docs/DAT.md §14.171 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.172 | docs/MANUAL_PLAN.md §10.150 */
/** @verifies docs/BACKLOG.md#O6-90 | docs/DAT.md §14.171 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.172 | docs/MANUAL_PLAN.md §10.150 */
/** @spec docs/BACKLOG.md#O5-35 | docs/BACKLOG.md#O5-37 | docs/DESIGN_GUIDE.md §6.0 | docs/DAT.md §14.154 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.158 | docs/MANUAL_PLAN.md §10.135 */
/** @verifies docs/BACKLOG.md#O5-35 | docs/BACKLOG.md#O5-37 | docs/DESIGN_GUIDE.md §6.0 | docs/DAT.md §14.154 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.158 | docs/MANUAL_PLAN.md §10.135 */
/** @verifies docs/BACKLOG.md#O1-47 | docs/DESIGN_SYSTEM_APP.md §§14.51, 14.81 | docs/DAT.md §14.61 | docs/MANUAL_PLAN.md §10.62 */
import { describe, it, expect } from 'vitest';
import { placeBeacons, siteCodes } from './workBeacons';
import { describeNotice } from './siteNotice';

const viewport = { width: 788, height: 494 };
const site = (id: string) => ({
  id,
  status: 'constructing' as const,
  completesAt: '2031-12-01T04:11:23.000Z',
});
const point = (x: number, top: number) => ({ x, top, y: top + 45 });
const map = new Map([
  [0, site('A')],
  [1, site('B')],
  [2, site('C')],
]);
const codes = siteCodes([
  { id: 'A', tileIndex: 0 },
  { id: 'B', tileIndex: 1 },
  { id: 'C', tileIndex: null },
], 9);

describe('Visible work codes', () => {
  it('keeps only the plot number for a manual suspension', () => {
    const frozen = new Map([[0, { ...site('A'), completesAt: null, works: { state: 'suspended' } as never }]]);
    expect(placeBeacons([point(300, 200)], frozen, codes, null, -1, [], viewport))
      .toMatchObject([{ code: '01', kind: 'suspended' }]);
  });
  it('uses the existing projection order for piers and the actual tile index on land', () => {
    expect([
      ...siteCodes([
        { id: 'C', tileIndex: null },
        { id: 'A', tileIndex: 7 },
        { id: 'M', tileIndex: null },
        { id: 'D', tileIndex: 21 },
      ], 25),
    ]).toEqual([
      ['C', 'P1'],
      ['A', '08'],
      ['M', 'P2'],
      ['D', '22'],
    ]);
  });
  // @verifies docs/BACKLOG.md#O5-28 | docs/DESIGN_SYSTEM_APP.md §14.149
  it('keeps the light of works that wait without a date', () => {
    const waiting = new Map([[0, { ...site('A'), completesAt: null, works: { state: 'waiting' } as never }], [1, { ...site('B'), completesAt: null }]]);
    expect(placeBeacons([point(300, 200), point(500, 200)], waiting, codes, null, -1, [], viewport).map((p) => p.code)).toEqual(['01']);
  });
  it('preserves active picking, then selection, with no displacement of the chosen masts', () => {
    const col = [point(421, 230), point(422, 235), point(421, 255)];
    expect(placeBeacons(col, map, codes, 'B', 2, [], viewport)).toMatchObject([
      { index: 2, x: 421, y: 255, code: 'P1' },
    ]);
    expect(placeBeacons(col, map, codes, 'B', -1, [], viewport)).toMatchObject([
      { index: 1, x: 422, y: 235, code: '02' },
    ]);
    expect(
      placeBeacons(col, map, codes, null, -1, [{ x: 420, y: 232, id: 'gun' }], viewport),
    ).toHaveLength(0);
    expect(
      placeBeacons([point(11, 230), point(12, NaN), point(151, 115)], map, codes, null, -1, [], viewport),
    ).toHaveLength(0);
  });
  it('excludes idle sites and gives demolition priority over ordinary construction', () => {
    const removing = new Map<
      number,
      Pick<import('../api').PlanetBuilding, 'id' | 'status' | 'condition' | 'completesAt'>
    >(map);
    removing.set(0, { ...site('A'), status: 'active', completesAt: null });
    removing.set(2, { ...site('C'), status: 'demolishing' });
    expect(
      placeBeacons(
        [point(450, 165), point(442, 287), point(440, 287)],
        removing,
        codes,
        null,
        -1,
        [],
        viewport,
      ),
    ).toMatchObject([{ kind: 'remove', index: 2 }]);
  });
  it.each([0.45, 0.77, 1, 1.3, 1.82])(
    'retains the correct roof at zoom %f throughout a full orbit',
    (scale) => {
      const rows = Array.from({ length: 42 }, (_, i) => ({ ...site('site-' + i), tileIndex: i }));
      const index = new Map(rows.map((s, i) => [i, s]));
      const labels = siteCodes(rows, 42);
      for (let degree = 0; degree < 360; degree += 9) {
        const t = (degree * Math.PI) / 180;
        const points = rows.map(({ tileIndex: i }) => {
          const x = ((i % 7) - 3) * 64 * scale,
            z = (Math.floor(i / 7) - 2.5) * 64 * scale;
          return point(
            388 + x * Math.cos(t) - z * Math.sin(t),
            275 + 0.49 * (x * Math.sin(t) + z * Math.cos(t)),
          );
        });
        const tags = placeBeacons(points, index, labels, null, -1, [], viewport);
        if (!tags.length) throw Error('All work vanished');
        for (const [j, l] of tags.entries()) {
          const p = points[l.index]!;
          if (
            l.x !== Math.round(p.x) ||
            l.y !== Math.round(p.top) ||
            l.code !== String(l.index + 1).padStart(2, '0')
          )
            throw Error('Wrong site');
          if (tags.slice(j + 1).some((r) => Math.abs(l.x - r.x) < 46 && Math.abs(l.y - r.y) < 31))
            throw Error('Projected tags overlap');
        }
      }
    },
  );
});

describe('Live language of work messages', () => {
  it('re-reads each confirmation in the active language, without filing a second order', () => {
    expect(describeNotice('fr', 'buildSuccess')).toBe('Construction lancée.');
    expect(describeNotice('en', 'buildSuccess')).toBe('Construction started.');
    expect(describeNotice('fr', { paidOre: 20.5 }).replace(/\s/g, ' ')).toContain('20,5 T de minerai');
    expect(describeNotice('fr', { abandoned: { ore: 0.000964 } }).replace(/\s/g, ' ')).toContain('moins de 1 kg');
    expect(describeNotice('en', { demolished: { ore: 0.329947 } }).replace(/\s/g, ' ')).toContain('0.33 T');
    expect(describeNotice('en', { paidOre: 0.00004 }).replace(/\s/g, ' ')).toContain('less than 1 kg ore');
    expect(describeNotice('fr', { disassembled: 'depot' })).toContain('dépôt');
    expect(describeNotice('fr', { abandoned: { ore: 4 } })).toBe('Travaux abandonnés. Rendu au stock\u00a0: 4\u00a0T Minerai.');
    expect(describeNotice('en', { abandoned: {} })).toBe('Works abandoned. Nothing came back.');
  });
  it('retains the detailed reason in the original language and falls back by code in the other', () => {
    const error = {
      status: 400,
      error: 'insufficient_resources',
      message: 'Another supply is needed.',
      language: 'en',
    };
    expect(describeNotice('en', { error })).toBe(error.message);
    expect(describeNotice('fr', { error, lead: 'dismantle' })).toMatch(/^Démontage refusé/);
    expect(describeNotice('fr', { error })).not.toContain('Another');
  });
});

it('allows a light on the selected mast when the header and works are outside the picture', () => {
  const frame = { width: 309, height: 253, header: 0 };
  expect(placeBeacons([point(116, 72)], map, codes, 'A', -1, [], frame))
    .toMatchObject([{ code: '01', x: 116, y: 72, priority: 1 }]);
});
