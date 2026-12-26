/** @verifies docs/BACKLOG.md#O1-30 | docs/FIRST_HOUR.md §1–2 | docs/GAME_BOOK.md §0/4/19 | docs/DESIGN_GUIDE.md §17/19 | docs/DESIGN_SYSTEM_APP.md §14.30 | docs/MANUAL_PLAN.md §10.8 | docs/DAT.md §14.12 */
import { describe, expect, it } from 'vitest';
import { emptyWatch, logEntry, type LogEntry } from './shipLog.ts';
import { createWatch, observe } from './firstWatch.ts';

const body = {
  id: 'a',
  owned: true,
  isStarter: true,
  bodyType: 'planet' as const,
  annihilated: false,
  ownerId: 'jack',
};
const foreign = { ...body, id: 'b', isStarter: false, owned: false, ownerId: 'jill' };
const scout = {
  id: 'scout',
  hullCategory: 'probe',
  status: 'hovering',
  hoverBodyId: 'b',
  probeLevel: 1,
  mission: null,
};
const sky = {
  type: 'sky' as const,
  bodies: [body, foreign],
  ships: [scout],
  reading: { id: 'b', tier: 4 as const },
};
const shift = {
  id: 'shop',
  key: 'mine' as const,
  status: 'active' as const,
  effBatchesPerDay: 4.83,
  workforce: 20,
  runPct: 100,
  limiting: null,
};
const world = { id: 'a', isStarter: true, buildings: [shift] };
const visit = { type: 'surface' as const, world };
const pilot = { type: 'pilot' as const, aboard: true };
const assignment = { type: 'assignment' as const, world, site: 'shop', before: 25, requested: 20 };
const curve = { type: 'curve' as const };
const read = (...entries: LogEntry[]) => entries.reduce((s, e) => logEntry(s, 'jack', e), emptyWatch);
const earned = (...entries: LogEntry[]) => observe(createWatch('jack'), read(...entries).facts).completed;

