/** @spec docs/BACKLOG.md#O4-22 | docs/COMBAT.md §25 | docs/DESIGN_SYSTEM_APP.md §14.107 | docs/MANUAL_PLAN.md §10.91 | docs/DAT.md §14.91 */
/** @verifies docs/BACKLOG.md#O4-22 | docs/COMBAT.md §25 | docs/DESIGN_SYSTEM_APP.md §14.107 | docs/MANUAL_PLAN.md §10.91 | docs/DAT.md §14.91 */
/** The three fields of a world on the live monitor, at the two desktop sizes and on a phone.
 * The account, its colony and the star chart come from the local server. At the
 * speed of this suite a real exchange is over before it can be watched, so the
 * battles are added to the real reply of `/api/combat`, in its own contract
 * (`CombatBoard`). Real fights are played by `proof/battlefields.play.ts`. */
import { devices, expect, test, type BrowserContextOptions, type Page } from '@playwright/test';
import {
  combatStats, unitStats,
  type CombatBoard, type CombatShip, type CombatWatch, type ShipContact, type UnitKey,
} from '@atg/shared';
import { localRun } from '../localRun';
import { monitorIsClear } from './monitorLayout';
import { pickEmailByDna, registerSovereign } from './lib.js';

test.use({
  contextOptions: { reducedMotion: 'reduce' },
  launchOptions: { executablePath: localRun('technical').executablePath, args: ['--enable-unsafe-swiftshader'] },
});
const { defaultBrowserType: _, ...phone } = devices['Pixel 7 landscape'];
/** Each view shows a world of another size to the visitor: the firing area stands lower on a small one. */
const views: Array<[string, boolean, World['size'], BrowserContextOptions]> = [
  ['1440', false, 'l', { viewport: { width: 1440, height: 900 } }],
  ['1152', true, 'm', { viewport: { width: 1152, height: 720 } }],
  ['phone', false, 's', phone],
];

/** The seats follow the identifiers, here in alphabetical order: G1 combined tank, G2 ground tank, G3 turret. */
const guns: UnitKey[] = ['turret_light', 'tank_ground', 'tank_combined'];
type World = { id: string; name: string; x: number; y: number; climate: string; size: 's' | 'm' | 'l'; tiles: number };

/** One raid seen from the ground, one from the air, one duel, all above the same world. */
function fights(world: World, now: number, size: World['size']) {
  const place = { x: world.x, y: world.y, size: 's' as const, protected: false };
  const own = (id: string, name: string, status: string): CombatShip => ({
    ...place, id, name, status, category: 'combat', hp: 44, maxHp: 60, fuel: 20, crew: 1, anchored: false,
    occupied: false, upgrades: {}, accessories: [], bodyId: world.id, containers: 0, used: 0, freight: [],
    installing: null, posture: 'respond', priority: 'focus', retaliate: true, evade: false,
    stats: combatStats({ category: 'combat', size: 's', crew: 1, fuel: 20, upgrades: {}, externalObs: false, anchored: false }),
  });
  const contact = (id: string, name: string, status: string): ShipContact =>
    ({ ...place, id, name, status, category: 'combat', ownerName: 'Visitor', tier: 1 });
  const terrain = { climate: world.climate, size, artificial: false };
  const plan = {
    kind: 'local' as const, staffed: true, buildings: [],
    perimeter: guns.map((key) => ({ id: key, key, level: 1, powered: true })),
  };
  const ground = guns.map((key) => ({ id: key, key, level: 1, hp: unitStats(key, 1).hp, ready: true }));
  const fight = (id: string, over: Partial<CombatWatch>): CombatWatch =>
    ({ id, mode: 'screen', side: 'attack', round: 1, nextAt: now + 3_600_000, ships: [], contacts: [], targets: [], ground: [], ...over });
  return {
    ships: [own('up', 'Skylark', 'hovering'), own('down', 'Anvil', 'docked')],
    contacts: [contact('high', 'Kestrel', 'hovering'), contact('low', 'Mole', 'docked')],
    battles: [
      fight('00000000-0000-4000-8000-000000000001', {
        contacts: ['high', 'low'], ground,
        world: { id: world.id, name: world.name, altitude: 'hover', terrain: { ...terrain, plots: world.tiles, plan } },
      }),
      fight('00000000-0000-4000-8000-000000000002', {
        side: 'defense', ships: ['up', 'down'],
        world: { id: world.id, name: world.name, altitude: 'landing', terrain },
      }),
      fight('00000000-0000-4000-8000-000000000003', {
        mode: 'duel', ships: ['up'], contacts: ['high'], ready: 'up', targets: ['high'],
      }),
    ],
  };
}

