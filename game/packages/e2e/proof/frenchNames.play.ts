/** @spec docs/BACKLOG.md#O1-52 | docs/BACKLOG.md#O1-62 | docs/DESIGN_SYSTEM_APP.md §14.109 | docs/DAT.md §14.93 | docs/MANUAL_PLAN.md §10.93
 * @verifies docs/BACKLOG.md#O1-52 | docs/BACKLOG.md#O1-62 | docs/DESIGN_SYSTEM_APP.md §14.109 | docs/DAT.md §14.93 | docs/MANUAL_PLAN.md §10.93 */
import { devices, expect, test } from '@playwright/test';
import { collectClipping } from '../tests/clipping';
import { captions, elided, frontOnly, hearNames, leaks, reviewed, type Leak } from '../tests/frenchSweep';
import { speak, tour, type Lang } from '../tests/frenchTour';
import { aboard, shot } from './channelSteps';

/** Career: `commerce`. One view per run, on the same career.
 * ATG_SMALL_VIEW=1 is the laptop, ATG_PHONE_VIEW=1 the phone held sideways. */
const { defaultBrowserType: _, ...phone } = devices['Pixel 7 landscape'];
test.use(
  process.env.ATG_PHONE_VIEW === '1'
    ? phone
    : { viewport: process.env.ATG_SMALL_VIEW === '1' ? { width: 1152, height: 720 } : { width: 1440, height: 900 } },
);

test('Read every station in English, then in French, and find no English name left', async ({ page }, proof) => {
  test.setTimeout(2_400_000);
  const faults: string[] = [];
  page.on('pageerror', (e) => faults.push(e.message));
  const names = hearNames(page, 'Portmaster');
  await aboard(page, 'exchange-176');
  const read: Record<Lang, Map<string, Awaited<ReturnType<typeof captions>>>> = { en: new Map(), fr: new Map() };
  const cut: string[] = [];
  const dots: string[] = [];
  for (const lang of ['en', 'fr'] as const) {
    await speak(page, lang);
    await tour(page, lang, async (station) => {
      read[lang].set(station, await captions(page, frontOnly(station)));
      if (!/ dossier | \d\d$/.test(station)) await shot(page, proof, lang + '-' + station.replace(/ /g, '-'));
      if (lang === 'fr') for (const text of await elided(page)) dots.push(`${station} · ${text}`);
      if (lang === 'fr') for (const f of await page.locator('body').evaluate(collectClipping)) cut.push(`${station} · ${f.text} · ${f.axis} ${f.clippedBy}`);
    });
  }
  const said = (lang: Lang, station: RegExp) =>
    [...read[lang]].filter(([name]) => station.test(name)).flatMap(([, list]) => list.map((item) => item.text)).join('\n');
  // The two ships of the start change language. The captain's own names stay.
  expect(said('en', /^fleet/)).toMatch(/First hauler/i);
  expect(said('fr', /^fleet/)).toMatch(/Premier cargo/i);
  expect(said('fr', /^(fleet|ship|market)/)).not.toMatch(/First hauler|Sovereign anchor/i);
  const found: Leak[] = [...read.fr].flatMap(([station, french]) => leaks(station, read.en.get(station) ?? [], french, names, reviewed));
  console.log('STATIONS', [...read.fr.keys()].filter((s) => !/ dossier /.test(s)).join('; '), read.fr.size);
  console.log('FOUND', JSON.stringify([...new Set(found.map((l) => `${l.station} | ${l.reason} | ${l.text}`))]));
  console.log('DOTS', JSON.stringify([...new Set(dots)]));
  console.log('CUT', JSON.stringify([...new Set(cut)]));
  expect.soft([...read.fr.keys()]).toEqual([...read.en.keys()]);
  expect.soft(found).toEqual([]);
  expect.soft(cut).toEqual([]);
  expect.soft([...new Set(dots.map((line) => line.slice(line.indexOf(' · '))))]).toEqual([]);
  expect(faults).toEqual([]);
});
