/** @spec docs/BACKLOG.md#O6-91 | docs/DAT.md §14.174 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.175 */
/** @verifies docs/BACKLOG.md#O6-91 | docs/DAT.md §14.174 | docs/DESIGN_SYSTEM_APP.md §14.175 */
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { PlanetBuilding, PlanetDetail } from '../api';
import { acceptReading, forgetClock } from '../hooks/devClock';
import { DurationProvider } from '../hooks/durations';
import { LanguageScope } from '../i18n/session';
import { readWorksite } from '../scenes/three/worksite/site';
import { SiteStage } from './SiteStage';
import { GracePlaque } from './SurfaceNotes';

const NOW = 1_800_000_000_000;
vi.hoisted(() => vi.useFakeTimers({ now: 1_800_000_000_000, toFake: ['Date'] }));
afterEach(forgetClock);
const setSpeed = (speed: 0 | 60) => acceptReading('p', { base: 60, revision: 1, speed, nowMs: NOW, wallMs: NOW, remainder: 0 });

const b = {
  id: 'a', key: 'waterworks', level: 1, recipe: null, tileIndex: 0, status: 'constructing', workforce: 0, workforceOptimal: 0,
  workforceU: null, startedAt: new Date(NOW - 3_600_000).toISOString(), completesAt: new Date(NOW + 9 * 3_600_000).toISOString(),
} as unknown as PlanetBuilding;
const site = readWorksite({ name: 'W', population: 100, popCap: 200, planetEfficiency: 1, climate: 'temperate', machining: [], buildings: [b] } as unknown as PlanetDetail, b, 60);
const until = new Date(NOW + 86_400_000).toISOString();

function read(lang: 'en' | 'fr') {
  return renderToStaticMarkup(<LanguageScope lang={lang}><DurationProvider value={60}>
    <SiteStage site={site} lang={lang} /><GracePlaque until={until} />
  </DurationProvider></LanguageScope>);
}

describe('a sentence around a date the clock no longer gives', () => {
  it.each([
    ['en', 'Structure waits: time is paused', 'Colony grace: time is paused', 'Structure in ', 'Colony grace until'],
    ['fr', 'Structure en attente : le temps est arrêté', 'Protection de la colonie : le temps est arrêté', 'Structure dans ', 'Protection de la colonie jusqu’au'],
  ] as const)('%s', (lang, stage, grace, running, protectedUntil) => {
    setSpeed(0);
    const still = read(lang);
    expect(still).toContain(stage);
    expect(still).toContain(grace);
    expect(still).not.toContain(running);
    forgetClock();
    for (const moving of [read(lang), (setSpeed(60), read(lang))]) {
      expect(moving).toContain(running);
      expect(moving).toContain(protectedUntil + ' <time');
    }
  });
});
