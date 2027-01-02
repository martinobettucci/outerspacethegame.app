/** @verifies docs/BACKLOG.md#O6-36 | docs/BACKLOG.md#O2-24 | docs/DAT.md §§14.16/14.51 | docs/GAME_BOOK.md §§6/22/27 | docs/DESIGN_GUIDE.md §9.3 | docs/FLIGHT.md §16 */
/** @verifies docs/BACKLOG.md#O2-24 | docs/GAME_BOOK.md §6/22/27 | docs/DESIGN_GUIDE.md §9.3 | docs/FLIGHT.md §16 | docs/DAT.md §14.16/14.17 | docs/MANUAL_PLAN.md §5 */
import { expect, test } from '@playwright/test';
import { HARVEST_D_SAFE_PC, STARGATE_EXIT_SCATTER_MAX_PC } from '@atg/shared';
import { prepareGateSun } from '../../server/src/db/gateProof.js';
import { createPool } from '../../server/src/db/pool.js';
import { rollName, rollPlanet } from '../../server/src/gen/rolls.js';
import {
  installRigViaPipeline,
  pickEmailByDna,
  registerSovereign,
  selectFleetShip,
  takeColonizer,
  transportCrew,
} from './lib.js';
import { openTab } from '../proof/shipTabs.js';

// Exercise the supported desktop floor as well as the two played sizes.
const viewport = { width: 1280, height: 800 };
test.use({ viewport, video: { mode: 'on', size: viewport } });

type Point = { x: number; y: number };
type Body = Point & {
  id: string;
  bodyType: string;
  name: string;
  climate: string | null;
  ownerId: string | null;
  owned: boolean;
  annihilated: boolean;
  flaring: boolean;
};
type Gate = {
  id: string;
  status: string;
  admitted: boolean;
  lostBodyId: string | null;
};
type Ship = Point & {
  id: string;
  name: string;
  status: string;
  dockedBodyId: string | null;
  hoverBodyId: string | null;
};
const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);

// Preselect ordinary tech and a temperate colony, just as in stargates.spec.
// Use a new pocket on every run, even in a previously seeded development DB.
function candidate() {
  const run = Date.now().toString(36);
  for (let i = 0; i < 32; i++) {
    const email = pickEmailByDna(
      `e2e-gatelost-${run}-${i}`,
      ({ available }) =>
        (['spaceport', 'workshop', 'shipyard', 'colony_program', 'stargate_yard'] as const).every((node) =>
          available.has(node),
        ),
      0,
    );
    const seed = [0, 1]
      .map((n) => `atg-dev-universe-0001:wild:${email}:${n}`)
      .find((key) => rollPlanet(key).climate === 'temperate');
    if (seed) return { email, target: rollName(seed, 'planet') };
  }
  throw Error('No temperate neighbour for the gate yard.');
}

