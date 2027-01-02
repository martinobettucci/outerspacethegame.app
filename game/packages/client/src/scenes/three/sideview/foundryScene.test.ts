/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.243 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.115, 14.237, 14.246 | docs/ANIMATION.md §43 | docs/MANUAL_PLAN.md §10.220 | docs/AUDIO_PLAN.md §13 */
/** @verifies docs/BACKLOG.md#O1-59 | docs/DAT.md §14.243 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.115, 14.237, 14.246 | docs/ANIMATION.md §43 | docs/MANUAL_PLAN.md §10.220 | docs/AUDIO_PLAN.md §13 */
import { roomCrewSize } from '@atg/shared';
import * as T from 'three';
import { describe, expect, it } from 'vitest';
import { buildFoundry } from './foundry';
import { gaugeAt } from './foundryPlan';
import { openRoom } from './roomCheck';
import { sampleFoundry } from './sampleRoom';
import { contentSignature } from './stage';
import { standsBy, underSky } from './standby';

const all = () => true;
const sound = (level: number, item: string) => {
  const plan = sampleFoundry(level, { item }), scene = openRoom(buildFoundry, plan);
  const clips = new Set<string>(), hits = new Set<string>();
  for (let t = 0; t < 900; t++) {
    scene.tick(1 / 30, all);
    for (const { clip, power } of scene.heard!.voices) if (power > 0) clips.add(clip);
    for (const { hit, power } of scene.heard!.strikes) if (power > 0) hits.add(hit);
  }
  return { plan, scene, clips, hits };
};

describe.each([1, 2, 3])('the foundry at level %i', level => {
  it('keeps the portal, fits only the available machines and hears what moves', () => {
    const { plan, scene, clips, hits } = sound(level, 'weapon_l3');
    const named = (name: string) => scene.root.getObjectByName(name);
    let count = 0;
    scene.root.traverse(o => { if (o instanceof T.SkinnedMesh) count++; });
    expect(count).toBe(roomCrewSize(plan.crew, level));
    expect(named('Gun')).toBeDefined();
    expect(named('Routing board')).toBeUndefined();
    expect(named('Hearth')!.visible).toBe(true);
    expect(named('Pour')!.visible).toBe(true);
    expect(!!named('Alignment head')).toBe(level >= 2);
    expect(!!named('Extractor wheel')).toBe(level === 3);
    expect(scene.root.children.filter(o => o.name === 'Louvre')).toHaveLength(6);
    expect(named('Hoist')!.position.x).toBeCloseTo(gaugeAt(30).x, 6);
    for (const clip of ['room/rail', 'cable', 'sampler', 'pour', 'room/keys', 'vent', 'wheel'])
      expect(clips.has(clip), clip).toBe(true);
    expect(clips.has('fan')).toBe(level === 3);
    expect(clips.has('room/finish')).toBe(false);
    expect(hits).toEqual(new Set(['step', 'tread']));
  });

  it('reads the board below deck while the hoist stays parked and the hearth dark', () => {
    const { scene, clips } = sound(level, 'salvo_router');
    expect(scene.root.getObjectByName('Routing board')).toBeDefined();
    expect(scene.root.getObjectByName('Gun')).toBeUndefined();
    expect(scene.root.getObjectByName('Hearth')!.visible).toBe(false);
    expect(scene.root.getObjectByName('Hoist')!.position.x).toBe(gaugeAt(0).x);
    expect(clips.has('room/finish')).toBe(true);
    expect(clips.has('wheel')).toBe(level >= 2);
    for (const clip of ['pour', 'room/rail', 'cable', 'sampler']) expect(clips.has(clip), clip).toBe(false);
  });

  it('stops in place, even without another frame, and resumes at the new speed', () => {
    const work = sampleFoundry(level), scene = openRoom(buildFoundry, work);
    const named = (name: string) => scene.root.getObjectByName(name)!;
    for (let i = 0; i < 45; i++) scene.tick(1 / 30, all);
    const x = named('Hoist').position.x;
    expect(x).toBeCloseTo(gaugeAt(1.5).x);
    const paused = sampleFoundry(level, { status: 'suspended', full: true, queue: true });
    expect(contentSignature(paused)).toBe(contentSignature(work));
    expect(underSky(paused) && standsBy(paused)).toBe(true);
    expect(scene.read!(paused, true)).toBe(true);
    expect(named('Hearth').visible).toBe(false);
    expect(named('Pour').visible).toBe(false);
    expect(named('Store full').visible && named('Tickets').visible).toBe(true);
    expect(scene.heard).toMatchObject({ voices: [], strikes: [] });
    for (let i = 0; i < 90; i++) scene.tick(1 / 30, all);
    expect(named('Hoist').position.x).toBe(x);
    scene.read!(sampleFoundry(level, { rate: 0.25 }));
    for (let i = 0; i < 120; i++) scene.tick(1 / 30, all);
    expect(named('Hoist').position.x).toBeCloseTo(gaugeAt(2.5).x);
    expect(named('Pour').visible).toBe(true);
    expect(named('Tickets').visible || named('Store full').visible).toBe(false);
    scene.tick(0, all);
    expect(scene.heard).toMatchObject({ voices: [], strikes: [] });
    expect(named('Hoist').position.x).toBeCloseTo(gaugeAt(2.5).x);
  });

  it('updates racks in place and removes the piece on delivery', () => {
    const work = sampleFoundry(level), scene = openRoom(buildFoundry, work);
    const lacking = sampleFoundry(level, { status: 'waiting', waitingFor: ['steel_h'], stock: { steel_h: 0 } });
    expect(contentSignature(lacking)).toBe(contentSignature(work));
    scene.read!(lacking);
    expect(scene.root.getObjectByName('Pour')!.visible).toBe(false);
    const rows = (name: string) => scene.root.children.filter(g => g.name === name);
    expect(rows('Short shelf').map(o => o.visible)).toEqual([false, true, false, false]);
    expect(rows('Supplies')[1]!.userData.shown).toBe(0);
    scene.read!(work);
    expect(rows('Supplies')[1]!.userData.shown).toBeGreaterThan(0);
    expect(rows('Short shelf').some(o => o.visible)).toBe(false);
    for (const next of [sampleFoundry(level, { done: 1 }), sampleFoundry(level, { item: null })]) {
      expect(contentSignature(next)).not.toBe(contentSignature(work));
      const cold = openRoom(buildFoundry, next);
      expect(cold.root.getObjectByName('Gun')).toBeUndefined();
      expect(cold.root.getObjectByName('Routing board')).toBeUndefined();
      expect(cold.root.getObjectByName('Hearth')!.visible).toBe(false);
    }
  });
});
