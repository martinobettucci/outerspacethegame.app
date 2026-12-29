/** @verifies docs/BACKLOG.md#O1-116 | docs/BACKLOG.md#O1-110 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.196 | docs/MANUAL_PLAN.md §10.174 */
/** @spec docs/BACKLOG.md#O5-46 | docs/DESIGN_GUIDE.md §6.0 | docs/DAT.md §14.194 | docs/DESIGN_SYSTEM_APP.md §14.198 */
/** @verifies docs/BACKLOG.md#O5-46 | docs/DESIGN_GUIDE.md §6.0 | docs/DAT.md §14.194 | docs/DESIGN_SYSTEM_APP.md §14.198 */
/** @spec docs/BACKLOG.md#O5-29 | docs/DESIGN_GUIDE.md §6.0 | docs/DAT.md §14.164 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.166 | docs/MANUAL_PLAN.md §10.144 */
/** @verifies docs/BACKLOG.md#O5-29 | docs/DESIGN_GUIDE.md §6.0 | docs/DAT.md §14.164 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.166 | docs/MANUAL_PLAN.md §10.144 */
/** @spec docs/BACKLOG.md#O5-35 | docs/BACKLOG.md#O5-37 | docs/DESIGN_GUIDE.md §6.0 | docs/DAT.md §14.154 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.158 | docs/MANUAL_PLAN.md §10.135 */
/** @verifies docs/BACKLOG.md#O5-35 | docs/BACKLOG.md#O5-37 | docs/DESIGN_GUIDE.md §6.0 | docs/DAT.md §14.154 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.158 | docs/MANUAL_PLAN.md §10.135 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { constructionPace, FIXED_WORK_HOURS, newWork, type FixedWork, type WorkLevel } from '@atg/shared';
import type { PlanetDetail, WorkReading } from '../api';
import { durationPair } from '../hooks/durations';
import { crewWords } from '../i18n/construction';
import { mountScreen, type LiveScreen } from '../testkit/liveScreen';
import { CrewEditor, WorkActions, WorkRow } from './ConstructionPace';

let screen: LiveScreen;
afterEach(async () => screen?.close());
const now = Date.UTC(2030, 3, 5);
const terms = { industry: 1, engineer: 0, trade: 0.1, rank: 1 };
function atSite(workers = 5, free = 15, level: WorkLevel = 1) {
  const dayMs = 24_000;
  const { totalMs } = constructionPace(level, terms, workers, dayMs);
  const reading: WorkReading = {
    id: 'a', level, terms, kind: level === 1 ? 'build' : 'level', state: 'waiting',
    workers, requestedWorkers: workers, price: { ore: 8 }, prepaid: false, taken: { ore: 4 },
    doneMs: Math.floor(totalMs / 2), totalMs, asOf: new Date(now).toISOString(),
    waitingFor: ['ore'], perDay: {}, returns: {}, stop: null, endsAt: null,
  };
  const site = { ...newWork(reading.price, totalMs, reading.id), doneMs: reading.doneMs };
  const world = {
    serverNowMs: now, receivedAtMs: Date.now() + 100_000,
    worksStore: { freeWorkers: free, queue: [site], stock: {}, base: {}, kept: {}, dayMs },
  } as unknown as PlanetDetail;
  return { world, work: reading };
}
const dial = () => screen.all('[data-testid=work-crew]')[0]!;
const rate = () => screen.all('.crew-editor__rate')[0]!.textContent!.replace(/\s/gu, ' ');

describe('the crew of an open work', () => {
  it.each([1, 2] as const)('previews the unfinished part of level %i and recalls waiting workers on request', async level => {
    const order = vi.fn(async () => {});
    const site = atSite(5, 15, level);
    screen = await mountScreen(lang => <CrewEditor {...site} lang={lang} scale={3600} onOrder={order} />);
    // The account above gives the present pace: only a change shows a new one.
    expect(screen.all('.crew-editor__rate')).toHaveLength(0);
    expect(screen.all('.crew-editor > .crew-dial__limit')).toHaveLength(0);
    await screen.type(dial(), '10');
    const before = rate();
    expect(before).toMatch(/an hour/);
    // Two sentences: the good that runs out, then the end of the works.
    const limit = () => screen.all('.crew-editor > .crew-dial__limit')[0]!.textContent!;
    expect(limit()).toMatch(/ore\. \p{Lu}/iu);
    await screen.type(dial(), '19');
    expect(rate()).not.toBe(before);
    expect(dial().getAttribute('aria-valuetext')).toBe('19k');
    expect(order).not.toHaveBeenCalled();
    await screen.speak('fr');
    expect(rate()).toMatch(/par heure/);
    await screen.type(dial(), '0');
    await screen.press(screen.find('button', /Rappeler les ouvriers/));
    expect(order.mock.calls).toEqual([['a', 0]]);
  });

  it('discards a draft after a census has cut the real crew, even when adults return', async () => {
    const order = vi.fn(async () => {});
    let site = atSite();
    screen = await mountScreen(lang => <CrewEditor {...site} lang={lang} scale={3600} onOrder={order} />);
    await screen.type(dial(), '16');
    site = atSite(2, 0);
    await screen.speak('fr');
    expect(dial().getAttribute('aria-valuetext')).toBe('2k');
    site = atSite(2, 18);
    await screen.speak('en');
    expect(dial().getAttribute('aria-valuetext')).toBe('2k');
    expect(order).not.toHaveBeenCalled();
  });

  it('keeps single timers as direct buttons and adds adjacent keys to every work including a generic mine', async () => {
    const { work } = atSite();
    const order = vi.fn(async () => {});
    const abandon = vi.fn();
    const sites = [undefined, { ...work, kind: 'generic' as const }, work, atSite(5, 15, 2).work];
    screen = await mountScreen(lang => (
      <div className="planet-active-works__list">
        {sites.map((site, n) => <WorkRow key={n} work={site} name={String(n)} lang={lang}
          onOrder={order} onAbandon={abandon}><button type="button" data-work-site={n}>{n}</button></WorkRow>)}
      </div>
    ));
    const list = screen.all('.planet-active-works__list')[0]!;
    expect([...list.children].map(row => row.tagName)).toEqual(['BUTTON', 'DIV', 'DIV', 'DIV']);
    expect(screen.all('.work-row')).toHaveLength(3);
    expect(screen.all('[data-work-site]')).toHaveLength(4);
    expect(screen.all('[data-testid=work-toggle]')).toHaveLength(3);
    expect(screen.all('button button')).toHaveLength(0);
  });

  it.each([true, false])('keeps focus when changing the order, compact = %s', async compact => {
    const { work } = atSite();
    const order = vi.fn(async () => {});
    const abandon = vi.fn();
    let busy = false;
    screen = await mountScreen(lang => <WorkActions compact={compact} name="A" work={work} lang={lang}
      busy={busy} onOrder={order} onAbandon={abandon} />);
    const toggle = screen.all('[data-testid=work-toggle]')[0]!;
    await screen.press(toggle);
    expect(order.mock.calls).toEqual([['a', 'suspend']]);
    busy = true;
    await screen.speak('fr');
    await screen.press(toggle);
    expect(order).toHaveBeenCalledTimes(1);
    busy = false;
    work.state = 'suspended';
    await screen.speak('en');
    expect(screen.focused()).toBe(toggle);
    expect(toggle.getAttribute('aria-label')).toContain('Resume works');
    await screen.press(toggle);
    expect(order.mock.calls[1]).toEqual(['a', 'resume']);
    await screen.press(screen.all('button')[1]!);
    expect(abandon).toHaveBeenCalledWith('a');
  });
});

/** @verifies docs/BACKLOG.md#O5-46 | docs/DESIGN_GUIDE.md §6.0 */
describe.each(['retool', 'generic'] as const)('the crew of a running %s', kind => {
  it('keeps its own normal time, whatever building hosts it, and previews the new end', async () => {
    const level = kind === 'generic' ? 3 : 1;
    const site = atSite(0, 200, level as WorkLevel);
    Object.assign(site.work, { kind, state: 'running', waitingFor: [] },
      kind === 'retool' && { price: {}, taken: {} });
    screen = await mountScreen(lang => <CrewEditor {...site} building={kind === 'generic' ? 'mine' : 'farm'}
      lang={lang} scale={1} onOrder={async () => {}} />);
    const pace = () => screen.all('[data-testid=construction-pace]')[0]!.textContent!.replace(/\s/gu, ' ');
    const normal = durationPair(FIXED_WORK_HOURS[kind as FixedWork] * 3_600_000, 1, 'en').replace(/\s/gu, ' ');
    expect(pace()).toContain(crewWords.en.normal + normal);
    const before = pace();
    await screen.type(dial(), String(level === 3 ? 100 : 20));
    expect(pace()).not.toBe(before);
  });
});
