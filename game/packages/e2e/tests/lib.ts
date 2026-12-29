/** @verifies docs/BACKLOG.md#O1-110 | docs/DESIGN_SYSTEM_APP.md §14.196 */
/** @verifies docs/BACKLOG.md#O1-52 | docs/BACKLOG.md#O1-62 | docs/DESIGN_SYSTEM_APP.md §14.109 | docs/DAT.md §14.93 */
/** @spec docs/BACKLOG.md#O2-38 | docs/DESIGN_GUIDE.md §4.2/§8.8 | CLAUDE.md §15 */
/** @spec docs/BACKLOG.md#O1-60 | docs/DESIGN_SYSTEM_APP.md §14.94 */
/** @verifies docs/BACKLOG.md#O1-60 | docs/DESIGN_SYSTEM_APP.md §14.94 */
/** @verifies docs/BACKLOG.md#O2-37 | docs/GAME_BOOK.md §9 | docs/FLIGHT.md §5 */
/** @spec docs/BACKLOG.md#O2-37 | docs/GAME_BOOK.md §9 | docs/FLIGHT.md §5 */
/** @verifies docs/BACKLOG.md#O6-37 | docs/OVERHAUL.md §O6.37 | docs/DESIGN_SYSTEM_APP.md §§5, 14.24 */
/** @spec docs/BACKLOG.md#O6-37 | docs/OVERHAUL.md §O6.37 | docs/DESIGN_SYSTEM_APP.md §§5, 14.24 */
/** @verifies docs/BACKLOG.md#O6 | docs/OVERHAUL.md §O6.1/§O6.13 | docs/DAT.md §14.7 | CLAUDE.md §15/§16 */
/** @verifies docs/BACKLOG.md#O6 | docs/OVERHAUL.md §O6.1–3 | docs/DAT.md §14 | docs/GAME_BOOK.md §15 | docs/DESIGN_GUIDE.md §1/§19 */
/** @spec All declarations and algorithms in this file implement: CLAUDE.md §15/§16; docs/DAT.md §6. */
/**
 * Aides E2E partagées (§15) : choix d'e-mail par ADN de compte (seed pur
 * universe:starter:email — précomputable, zéro roll perdu), inscription,
 * géométrie EXACTE du plateau isométrique (mêmes formules que PlanetView)
 * et poses vérifiées par l'ÉTAT de l'API — jamais par une notice.
 */
import { expect, type Locator, type Page } from '@playwright/test';
import { confirmSpend, confirmUnlock } from '../proof/confirmUnlock';
import { BUILDINGS, GEAR, PEOPLES, planetTechAvailability, SeededStream, TECH_NODES, term, type People } from '@atg/shared';
import { createHmac } from 'node:crypto';
import { mkdirSync } from 'node:fs';
import { loadConfig } from '../../server/src/config.js';
import { openBlock, panelTitle } from './panelBlocks';

export const CAPTURES = new URL('../captures/', import.meta.url).pathname;
mkdirSync(CAPTURES, { recursive: true });

export const E2E_PASSWORD = 'motdepasse-e2e-solide';

export interface FleetContact {
  dockedBodyId?: string | null;
  id: string;
  name: string;
  hullCategory: string;
  status: string;
}

/**
 * Étiquette d'un corps sur la carte galaxie. Depuis la refonte UI (bouton
 * « Inspect X » + index de contacts contenant les mêmes noms), le texte nu
 * est ambigu (strict mode) : ce bouton est LE localisateur stable, et sa
 * bounding box reste l'ancrage écran du corps (centre ≈ top − 26 px).
 */
export function galaxyLabel(page: Page, bodyName: string) {
  return page.getByRole('button', { name: `Inspect ${bodyName}` });
}

/**
 * Sélectionne une coque par le vrai index de contacts de la carte. Les
 * marqueurs Three.js sont volontairement déployés en éventail : leur pixel
 * dépend de l'ordre de flotte et ne constitue donc pas un contrat E2E.
 */
