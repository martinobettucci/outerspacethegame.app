/** @spec docs/BACKLOG.md#O2-55 | docs/GAME_BOOK.md §4 | docs/DESIGN_GUIDE.md §9.2 | docs/DAT.md §14.177 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.178 | docs/MANUAL_PLAN.md §10.155 */
/** @verifies docs/BACKLOG.md#O2-55 | docs/GAME_BOOK.md §4 | docs/DESIGN_GUIDE.md §9.2 | docs/DAT.md §14.177 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.178 | docs/MANUAL_PLAN.md §10.155 */
/** @spec docs/BACKLOG.md#O1-102 | docs/GAME_BOOK.md §4 | docs/DAT.md §14.92 | docs/DESIGN_SYSTEM.md §1.5 | docs/DESIGN_SYSTEM_APP.md §14.97 | docs/MANUAL_PLAN.md §10.79 */
/** @verifies docs/BACKLOG.md#O1-102 | docs/GAME_BOOK.md §4 | docs/DAT.md §14.92 | docs/DESIGN_SYSTEM.md §1.5 | docs/DESIGN_SYSTEM_APP.md §14.97 | docs/MANUAL_PLAN.md §10.79 */
/** @verifies docs/BACKLOG.md#O5-27 | docs/DESIGN_GUIDE.md §2.3/§4.2 | docs/DESIGN_SYSTEM_APP.md §14.106 | docs/MANUAL_PLAN.md §10.90 */
/** @verifies docs/BACKLOG.md#O2-38 | docs/DESIGN_GUIDE.md §4.2/§8.8 | docs/DESIGN_SYSTEM_APP.md §14.106 | docs/MANUAL_PLAN.md §10.90 */
/** @verifies docs/BACKLOG.md#O1-49 | docs/DESIGN_SYSTEM_APP.md §14.85 | docs/DAT.md §14.65 | docs/MANUAL_PLAN.md §10.32 */
import { describe, expect, it } from 'vitest';
import { chartEditions, readChart, tellChart, type ChartNotice } from '../scenes/chartNotice';
import { readCrew, tellCrew } from '../components/crewNotice';
import { noticeBook } from './notices';

const refusal = { status: 409, error: 'insufficient_resources', message: '' };
const at = '2026-03-04T15:06:00Z';
const receipt = { gotT: 1234.56, gotResource: 'ore' };

/** One notice of each kind that carries values. Fixed text needs no example. */
const examples: ChartNotice[] = [
  tellChart('radarCrossing', { name: 'Sirius', captain: 'Eve', instrument: 'Sol', count: 1, x: 21.3, y: 205, crossing: Date.parse(at) }),
  tellChart('outOfSight', 'Ryne'),
  tellChart('line', 'harvestStarted'), tellChart('port', 'configured'), tellChart('refused', 'marketRefused', refusal),
  tellChart('failed', refusal), tellChart('undockFailed', refusal), tellChart('harvestRefused', refusal),
  tellChart('claimsSettled', [{ recovered: true, code: 'AB12' }, { recovered: false, code: null }]), tellChart('claiming', 12.5),
  tellChart('turned', { x: 1.25, y: 2, unburned: { cold: 1.5, hot: 0, gas: 0 } }, at, 3.5),
  tellChart('probeSent', at), tellChart('underway', at, 12.5), tellChart('traded', receipt),
  tellChart('pooled', { ...receipt, spotAfter: 1.234 }), tellChart('scooped', 3.5), tellChart('feedStopped', 0.004, 'cold'),
  tellChart('feedStarted', 2.5, 'hot', 'Loutre'), tellChart('starfall', ['Ryne']), tellChart('provisioned', { food_1: 1.5, food_2: 0, food_3: 0.02, water: 2, oxygen: 3, cells: 0.001 }),
  tellChart('routed', { ...receipt, midResource: 'carbon', legs: 2 }), tellChart('fitting', 'harvest_rig'),
  tellChart('fitRefused', refusal), tellChart('removing', 'harvest_rig'), tellChart('removeRefused', refusal),
  tellChart('stowed', 'harvest_rig'), tellChart('stowRefused', refusal), tellChart('landedItem', 'harvest_rig'),
  tellChart('landItemRefused', refusal), tellChart('controlled', 'harvest_rig'), tellChart('controlRefused', refusal),
  tellChart('winchStowed', 1.5), tellChart('winchLowered', 'Ryne'), tellChart('founded', 'Ryne'),
  tellChart('pumped', 'Loutre', 2.5, 'food_1'), tellChart('served', 1.5, 'ore', 2.5, 'carbon'), tellChart('cargoMoved', 'load', 2.5, 'ore'),
];

