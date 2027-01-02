/** @spec docs/BACKLOG.md#O1-67 | docs/GAME_BOOK.md §§4, 22 | docs/FLIGHT.md §§13, 15, 22 | docs/DESIGN_SYSTEM_APP.md §14.100 | docs/ANIMATION.md §17 | docs/MANUAL_PLAN.md §10.82 */
/** @verifies docs/BACKLOG.md#O1-67 | docs/GAME_BOOK.md §§4, 22 | docs/FLIGHT.md §§13, 15, 22 | docs/DESIGN_SYSTEM_APP.md §14.100 | docs/ANIMATION.md §17 | docs/MANUAL_PLAN.md §10.82 */
/** @verifies docs/BACKLOG.md#O4-26 | docs/GAME_BOOK.md §22 | docs/FLIGHT.md §21 | docs/DAT.md §14.193 | docs/DESIGN_SYSTEM_APP.md §14.195 | docs/MANUAL_PLAN.md §10.173 */
/** Debris on the chart: five families, every zoom, mouse, finger and index, and silence beyond the radar. */
import { randomUUID } from 'node:crypto';
import { devices, expect, test } from '@playwright/test';
import { GEAR, JUNK_CELL_PC, JUNK_HIT_MAX_HP, junkWearMost } from '@atg/shared';
import { createPool } from '../../server/src/db/pool.js';
import { debrisFamilies, debrisFamily } from '../../client/src/scenes/debrisField.js';
import { debrisLabels } from '../../client/src/i18n/debrisLabels.js';
import { registerSovereign } from './lib.js';

const { defaultBrowserType: _, ...phone } = devices['Pixel 7 landscape'];
const ownDatabase = /^\/atg_dev_e2e_[a-z0-9_]+$/.test(new URL(process.env.DATABASE_URL || 'about:blank').pathname);
const words = debrisLabels.en;
type Sky = { bodies: { id: string; x: number; y: number; bodyType: string; owned: boolean }[]; junkFields: { id: string }[] };

