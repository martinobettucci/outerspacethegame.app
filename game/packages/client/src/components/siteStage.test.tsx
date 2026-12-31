/** @spec docs/BACKLOG.md#O6-90 | docs/DAT.md §14.171 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.172 | docs/MANUAL_PLAN.md §10.150 */
/** @verifies docs/BACKLOG.md#O6-90 | docs/DAT.md §14.171 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.172 | docs/MANUAL_PLAN.md §10.150 */
/** @spec docs/BACKLOG.md#O5-35 | docs/BACKLOG.md#O5-37 | docs/DESIGN_GUIDE.md §6.0 | docs/DAT.md §14.154 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.158 | docs/MANUAL_PLAN.md §10.135 */
/** @verifies docs/BACKLOG.md#O5-35 | docs/BACKLOG.md#O5-37 | docs/DESIGN_GUIDE.md §6.0 | docs/DAT.md §14.154 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.158 | docs/MANUAL_PLAN.md §10.135 */
/** @spec docs/BACKLOG.md#O1-81 | docs/DESIGN_SYSTEM_APP.md §14.138 */
/** @verifies docs/BACKLOG.md#O5-28 | docs/DESIGN_SYSTEM_APP.md §14.149 */
/** @verifies docs/BACKLOG.md#O1-81 | docs/DESIGN_SYSTEM_APP.md §14.138, §14.56 | docs/MANUAL_PLAN.md §10.120 | docs/DAT.md §14.142 */
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import type { PlanetBuilding, PlanetDetail } from '../api';
import { DurationProvider } from '../hooks/durations';
import { readWorksite } from '../scenes/three/worksite/site';
import { SiteStage } from './SiteStage';
import { WorkshopMonitor } from './WorkshopMonitor';

// One instant for the shared clock and for the readings.
vi.hoisted(() => vi.useFakeTimers({ now: 1_800_000_000_000, toFake: ['Date'] }));
const HOUR = 3_600_000;
function site(status: PlanetBuilding['status'], done: number, more: Partial<PlanetBuilding> = {}, world: Partial<PlanetDetail> = {}) {
  const now = Date.now(), span = 10 * HOUR;
  const b = {
    id: 'a', key: 'waterworks', level: 1, recipe: null, tileIndex: 0, status, workforce: 0, workforceOptimal: 0, workforceU: null,
    startedAt: new Date(now - done * span).toISOString(), completesAt: new Date(now + (1 - done) * span).toISOString(), ...more,
  } as unknown as PlanetBuilding;
  return readWorksite({ name: 'W', population: 100, popCap: 200, planetEfficiency: 1, climate: 'temperate', machining: [], buildings: [b], ...world } as unknown as PlanetDetail, b, 4);
}
const show = (lang: 'en' | 'fr', reading: ReturnType<typeof site>) =>
  renderToStaticMarkup(<DurationProvider value={4}><SiteStage site={reading} lang={lang} /></DurationProvider>).replace(/\u00a0/g, ' ');

describe('the stage of the works in words', () => {
  it.each([
    ['en', 0.1, 'Stage 1 of 4 · Groundworks', '9 hours in real time', 'Structure in 1 hour 30 minutes in real time'],
    ['en', 0.4, 'Stage 2 of 4 · Structure', '6 hours in real time', 'Semi-finished in 2 hours in real time'],
    ['fr', 0.7, 'Étape 3 sur 4 · Semi-fini', '3 heures en temps réel', 'Terminé dans 3 heures en temps réel'],
  ] as const)('%s at %d', (lang, done, stage, left, next) => {
    const html = show(lang, site('constructing', done));
    expect(html).toContain(stage);
    expect(html).toContain(left);
    if (done < 0.6) expect(html).toContain(next);
    expect(html).toMatch(/aria-atomic="true">[^<]*(waterworks|pompage)/i);
  });
  it('gives both clocks and never announces the time', () => {
    const html = show('en', site('constructing', 0.5));
    expect(html).toContain('20 hours in game · 5 hours in real time');
    expect(html.split('aria-atomic="true">')[1]).not.toMatch(/hour|minute/);
  });
  it('reads a demolition downwards', () => {
    expect(show('en', site('demolishing', 0.5, { worksFrom: 1 }))).toContain('Still standing · Structure');
    expect(show('fr', site('demolishing', 0.9, { worksFrom: 1 }))).toContain('Encore debout · Terrassement');
  });
  // @verifies docs/BACKLOG.md#O5-28 | docs/DESIGN_SYSTEM_APP.md §14.149
  it('promises no time for stopped works or a sealed world, and says nothing of a retooling', () => {
    const now = Date.now();
    const works = { state: 'waiting', totalMs: 10 * HOUR, doneMs: 4 * HOUR, asOf: new Date(now - 6 * HOUR).toISOString() };
    const still = show('en', site('constructing', 0.9, { completesAt: null, works: works as never }));
    expect(still).toContain('Stage 2 of 4');
    expect(still).not.toMatch(/Time left|Semi-finished in/);
    const sealed = show('en', site('constructing', 0.9, {}, { hibernation: { mode: 'sealed', orderedMs: 0, dueMs: now, sealedMs: now - 6 * HOUR, calendar: { total: 0, nextMs: null, groups: [] } } }));
    expect(sealed).toContain('Stage 2 of 4');
    expect(sealed).not.toContain('Time left');
    expect(show('en', site('retooling', 0.4))).toBe('');
  });
});