describe('Account-scoped bridge evidence', () => {
  it('joins the port visit and pilot in either order', () => {
    expect(earned(visit, pilot)).toEqual(['home', 'mine']);
    expect(earned(pilot, visit)).toEqual(['home', 'mine']);
    expect(earned(pilot)).toEqual([]);
    expect(earned(visit, { ...pilot, aboard: false })).toEqual(['mine']);
  });
  it('does not count a visit to a different home after a loss', () => {
    const result = read(sky, visit, pilot, { ...sky, bodies: [{ ...body, id: 'new' }] });
    expect(result.visited).toBe(false);
    expect(result.facts.homeSeen).toBe(false);
    expect(result.facts.mine).toBe('absent');
  });
  it('ignores work on a distant property for the home readout', () => {
    const away = { id: 'port', isStarter: false, buildings: [shift] };
    expect(read(sky, { type: 'surface', world: away }).facts.mine).toBe('absent');
  });
  it('needs production to register a harvest', () => {
    const farm = { ...shift, key: 'farm' as const };
    const output = (effBatchesPerDay: number | null) =>
      read({ ...visit, world: { ...world, buildings: [{ ...farm, effBatchesPerDay }] } }).facts.farm;
    expect(output(null)).toBe('idle');
    expect(output(0)).toBe('idle');
    expect(output(1)).toBe('working');
  });
  it('distinguishes paused, damaged, restored and incomplete instruments', () => {
    const telescope = { ...shift, key: 'telescope' as const, effBatchesPerDay: null };
    const damage = {
      hp: 1,
      maxHp: 12,
      revision: 1,
      incidentAt: 0,
      abandoned: false,
      repairDueAt: null,
      repairOre: 3,
    };
    const state = (b: object) =>
      read({ ...visit, world: { ...world, buildings: [{ ...telescope, ...b }] } }).facts.scope;
    expect(state({ status: 'constructing' })).toBe('building');
    expect(state({ status: 'demolishing' })).toBe('idle');
    expect(state({ condition: damage })).toBe('idle');
    expect(state({ condition: { ...damage, abandoned: true } })).toBe('absent');
    expect(state({ condition: { ...damage, hp: 12 } })).toBe('working');
  });
  it('requires a changed and acknowledged headcount plus a curve reading', () => {
    expect(earned(assignment)).not.toContain('crew');
    expect(earned(curve, { ...assignment, requested: 17 })).not.toContain('crew');
    expect(earned(curve, { ...assignment, before: 20 })).not.toContain('crew');
    expect(earned(curve, { ...assignment, site: 'unknown' })).not.toContain('crew');
    expect(earned(curve, assignment)).toContain('crew');
    expect(earned(assignment, curve)).toContain('crew');
  });
  it('can survey a remote unclaimed body without a foreign player', () => {
    const bodies = [body, { ...foreign, ownerId: null }];
    const ready = read({ ...sky, bodies, ships: [{ ...scout, hoverBodyId: 'a' }] });
    expect(ready.facts.canSurvey).toBe(true);
    expect(ready.facts.foreignSignal).toBe(false);
    expect(earned({ ...sky, bodies })).toEqual(['probe']);
  });
  it('does not leak a shared, destroyed or unidentified world', () => {
    for (const entry of [
      { shared: true },
      { annihilated: true },
      { ownerId: null },
      { ownerId: 'jack' },
      { bodyType: 'star' as const },
    ]) {
      const seen = read({ ...sky, bodies: [body, { ...foreign, ...entry }] });
      expect(seen.contact).toBeUndefined();
      expect(seen.facts.foreignSignal).toBe(false);
    }
  });
  it('distinguishes a reading at the right coordinates from a report on a different world', () => {
    expect(earned(sky)).toEqual(['probe', 'signal']);
    for (const reading of [null, { id: 'x', tier: 4 as const }, { id: 'b', tier: 3 as const }]) {
      expect(earned({ ...sky, reading })).toEqual(['signal']);
    }
    for (const status of ['docked', 'transit', 'idle', 'stranded']) {
      expect(earned({ ...sky, ships: [{ ...scout, status }] })).toEqual(['signal']);
    }
    expect(earned({ ...sky, ships: [] })).toEqual(['signal']);
  });
  it('drops vanished bearings and reuses the state as long as readings are unchanged', () => {
    const first = read(sky);
    expect(logEntry(first, 'jack', sky)).toBe(first);
    const later = logEntry(first, 'jack', { ...sky, bodies: [body] });
    expect(later.contact).toBeUndefined();
    expect(later.survey).toBeUndefined();
    expect(later.facts.foreignSignal).toBe(false);
  });
});

import { ShiftReadings } from './shipLog.ts';
describe('Confirmation while a second surface read is underway', () => {
  it.each([true, false])(
    'accepts one observation under both response orders, older comes first = %s',
    (earlier) => {
      const log = new ShiftReadings();
      log.accept(shift.id, 25, 20);
      const first = log.begin(),
        next = log.begin();
      const results = (earlier ? [first, next] : [next, first]).flatMap((id) => log.take(id, world) ?? []);
      expect(results).toEqual([assignment]);
      expect(log.take(log.begin(), world)).toEqual([]);
    },
  );
  it('keeps the pending change when an answer read before it arrives late', () => {
    const log = new ShiftReadings();
    const before = log.begin();
    log.accept(shift.id, 25, 20);
    expect(log.take(before, world)).toBeNull();
    expect(log.take(log.begin(), world)).toEqual([assignment]);
  });
  it('discards a superseded request, a mismatched reading and an absent site', () => {
    const log = new ShiftReadings();
    log.accept(shift.id, 25, 20);
    log.accept(shift.id, 20, 19);
    expect(log.take(log.begin(), world)).toEqual([]);
    log.accept('lost', 5, 4);
    expect(log.take(log.begin(), world)).toEqual([]);
    expect(log.take(log.begin(), { ...world, buildings: [{ ...shift, workforce: 19 }] })).toEqual([]);
  });
});