for (const [name, use] of [
  ['1440', { viewport: { width: 1440, height: 900 } }],
  ['1152', { viewport: { width: 1152, height: 720 } }],
  ['phone', phone],
] as const)
  test.describe(name, () => {
    test.use(use);
    test('shows, selects and explains each debris field in range', async ({ page }, info) => {
      test.skip(!ownDatabase, 'The fields of this chart need their own local atg_dev_e2e_* database.');
      test.setTimeout(240_000);
      const errors: string[] = [];
      page.on('pageerror', (e) => errors.push(e.message));
      const home = await registerSovereign(page, `debris-${name}-${Date.now()}@test.local`, 'Orin');
      const read = async () => {
        const answer = await page.request.get('/api/galaxy');
        return { text: await answer.text(), sky: (await answer.json()) as Sky };
      };
      const { bodies } = (await read()).sky;
      const base = bodies.find((b) => b.id === home)!;
      const near = bodies
        .filter((b) => b.bodyType === 'planet' && !b.owned)
        .sort((a, b) => Math.hypot(a.x - base.x, a.y - base.y) - Math.hypot(b.x - base.x, b.y - base.y))[0]!;
      const place = [
        [near.x, near.y], [base.x + JUNK_CELL_PC, base.y], [base.x + 9, base.y - 13], [base.x - 14, base.y + 9], [base.x - 11, base.y - 12],
      ] as const;
      const pool = createPool();
      const fields: { id: string; family: (typeof debrisFamilies)[number] }[] = [];
      const add = async (id: string, [x, y]: readonly [number, number], tonnes: number) => {
        const [cx, cy] = [Math.floor(x / JUNK_CELL_PC), Math.floor(y / JUNK_CELL_PC)];
        await pool.query('INSERT INTO junk_fields(id,cell_x,cell_y,x,y,amount_t) VALUES($1,$2,$3,$4,$5,$6)', [
          id, cx, cy, (cx + 0.5) * JUNK_CELL_PC, (cy + 0.5) * JUNK_CELL_PC, tonnes,
        ]);
      };
      const hidden = randomUUID();
      try {
        for (const [i, family] of debrisFamilies.entries()) {
          let id = randomUUID();
          while (debrisFamily(id) !== family) id = randomUUID();
          fields.push({ id, family });
          await add(id, place[i]!, 60_000);
        }
        await add(hidden, [base.x + 640, base.y + 640], 60_000);
      } finally {
        await pool.end();
      }
      const { text, sky } = await read();
      expect(sky.junkFields.map((f) => f.id).sort()).toEqual(fields.map((f) => f.id).sort());
      expect(text).not.toContain(hidden);
      await page.reload();
      const index = page.getByLabel('Galaxy contact index');
      await expect(index).toBeVisible({ timeout: 45_000 });
      await expect(index.locator('option[value^="junk:"]')).toHaveCount(fields.length);
      const card = page.getByRole('complementary', { name: 'Recovery watch' });
      const shot = (label: string) =>
        page.screenshot({ path: info.outputPath(label + '.jpeg'), type: 'jpeg', quality: 92 });
      const press = async (x: number, y: number) =>
        name === 'phone' ? page.touchscreen.tap(x, y) : page.mouse.click(x, y);
      await page.waitForTimeout(2500);
      await shot('0-chart');
      for (const { id, family } of fields) {
        await index.selectOption('junk:' + id);
        await expect(card.locator('.watch-ident')).toContainText(words.families[family]);
        // The densest field stays under both ceilings.
        for (const [cost, most] of [[words.pass, words.hit(JUNK_HIT_MAX_HP)], [words.stay, words.wear(junkWearMost())]] as const)
          await expect(card.locator('dt').filter({ hasText: cost }).locator('+ dd')).toHaveText(most);
        await expect(card).toContainText(words.noCollector);
        await expect(card).toContainText(words.where(GEAR.junk_collector!.fabricatorMinLevel!));
        await page.waitForTimeout(700);
        await shot('1-' + family);
      }
      // Marks beyond the frame never let the bridge slide under the pointer.
      const scene = page.locator('.galaxy-scene');
      expect(await scene.evaluate((e) => ((e.scrollLeft = 400), (e.scrollTop = 400), e.scrollLeft + e.scrollTop))).toBe(0);
      const chart = (await page.getByLabel(/^Interactive galaxy map/).boundingBox())!;
      // One field on an orbit, one in deep space: the pointer finds them at every zoom.
      for (const [label, field] of [['orbit', fields[0]!], ['deep', fields[2]!]] as const) {
        await index.selectOption('junk:' + field.id);
        const code = (await card.locator('.watch-ident span').innerText()).split(' · ').pop()!;
        const marker = page.getByRole('img', { name: 'Debris ' + code, exact: true });
        const level = page.locator('.hw-zoom-value');
        const zoom = async (key: string, steps: number) => {
          for (let i = 0; i < steps; i++) await page.getByRole('button', { name: key }).first().click();
        };
        /** Center it from the index, close its card, then find it with the pointer alone. */
        const visit = async (shotName?: string) => {
          // Picking the current entry again changes nothing, so the card closes first.
          await card.getByRole('button', { name: 'Close recovery watch' }).click();
          await expect(index).toHaveValue('');
          await index.selectOption('junk:' + field.id);
          if (shotName) {
            await page.waitForTimeout(700);
            await shot(shotName);
          }
          await card.getByRole('button', { name: 'Close recovery watch' }).click();
          await page.waitForTimeout(150);
          const at = (await marker.boundingBox())!;
          const [x, y] = [at.x + at.width / 2, at.y + at.height / 2];
          const where = `${label} at ${await level.innerText()}: ${JSON.stringify({ at, chart })}`;
          expect(x > chart.x && y > chart.y && x < chart.x + chart.width && y < chart.y + chart.height, where).toBe(true);
          await press(x, y);
          await expect(card, where).toContainText(code);
        };
        for (const [key, stops] of [['Zoom in', 5], ['Zoom out', 13]] as const)
          for (let i = 1; i <= stops; i++) {
            await zoom(key, 2);
            const close = key === 'Zoom in' && i === 2,
              end = i === stops || (key === 'Zoom out' && i === 8);
            await visit(close || end ? `2-${label}-${(await level.innerText()).replace(/[^0-9.]/g, '')}` : undefined);
          }
        await page.getByLabel(/^Interactive galaxy map/).press('Home');
      }
      // The order opens one list. Without a collector it still sends, and says so.
      await index.selectOption('junk:' + fields[2]!.id);
      const send = card.getByRole('button', { name: words.send });
      await expect(send).toHaveAttribute('aria-expanded', 'false');
      await send.click();
      const rows = card.locator('.watch-fleet li button');
      await expect(rows.first()).toContainText(words.unfitted);
      expect((await rows.first().boundingBox())!.height).toBeGreaterThanOrEqual(44);
      await rows.first().scrollIntoViewIfNeeded();
      await shot('3-ships');
      expect(errors).toEqual([]);
    });
  });
