/** @spec docs/BACKLOG.md#O1-123 | docs/DAT.md §14.227 | docs/DESIGN_SYSTEM_APP.md §§14.190, 14.238 | docs/ANIMATION.md §34 */
/** @verifies docs/BACKLOG.md#O1-123 | docs/DAT.md §14.227 | docs/DESIGN_SYSTEM_APP.md §§14.190, 14.238 | docs/ANIMATION.md §34 */
/** The site in its real scene: it grows, fills, stops and starts again under the eyes of a visitor. */
import * as T from 'three';
import { describe, expect, it } from 'vitest';
import type { SiteStage } from '../../../interior/site';
import { SITE_HITS } from '../../../interior/useRoomSound';
import { openRoom } from './roomCheck';
import { roomOf } from './rooms';
import { ALL_SITES, sampleSite, type SampleSite } from './sampleRoom';
import { COURSES } from './siteBody';
import { buildSite } from './site';
import { daylightOf, lightOf, standsBy, underSky } from './standby';

const all = () => true, stages: SiteStage[] = ['grounds', 'structure', 'semi'];
const opened = (key: Parameters<typeof sampleSite>[0], stage: SiteStage, options: SampleSite = {}) => {
  const plan = sampleSite(key, stage, options), scene = openRoom(buildSite, plan);
  scene.tick(0, all);
  const named = (name: string) => { const out: T.Object3D[] = []; scene.root.traverse((o) => { if (o.name === name || (name.endsWith('*') && o.name.startsWith(name.slice(0, -1)))) out.push(o); }); return out; };
  return { ...scene, plan, named, shown: (name: string) => named(name).filter((o) => o.visible), run: (seconds: number, dt = 0.1) => { for (let t = 0; t < seconds; t += dt) scene.tick(dt, all); } };
};
const places = (o: T.Object3D) => { o.updateWorldMatrix(true, true); const out: number[] = []; o.traverse((c) => out.push(...c.matrixWorld.elements)); return out; };
const moved = (a: number[], b: number[]) => Math.max(...a.map((v, i) => Math.abs(v - b[i]!)));

describe('a site grows', () => {
  it.each(stages)('%s: course by course with the real share, and brings each new one down on the last', (stage) => {
    const hours = { grounds: [0.05, 2.4], structure: [2.55, 5.9], semi: [6.05, 9.9] }[stage] as [number, number], room = opened('faction_hq', stage, { done: hours[0] });
    const stood = room.shown('Building').length;
    expect(stood).toBeLessThanOrEqual(2);
    room.read!(sampleSite('faction_hq', stage, { done: hours[1] }), false);
    expect(room.shown('Building')).toHaveLength(1 + COURSES);
    const high = Math.max(...room.shown('Building').map((o) => o.position.y));
    expect(high).toBeGreaterThan(1);
    room.run(30);
    expect(Math.max(...room.shown('Building').map((o) => o.position.y))).toBe(0);
  });
  it('is already there for whoever comes in, and where nobody builds', () => {
    expect(Math.max(...opened('faction_hq', 'semi', { done: 9.9 }).shown('Building').map((o) => o.position.y))).toBe(0);
    const room = opened('faction_hq', 'semi', { done: 6.1, workers: 0 });
    room.read!(sampleSite('faction_hq', 'semi', { done: 9.9, workers: 0 }), false);
    expect(room.shown('Building')).toHaveLength(1 + COURSES);
    expect(Math.max(...room.shown('Building').map((o) => o.position.y))).toBe(0);
  });
  it('fills the store with the goods that the works have taken', () => {
    const room = opened('refinery', 'structure', { done: 2.6 }), goods = room.plan.site!.goods.length;
    expect(room.shown('Good *')).toHaveLength(goods);
    room.read!(sampleSite('refinery', 'structure', { done: 5.1 }), false);
    expect(room.shown('Good *')).toHaveLength(goods * 2);
  });
});

describe('a site stops and starts again', () => {
  it.each(stages)('%s: every machine comes to rest, the crew waits by the duty lamp, then all goes on', (stage) => {
    const room = opened('smelter', stage), hoist = () => [...room.named('Crane trolley'), ...room.named('Crane hook'), ...room.named('Digger*'), ...room.named('Mixer*')].flatMap(places);
    room.run(6);
    const a = hoist(); room.run(6); expect(moved(a, hoist())).toBeGreaterThan(0.02);
    const halt = sampleSite('smelter', stage, { works: { state: 'waiting', waitingFor: ['ore'] } });
    expect(standsBy(halt)).toBe(true); expect(standsBy(room.plan)).toBe(false);
    expect(room.read!(halt, false)).toBe(true);
    room.run(60);
    const still = hoist(), people = room.named('Person');
    expect(people).toHaveLength(12);
    room.run(8);
    expect(moved(still, hoist())).toBe(0);
    room.run(4);
    expect(room.heard!.voices.filter((v) => v.power > 0 && v.clip !== 'slide')).toEqual([]);
    room.read!(room.plan, false);
    room.run(8);
    expect(moved(still, hoist())).toBeGreaterThan(0.02);
  }, 60_000);
  it('burns one lamp in the dark, keeps its sun and its moon, and does the same by reading directly', () => {
    const { service, lamps } = opened('casino', 'structure', { workers: 0 });
    expect(service!.power).toBeGreaterThan(0); expect(lamps!.pools.length).toBeGreaterThan(3);
    const mood = roomOf(sampleSite('casino', 'structure')).mood, on = lightOf(mood, true, 1, true), off = lightOf(mood, true, 0, true);
    expect([on.hall, on.wait]).toEqual([1, 0]); expect([off.hall, off.wait]).toEqual([0, 1]);
    expect(off.key).toBe(on.key);
  });
});

describe('the place itself', () => {
  it('is under the sky of its world, by day, by night and in the rain', () => {
    const outside = { daylight: 0, fall: { kind: 'rain', strength: 1 } } as const, room = opened('lab', 'structure');
    expect(underSky(room.plan)).toBe(true); expect(daylightOf(room.plan)).toBe(1);
    expect(room.shown('Stars')).toHaveLength(0);
    expect(room.read!(sampleSite('lab', 'structure', { outside: { daylight: 0, fall: null } }), false)).toBe(true);
    expect(room.shown('Stars')).toHaveLength(1);
    room.read!(sampleSite('lab', 'structure', { outside }), false);
    expect(room.shown('Stars')).toHaveLength(0);
    expect(room.root.getObjectByName('Weather')).toBeDefined();
  });
  it.each(ALL_SITES)('%s: has no mark, and sends the crew that the works really have', (_, key, recipe) => {
    for (const [workers, people] of [[20, 12], [5, 4], [0, 0]] as const) {
      const room = opened(key, 'structure', { recipe, workers });
      expect(room.marks.size).toBe(0);
      expect(room.named('Person')).toHaveLength(people);
    }
  }, 30_000);
  it('makes only the sounds that are ready for it', () => {
    const heard = new Set<string>();
    for (const stage of stages) { const room = opened('workshop', stage); for (let t = 0; t < 90; t += 0.1) { room.tick(0.1, all); for (const s of room.heard!.strikes) heard.add(s.hit); } }
    expect([...heard].filter((h) => !(SITE_HITS as readonly string[]).includes(h))).toEqual([]);
    expect(heard.has('step')).toBe(true); expect(heard.has('hook')).toBe(true);
    expect(SITE_HITS.filter((h) => !heard.has(h))).toEqual([]);
  }, 60_000);
});
