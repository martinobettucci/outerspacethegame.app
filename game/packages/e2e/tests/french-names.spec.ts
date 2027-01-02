/** @spec docs/BACKLOG.md#O1-52 | docs/BACKLOG.md#O1-62 | docs/DESIGN_SYSTEM_APP.md §14.109 | docs/DAT.md §14.93
 * @verifies docs/BACKLOG.md#O1-52 | docs/BACKLOG.md#O1-62 | docs/DESIGN_SYSTEM_APP.md §14.109 | docs/DAT.md §14.93 | docs/MANUAL_PLAN.md §10.93 */
import { BUILDINGS, GEAR, RECIPES, RESOURCES, TECH_NODES } from '@atg/shared';
import { devices, expect, test, type Page } from '@playwright/test';
import { writeFileSync } from 'node:fs';
import { collectClipping } from './clipping';
import { captions, elided, frontOnly, hearNames, leaks, reviewed, type Leak } from './frenchSweep';
import { speak, tour, type Lang } from './frenchTour';
import { CAPTURES, pickEmailByDna, registerSovereign, shot } from './lib.js';

const { defaultBrowserType: _, ...phone } = devices['Pixel 7 landscape'];
/** A starting world has few tiles, so each view builds other stations first. */
const views = {
  bridge: { use: { viewport: { width: 1440, height: 900 } }, first: ['warehouse', 'shipyard', 'workshop', 'market', 'mine', 'spaceport'] },
  laptop: { use: { viewport: { width: 1152, height: 720 } }, first: ['warehouse', 'refinery', 'smelter', 'farm', 'lab', 'clinic', 'residential'] },
  phone: { use: phone, first: ['warehouse', 'crystal_extractor', 'fuelcell_plant', 'waterworks', 'telescope', 'obs_station', 'casino'] },
};

/** A technical fixture: every material, every fitting and a few buildings,
 * so that each name of the catalogue has a place on a screen. */
async function furnish(page: Page, planetId: string, first: readonly string[]) {
  const post = async (path: string, data: object) => {
    const answer = await page.request.post('/api' + path, { data });
    expect(answer.ok(), path + ' ' + JSON.stringify(data) + ' ' + (answer.ok() ? '' : await answer.text())).toBe(true);
    return answer.json();
  };
  const supply = async () => {
    for (const resource of Object.keys(RESOURCES)) await post('/test/grant', { planetId, resource, tons: 600 });
  };
  await supply();
  for (const itemKey of Object.keys(GEAR)) await post('/test/grant-item', { planetId, itemKey });
  for (const role of ['pilot', 'engineer', 'merchant', 'diplomat', 'soldier', 'scientist']) {
    await post('/test/grant-npc', { role, rarity: 'common' });
  }
  // Research in the order of the tree: a node opens once its parents are known.
  for (let pass = 0; pass < 4; pass++) {
    for (const node of Object.keys(TECH_NODES)) await page.request.post(`/api/planets/${planetId}/unlock`, { data: { node } });
  }
  await supply();
  const world = await (await page.request.get('/api/planets/' + planetId)).json() as { tech: { unlocked: string[] }; tiles: number };
  const known = Object.keys(BUILDINGS).filter((key) => world.tech.unlocked.includes(key));
  const recipesOf = (building: string): Array<string | null> => {
    const made = Object.values(RECIPES).filter((r) => (r.buildings as readonly string[]).includes(building)).map((r) => r.id as string);
    const dug = ['mine', 'crystal_extractor'].includes(building) ? Object.keys(RESOURCES).map((r) => 'extract:' + r) : [];
    return [null, ...made, ...dug];
  };
  let tileIndex = 0;
  for (const building of new Set([...first.filter((key) => known.includes(key)), ...known])) {
    if (tileIndex >= world.tiles) break;
    for (const recipe of recipesOf(building)) {
      const answer = await page.request.post(`/api/planets/${planetId}/build`, { data: { building, tileIndex, recipe } });
      if (!answer.ok()) continue;
      tileIndex++;
      break;
    }
  }
  return tileIndex;
}

for (const [name, { use, first }] of Object.entries(views)) {
  test.describe(name, () => {
    test.use(use);
    test('no station keeps an English name or a raw key in French', async ({ page }) => {
      test.setTimeout(2_400_000);
      const faults: string[] = [];
      page.on('pageerror', (e) => faults.push(e.message));
      const run = Date.now().toString(36).toUpperCase();
      // Our captain needs a name nobody else bears: another captain's first
      // ship keeps the plain name the server gave it.
      const captain = 'Interpreter ' + run;
      const email = pickEmailByDna(`e2e-names-${name}-${run.toLowerCase()}`, (av) => first.slice(0, 4).every((key) => av.available.has(key as never)), 0);
      const planetId = await registerSovereign(page, email, captain);
      const names = hearNames(page, captain);
      expect(await furnish(page, planetId, first)).toBeGreaterThan(3);
      await page.waitForTimeout(6_000);
      const read: Record<Lang, Map<string, Awaited<ReturnType<typeof captions>>>> = { en: new Map(), fr: new Map() };
      const cut: string[] = [];
      const dots: string[] = [];
      for (const lang of ['en', 'fr'] as const) {
        await speak(page, lang);
        await tour(page, lang, async (station) => {
          read[lang].set(station, await captions(page, frontOnly(station)));
          if (!/ dossier | \d\d$/.test(station) && (lang === 'fr' || /^(planet|ship|fleet|warehouse|technologies)/.test(station))) {
            await shot(page, `names-${name}-${lang}-${station.replace(/ /g, '-')}`);
          }
          if (lang === 'fr') for (const text of await elided(page)) dots.push(`${station} · ${text}`);
          if (lang === 'fr') {
            for (const f of await page.locator('body').evaluate(collectClipping)) cut.push(`${station} · ${f.text} · ${f.axis} ${f.clippedBy}`);
          }
        });
      }
      const found: Leak[] = [...read.fr].flatMap(([station, french]) => leaks(station, read.en.get(station) ?? [], french, names, reviewed));
      writeFileSync(`${CAPTURES}/names-${name}.json`, JSON.stringify({ found, cut, dots, stations: [...read.fr.keys()], names: [...names] }, null, 1));
      expect(read.fr.size).toBeGreaterThan(25);
      expect.soft([...read.fr.keys()]).toEqual([...read.en.keys()]);
      expect.soft(found.map((l) => `${l.station} | ${l.reason} | ${l.text}`)).toEqual([]);
      expect.soft(cut).toEqual([]);
      expect.soft([...new Set(dots.map((line) => line.slice(line.indexOf(' · '))))]).toEqual([]);
      expect(faults).toEqual([]);
    });
  });
}