export async function selectFleetShip(
  page: Page,
  predicate: (ship: FleetContact) => boolean,
): Promise<FleetContact> {
  let ship: FleetContact | undefined;
  await expect
    .poll(async () => {
      const fleet = (await page.request
        .get('/api/fleet')
        .then((response) => response.json())) as { ships: FleetContact[] };
      ship = fleet.ships.find(predicate);
      return ship?.id ?? null;
    })
    .not.toBeNull();

  const contactIndex = page.getByLabel('Galaxy contact index');
  await expect(async () => {
    await contactIndex.selectOption(`ship:${ship!.id}`);
    await expect(
      page.getByRole('complementary', { name: ship!.name }),
    ).toBeVisible({ timeout: 1_500 });
  }).toPass({ timeout: 20_000 });
  return ship!;
}

export const shot = (page: Page, name: string) =>
  page.screenshot({ path: `${CAPTURES}/${name}.jpeg`, type: 'jpeg', quality: 90 });

/** Vise la tranche AO de 64 px avant l'action interne de la carte. */
export async function revealCard(card: Locator): Promise<void> {
  // Une carte dépliée passe volontairement au-dessus des suivantes. Comme
  // un vrai pointeur, sortir d'abord du deck fait retomber la carte précédente
  // avant d'entrer par la tranche visible de la cible.
  await card.page().mouse.move(2, 2);
  await card.hover({ position: { x: 16, y: 120 } });
  await expect(card).toHaveCSS('z-index', '6');
}

/**
 * Opens a card for good by clicking its visible edge. A hovered card loses
 * its place when the dock scrolls under a still pointer. An open one keeps it.
 */
export async function openCard(card: Locator): Promise<void> {
  await revealCard(card);
  // A second locator action tries to centre the whole 291 px face again,
  // even when the pointer is already over a useful part of its spine.
  // Lift the pointer from the action strip to the art and press only
  // while that point still belongs to this card.
  const mouse = card.page().mouse;
  const box = await card.boundingBox();
  if (!box) throw new Error('Construction card left the rack');
  const x = box.x + 19, y = box.y + 52;
  await mouse.move(x, y);
  const onFace = await card.evaluate((face, point) => {
    const target = document.elementFromPoint(point.x, point.y);
    return target?.closest('article') === face && !target.closest('button');
  }, { x, y });
  expect(onFace, 'The exposed edge must still belong to the requested plan').toBe(true);
  await mouse.down();
  await mouse.up();
  await expect(card).toHaveAttribute('data-spread', 'true', { timeout: 1500 });
}

/**
 * n-ième e-mail `<prefix>-<i>@test.local` dont l'ADN tech du starter
 * satisfait le prédicat (le seed du starter est une fonction PURE de
 * l'e-mail — l'ADN se lit AVANT d'inscrire).
 */
export function pickEmailByDna(
  prefix: string,
  predicate: (av: ReturnType<typeof planetTechAvailability>) => boolean,
  nth: number,
): string {
  let seen = 0;
  for (let i = 0; i < 800; i++) {
    const email = `${prefix}-${i}@test.local`;
    if (predicate(planetTechAvailability(`atg-dev-universe-0001:starter:${email}`))) {
      if (seen === nth) return email;
      seen++;
    }
  }
  throw new Error(`aucun e-mail candidat pour ${prefix}`);
}

/** First address whose starter pilot belongs to the wanted people. The draw is
 * a pure function of the address (gen/spawn.ts), so no account is wasted.
 * @spec docs/BACKLOG.md#O2-38 | docs/DESIGN_GUIDE.md §4.2 */
export function pickEmailByPilot(prefix: string, people: People): string {
  for (let i = 0; i < 800; i++) {
    const email = `${prefix}-${i}@test.local`;
    const draw = new SeededStream('atg-dev-universe-0001', `starter-pilot:${email}`);
    if (PEOPLES[draw.weighted([0.6, 0.3, 0.1])] === people) return email;
  }
  throw new Error(`no ${people} pilot for ${prefix}`);
}