describe('chart notices', () => {
  it('has the same keys in both languages and an example of each kind', () => {
    const { en, fr } = chartEditions;
    expect(Object.keys(fr).sort()).toEqual(Object.keys(en).sort());
    const valued = Object.entries(en).filter(([, entry]) => typeof entry === 'function').map(([key]) => key);
    expect(examples.map((n) => n.key).sort()).toEqual(valued.sort());
  });
  it.each(examples.map((n) => [n.key, n] as const))('%s has two complete sentences', (_, notice) => {
    for (const lang of ['en', 'fr'] as const)
      expect(readChart(lang, notice)).not.toMatch(/undefined|NaN|\[object|Invalid|^\s*$/);
    expect(readChart('fr', notice)).not.toBe(readChart('en', notice));
  });
  it('writes numbers and dates in the format of the language', () => {
    const plain = (lang: 'en' | 'fr', notice: ChartNotice) => readChart(lang, notice).replace(/[\u00a0\u202f]/g, ' ');
    expect(plain('fr', tellChart('winchStowed', 1.5))).toBe('Treuil rentré · 1 500 kg conservés');
    expect(plain('en', tellChart('winchStowed', 1.5))).toBe('Winch stowed · 1,500 kg retained');
    expect(plain('en', tellChart('underway', at, 12.5))).toMatch(/ETA Mar 4, 2026, 15:06:00 UTC/);
    expect(plain('fr', tellChart('underway', at, 12.5))).toMatch(/4 mars 2026, 15:06:00 UTC.*12,5/);
  });
  it('names resources and units of measure in French', () => {
    const fr = (notice: ChartNotice) => readChart('fr', notice).replace(/[\u00a0\u202f]/g, ' ');
    expect(fr(tellChart('cargoMoved', 'load', 2.5, 'ore'))).toBe('Chargé · 2,5 T · Minerai');
    expect(fr(tellChart('traded', { gotT: 2.5, gotResource: 'heavy_water' }))).toMatch(/\+2,5 T Eau lourde$/);
    expect(fr(tellChart('pooled', { ...receipt, spotAfter: 1.234 }))).toMatch(/Minerai · cours au comptant 1,234$/);
    expect(fr(tellChart('routed', { ...receipt, midResource: 'steel_h', legs: 2 }))).toContain('via Acier lourd,');
    expect(fr(tellChart('scooped', 3.5))).toContain('(3,50 PV)');
  });
  it('keeps a name written by a player', () => {
    for (const lang of ['en', 'fr'] as const) {
      expect(readChart(lang, tellChart('outOfSight', 'Tank full'))).toContain('Tank full');
      expect(readChart(lang, tellChart('founded', 'Tank full'))).toContain('Tank full');
      expect(readCrew(lang, tellCrew('aboard', 'pilot', 'he', 'AB12', 'Iron Will'))).toContain('Iron Will');
    }
  });
});

it('stores a key and raw arguments, never a sentence', () => {
  const book = noticeBook({ sold: (tons: number) => `${tons} T sold` }, { sold: (tons) => `${tons} T vendues` });
  const notice = book.tell('sold', 3);
  expect(notice).toEqual({ key: 'sold', args: [3] });
  expect([book.read('en', notice), book.read('fr', notice)]).toEqual(['3 T sold', '3 T vendues']);
});
