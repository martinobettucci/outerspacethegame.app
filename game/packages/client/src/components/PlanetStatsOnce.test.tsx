/** @spec docs/BACKLOG.md#O5-51 | docs/DAT.md §14.229 | docs/DESIGN_SYSTEM_APP.md §14.240 | docs/MANUAL_PLAN.md §10.215 */
/** @verifies docs/BACKLOG.md#O5-51 | docs/DAT.md §14.229 | docs/DESIGN_SYSTEM_APP.md §14.240 | docs/MANUAL_PLAN.md §10.215 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.187 */
/** @verifies docs/BACKLOG.md#O1-59 | docs/DAT.md §14.187 */
/** @spec docs/BACKLOG.md#O1-108 | docs/DAT.md §14.180 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.190 | docs/MANUAL_PLAN.md §10.168 */
/** @verifies docs/BACKLOG.md#O1-108 | docs/DAT.md §14.180 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.190 | docs/MANUAL_PLAN.md §10.168 */
/** @spec docs/BACKLOG.md#O1-107 | docs/BACKLOG.md#O5-39 | docs/DAT.md §14.180 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.190 | docs/MANUAL_PLAN.md §10.168 */
/** @verifies docs/BACKLOG.md#O1-107 | docs/BACKLOG.md#O5-39 | docs/DAT.md §14.180 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.190 | docs/MANUAL_PLAN.md §10.168 */
/** One fact stands once in the whole window: three peoples, a generic mine,
 * works and shortages, each tab opened as a player opens it. */
import { BASIC_RESOURCES, headcount, PEOPLES } from '@atg/shared';
import { afterEach, describe, expect, it } from 'vitest';
import { resourceName } from '../i18n/terms';
import { labelledFigures, twice } from '../testkit/labelledFigures';
import { mountScreen, type LiveScreen } from '../testkit/liveScreen';
import { statsWorld } from '../testkit/statsWorld';
import { formatPeople } from '../i18n/displayUnits';
import { PlanetStats } from './PlanetStats';

let screen: LiveScreen | undefined;
afterEach(async () => { await screen?.close(); screen = undefined; });

/** Open each tab with a press and read what it shows, the frame first. */
async function readTabs(lang: 'en' | 'fr', world = statsWorld(), onBuilding: (id: string) => void = () => undefined, onClose = () => undefined) {
  screen = await mountScreen(
    <PlanetStats planet={world} lang={lang} onClose={onClose} onBuilding={onBuilding} onWorkshop={() => undefined} />, undefined, lang);
  const live = screen, panels = [];
  for (const tab of live.all('[role="tab"]')) {
    await live.press(tab);
    expect(tab.getAttribute('aria-selected')).toBe('true');
    panels.push(live.all('[role="tabpanel"]').find((panel) => !panel.hasAttribute('hidden'))!);
  }
  return { panels, window: live.all('[role="dialog"]')[0]! };
}