/**
 * Premier e-mail dont le roll de taille du starter satisfait la cible.
 * Le serveur utilise exactement ce seed et ce stream (gen/rolls.ts) : le
 * préchoix est donc déterministe et n'inscrit aucun compte jetable.
 */
export function pickEmailByStarterSize(
  prefix: string,
  target: 's' | 'm',
): string {
  for (let i = 0; i < 800; i++) {
    const email = `${prefix}-${i}@test.local`;
    const seed = `atg-dev-universe-0001:starter:${email}`;
    const size = new SeededStream(seed, 'starter-roll').float() < 0.5 ? 's' : 'm';
    if (size === target) return email;
  }
  throw new Error(`aucun starter ${target} pour ${prefix}`);
}

/** First address born with this many worlds. The draw hashes the address with
 * the development pepper (server/src/gen/rolls.ts, pocket luck): a few captains
 * receive two or three worlds (GAME_BOOK §19).
 * @spec docs/BACKLOG.md#O6-72 | docs/DESIGN_GUIDE.md §2.2b */
export function pickEmailByWorlds(prefix: string, worlds: 1 | 2): string {
  const pepper = loadConfig().LUCK_PEPPER;
  for (let i = 0; i < 5000; i++) {
    const email = `${prefix}-${i}@test.local`;
    const u = new SeededStream(createHmac('sha256', pepper).update(email).digest('hex'), 'pocket-luck').float();
    if ((u < 0.001 ? 3 : u < 0.011 ? 2 : 1) === worlds) return email;
  }
  throw new Error(`no address with ${worlds} worlds for ${prefix}`);
}

/** Inscription d'un Souverain neuf ; retourne l'id du monde starter. */
export async function registerSovereign(
  page: Page,
  email: string,
  displayName: string,
  politics: string = 'Industrialist',
): Promise<string> {
  await page.goto('/');
  await page
    .getByRole('button', { name: 'No account? Awaken a new Sovereign' })
    .click();
  await page.getByLabel('E-mail').fill(email);
  await page.getByLabel('Password', { exact: true }).fill(E2E_PASSWORD);
  await page.getByLabel('Sovereign name').fill(displayName);
  await page.getByLabel(politics).check();
  await page.getByRole('button', { name: 'Awaken' }).click();
  await expect(page.getByRole('navigation', { name: 'Main' })).toBeVisible({
    timeout: 10_000,
  });
  const me = (await page.request.get('/api/me').then((r) => r.json())) as {
    planets: { id: string }[];
  };
  return me.planets[0]!.id;
}

export interface BoardHelpers {
  tilePx: (index: number) => readonly [number, number];
  hand: ReturnType<Page['getByRole']>;
  panel: ReturnType<Page['getByRole']>;
  unlockCard: (key: string) => Promise<void>;
  activateTile: (tile:readonly [number,number])=>Promise<void>;
  placeCard: (key: string, tile: readonly [number, number], count?: number) => Promise<void>;
  openPanel: (tile: readonly [number, number], text: RegExp) => Promise<void>;
  hasBuilding: (key: string, count?: number) => Promise<boolean>;
}

/**
 * Aides du plateau : à appeler UNE fois la vue planète affichée
 * (planet-canvas visible). La géométrie reproduit exactement PlanetView —
 * le nombre de tuiles varie par starter, on ne devine jamais les pixels.
 */
