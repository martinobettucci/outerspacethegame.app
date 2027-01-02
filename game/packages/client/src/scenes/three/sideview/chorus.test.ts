/** @spec docs/BACKLOG.md#O1-59 | docs/BACKLOG.md#O1-90 | docs/AUDIO_PLAN.md §17 | docs/ASSET_PIPELINE.md §10.20 | docs/MANUAL_PLAN.md §10.94 */
/** @verifies docs/BACKLOG.md#O1-59 | docs/BACKLOG.md#O1-90 | docs/AUDIO_PLAN.md §17 | docs/ASSET_PIPELINE.md §10.20 | docs/MANUAL_PLAN.md §10.94 */
/** @verifies docs/BACKLOG.md#O1-78 | docs/AUDIO_PLAN.md §13 | docs/DAT.md §14.96 | docs/DESIGN_SYSTEM_APP.md §14.115 */
import { describe, expect, it } from 'vitest';
import { existsSync } from 'node:fs';
import { machineSources, fileSources, ROOM_HITS, type MachineSound, type RoomHit } from '@atg/shared';
import { openRoom } from './roomCheck';
import { rooms } from './rooms';
import { sampleRoom } from './sampleRoom';
import type { RoomKey, RoomPlan } from '../../../interior/roomPlan';

const DT = 1 / 30;
interface Told { hits: { hit: RoomHit; t: number; x: number; y: number; z: number; power: number }[]; voices: Map<string, { t: number; x: number; rate: number; clip: MachineSound; power: number }[]> }
function listen(plan: RoomPlan, seconds: number, seen: (x: number) => boolean = () => true, each?: (t: number) => void): Told {
  const room = openRoom(rooms[plan.key as RoomKey].build, plan), told: Told = { hits: [], voices: new Map() };
  for (let t = DT; t < seconds; t += DT) {
    room.tick(DT, seen);
    for (const { hit, at, power } of room.heard!.strikes) told.hits.push({ hit, t, x: at[0], y: at[1], z: at[2], power });
    for (const v of room.heard!.voices) {
      const line = told.voices.get(v.id) ?? [];
      line.push({ t, x: v.at[0], rate: v.rate ?? 1, clip: v.clip, power: v.power });
      told.voices.set(v.id, line);
    }
    each?.(t);
  }
  return told;
}
const clips = (told: Told) => new Set([...told.voices.values()].flat().map((v) => v.clip));
const count = (told: Told, hit: RoomHit) => told.hits.filter((h) => h.hit === hit).length;

