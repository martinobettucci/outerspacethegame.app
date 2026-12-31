/** @spec docs/BACKLOG.md#O1-123 | docs/DAT.md §14.227 | docs/DESIGN_SYSTEM_APP.md §14.238 | docs/ANIMATION.md §34 */
/** @verifies docs/BACKLOG.md#O1-123 | docs/DAT.md §14.227 | docs/DESIGN_SYSTEM_APP.md §14.238 | docs/ANIMATION.md §34 */
/** The check of the volumes over every building site, one stage for each test file. ROOM_SECONDS plays it longer. */
import { describe, expect, it } from 'vitest';
import type { SiteStage } from '../../../interior/site';
import { report, watchRoom, type Watch } from './roomCheck';
import { ALL_SITES, sampleSite, type SampleSite } from './sampleRoom';
import { buildSite } from './site';

const LONG = Number(process.env.ROOM_SECONDS ?? 0);
/** The rehearsal plays two pictures a second, and leaves feet where no real picture would.
 * They get a second and a half at a normal pace before anything is measured. */
const during: Watch['during'] = (scene, seconds) => { if (!seconds) for (let i = 0; i < 45; i++) scene.tick(1 / 30, () => true); };
const night: SampleSite['outside'] = { daylight: 0, fall: { kind: 'rain', strength: 1 } };

export function watchSites(stage: SiteStage) {
  describe(`building sites, ${stage}: nothing goes through anything, slides, jumps or appears`, () => {
    it.each(ALL_SITES)('%s, everybody at work', (name, key, recipe) => {
      const plan = sampleSite(key, stage, { id: name, recipe }), { findings, people, still } = watchRoom(buildSite, plan, { seconds: LONG || 24, dt: 0.15, during });
      expect(report(findings)).toEqual([]);
      expect(people).toBe(12);
      expect(still).toBeGreaterThan(700);
    }, LONG ? 900_000 : 60_000);

    it.each(ALL_SITES.filter((_, i) => i % 4 === { grounds: 0, structure: 1, semi: 2 }[stage]))('%s, stopped, short of hands, by a night of rain', (name, key, recipe) => {
      for (const options of [{ works: { state: 'waiting', waitingFor: ['ore'] } }, { workers: 0 }, { workers: 4, outside: night }] as SampleSite[])
        expect(report(watchRoom(buildSite, sampleSite(key, stage, { id: name, recipe, ...options }), { seconds: 20, dt: 0.15, during }).findings), JSON.stringify(options)).toEqual([]);
    }, 60_000);
  });
}