export async function boardHelpers(
  page: Page,
  planetId: string,
): Promise<BoardHelpers> {
  await expect(page.getByTestId('planet-canvas')).toBeVisible();
  const box = (await page.getByTestId('planet-canvas').boundingBox())!;
  const detail0 = (await page.request
    .get(`/api/planets/${planetId}`)
    .then((r) => r.json())) as { tiles: number };

  const tilePx = (index: number): readonly [number, number] => {
    const TILE_W = 148;
    const TILE_H = 74;
    const cols = Math.ceil(Math.sqrt(detail0.tiles));
    const rows = Math.ceil(detail0.tiles / cols);
    const isoX = (c: number, r: number) => ((c - r) * TILE_W) / 2;
    const isoY = (c: number, r: number) => ((c + r) * TILE_H) / 2;
    const centerX = isoX(cols - 1, 0) / 2 + isoX(0, rows - 1) / 2;
    const centerY = isoY(cols - 1, rows - 1) / 2;
    const col = index % cols;
    const row = Math.floor(index / cols);
    return [
      box.x + box.width / 2 - centerX + isoX(col, row),
      box.y + box.height / 2 - centerY - 20 + isoY(col, row),
    ] as const;
  };

  const hand = page.getByRole('region', { name: 'Construction cards' });
  const panel = page.getByRole('region', { name: 'Building settings' });

  const unlockCard = async (key: string) => {
    // Le titre de carte affiche les underscores en espaces : la CLÉ API
    // reste l'argument, le filtre matche le libellé rendu.
    const card = hand
      .getByRole('article')
      .filter({ hasText: new RegExp(`^${term('en', key)}`) })
      .first();
    await expect(async () => {
      // AO final : une carte non finale n'expose que sa tranche de 64 px.
      // La viser d'abord reproduit le vrai geste pointeur et la met au-dessus
      // du paquet avant de cliquer son action complète.
      await revealCard(card);
      const btn = card.getByRole('button', { name: 'Unlock' });
      if (await btn.isVisible().catch(() => false)) {
        await btn.click().catch(() => undefined);
        await confirmUnlock(page);
      }
      await expect(card.getByRole('button', { name: 'Place' })).toBeVisible({
        timeout: 3_000,
      });
    }).toPass({ timeout: 30_000 });
  };

  const hasBuilding = async (key: string, count = 1) => {
    const d = (await page.request
      .get(`/api/planets/${planetId}`)
      .then((r) => r.json())) as { buildings: { key: string }[] };
    return d.buildings.filter((b) => b.key === key).length >= count;
  };

  // A building on the near tile may occlude the ground behind it.
  // Navigate the same surface targets as a keyboard player. Tests of
  // picking and camera geometry still click their own ground coordinates.
  const activateTile=async(tile:readonly [number,number])=>{
    const i=Array.from({length:detail0.tiles},(_,index)=>tilePx(index))
      .findIndex(([x,y])=>x===tile[0]&&y===tile[1])
    if(i<0)throw Error('Tile does not belong to this board')
    const point=page.getByRole('button',{name:new RegExp('^Tile '+(i+1)+' — ')})
    await expect(point).toBeAttached({timeout:4000})
    for(let n=0;n<124;n++){
      if(await point.and(page.locator(':focus')).count()){
        await page.keyboard.press('Enter')
        return
      }
      await page.keyboard.press('Tab')
    }
    throw Error('Cannot reach map tile '+(i+1)+' by keyboard')
  }

  // Pose vérifiée par l'ÉTAT (API), jamais par la notice : le texte
  // « Construction started. » persiste d'une pose à l'autre et un clic
  // tombé pendant la reconstruction du plateau passerait inaperçu.
  // `count` is how many of this kind the world holds once the card is placed.
  // It keeps a retry from building twice, and lets a second one be ordered.
  const placeCard = async (key: string, tile: readonly [number, number], count = 1) => {
    await expect(async () => {
      if (!(await hasBuilding(key, count))) {
        const card = hand
          .getByRole('article')
          .filter({ hasText: new RegExp(`^${term('en', key)}`) })
          .first();
        await openCard(card);
        const btn = card.getByRole('button', { name: 'Place' });
        if ((await btn.getAttribute('aria-pressed')) !== 'true') {
          await btn.click().catch(() => undefined);
        }
        await activateTile(tile);
        await confirmSpend(page);
        await page.waitForTimeout(400);
      }
      expect(await hasBuilding(key, count)).toBe(true);
    }).toPass({ timeout: 40_000 });
  };

  const openPanel = async (tile: readonly [number, number], text: RegExp) => {
    await expect(async () => {
      await activateTile(tile);
      await expect.poll(() => panelTitle(panel), { timeout: 4_000 }).toMatch(text);
    }).toPass({ timeout: 40_000 });
  };

  return { tilePx, hand, panel, unlockCard, placeCard, openPanel, hasBuilding, activateTile };
}