describe.each(['en', 'fr'] as const)('Planet stats says each fact once (%s)', (lang) => {
  it('names no figure twice, whatever the tab', async () => {
    const { panels, window } = await readTabs(lang);
    expect(panels.map((panel) => panel.getAttribute('data-panel'))).toEqual(['population', 'work', 'industry', 'resources']);
    const figures = labelledFigures(window);
    expect(figures.length).toBeGreaterThan(100);
    expect(twice(figures)).toEqual([]);
  });

  it('counts each age and each people of the world in one place', async () => {
    const { window } = await readTabs(lang), world = statsWorld(), census = world.peoples.counts;
    const text = window.textContent;
    const shown = (figure: number) => text.split(new RegExp(`(?<![\\d.,])${formatPeople(lang, figure)}(?!\\p{L})`, 'u')).length - 1;
    // The forecast holds later counts. None of them equals one of these.
    for (const count of [world.population, headcount(census.human), census.human.children, census.human.actives, census.human.seniors,
      census.vess.actives, census.forged.actives, world.demographics.onShift!, world.worksStore.freeWorkers!])
      expect([count, shown(count)]).toEqual([count, 1]);
    for (const who of PEOPLES) expect(screen!.all(`[data-testid="residents"] [data-people="${who}"]`)).toHaveLength(1);
  });

  it('opens on the tab that is asked for, and on the resources otherwise', async () => {
    for (const first of [undefined, 'population'] as const) {
      screen = await mountScreen(<PlanetStats planet={statsWorld()} lang={lang} first={first} onClose={() => undefined} />, undefined, lang);
      const shown = screen.all('[role="tabpanel"]').filter((panel) => !panel.hasAttribute('hidden'));
      expect(shown.map((panel) => panel.getAttribute('data-panel'))).toEqual([first ?? 'resources']);
      await screen.close();
      screen = undefined;
    }
  });

  it('gives each building one row, in Industry', async () => {
    const { panels, window } = await readTabs(lang), rows = window.querySelectorAll('[data-site]');
    // The warehouse is still a site: its own watch follows it.
    const expected = statsWorld().buildings.map(({ id }) => id).filter((id) => id !== 'depot');
    expect(rows.map((row) => row.getAttribute('data-site')).sort()).toEqual(expected.sort());
    expect(panels[2]!.querySelectorAll('[data-site]')).toHaveLength(expected.length);
    for (const row of rows) expect(row.querySelectorAll('button')).toHaveLength(1);
  });

  it('closes the window and opens the building whose row is pressed', async () => {
    const calls: string[] = [];
    await readTabs(lang, statsWorld(), (id) => calls.push(id), () => { calls.push('closed'); });
    for (const id of ['farm', 'solar', 'ruin']) await screen!.press(screen!.all(`[data-site="${id}"] button`)[0]!);
    expect(calls).toEqual(['closed', 'farm', 'closed', 'solar', 'closed', 'ruin']);
  });

  it('leaves the outputs of a generic mine to its own panel', async () => {
    const { panels } = await readTabs(lang), mine = panels[2]!.querySelectorAll('[data-site="mine"]')[0]!;
    for (const good of BASIC_RESOURCES) expect(mine.textContent.toLowerCase()).not.toContain(resourceName(lang, good).toLowerCase());
    expect(mine.textContent).toContain(String(BASIC_RESOURCES.length));
    const name = lang === 'en' ? 'Autonomous Generic Mine' : 'Mine générique autonome';
    expect(mine.textContent).toContain(name);
    expect(mine.querySelectorAll('.industry-gives b')[0]!.textContent).toContain('24');
    expect(mine.querySelectorAll('.industry-crew')[0]!.textContent)
      .toBe(panels[2]!.querySelectorAll('[data-site="solar"] .industry-crew')[0]!.textContent);
    expect(panels[1]!.textContent).not.toContain(name);
  });

  it('names the repair that stops an automatic mine in Industry', async () => {
    const world = statsWorld({ ledger: {} });
    const mine = world.buildings.find(b => b.id === 'mine')!;
    Object.assign(mine, { effBatchesPerDay: null, limiting: null,
      condition: { hp: 100, maxHp: 4500, abandoned: false, repairDueAt: world.serverNowMs + 1000 } });
    const { panels } = await readTabs(lang, world);
    const row = panels[2]!.querySelectorAll('[data-site="mine"]')[0]!;
    expect(row.querySelectorAll('.industry-level')[0]!.textContent).toContain(lang === 'fr' ? 'En réparation' : 'Under repair');
    expect(row.querySelectorAll('.industry-gives b')[0]!.textContent).toMatch(/^0/);
    expect(row.querySelectorAll('.industry-crew')[0]!.textContent)
      .toBe(panels[2]!.querySelectorAll('[data-site="solar"] .industry-crew')[0]!.textContent);
  });

  it('shows no part of the adults at zero', async () => {
    const world = statsWorld();
    // Four Forged asleep, four pupils, and everybody else in the buildings.
    Object.assign(world.demographics, { onWorks: 0, waitingOnWorks: 0, onShift: 207 });
    Object.assign(world.worksStore, { freeWorkers: 0 });
    const { panels } = await readTabs(lang, world);
    const parts = panels[1]!.querySelectorAll('[data-part]').map((part) => part.getAttribute('data-part'));
    expect(parts).toEqual(['posts', 'standby', 'training']);
    for (const part of panels[1]!.querySelectorAll('[data-part] b')) expect(part.textContent).not.toMatch(/^0/);
  });

  it('keeps above the tabs only what will run out', async () => {
    const { window } = await readTabs(lang);
    const rows = window.querySelectorAll('[data-testid="survival-alarms"] li');
    expect(rows.map((row) => row.getAttribute('data-supply'))).toEqual(['parts', 'food']);
    await screen!.close();
    const calm = statsWorld();
    calm.peoples.next = null;
    calm.survivalForecasts.food = { ...calm.survivalForecasts.food!, state: 'stable', dryAt: null, deathAt: null };
    const quiet = await readTabs(lang, calm);
    expect(quiet.window.querySelectorAll('[data-testid="survival-alarms"]')).toHaveLength(0);
  });
});
