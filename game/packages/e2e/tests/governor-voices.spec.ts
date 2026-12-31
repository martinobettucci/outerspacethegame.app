/** @verifies docs/BACKLOG.md#O1-57 | docs/DESIGN_SYSTEM_APP.md §14.241 */
/** @spec docs/BACKLOG.md#O4-20 | docs/DIPLOMACY.md §5 | docs/GAME_BOOK.md §11 | docs/DESIGN_GUIDE.md §4.1 | docs/MANUAL_PLAN.md §6 */
/** @verifies docs/BACKLOG.md#O4-20 | docs/DIPLOMACY.md §5 | docs/GAME_BOOK.md §11 | docs/DESIGN_GUIDE.md §4.1 | CLAUDE.md §§10, 15 */
/** A starter world has one seat, so this run compares zero, one and two
 * voices. `proof/voices.play.ts` plays the same order up to four on a colony. */
import { expect, test } from '@playwright/test';
import { BUILD_HOURS_BY_LEVEL, governancePrivileges, planetTechAvailability, SeededStream, type Archetype } from '@atg/shared';
import { registerSovereign, shot } from './lib.js';

const SCALE = 7200;
interface World {
  name: string; tiles: number;
  buildings: { tileIndex: number | null }[];
  governance: { max: number; personalShipParked: boolean; governors: unknown[] };
}

test('Each industrialist voice shortens the same building order, and only the owner appoints', async ({ page, browser }) => {
  test.setTimeout(180_000);
  const run = Date.now().toString(36);
  const email = Array.from({ length: 800 }, (_, i) => `e2e-voice-${run}-${i}@test.local`).find((address) => {
    const seed = `atg-dev-universe-0001:starter:${address}`;
    return new SeededStream(seed, 'starter-roll').float() >= 0.5 && planetTechAvailability(seed).available.has('depot');
  })!;
  const home = await registerSovereign(page, email, 'Ringwright', 'Industrialist');
  const world = async () => (await (await page.request.get(`/api/planets/${home}`)).json()) as World;
  const send = async (path: string, data: object = {}) => {
    const reply = await page.request.post(`/api${path}`, { data });
    expect(reply.ok(), `${path} ${await reply.text()}`).toBe(true);
    return reply.json();
  };
  await send('/test/grant', { planetId: home, resource: 'ore', tons: 400 });
  expect((await world()).governance.max).toBe(1);
  const anchor = ((await (await page.request.get('/api/fleet')).json()) as { ships: { id: string; name: string }[] })
    .ships.find((s) => s.name === 'Sovereign anchor')!;

  /** The server stamps the order between the two readings of the clock. */
  const order = async (voices: number) => {
    const { tiles, buildings } = await world();
    const tileIndex = Array.from({ length: tiles }, (_, i) => i).find((i) => !buildings.some((b) => b.tileIndex === i));
    const sent = Date.now();
    const { completesAt } = await send(`/planets/${home}/build`, { building: 'depot', tileIndex }) as { completesAt: string };
    const answered = Date.now();
    const seats: Archetype[] = Array.from({ length: voices }, () => 'industrialist');
    const rule = BUILD_HOURS_BY_LEVEL[0] * governancePrivileges(seats).industrialDuration * 3_600_000 / SCALE;
    const due = Date.parse(completesAt);
    expect(due - sent).toBeGreaterThanOrEqual(rule - 2);
    expect(due - answered).toBeLessThanOrEqual(rule + 2);
  };

  const rail = page.getByRole('navigation', { name: 'Main' });
  const tally = page.getByTestId('governance-g');
  await rail.getByRole('button', { name: new RegExp((await world()).name) }).click();
  await send(`/ships/${anchor.id}/undock`);
  await expect(tally).toContainText('0/1', { timeout: 30_000 });
  await order(0);

  // Another Sovereign cannot fill the seat, whatever the interface shows.
  const { npcId } = await send('/test/grant-npc', { role: 'engineer', rarity: 'rare' }) as { npcId: string };
  const stranger = await browser.newContext({ baseURL: new URL(page.url()).origin });
  const visitor = await stranger.newPage();
  await registerSovereign(visitor, `e2e-voice-${run}-visitor@test.local`, 'Passer-by');
  const refused = await visitor.request.post(`/api/planets/${home}/governors`, { data: { npcId } });
  expect([403, 404]).toContain(refused.status());
  expect((await world()).governance.governors).toHaveLength(0);
  await stranger.close();

  await send(`/planets/${home}/governors`, { npcId });
  await expect(tally).toContainText('1/1', { timeout: 30_000 });
  await order(1);
  await send(`/ships/${anchor.id}/land`);
  await expect.poll(async () => (await world()).governance.personalShipParked).toBe(true);
  await order(2);
  await expect(page.getByRole('region', { name: 'Governance', exact: true })).toContainText('Personal ship on the ground', { timeout: 30_000 });
  await shot(page, 'governor-voices');
});