/** A stored hull only comes out into a free berth. Open a small port with
 * the ordinary orders when this world has none. It takes the last free tile,
 * so the sites a journey has chosen stay where they are. */
export async function ensurePort(page: Page, planetId: string) {
  const root = '/api/planets/' + planetId;
  const world = async () => (await page.request.get(root).then((r) => r.json())) as {
    climate: string; tiles: number; buildings: { key: string; status: string; tileIndex: number | null }[];
  };
  const before = await world();
  const port = () => world().then((w) => w.buildings.find((b) => b.key === 'spaceport')?.status);
  if (!before.buildings.some((b) => b.key === 'spaceport')) {
    const bills = [TECH_NODES.spaceport.unlockCost, BUILDINGS.spaceport.placementCost];
    for (const [good, tons] of bills.flatMap((bill) => Object.entries(bill))) {
      const resource = good === 'crystal_any' ? 'crystal_' + before.climate : good;
      const paid = await page.request.post('/api/test/grant', { data: { planetId, resource, tons } });
      if (!paid.ok()) throw new Error(`port ${resource}: ${await paid.text()}`);
    }
    const unlocked = await page.request.post(root + '/unlock', { data: { node: 'spaceport' } });
    if (!unlocked.ok()) expect((await unlocked.json()).error).toBe('already_unlocked');
    const taken = new Set(before.buildings.map((b) => b.tileIndex));
    const tileIndex = Array.from({ length: before.tiles }, (_, i) => before.tiles - 1 - i).find((i) => !taken.has(i));
    const built = await page.request.post(root + '/build', { data: { building: 'spaceport', tileIndex, recipe: null } });
    if (!built.ok()) throw new Error(`port: ${await built.text()}`);
  }
  await expect.poll(port, { timeout: 90_000 }).toBe('active');
}

/**
 * Erratum 2026-07-22 : les rigs sont des ACCESSOIRES du pipeline — pour
 * les parcours AVAL, on grante l'item (§15) puis on l'installe par les
 * VRAIES commandes : entrepôt → install (12 h-jeu ÷ 7200 = 6 s) →
 * redéploiement à quai.
 */