async function watch(page: Page, fr: boolean) {
  const t = (en: string, f: string) => (fr ? f : en);
  const channel = page.getByRole('navigation', { name: t('Active battles', 'Combats en cours') }).getByRole('button');
  const optics = page.locator('.fleet-optics');
  const row = (name: string) => page.locator('.fw-hull').filter({ hasText: name });
  const drawn = () => page.locator('.fleet-optics-tags > span').allInnerTexts();
  return { t, channel, optics, row, drawn, badge: optics.locator('.fleet-optics-range') };
}

for (const [name, fr, size, options] of views)
  test('each range has its own field on ' + name, async ({ browser }, info) => {
    test.setTimeout(240_000);
    const context = await browser.newContext({ ...options, baseURL: localRun('technical').baseURL, reducedMotion: 'reduce' });
    const page = await context.newPage();
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    const planetId = await registerSovereign(
      page, pickEmailByDna('e2e-fields-' + name + Date.now().toString(36), () => true, 0), 'Fieldwatch', 'Militarist',
    );
    const world: World = await (await page.request.get('/api/planets/' + planetId)).json();
    await page.route('**/api/combat', async (route) => {
      const reply = await route.fetch();
      const board = (await reply.json()) as CombatBoard;
      const added = fights(world, board.nowMs, size);
      await route.fulfill({ response: reply, json: { ...board, ships: [...board.ships, ...added.ships], contacts: added.contacts, battles: added.battles } });
    });
    if (fr) {
      await page.getByRole('button', { name: 'Bridge settings' }).click();
      await page.getByRole('radio', { name: 'Français', exact: true }).click();
      await page.keyboard.press('Escape');
    }
    const { t, channel, optics, row, drawn, badge } = await watch(page, fr);
    await page.getByRole('button', { name: t('Defense', 'Défense'), exact: true }).click();
    await page.getByRole('button', { name: fr ? /^Combats/ : /^Battles/ }).click();
    const shot = async (label: string) => {
      await page.waitForTimeout(1500);
      await monitorIsClear(page);
      await expect(optics.locator('.fleet-optics-off')).toHaveCount(0);
      await page.screenshot({ path: info.outputPath(label + '-' + name + '.jpeg'), type: 'jpeg', quality: 92 });
    };
    await expect(channel).toHaveCount(3, { timeout: 20_000 });

    // From the ground, in hover: the turret and the tank that can aim up. The other tank waits.
    await channel.nth(0).click();
    await expect(optics).toHaveAttribute('data-theater', 'hover');
    await expect(badge).toHaveText(t('Hover', 'Survol') + '· ' + world.name);
    expect((await drawn()).sort()).toEqual(['B1', 'G1', 'G3']);
    await expect(row(t('Ground tank', 'Char terrestre'))).toContainText(t('Landing zone', 'Zone d’atterrissage'));
    await expect(row('Mole')).toContainText(t('Landing zone', 'Zone d’atterrissage'));
    await expect(row('Kestrel')).not.toContainText(t('Landing zone', 'Zone d’atterrissage'));
    await shot('hover-ground');

    // Choosing the waiting tank opens its own field.
    await row(t('Ground tank', 'Char terrestre')).click();
    await expect(optics).toHaveAttribute('data-theater', 'landing');
    await expect(badge).toContainText(t('Landing zone', 'Zone d’atterrissage'));
    expect((await drawn()).sort()).toEqual(['B2', 'G1', 'G2']);
    await expect(row(t('Light turret', 'Tourelle légère'))).toContainText(t('Hover', 'Survol'));
    await expect(optics.locator('canvas')).toHaveAccessibleName(
      fr ? /^Champ de bataille au sol · Zone d’atterrissage\./ : /^Ground battlefield · Landing zone\./,
    );
    await shot('landing-ground');
    await row(t('Light turret', 'Tourelle légère')).click();
    await expect(optics).toHaveAttribute('data-theater', 'hover');

    // From the ship: the server says landing, so the hull that is down opens the view.
    await channel.nth(1).click();
    await expect(optics).toHaveAttribute('data-theater', 'landing');
    expect((await drawn()).sort()).toEqual(['A2', 'G']);
    await shot('landing-ship');
    await row('Skylark').click();
    await expect(optics).toHaveAttribute('data-theater', 'hover');
    expect((await drawn()).sort()).toEqual(['A1', 'G']);
    await shot('hover-ship');

    // Between ships, the real star chart gives the world below.
    await channel.nth(2).click();
    await expect(optics).toHaveAttribute('data-theater', 'orbit', { timeout: 20_000 });
    await expect(badge).toHaveText(t('Orbit', 'Orbite') + '· ' + world.name);
    await expect(optics.locator('.fleet-optics-plan')).toHaveCount(0);
    expect((await drawn()).sort()).toEqual(['A1', 'B1']);
    await shot('orbit');
    expect(errors).toEqual([]);
    await page.unrouteAll({ behavior: 'ignoreErrors' });
    await context.close();
  });