test('A real nova leaves a working one-way gate to open space', async ({ page }, info) => {
  test.skip(
    !/^\/atg_dev_e2e_[a-z0-9_]+$/.test(new URL(process.env.DATABASE_URL ?? 'about:blank').pathname),
    'The nova fixture needs its own local atg_dev_e2e_* database.',
  );
  test.setTimeout(420_000);
  const api = page.request;
  const post = async (path: string, data?: object) => {
    const result = await api.post('/api' + path, { data });
    if (!result.ok()) throw Error(path + ' ' + result.status() + ' ' + (await result.text()));
    return result;
  };
  const get = async <T>(path: string): Promise<T> => {
    const result = await api.get('/api' + path);
    expect(result.ok(), path).toBe(true);
    return result.json();
  };
  const galaxy = () => get<{ bodies: Body[]; stargates: Gate[]; starfall: string[] }>('/galaxy');
  const fleet = async () => (await get<{ ships: Ship[] }>('/fleet')).ships;
  const ship = async (name: string) => (await fleet()).find((v) => v.name === name);
  const shot = (name: string) =>
    page.screenshot({ path: info.outputPath(name + '.jpeg'), type: 'jpeg', quality: 95, timeout: 60_000 });

  const { email, target } = candidate();
  await registerSovereign(page, email, 'Gatewatch');
  // A lucky account may have several starters. Use the actual birth berth.
  const collector = (await ship('First hauler'))!;
  const planetId = collector.dockedBodyId!;
  const { bodies } = await galaxy();
  const home = bodies.find((b) => b.id === planetId)!;
  const far = bodies.find((b) => b.name === target && b.bodyType === 'planet' && !b.ownerId)!;
  expect(far).toMatchObject({ climate: 'temperate', annihilated: false });
  const star = bodies.find((b) => b.bodyType === 'star' && Math.abs(distance(b, home) - 40) < 1e-6)!;
  // Wild worlds are generated outside their own blast. Change only the
  // newborn sun in this pocket, before the first construction or flight.
  const pool = createPool();
  try {
    await prepareGateSun(pool, email, far.id);
  } finally {
    await pool.end();
  }
  const sun = (await galaxy()).bodies.find((b) => b.id === star.id)!;
  expect(sun.flaring).toBe(false);
  expect(distance(home, sun)).toBeCloseTo(40, 6);
  expect(distance(far, sun)).toBeLessThan(40);
  const world = '/planets/' + planetId;
  for (const [resource, tons] of Object.entries({
    ore: 2000,
    silicon: 400,
    steel_l: 800,
    steel_h: 2400,
    fuel_cells: 1800,
    crystal_temperate: 600,
    food_1: 200,
    water: 200,
    oxygen: 40,
  }))
    await post('/test/grant', { planetId, resource, tons });

  const sites = ['workshop', 'spaceport', 'shipyard', 'stargate_yard'];
  for (const node of [...sites, 'colony_program']) await post(world + '/unlock', { node });
  for (const [tileIndex, building] of sites.entries())
    await post(world + '/build', { building, tileIndex, recipe: null });
  await expect
    .poll(
      async () => {
        const { buildings } = await get<{ buildings: { key: string; status: string }[] }>(world);
        return sites.every((key) => buildings.some((b) => b.key === key && b.status === 'active'));
      },
      { timeout: 90_000 },
    )
    .toBe(true);

  // The civilian ship really lands its crew and founders. Its replacement
  // and the collector are separate hulls, with separate crews and fuel.
  await post(world + '/ships', { category: 'civil', size: 'm', name: 'Invitation' });
  await expect.poll(async () => (await ship('Invitation'))?.status, { timeout: 90_000 }).toBe('docked');
  const ark = (await ship('Invitation'))!;
  const transport = '/ships/' + ark.id;
  await transportCrew(page, ark.id);
  await post('/test/grant-population', { planetId, total: 1200 });
  await takeColonizer(page, ark.id);
  await post(transport + '/settlers', { children: 60, actives: 180, seniors: 60, direction: 'embark' });
  await post('/test/ship-fuel', { shipId: ark.id, units: 120 });
  await post(transport + '/move', { bodyId: far.id });
  await expect.poll(async () => (await ship('Invitation'))?.status, { timeout: 120_000 }).toBe('hovering');
  await post(transport + '/colonize');

  await installRigViaPipeline(page, planetId, collector.id, 'harvest_rig');
  await post('/test/ship-fuel', { shipId: collector.id, units: 35 });
  await post('/ships/' + collector.id + '/move', { x: sun.x + HARVEST_D_SAFE_PC, y: sun.y });
  await expect
    .poll(async () => (await galaxy()).bodies.find((b) => b.id === far.id)?.owned, { timeout: 120_000 })
    .toBe(true);
  const { gateId } = await (await post('/stargates', { fromBodyId: home.id, toBodyId: far.id })).json();
  await post(world + '/ships', { category: 'cargo', size: 's', name: 'Daybreak' });
  await expect.poll(async () => (await ship('Daybreak'))?.status, { timeout: 90_000 }).toBe('docked');
  const traveller = (await ship('Daybreak'))!;
  const { npcId } = await (await post('/test/grant-npc', { role: 'pilot', rarity: 'rare' })).json();
  await post('/ships/' + traveller.id + '/crew', { npcId });
  await post('/ships/' + traveller.id + '/provision');
  await post('/test/ship-fuel', { shipId: traveller.id, units: 40 });
  await expect.poll(async () => (await ship('First hauler'))?.status, { timeout: 90_000 }).toBe('idle');
  await expect
    .poll(async () => (await galaxy()).stargates.find((g) => g.id === gateId), { timeout: 90_000 })
    .toMatchObject({ status: 'active', lostBodyId: null, admitted: true });

  await post('/test/star-stock', { starId: sun.id, stockU: 3 });
  const before = await galaxy();
  expect(before.bodies.find((b) => b.id === far.id)).toMatchObject({ owned: true, annihilated: false });
  expect(before.bodies.find((b) => b.id === sun.id)?.flaring).toBe(true);
  const intake = await post('/ships/' + collector.id + '/harvest', { starId: sun.id });
  expect((await intake.json()).yieldPerDay).toBeGreaterThan(0);
  await expect.poll(async () => (await galaxy()).starfall, { timeout: 30_000 }).toContain(sun.id);
  const after = await galaxy();
  expect(after.bodies.find((b) => b.id === sun.id)).toBeUndefined();
  expect(after.bodies.find((b) => b.id === far.id)).toMatchObject({
    owned: false,
    ownerId: null,
    annihilated: true,
    x: far.x,
    y: far.y,
  });
  expect(after.bodies.find((b) => b.id === home.id)).toMatchObject({ owned: true, annihilated: false });
  expect(after.stargates.find((g) => g.id === gateId)).toMatchObject({
    status: 'active',
    admitted: true,
    lostBodyId: far.id,
  });
  expect(await ship('First hauler')).toBeUndefined();
  expect(await ship('Daybreak')).toMatchObject({ status: 'docked', dockedBodyId: home.id });

  // A personal craft still needs a living destination.
  const anchor = await selectFleetShip(page, (s) => s.hullCategory === 'personal');
  const craft = page.getByRole('complementary', { name: anchor.name });
  await openTab(craft, 'Berth');
  const restricted = craft.getByRole('button', {
    name: `Traverse gate → Open space near ${far.name} · Personal craft need an allied destination · Far world lost, no gate back`,
    exact: true,
  });
  await expect(restricted).toBeDisabled({ timeout: 18_000 });
  await restricted.hover();
  await expect(restricted).toBeInViewport({ ratio: 1 });
  await shot('01-personal-craft');

  // Cross through the visible control. Observe the response to that click.
  await selectFleetShip(page, (s) => s.id === traveller.id);
  const helm = page.getByRole('complementary', { name: 'Daybreak' });
  await openTab(helm, 'Berth');
  const gates = helm.getByRole('region', { name: 'Available gates' });
  const exit = gates.getByRole('button', {
    name: `Traverse gate → Open space near ${far.name} · No toll · Far world lost, no gate back`,
    exact: true,
  });
  await expect(exit).toBeEnabled({ timeout: 18_000 });
  await gates.hover();
  await exit.hover();
  await expect(gates.getByText('Exit within 15 pc', { exact: true })).toBeInViewport({ ratio: 1 });
  await expect(exit.getByText('Open space near ' + far.name, { exact: true })).toBeInViewport({
    ratio: 1,
  });
  await expect(exit.getByText('Far world lost · no gate back', { exact: true })).toBeInViewport({
    ratio: 1,
  });
  await shot('02-one-way');
  const crossed = page.waitForResponse(
    (response) =>
      response.request().method() === 'POST' &&
      response.url().endsWith('/api/ships/' + traveller.id + '/traverse'),
  );
  await exit.click();
  const reply = await crossed;
  expect(reply.ok()).toBe(true);
  expect(reply.request().postDataJSON()).toEqual({ gateId });
  await expect(page.getByRole('status').and(page.locator(':not(.radar-announcement)'))).toContainText('Gate crossed — scattered off the fixed point.');
  const arrived = (await fleet()).find((s) => s.id === traveller.id)!;
  expect(arrived).toMatchObject({ status: 'idle', dockedBodyId: null, hoverBodyId: null });
  const scatter = distance(arrived, far);
  expect(STARGATE_EXIT_SCATTER_MAX_PC).toBe(15);
  expect(scatter).toBeLessThanOrEqual(STARGATE_EXIT_SCATTER_MAX_PC);
  expect((await reply.json()).scatterPc).toBeCloseTo(scatter, 6);
  await expect(helm.getByText('idle', { exact: true })).toBeVisible();
  await expect(helm.getByText('Deep space', { exact: true })).toBeVisible();
  await expect(helm.getByRole('region', { name: 'Available gates', includeHidden: true })).toHaveCount(0);
  await openTab(helm, 'Flight');
  await shot('03-deep-space');
  console.info(
    JSON.stringify({
      home: home.name,
      colony: far.name,
      solarLoss: sun.name,
      ship: arrived.name,
      homeToSunPc: distance(home, sun),
      colonyToSunPc: distance(far, sun),
      status: arrived.status,
      scatterPc: scatter,
    }),
  );
});