export async function installRigViaPipeline(
  page: Page,
  planetId: string,
  shipId: string,
  itemKey: string,
): Promise<void> {
  const before=await page.request.get('/api/npcs').then(r=>r.json()) as {npcs:{id:string;boundHostId:string|null}[]}
  const occupants=before.npcs.filter(n=>n.boundHostId===shipId)
  const gear=GEAR[itemKey]
  if(!gear)throw Error('Unknown fitting '+itemKey)
  // Installation consumes real material in addition to the item.
  for(const [resource,tons] of Object.entries(gear.installCost)){
    const payment=await page.request.post('/api/test/grant',{data:{planetId,resource,tons}})
    if(!payment.ok())throw Error('Installation stock: '+await payment.text())
  }
  const g = await page.request.post('/api/test/grant-item', {
    data: { planetId, itemKey },
  });
  if (!g.ok()) throw new Error(`grant-item: ${await g.text()}`);
  // A hull is stored, and comes back out, only beside an active spaceport.
  await ensurePort(page, planetId);
  const wh = await page.request.post(`/api/ships/${shipId}/warehouse`);
  if (!wh.ok()) throw new Error(`warehouse: ${await wh.text()}`);
  // W9a : le cargo_s naît avec la MÉTAMORPHOSE d'office sur son unique
  // slot — on ARBITRE (démontage réel) avant de monter le rig.
  const strip = await page.request.post(`/api/ships/${shipId}/uninstall`, {
    data: { itemKey: 'metamorphic_hull' },
  });
  if (strip.ok()) {
    await expect
      .poll(
        async () => {
          const f = (await page.request.get('/api/fleet').then((r) => r.json())) as {
            ships: { id: string; installingItem: string | null }[];
          };
          return f.ships.find((x) => x.id === shipId)?.installingItem ?? null;
        },
        { timeout: 60_000 },
      )
      .toBe(null);
  }
  const inst = await page.request.post(`/api/ships/${shipId}/install`, {
    data: { itemKey },
  });
  if (!inst.ok()) throw new Error(`install: ${await inst.text()}`);
  await expect
    .poll(
      async () => {
        const f = (await page.request.get('/api/fleet').then((r) => r.json())) as {
          ships: { id: string; installingItem: string | null; accessories: string[] }[];
        };
        const s = f.ships.find((x) => x.id === shipId);
        return s?.installingItem === null && s.accessories.includes(itemKey);
      },
      { timeout: 60_000 },
    )
    .toBe(true);
  // Storage releases its crew. Restore the original operators before
  // deployment, leaving an initially empty hull uncrewed.
  for(const npc of occupants){
    const boarded=await page.request.post(`/api/ships/${shipId}/crew`,{data:{npcId:npc.id}})
    if(!boarded.ok())throw Error('Refit crew: '+await boarded.text())
  }
  const ret = await page.request.post(`/api/ships/${shipId}/retrieve`);
  if (!ret.ok()) throw new Error(`retrieve: ${await ret.text()}`);
  await expect
    .poll(
      async () => {
        const f = (await page.request.get('/api/fleet').then((r) => r.json())) as {
          ships: { id: string; status: string }[];
        };
        return f.ships.find((x) => x.id === shipId)?.status;
      },
      { timeout: 60_000 },
    )
    .toBe('docked');
}

/** Instrumented suite only. Supply three available specialist berths.
 * The initial cargo pilot remains on the original ship. */
export async function transportCrew(page:Page,shipId?:string){
  for(const role of ['pilot','engineer','scientist']){
    const hire=await page.request.post('/api/test/grant-npc',{data:{role,rarity:'rare'}})
    expect(hire.ok(),await hire.text()).toBe(true)
    if(shipId){
      const {npcId}=await hire.json()
      const assignment=await page.request.post(`/api/ships/${shipId}/crew`,{data:{npcId}})
      expect(assignment.ok(),await assignment.text()).toBe(true)
    }
  }
}

export async function takeColonizer(page:Page,shipId:string){
  const provisions=await page.request.post(`/api/ships/${shipId}/provision`)
  expect(provisions.ok(),await provisions.text()).toBe(true)
  const cargo=await page.request.post(`/api/ships/${shipId}/item-cargo`,{data:{itemKey:'colonizer',direction:'load'}})
  expect(cargo.ok(),await cargo.text()).toBe(true)
  expect((await cargo.json()).itemCargo).toContain('colonizer')
}

/** Raises the workshop of a tile from L1 to L2 with its own button, paying its real level-up cost. */
export async function raiseWorkshop(page: Page, planetId: string, tileIndex: number): Promise<void> {
  const cost = BUILDINGS.workshop!.levelUpCost[0]!;
  for (const [resource, tons] of Object.entries(cost)) {
    const g = await page.request.post('/api/test/grant', { data: { planetId, resource, tons } });
    expect(g.ok(), await g.text()).toBe(true);
  }
  const board = await boardHelpers(page, planetId);
  await board.openPanel(board.tilePx(tileIndex), /workshop · L1/);
  await openBlock(board.panel, 'change');
  await board.panel.getByRole('button', { name: 'Level up → L2', exact: true }).click();
  await confirmSpend(page);
  await expect.poll(async () => {
    const d = (await page.request.get(`/api/planets/${planetId}`).then((r) => r.json())) as {
      buildings: { key: string; level: number; status: string }[];
    };
    const shop = d.buildings.find((b) => b.key === 'workshop');
    return shop?.level === 2 && shop.status === 'active';
  }, { timeout: 120_000 }).toBe(true);
}