describe('what sounds in a room', () => {
  it.each(Object.keys(rooms) as RoomKey[])('finds both formats of the moving parts and contacts in %s', key => {
    const heard = listen(sampleRoom(key, 3, 1), 32);
    const paths = new Set([
      ...[...clips(heard)].flatMap(clip => machineSources(clip)),
      ...heard.hits.flatMap(({ hit }) => ROOM_HITS[hit].files.flatMap(file => fileSources(file))),
    ]);
    expect(paths.size).toBeGreaterThan(0);
    for (const path of paths) expect(existsSync(new URL('../../../../public' + path, import.meta.url)), path).toBe(true);
  }, 30_000);

  it('hears each machine and each gesture of a full warehouse, where it happens', () => {
    const plan = sampleRoom('warehouse', 3, 1), told = listen(plan, 80), length = rooms.warehouse.place(3).room.length;
    expect(clips(told)).toEqual(new Set(['room/crane', 'room/hoist', 'room/forklift', 'room/forks', 'room/cart', 'room/keys', 'room/talk']));
    for (const hit of ['step', 'lift', 'case', 'pallet', 'hook', 'rest', 'release'] as const) expect(count(told, hit), hit).toBeGreaterThan(0);
    // One take, one rest, one release on each way of the crane.
    expect(Math.abs(count(told, 'hook') - count(told, 'release'))).toBeLessThanOrEqual(1);
    expect(Math.abs(count(told, 'hook') - count(told, 'rest'))).toBeLessThanOrEqual(1);
    for (const h of told.hits) { expect(h.x).toBeGreaterThan(-1); expect(h.x).toBeLessThan(length + 1); expect(h.power).toBeGreaterThan(0); }
  });
  it('starts and stops a motor with its movement', () => {
    const told = listen(sampleRoom('warehouse', 2, 1), 60);
    for (const [id, line] of told.voices) {
      if (!/room\/(cart|forklift|crane)/.test(line[0]!.clip)) continue;
      // It stops at times, and each time that it sounds it is somewhere else.
      expect(line.length, id).toBeLessThan(60 / DT - 30);
      const moved = line.slice(1).filter((v, i) => v.t - line[i]!.t < DT * 1.5).map((v, i, all) => (i ? Math.abs(v.x - all[i - 1]!.x) : 0));
      expect(Math.max(...moved), id).toBeGreaterThan(0.001);
      expect(Math.max(...line.map((v) => v.rate))).toBeGreaterThan(Math.min(...line.map((v) => v.rate)) + 0.1);
    }
  });
  it('hears a step when the foot lands, on concrete or on steel', () => {
    const plan = sampleRoom('spaceport', 3, 1), told = listen(plan, 60);
    const steps = told.hits.filter((h) => h.hit === 'step'), treads = told.hits.filter((h) => h.hit === 'tread');
    expect(steps.every((s) => s.y < 0.05)).toBe(true);
    expect(treads.length).toBeGreaterThan(5);
    expect(treads.every((s) => s.y > 0.05)).toBe(true);
    // Whoever is out of the picture still walks: about as many steps, never a silence at its edge.
    const paces = (told: Told) => told.hits.filter((h) => (h.hit === 'step' || h.hit === 'tread') && h.power > 0.5).length;
    const away = paces(listen(plan, 60, () => false));
    expect(away).toBeGreaterThan(paces(told) * 0.7);
    expect(away).toBeLessThan(paces(told) * 1.4);
  });
  it('gives a voice to each own hull, and none to a covered visitor', () => {
    const plan = sampleRoom('spaceport', 3, 1), told = listen(plan, 1);
    const berths = plan.objects.flatMap((o) => (o.kind === 'berth' && o.hull ? [o.hull] : [])), own = berths.flatMap((h) => (h.ship ? [h.ship] : []));
    expect(own.length).toBeLessThan(berths.length);
    for (const ship of own) expect(told.voices.get(ship.id)?.[0]?.clip).toBe(`${ship.hullCategory}_${ship.hullSize}`);
    expect([...told.voices.keys()].filter((id) => /^d\d/.test(id)).sort()).toEqual(own.map((s) => s.id).sort());
  });
  it('is silent when nobody works, and when the building is closed', () => {
    for (const key of ['warehouse', 'spaceport'] as RoomKey[]) {
      const closed = listen(sampleRoom(key, 2, 1, { active: false }), 4);
      expect(closed.hits).toEqual([]);
      expect([...closed.voices.keys()]).toEqual([]);
      const alone = listen(sampleRoom(key, 2, 1, { workforce: 0 }), 4);
      expect(alone.hits).toEqual([]);
      expect([...clips(alone)].filter((c) => /room|repair/.test(c))).toEqual([]);
    }
  });
  it('plays nothing for what an empty warehouse does not have, and less for a short team', () => {
    const empty = listen(sampleRoom('warehouse', 2, 0), 60);
    for (const hit of ['hook', 'rest', 'release', 'pallet'] as const) expect(count(empty, hit), hit).toBe(0);
    expect(clips(empty)).not.toContain('room/crane');
    const full = listen(sampleRoom('warehouse', 2, 1), 40), short = listen(sampleRoom('warehouse', 2, 1, { workforce: 20 }), 40);
    expect(short.hits.length).toBeLessThan(full.hits.length * 0.6);
  });
  it('leaves only the hulls in a still picture', () => {
    const room = openRoom(rooms.spaceport.build, sampleRoom('spaceport', 2, 1));
    room.tick(DT, () => true);
    room.tick(0, () => true);
    expect(room.heard!.strikes).toEqual([]);
    expect(room.heard!.voices.length).toBeGreaterThan(0);
    expect(room.heard!.voices.every((v) => v.steady)).toBe(true);
  });
});