describe('the inspection before its signal', () => {
  const wait = (reading: ReturnType<typeof site>) => renderToStaticMarkup(<DurationProvider value={4}><WorkshopMonitor lang="en" site={reading} source="photo.webp" reason="" close={() => {}} /></DurationProvider>)
    .split('class="work-wait"')[1]!.split('</div>')[0]!;
  it.each(['en', 'fr'] as const)('shows a stopped site in inspection, with its stage and the crew released · %s', lang => {
    const monitor = (state: 'running' | 'suspended') => {
      const works = { state, kind: 'level', totalMs: 10 * HOUR, doneMs: 4 * HOUR, asOf: new Date().toISOString(),
        workers: state === 'running' ? 8 : 0 };
      const reading = site('constructing', .4, { works: works as never, workforce: 38, upgradeTo: 2,
        ...(state === 'suspended' && { completesAt: null }) });
      return renderToStaticMarkup(<WorkshopMonitor lang={lang} site={reading} source="still" close={() => {}} />);
    };
    const stopped = monitor('suspended');
    expect(stopped).toContain(lang === 'fr' ? 'Suspendu par vous' : 'Suspended by you');
    expect(stopped).toContain('Structure');
    expect(stopped).toContain('data-on="false"');
    expect(stopped).not.toContain('38k');
    expect(monitor('running')).toContain('data-on="true"');
    expect(monitor('running')).toContain('8k');
  });

  // @verifies docs/BACKLOG.md#O5-51 | docs/DESIGN_SYSTEM_APP.md §14.240
  it.each(['en', 'fr'] as const)('says that a generic mine works alone, without a count of its personnel · %s', lang => {
    for (const runPct of [100, 0]) {
      const html = renderToStaticMarkup(<WorkshopMonitor lang={lang} source="still" close={() => {}}
        site={site('active', 1, { key: 'mine', level: 3, recipe: 'generic_mine', workforce: 0, runPct })} />);
      expect(html).toContain(lang === 'fr' ? 'Automatique' : 'Automatic');
      expect(html).not.toContain('Personnel');
    }
  });

  it('never shows the finished building for a bare site or a demolition', () => {
    for (const reading of [site('constructing', 0.7), site('demolishing', 0.2, { worksFrom: 1 })]) {
      expect(wait(reading)).not.toContain('photo.webp');
      expect(wait(reading)).toContain('Semi-finished');
    }
  });
  it('keeps the photograph of a building that stands', () => {
    expect(wait(site('constructing', 0.7, { upgradeTo: 2 }))).toContain('photo.webp');
    expect(wait(site('active', 1, { startedAt: null, completesAt: null }))).toContain('photo.webp');
  });
});

describe.each(['en', 'fr'] as const)('the first reading on opening a building · %s', (lang) => {
  it('only prints a known share and reads demolition as what is left standing', () => {
    expect(show(lang, site('constructing', .4, { startedAt: null, completesAt: null }))).not.toContain('%');
    expect(show(lang, site('demolishing', .6, { worksFrom: .5 }))).toMatch(/20\s?%/);
  });
});
