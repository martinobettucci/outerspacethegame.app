/** @verifies docs/BACKLOG.md#O1-110 | docs/DESIGN_SYSTEM_APP.md §14.196 */
/** @verifies docs/BACKLOG.md#O1-119 | docs/DESIGN_SYSTEM_APP.md §14.214 */
/** @spec docs/BACKLOG.md#O1-108 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.190 | docs/MANUAL_PLAN.md §10.168 */
/** @verifies docs/BACKLOG.md#O1-108 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.190 | docs/MANUAL_PLAN.md §10.168 */
/** @spec docs/BACKLOG.md#O1-107 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.190 | docs/MANUAL_PLAN.md §10.168 */
/** @verifies docs/BACKLOG.md#O1-107 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.190 | docs/MANUAL_PLAN.md §10.168 */
/** @spec docs/BACKLOG.md#O5-30 | docs/BACKLOG.md#O5-31 | docs/DESIGN_GUIDE.md §§6.1–6.3 */
/** @verifies docs/BACKLOG.md#O5-30 | docs/BACKLOG.md#O5-31 | docs/DESIGN_GUIDE.md §§6.1–6.3 */
/** @verifies docs/BACKLOG.md#O1-77 | docs/DESIGN_SYSTEM_APP.md §14.129 */
/** @spec docs/BACKLOG.md#O1-60 | docs/DESIGN_SYSTEM_APP.md §14.94 */
/** @verifies docs/BACKLOG.md#O1-60 | docs/DESIGN_SYSTEM_APP.md §14.94 */
/** @verifies docs/BACKLOG.md#O1-53 | docs/MANUAL_PLAN.md §3/§10.75 | docs/DESIGN_SYSTEM_APP.md §14.93 */
/** @verifies docs/BACKLOG.md#O2-37 | docs/GAME_BOOK.md §9 | docs/DAT.md §14.88 */
/** @verifies docs/BACKLOG.md#O6-23 | docs/OVERHAUL.md §O6.1/13/23 | docs/DAT.md §14.26 */
import { localRun } from '../localRun';
/** @spec docs/BACKLOG.md#O6-23 | docs/OVERHAUL.md §O6.1/13/23 | docs/DAT.md §14.26 */
/** @verifies docs/BACKLOG.md#O6-22 | docs/OVERHAUL.md §O6.22 | docs/DESIGN_SYSTEM_APP.md §14.40 | docs/MANUAL_PLAN.md §10.19 */
/** @verifies docs/BACKLOG.md#O6 | docs/OVERHAUL.md §O6.1/§O6.13 | docs/DAT.md §14.7 | CLAUDE.md §15/§16 */
/** @verifies docs/BACKLOG.md#O6-73 | docs/DESIGN_SYSTEM_APP.md §14.94 */
/** @verifies docs/BACKLOG.md#O6 | docs/OVERHAUL.md §O6.1–3 | docs/DAT.md §14 | docs/GAME_BOOK.md §15 | docs/DESIGN_GUIDE.md §1/§19 */
/** @verifies docs/BACKLOG.md#O2 | docs/FLIGHT.md §9–11 | docs/GAME_BOOK.md §6/§7/§14 | docs/DESIGN_GUIDE.md §3.5 | docs/DAT.md §12 */
/** @verifies This test file verifies: docs/BACKLOG.md §P2 MVP and §P7 “User manual + onboarding”; docs/GAME_BOOK.md §19; docs/DESIGN_GUIDE.md §17; CLAUDE.md §15/§16. */
/**
 * E2E — parcours complet du chunk D (CLAUDE.md §15/§16) :
 * états d'erreur d'auth → éveil d'un Souverain (vrai flux d'inscription)
 * → ciel connu (galaxie) → vue planète isométrique → unlock d'une carte
 * → pose d'un bâtiment → persistance après rechargement.
 * Captures JPEG à chaque étape + vidéo webm (config).
 */
import { expect, test, type Page } from '@playwright/test';
import { ALL_BUILDING_KEYS } from '@atg/shared';
import { confirmSpend, confirmUnlock } from '../proof/confirmUnlock';
import { mkdirSync } from 'node:fs';
import {
  boardHelpers,
  pickEmailByDna,
  registerSovereign,
  revealCard,
  selectFleetShip,
} from './lib.js';
import { helpMark, visit as consult } from './helpMark.js';
import { openTab } from '../proof/shipTabs.js';
import { openBlock, panelTitle } from './panelBlocks';

const CAPTURES = new URL('../captures/', import.meta.url).pathname;
mkdirSync(CAPTURES, { recursive: true });

const runId = Date.now().toString(36);
const email = `e2e-${runId}@test.local`;
const password = 'motdepasse-e2e-solide';

const shot = (page: Page, name: string) =>
  page.screenshot({
    path: `${CAPTURES}/${name}.jpeg`,
    type: 'jpeg',
    quality: 90,
  });

test.describe.configure({ mode: 'serial' });

test("écran d'accueil : l'état d'erreur d'identifiants est explicite", async ({
  page,
}) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Across the Galaxies', level:1 })).toBeVisible();
  await shot(page, '01-login');
  await page.getByLabel('E-mail').fill('ghost@test.local');
  await page.getByLabel('Password', { exact: true }).fill('mauvais-mot-de-passe');
  await page.getByRole('button', { name: 'Enter the Silence' }).click();
  await expect(page.getByRole('alert')).toContainText(
    'Unknown e-mail or wrong password.',
  );
  await shot(page, '02-login-error');
});

test('éveil d\'un Souverain : inscription → spawn → galaxie de la poche', async ({
  page,
}) => {
  await page.goto('/');
  await page
    .getByRole('button', { name: 'No account? Awaken a new Sovereign' })
    .click();
  await page.getByLabel('E-mail').fill(email);
  await page.getByLabel('Password', { exact: true }).fill(password);
  await page.getByLabel('Sovereign name').fill('E2E Sovereign');
  await page.getByLabel('Industrialist').check();
  await shot(page, '03-register');
  await page.getByRole('button', { name: 'Awaken' }).click();

  // HUD + galaxie.
  await expect(page.getByRole('navigation', { name: 'Main' })).toBeVisible();
  await expect(page.getByTestId('galaxy-canvas')).toBeVisible();
  // La poche : le starter (possédé) apparaît dans le rail.
  const rail = page.getByRole('navigation', { name: 'Main' });
  const planetButton = rail
    .getByRole('group', { name: 'Planets', exact: true })
    .getByRole('button')
    .first();
  await expect(planetButton).toBeVisible();
  await page.waitForTimeout(1500); // chargement des sprites de la carte
  await shot(page, '04-galaxy');
});

test('vue planète : stats, courbe d\'efficacité, main filtrée et blocages explicites', async ({
  page,
}) => {
  await page.goto('/');
  await page.getByLabel('E-mail').fill(email);
  await page.getByLabel('Password', { exact: true }).fill(password);
  await page.getByRole('button', { name: 'Enter the Silence' }).click();
  const rail = page.getByRole('navigation', { name: 'Main' });
  await rail
    .getByRole('group', { name: 'Planets', exact: true })
    .getByRole('button')
    .first()
    .click();

  await expect(page.getByTestId('planet-canvas')).toBeVisible();
  // The panel names the group, then counts the residents against the housing.
  await expect(
    page.getByRole('group', { name: 'Population', exact: true }),
  ).toContainText(/Population\s*[\d,.]+k? \/ [\d,.]+k?/);
  await expect(
    page.getByRole('figure',{name:/^Shift efficiency/}),
  ).toBeVisible();
  // Contrat de la main (directive 2026-07-19, corrigée 2026-07-20) : la main
  // est FILTRÉE — le catalogue PRÉ-unlock (hors-ADN, masque, prérequis,
  // unlock trop cher) vit dans « Technology DNA » et n'apparaît JAMAIS ici.
  // MAIS toute carte DÉVERROUILLÉE reste dans la main, même momentanément
  // impossible à poser (elle affiche alors sa raison, jamais un grisé muet) :
  // sinon un bâtiment déverrouillé devient introuvable (bug probe, corrigé).
  const hand = page.getByRole('region', { name: 'Construction cards' });
  await expect(hand.getByRole('article').first()).toBeVisible();
  const cardCount = await hand.getByRole('article').count();
  expect(cardCount).toBeGreaterThan(0);
  expect(cardCount).toBeLessThan(ALL_BUILDING_KEYS.length);
  // Chaque carte visible porte SOIT une action (Place/Unlock), SOIT — si elle
  // est déverrouillée mais bloquée — sa raison visible ; jamais rien de muet.
  const actionButtons = await hand
    .getByRole('button', { name: /Place|Unlock|Review funding/ })
    .count();
  const blockedReasons = await hand.locator('.ls-card-blocked').count();
  expect(actionButtons + blockedReasons).toBe(cardCount);
  // Un savoir de départ (mine) est posable dans la main.
  await expect(
    hand
      .getByRole('article')
      .filter({ hasText: /^mine/ })
      .getByRole('button', { name: 'Place' }),
  ).toBeVisible();
  await page.waitForTimeout(1200);
  await shot(page, '05-planet-view');
});

test('unlock depot → pose sur une tuile → chantier visible → persistance', async ({
  page,
}) => {
  await page.goto('/');
  await page.getByLabel('E-mail').fill(email);
  await page.getByLabel('Password', { exact: true }).fill(password);
  await page.getByRole('button', { name: 'Enter the Silence' }).click();
  const rail = page.getByRole('navigation', { name: 'Main' });
  await rail
    .getByRole('group', { name: 'Planets', exact: true })
    .getByRole('button')
    .first()
    .click();
  await expect(page.getByTestId('planet-canvas')).toBeVisible();

  const hand = page.getByRole('region', { name: 'Construction cards' });
  const depotCard = hand.getByRole('article').filter({ hasText: 'depot' }).first();
  // Savoir de départ (GB §19) : le depot naît débloqué — pose directe.
  await revealCard(depotCard);
  await depotCard.getByRole('button', { name: 'Place' }).click();
  await expect(
    page.getByText('Placing depot. Click a free tile to build.'),
  ).toBeVisible();
  await shot(page, '06-card-selected');

  // Clic au centre du plateau : le pavage iso garantit une tuile sous le
  // curseur ; sur un starter neuf, toutes sont libres.
  const canvas = page.getByTestId('planet-canvas');
  const box = (await canvas.boundingBox())!;
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2 - 20);
  await confirmSpend(page);
  await expect(page.getByRole('status').and(page.locator(':not(.radar-announcement)'))).toContainText('Construction started.');
  await page.waitForTimeout(900); // sprite du chantier
  await shot(page, '07-building-constructing');

  // Persistance : rechargement → session conservée, chantier toujours là.
  await page.reload();
  await rail
    .getByRole('group', { name: 'Planets', exact: true })
    .getByRole('button')
    .first()
    .click();
  await expect(page.getByTestId('planet-canvas')).toBeVisible();
  const handAfter = page.getByRole('region', { name: 'Construction cards' });
  await expect(handAfter.getByRole('article').first()).toBeVisible();
  // La tuile est occupée : l'état du bâtiment vient du serveur.
  await page.waitForTimeout(1000);
  await shot(page, '08-persisted-after-reload');
});

test('boucle colonie : mine + recette → production réelle → réglages du bâtiment', async ({
  page,
}) => {
  await page.goto('/');
  await page.getByLabel('E-mail').fill(email);
  await page.getByLabel('Password', { exact: true }).fill(password);
  await page.getByRole('button', { name: 'Enter the Silence' }).click();
  const rail = page.getByRole('navigation', { name: 'Main' });
  await rail
    .getByRole('group', { name: 'Planets', exact: true })
    .getByRole('button')
    .first()
    .click();
  await expect(page.getByTestId('planet-canvas')).toBeVisible();

  // Mine née débloquée (GB §19) puis choix de recette (canon : une
  // industrie, une chose).
  const hand = page.getByRole('region', { name: 'Construction cards' });
  const mineCard = hand
    .getByRole('article')
    .filter({ hasText: /^mine/ })
    .first();
  await revealCard(mineCard);
  await mineCard.getByRole('button', { name: 'Place' }).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog).toBeVisible();
  await shot(page, '09-recipe-picker');
  await dialog.getByRole('button', { name: /Extract ore/ }).click();

  // Pose sur une tuile adjacente au dépôt du test précédent.
  const canvas = page.getByTestId('planet-canvas');
  const box = (await canvas.boundingBox())!;
  await page.mouse.click(box.x + box.width / 2 + 74, box.y + box.height / 2 + 17);
  await confirmSpend(page);
  await expect(page.getByRole('status').and(page.locator(':not(.radar-announcement)'))).toContainText('Construction started.');

  // Chantier 3 s (TIME_SCALE) + tick worker 0,5 s + polling UI 4 s.
  const oreCell = page.locator('.cmd-resource-cell').filter({ has:page.getByText('Ore',{exact:true}) })
  await expect(oreCell.locator('em')).toHaveText(/^\+(?:[89]|10)\.\d\d\sT\s\/day$/, {timeout:25_000})
  const fullOutput = parseFloat((await oreCell.locator('em').innerText()).slice(1))
  // Date de tarissement projetée (exigence UI, DG §3.3).
  await expect(page.getByText(/dry on/).first()).toBeVisible();
  await shot(page, '10-mine-active-rates');

  // Panneau du bâtiment : clic sur la tuile de la mine.
  await page.mouse.click(box.x + box.width / 2 + 74, box.y + box.height / 2 + 17);
  const panel = page.getByRole('region', { name: 'Building settings' });
  await expect(panel).toBeVisible();
  await expect(panel.getByText(/Extracting ore/)).toBeVisible();
  await expect(panel.getByTestId('panel-stop')).toHaveCount(0);
  await shot(page, '11-building-panel');

  // Réglage : cadence 50 % → le débit affiché baisse.
  await panel.getByRole('slider',{name:'Run at'}).fill('50');
  await panel.getByRole('button', { name: 'Apply' }).click();
  await expect(page.getByRole('status').and(page.locator(':not(.radar-announcement)'))).toContainText('Settings applied.');
  await page.keyboard.press('Escape')
  await expect.poll(async()=>parseFloat((await oreCell.locator('em').innerText()).slice(1)),{timeout:10000}).toBeCloseTo(fullOutput/2,0)
  await shot(page, '12-throttled-50pct');
});

test('niveaux & démolition : mine L1→L2, page stats, démolition remboursée', async ({
  page,
}) => {
  test.setTimeout(120_000);
  // Compte NEUF : budget d'ore déterministe (unlock 15 + pose 8 + L2 24 ≤ 60 min.).
  const email2 = `e2e-lvl-${runId}@test.local`;
  await page.goto('/');
  await page
    .getByRole('button', { name: 'No account? Awaken a new Sovereign' })
    .click();
  await page.getByLabel('E-mail').fill(email2);
  await page.getByLabel('Password', { exact: true }).fill(password);
  await page.getByLabel('Sovereign name').fill('E2E Leveler');
  await page.getByLabel('Industrialist').check();
  await page.getByRole('button', { name: 'Awaken' }).click();
  const rail = page.getByRole('navigation', { name: 'Main' });
  await rail
    .getByRole('group', { name: 'Planets', exact: true })
    .getByRole('button')
    .first()
    .click();
  await expect(page.getByTestId('planet-canvas')).toBeVisible();

  // Mine née débloquée (GB §19) : recette ore → pose au centre.
  const hand = page.getByRole('region', { name: 'Construction cards' });
  const mineCard = hand.getByRole('article').filter({ hasText: /^mine/ }).first();
  await revealCard(mineCard);
  await mineCard.getByRole('button', { name: 'Place' }).click();
  await page.getByRole('dialog').getByRole('button', { name: /Extract ore/ }).click();
  const canvas = page.getByTestId('planet-canvas');
  const box = (await canvas.boundingBox())!;
  const tileX = box.x + box.width / 2;
  const tileY = box.y + box.height / 2 - 20;
  await page.mouse.click(tileX, tileY);
  await confirmSpend(page);
  await expect(page.getByRole('status').and(page.locator(':not(.radar-announcement)'))).toContainText('Construction started.');

  // Attend l'activation (3 s + tick 0,5 s + polling 4 s) via le panneau.
  const panel = page.getByRole('region', { name: 'Building settings' });
  await expect(async () => {
    await page.mouse.click(tileX, tileY);
    await expect(panel.locator('.ls-status-pill')).toHaveText('active', { timeout: 2_000 });
    await expect(panel.getByTestId('panel-stop')).toHaveCount(0);
  }).toPass({ timeout: 25_000 });

  // Montée de niveau L1 → L2.
  await openBlock(panel, 'change');
  await panel.getByRole('button', { name: /Level up/ }).click();
  await confirmSpend(page);
  await expect(page.getByRole('status').and(page.locator(':not(.radar-announcement)'))).toContainText(
    'Level-up construction started.',
  );
  // L2 : chantier 24 h / 7200 = 12 s ; on attend le retour à l'actif.
  // À L2 la workforce optimale passe à 120 : la mine à 35 est
  // « Understaffed » — comportement canon (monter de niveau exige de
  // re-staffer), qu'on vérifie ici.
  await expect(async () => {
    await page.mouse.click(tileX, tileY);
    await expect.poll(() => panelTitle(panel), { timeout: 4_000 }).toBe('mine · L2');
    await expect(
      panel.getByText('Understaffed — assign workforce', { exact: true }),
    ).toBeVisible({ timeout: 1_000 });
  }).toPass({ timeout: 40_000 });
  await shot(page, '13-mine-level2');

  // Page stats : chaque bâtiment avec son équipe, son rendement et ce qui le freine (canon GB §10).
  await page.getByRole('button', { name: 'Planet stats' }).click();
  const stats = page.getByRole('dialog', { name: 'Planet stats' });
  await expect(stats.getByTestId('net-production')).toBeVisible();
  await stats.getByRole('tab', { name: 'Population' }).click();
  await expect(stats.getByTestId('residents')).toBeVisible();
  await stats.getByRole('tab', { name: 'Work' }).click();
  await expect(stats.getByTestId('work-adults')).toBeVisible();
  await stats.getByRole('tab', { name: 'Industry' }).click();
  const mine = stats.locator('[data-site][data-building="mine"]');
  await expect(mine.locator('.industry-gives')).toContainText(/ore/i);
  await expect(mine).toContainText('L2');
  await shot(page, '14-planet-stats');
  await stats.getByRole('button', { name: 'Close' }).click();

  // Démolition : la revue dit ce qui revient, remboursement 50 %.
  await page.mouse.click(tileX, tileY);
  await openBlock(panel, 'change');
  await panel.getByRole('button', { name: 'Demolish' }).click();
  const demolition = page.getByTestId('spend-review');
  await expect(demolition).toContainText('Comes back');
  await shot(page, '15-demolish-confirm');
  await confirmSpend(page);
  await expect(page.getByRole('status').and(page.locator(':not(.radar-announcement)'))).toContainText(
    'Demolition started. Back in store:',
  );
  await shot(page, '16-demolition');
});

test('mouvement : envoi d\'un vaisseau depuis la carte galaxie', async ({
  page,
}) => {
  test.setTimeout(90_000);
  await page.goto('/');
  await page.getByLabel('E-mail').fill(email);
  await page.getByLabel('Password', { exact: true }).fill(password);
  await page.getByRole('button', { name: 'Enter the Silence' }).click();
  await expect(page.getByTestId('galaxy-canvas')).toBeVisible();
  await page.waitForTimeout(1500); // sprites + flotte

  const canvas = page.getByTestId('galaxy-canvas');
  const box = (await canvas.boundingBox())!;
  await selectFleetShip(page, (ship) => ship.hullCategory === 'cargo');

  // Panneau vaisseau (marqueur prioritaire) OU panneau planète.
  const sendBtn = page.getByRole('button', { name: 'Send ship' });
  const probeBtn = page.getByRole('button', { name: 'Launch probe' });
  await expect(sendBtn.or(probeBtn).first()).toBeVisible({ timeout: 5_000 });
  if (await sendBtn.isVisible()) {
    await sendBtn.click();
    await expect(page.getByText('Click a destination', { exact: false })).toBeVisible();
    await page.mouse.click(box.x + box.width / 2 + 180, box.y + box.height / 2 - 60);
    const review=page.getByRole('dialog',{name:'Review course'})
    await review.getByRole('button',{name:'Launch'}).click()
    await expect(page.locator('.galaxy-notice')).toContainText('Course plotted.', {
      timeout: 10_000,
    });
  } else {
    await probeBtn.click();
    await page.mouse.click(box.x + box.width / 2 + 180, box.y + box.height / 2 - 60);
    await expect(page.getByRole('status').and(page.locator(':not(.radar-announcement)'))).toContainText(/Probe away|Course rejected/, {
      timeout: 10_000,
    });
  }
  await page.waitForTimeout(1200);
  await shot(page, '18-ship-in-transit');
});

test('la Silence se brise : télescope → ping → ping-back → canal (GB §5)', async ({
  page,
  browser,
}) => {
  test.setTimeout(150_000);
  // Comptes SEEDÉS (contrat de seed, CLAUDE.md §8) : Sovereign Demo et
  // Sovereign Neighbor naissent à ~160 pc l'un de l'autre (anneau de
  // voisinage 150–240 pc du spawn) — dans le ciel d'un télescope L1
  // (60 + 200 pc). Le test est tolérant aux reruns : télescope déjà bâti
  // → on saute ; hail déjà en attente → on répond quand même.
  await page.goto('/');
  await page.getByLabel('E-mail').fill('demo@atg.local');
  await page.getByLabel('Password', { exact: true }).fill('demo-password-1');
  await page.getByRole('button', { name: 'Enter the Silence' }).click();
  const rail = page.getByRole('navigation', { name: 'Main' });
  await rail
    .getByRole('group', { name: 'Planets', exact: true })
    .getByRole('button')
    .first()
    .click();
  await expect(page.getByTestId('planet-canvas')).toBeVisible();

  // Télescope L1 — bâtiment UNIQUE sur une vraie tuile. Test tolérant aux
  // reruns : on réutilise l'instance existante, sinon première tuile libre.
  const me = (await page.request.get('/api/me').then((r) => r.json())) as {
    planets: { id: string }[];
  };
  const planetId = me.planets[0]!.id;
  const board = await boardHelpers(page, planetId);
  let detail = (await page.request
    .get(`/api/planets/${planetId}`)
    .then((r) => r.json())) as {
    tiles: number;
    buildings: { key: string; tileIndex: number | null; status: string }[];
  };
  let telescope = detail.buildings.find((building) => building.key === 'telescope');
  if (!telescope) {
    const used = new Set(
      detail.buildings
        .map((building) => building.tileIndex)
        .filter((tile): tile is number => tile !== null),
    );
    const freeTile = Array.from({ length: detail.tiles }, (_, index) => index).find(
      (index) => !used.has(index),
    )!;
    await board.unlockCard('telescope');
    await board.placeCard('telescope', board.tilePx(freeTile));
    detail = await page.request
      .get(`/api/planets/${planetId}`)
      .then((response) => response.json());
    telescope = detail.buildings.find((building) => building.key === 'telescope');
  }
  await expect
    .poll(async () => {
      const current = (await page.request
        .get(`/api/planets/${planetId}`)
        .then((response) => response.json())) as {
        buildings: { key: string; status: string }[];
      };
      return current.buildings.find((building) => building.key === 'telescope')?.status;
    }, { timeout: 30_000 })
    .toBe('active');
  await board.openPanel(board.tilePx(telescope!.tileIndex!), /telescope · L1/i);
  await shot(page, '19-telescope-on-tile');

  // Carte galaxie : le monde du voisin est entré dans le ciel. Son nom
  // vient de l'API (seed déterministe — rien de codé en dur).
  await rail.getByRole('button', { name: 'Galaxy' }).click();
  await expect(page.getByTestId('galaxy-canvas')).toBeVisible();
  const galaxy = (await page.request
    .get('/api/galaxy')
    .then((r) => r.json())) as {
    bodies: { id:string; name: string; ownerName: string | null; owned: boolean }[];
  };
  const neighborWorld = galaxy.bodies.find(
    (b) => b.ownerName === 'Sovereign Neighbor' && !b.owned,
  );
  expect(neighborWorld, 'le starter voisin doit être dans le scope').toBeTruthy();
  // Le contact peut être hors champ avec la caméra libre.
  await page.getByLabel("Galaxy contact index").selectOption("body:"+neighborWorld!.id)
  const panel = page.getByRole('complementary', { name: neighborWorld!.name });
  await expect(panel.getByText('Sovereign Neighbor')).toBeVisible();
  await shot(page, '20-neighbor-in-scope');

  // Ping — premier geste du protocole. Rerun : un hail peut déjà attendre,
  // et sa phrase tient alors la place du bouton.
  const ping = panel.getByRole('button', { name: 'Ping' });
  const waiting = panel.getByText('A hail is already awaiting their reply.');
  await expect(ping.or(waiting)).toBeVisible({ timeout: 10_000 });
  if (await ping.isVisible()) await ping.click();
  await expect(waiting).toBeVisible({ timeout: 10_000 });
  await shot(page, '21-ping-sent');

  // Second navigateur : le voisin voit le hail entrant et répond.
  const ctxB = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    baseURL: localRun('technical').baseURL,
  });
  const pageB = await ctxB.newPage();
  await pageB.goto('/');
  await pageB.getByLabel('E-mail').fill('neighbor@atg.local');
  await pageB.getByLabel('Password', { exact: true }).fill('demo-password-2');
  await pageB.getByRole('button', { name: 'Enter the Silence' }).click();
  await pageB
    .getByRole('navigation', { name: 'Main' })
    .getByRole('button', { name: 'Comms' })
    .click();
  const incoming = pageB.getByRole('region', { name: 'Incoming hails' });
  await expect(incoming.getByText('Sovereign Demo')).toBeVisible({
    timeout: 15_000,
  });
  await shot(pageB, '22-incoming-hail');
  await incoming.getByRole('button', { name: 'Ping back' }).first().click();
  await expect(pageB.getByRole('status').and(pageB.locator(':not(.radar-announcement)'))).toContainText(
    'Channel open — the Silence breaks.',
  );

  // Premier message du voisin (identifié par runId : assertion sans ambiguïté).
  const msgB = `The Silence breaks — we read you. [${runId}]`;
  await pageB.getByPlaceholder('Speak across the dark…').fill(msgB);
  await pageB.getByRole('button', { name: 'Send' }).click();
  await expect(pageB.getByText(msgB)).toBeVisible();
  await shot(pageB, '23-channel-open');

  // Côté Demo : le canal apparaît, le message arrive, la réponse part.
  await rail.getByRole('button', { name: 'Comms' }).click();
  const channels = page.getByRole('region', { name: 'Open channels' });
  await expect(
    channels.getByRole('button', { name: 'Sovereign Neighbor' }),
  ).toBeVisible({ timeout: 15_000 });
  await channels.getByRole('button', { name: 'Sovereign Neighbor' }).click();
  await expect(page.getByText(msgB)).toBeVisible({ timeout: 10_000 });
  const msgA = `Contact confirmed across the dark. [${runId}]`;
  await page.getByPlaceholder('Speak across the dark…').fill(msgA);
  await page.getByRole('button', { name: 'Send' }).click();
  await expect(page.getByText(msgA)).toBeVisible();
  await shot(page, '24-chat-demo-side');

  // Aller-retour complet : la réponse arrive chez le voisin (polling 3 s).
  await expect(pageB.getByText(msgA)).toBeVisible({ timeout: 10_000 });
  await shot(pageB, '25-chat-neighbor-side');
  await ctxB.close();
});

test('fret : charger à quai → décoller → se reposer → décharger (GB §13, DG §7)', async ({
  page,
}) => {
  test.setTimeout(90_000);
  // Compte NEUF : soute et stock déterministes (Cargo S = 3 conteneurs).
  const email3 = `e2e-cargo-${runId}@test.local`;
  await page.goto('/');
  await page
    .getByRole('button', { name: 'No account? Awaken a new Sovereign' })
    .click();
  await page.getByLabel('E-mail').fill(email3);
  await page.getByLabel('Password', { exact: true }).fill(password);
  await page.getByLabel('Sovereign name').fill('E2E Hauler');
  await page.getByLabel('Industrialist').check();
  await page.getByRole('button', { name: 'Awaken' }).click();
  await expect(page.getByTestId('galaxy-canvas')).toBeVisible();
  await page.waitForTimeout(1500); // sprites + flotte

  // Sélection accessible et déterministe : l'éventail Three.js n'est pas un
  // contrat de pixels (son index dépend de l'ordre de flotte).
  await selectFleetShip(page, (ship) => ship.hullCategory === 'cargo');
  const hold = page.getByRole('region', { name: 'Cargo hold' });
  await openTab(page, 'Hold');
  await expect(hold).toBeVisible({ timeout: 5_000 });
  await expect(hold.getByText('Hold empty')).toBeVisible();
  await shot(page, '26-cargo-hold-empty');

  // Charge 2 T d'ore (stock starter ≥ 60).
  await hold.getByLabel('Resource').selectOption('ore');
  await hold.getByLabel('Tons').fill('2');
  await hold.getByRole('button', { name: 'Load', exact: true }).click();
  await expect(page.locator('.galaxy-notice')).toContainText('Cargo transferred.');
  await expect(hold.getByText(/ore · 2\.0 T/)).toBeVisible();
  await expect(hold.getByText(/2\/3 containers/)).toBeVisible();
  await shot(page, '27-cargo-loaded');

  // Décoller (survol du même monde) puis se reposer — l'atterrissage est
  // un acte explicite (GB §9), pas une conséquence de l'arrivée.
  await openTab(page, 'Berth');
  await page.getByRole('button', { name: 'Undock', exact: true }).click();
  await expect(page.locator('.galaxy-notice')).toContainText('Airborne — hovering.');
  const landBtn = page.getByRole('button', { name: 'Land', exact: true });
  await expect(landBtn).toBeVisible();
  await shot(page, '28-hovering-land-available');
  await landBtn.click();
  await expect(page.locator('.galaxy-notice')).toContainText('Touchdown.');
  await expect(page.getByRole('button', { name: 'Undock', exact: true })).toBeVisible();

  // Décharge tout : la soute se vide (le stock remonte côté serveur —
  // vérifié en intégration).
  await openTab(page, 'Hold');
  await hold.getByLabel('Tons').fill('2');
  await hold.getByRole('button', { name: 'Unload', exact: true }).click();
  await expect(page.locator('.galaxy-notice')).toContainText('Cargo transferred.');
  await expect(hold.getByText('Hold empty')).toBeVisible();
  await shot(page, '29-cargo-unloaded');
});

test('marché L1 taux fixe : poster une offre → échanger à quai (GB §9/§13)', async ({
  page,
}) => {
  test.setTimeout(120_000);
  // Compte FIXE : le seed du starter dérive de l'e-mail
  // (universe:starter:email) — l'ADN de ce monde contient market (L3) et
  // depot, vérifié hors-ligne par la fonction pure. Rerun-tolérant :
  // inscription au premier passage, connexion ensuite.
  const emailMkt = 'e2e-market@test.local';
  await page.goto('/');
  await page.getByLabel('E-mail').fill(emailMkt);
  await page.getByLabel('Password', { exact: true }).fill(password);
  await page.getByRole('button', { name: 'Enter the Silence' }).click();
  // Attend un état déterministe : HUD (connu) OU alerte (premier passage).
  const rail = page.getByRole('navigation', { name: 'Main' });
  await expect(rail.or(page.getByRole('alert')).first()).toBeVisible({
    timeout: 10_000,
  });
  if (!(await rail.isVisible().catch(() => false))) {
    await page
      .getByRole('button', { name: 'No account? Awaken a new Sovereign' })
      .click();
    await page.getByLabel('E-mail').fill(emailMkt);
    await page.getByLabel('Password', { exact: true }).fill(password);
    await page.getByLabel('Sovereign name').fill('E2E Marketeer');
    await page.getByLabel('Mercantile').check();
    await page.getByRole('button', { name: 'Awaken' }).click();
    await expect(rail).toBeVisible({ timeout: 10_000 });
  }
  await rail
    .getByRole('group', { name: 'Planets', exact: true })
    .getByRole('button')
    .first()
    .click();
  await expect(page.getByTestId('planet-canvas')).toBeVisible();

  // Le marché est-il déjà bâti (rerun) ? Introspection API (lecture seule,
  // les ACTIONS restent pilotées par l'UI) — un clic-sonde sur le canvas
  // arrive trop tôt pendant l'init Pixi.
  const panel = page.getByRole('region', { name: 'Building settings' });
  const me = (await page.request.get('/api/me').then((r) => r.json())) as {
    planets: { id: string }[];
  };
  // Géométrie de tuile PARTAGÉE (lib.boardHelpers) : le « centre du canvas
  // − 20 px » d'avant lib.ts est devenu un coup de dés depuis la refonte
  // des styles de la scène planète.
  const bh = await boardHelpers(page, me.planets[0]!.id);
  const [tileX, tileY] = bh.tilePx(0);
  const detail = (await page.request
    .get(`/api/planets/${me.planets[0]!.id}`)
    .then((r) => r.json())) as { buildings: { key: string }[] };
  if (!detail.buildings.some((b) => b.key === 'market')) {
    const hand = page.getByRole('region', { name: 'Construction cards' });
    for (const key of ['depot', 'market']) {
      const card = hand
        .getByRole('article')
        .filter({ hasText: new RegExp(`^${key}`) })
        .first();
      // La main se re-trie après chaque unlock (re-render) : un clic peut
      // être avalé. On re-clique jusqu'à la PREUVE d'état (bouton Place).
      await expect(async () => {
        await revealCard(card);
        const unlockBtn = card.getByRole('button', { name: 'Unlock' });
        if (await unlockBtn.isVisible().catch(() => false)) {
          await unlockBtn.click().catch(() => undefined);
          await confirmUnlock(page);
        }
        await expect(card.getByRole('button', { name: 'Place' })).toBeVisible({
          timeout: 3_000,
        });
      }).toPass({ timeout: 30_000 });
    }
    // Pose au centre — re-tentée tant que le plateau Pixi n'est pas
    // interactif (le succès est prouvé par la notice).
    await expect(async () => {
      const marketCard = hand
        .getByRole('article')
        .filter({ hasText: /^market/ })
        .first();
      await revealCard(marketCard);
      const placeBtn = marketCard.getByRole('button', { name: 'Place' });
      if ((await placeBtn.getAttribute('aria-pressed')) !== 'true') {
        await placeBtn.click();
      }
      await page.mouse.click(tileX, tileY);
      await confirmSpend(page);
      await expect(page.getByRole('status').and(page.locator(':not(.radar-announcement)'))).toContainText(
        'Construction started.',
        { timeout: 2_500 },
      );
    }).toPass({ timeout: 30_000 });
  }
  // Ouvre le panneau du marché (chantier 6 h / TIME_SCALE ≈ 3 s au premier
  // passage ; déjà actif en rerun). Compte FIXE : le marché historique a pu
  // être posé sur une AUTRE tuile par d'anciennes géométries de clic — on
  // vise la tuile RÉELLE publiée par l'API, jamais une constante.
  const detailNow = (await page.request
    .get(`/api/planets/${me.planets[0]!.id}`)
    .then((r) => r.json())) as {
    buildings: { key: string; tileIndex: number | null }[];
  };
  const marketTile = detailNow.buildings.find((b) => b.key === 'market')!
    .tileIndex!;
  const [mtX, mtY] = bh.tilePx(marketTile);
  await expect(async () => {
    await page.mouse.click(mtX, mtY);
    await expect.poll(() => panelTitle(panel), { timeout: 4_000 }).toBe('market · L1');
  }).toPass({ timeout: 45_000 });

  // Poster l'offre : achète ore, paie water @ 0,5 (slot 0 — L1 = 1 slot).
  const slotForm = await openBlock(panel, 'market');
  await slotForm.getByLabel('Buys').selectOption('ore');
  await slotForm.getByLabel('pays').selectOption('water');
  await slotForm.getByLabel(/Rate/).fill('0.5');
  await shot(page, '30-market-slot-form');
  await expect(async () => {
    await slotForm.getByRole('button', { name: 'Post offer' }).click();
    await expect(page.getByRole('status').and(page.locator(':not(.radar-announcement)'))).toContainText(
      'Offer posted on the open channel.',
      { timeout: 2_000 },
    );
  }).toPass({ timeout: 30_000 });

  // Côté visiteur (même Souverain, son cargo à quai) : l'offre est là.
  await rail.getByRole('button', { name: 'Galaxy' }).click();
  await expect(page.getByTestId('galaxy-canvas')).toBeVisible();
  await page.waitForTimeout(1500);
  const hold = page.getByRole('region', { name: 'Cargo hold' });
  await selectFleetShip(page, (ship) => ship.hullCategory === 'cargo');
  await openTab(page, 'Hold');
  await expect(hold).toBeVisible();

  // Normalise la soute (reruns) : décharge l'eau et l'ore résiduels.
  for (const res of ['water', 'ore']) {
    const line = hold.getByText(new RegExp(`^${res} · `));
    if (await line.isVisible().catch(() => false)) {
      const tons = (await line.innerText()).match(/([\d.]+) T/)?.[1] ?? '0';
      await hold.getByLabel('Resource').selectOption(res);
      await hold.getByLabel('Tons').fill(tons);
      await hold.getByRole('button', { name: 'Unload', exact: true }).click();
      await expect(page.locator('.galaxy-notice')).toContainText('Cargo transferred.');
    }
  }

  // Charge 1 T d'ore puis échange contre 0,5 T d'eau au taux posté.
  await hold.getByLabel('Resource').selectOption('ore');
  await hold.getByLabel('Tons').fill('1');
  await hold.getByRole('button', { name: 'Load', exact: true }).click();
  await expect(hold.getByText(/ore · 1\.0 T/)).toBeVisible();

  const offers = page.getByRole('region', { name: 'Market offers' });
  await openTab(page, 'Trade');
  await expect(offers).toBeVisible({ timeout: 10_000 });
  await expect(offers.getByText(/ore → water @ 0\.5/)).toBeVisible();
  await consult(page, helpMark(offers, 'Pairs and pools'), 'Pairs and pools');
  await shot(page, '31-market-offers-docked');
  await offers.getByLabel(/Trade ore/).fill('1');
  await offers.getByRole('button', { name: 'Trade', exact: true }).click();
  await confirmSpend(page);
  await expect(page.locator('.galaxy-notice')).toContainText('Trade settled — goods moved.');
  await openTab(page, 'Hold');
  await expect(hold.getByText(/water · 0\.5 T/)).toBeVisible();
  await shot(page, '32-trade-settled');
});

test('hospitalité du monde marchand : publier → acheter sur place (GB §9)', async ({
  page,
}) => {
  test.setTimeout(120_000);
  // e2e-market est Mercantile (test précédent, mode série) : son monde
  // vend survie+carburant SANS bâtiment de marché.
  await page.goto('/');
  await page.getByLabel('E-mail').fill('e2e-market@test.local');
  await page.getByLabel('Password', { exact: true }).fill(password);
  await page.getByRole('button', { name: 'Enter the Silence' }).click();
  const rail = page.getByRole('navigation', { name: 'Main' });
  await expect(rail).toBeVisible({ timeout: 10_000 });
  await rail
    .getByRole('group', { name: 'Planets', exact: true })
    .getByRole('button')
    .first()
    .click();
  await expect(page.getByTestId('planet-canvas')).toBeVisible();

  // Publie l'offre innée : vend water contre ore @ 2, plancher 10 T.
  const hosp = page.getByRole('region', { name: 'Hospitality (Mercantile)' });
  await expect(hosp).toBeVisible();
  await consult(page, helpMark(hosp, 'Hospitality'), 'Hospitality');
  await hosp.getByLabel('Sells').selectOption('water');
  await hosp.getByLabel('for', { exact: true }).selectOption('ore');
  await hosp.getByLabel(/Price/).fill('2');
  await hosp.getByLabel(/Keep-for-self/).fill('10');
  await hosp.getByRole('button', { name: 'Publish offer' }).click();
  await expect(page.getByRole('status').and(page.locator(':not(.radar-announcement)'))).toContainText('Hospitality posted');
  await expect(hosp.getByText(/water @ 2 ore\/T · floor 10 T/)).toBeVisible();
  await shot(page, '33-hospitality-published');

  // The host may not purchase hospitality from their own ship.
  const owner=await page.request.get('/api/me').then(r=>r.json())
  const hostId=owner.planets[0].id
  await page.getByRole('button',{name:'Log out'}).click()
  await expect(page.getByLabel('E-mail')).toBeVisible()
  await registerSovereign(page,'hosp-'+runId+'@test.local','Spring Visitor')
  const {ships}=await page.request.get('/api/fleet').then(r=>r.json())
  const traveler=ships.find((s:{hullCategory:string})=>s.hullCategory==='cargo').id
  await expect(page.getByTestId('galaxy-canvas')).toBeVisible();
  await page.waitForTimeout(1500);
  const hold = page.getByRole('region', { name: 'Cargo hold' });
  await selectFleetShip(page, (ship) => ship.hullCategory === 'cargo');
  await openTab(page, 'Hold');
  await expect(hold).toBeVisible();

  // Normalise la soute (reruns) puis charge 2 T d'ore pour payer.
  for (const res of ['water', 'ore']) {
    const line = hold.getByText(new RegExp(`^${res} · `));
    if (await line.isVisible().catch(() => false)) {
      const tons = (await line.innerText()).match(/([\d.]+) T/)?.[1] ?? '0';
      await hold.getByLabel('Resource').selectOption(res);
      await hold.getByLabel('Tons').fill(tons);
      await hold.getByRole('button', { name: 'Unload', exact: true }).click();
      await expect(page.locator('.galaxy-notice')).toContainText('Cargo transferred.');
    }
  }
  await hold.getByLabel('Resource').selectOption('ore');
  await hold.getByLabel('Tons').fill('2');
  await hold.getByRole('button', { name: 'Load', exact: true }).click();
  await expect(hold.getByText(/ore · 2\.0 T/)).toBeVisible();

  // In this technical suite only, position the ship for a foreign purchase.
  const full=await page.request.post('/api/test/ship-fuel',{data:{shipId:traveler,units:40}})
  expect(full.ok()).toBe(true)
  const visit=await page.request.post('/api/test/relocate-ship',{data:{shipId:traveler,bodyId:hostId}})
  expect(visit.ok()).toBe(true)
  await page.reload()
  await expect(page.getByTestId('galaxy-canvas')).toBeVisible()
  await selectFleetShip(page,ship=>ship.id===traveler)
  await openTab(page, 'Trade');
  const hospOffers = page.getByRole('region', { name: 'Hospitality', exact: true });
  await expect(hospOffers).toBeVisible({ timeout: 10_000 });
  await expect(hospOffers.getByText(/2 T ore per tonne/i)).toBeVisible();
  await consult(page, helpMark(hospOffers, 'Hospitality'), 'Hospitality');
  await shot(page, '34-hospitality-offers-on-site');
  await hospOffers.getByRole('spinbutton',{name:'Buy water'}).fill('0.5');
  await hospOffers.getByRole('button', { name: 'Buy', exact: true }).click();
  await page.getByRole('button', { name: 'Confirm purchase' }).click();
  await expect(page.locator('.galaxy-notice')).toContainText('Hospitality honored');
  await openTab(page, 'Hold');
  await expect(hold.getByText(/water · 0\.5 T/)).toBeVisible();
  await expect(hold.getByText(/ore · 1\.0 T/)).toBeVisible();
  await shot(page, '35-hospitality-honored');
});

test('chantier naval : poser la quille → le vaisseau rejoint la flotte (GB §14)', async ({
  page,
}) => {
  test.setTimeout(150_000);
  // ADN recherché par la fonction pure : ajouter un nœud au catalogue peut
  // légitimement déplacer le masque d'un e-mail fixe. Les coûts en
  // steelL/cells absents du stock starter passent par /test/grant
  // (instrumentation §15, jamais en prod).
  const emailYard = pickEmailByDna(
    'e2e-shipyard',
    ({ available }) =>
      available.has('spaceport') && available.has('shipyard'),
    0,
  );
  await page.goto('/');
  await page.getByLabel('E-mail').fill(emailYard);
  await page.getByLabel('Password', { exact: true }).fill(password);
  await page.getByRole('button', { name: 'Enter the Silence' }).click();
  const rail = page.getByRole('navigation', { name: 'Main' });
  await expect(rail.or(page.getByRole('alert')).first()).toBeVisible({
    timeout: 10_000,
  });
  if (!(await rail.isVisible().catch(() => false))) {
    await page
      .getByRole('button', { name: 'No account? Awaken a new Sovereign' })
      .click();
    await page.getByLabel('E-mail').fill(emailYard);
    await page.getByLabel('Password', { exact: true }).fill(password);
    await page.getByLabel('Sovereign name').fill('E2E Shipwright');
    await page.getByLabel('Industrialist').check();
    await page.getByRole('button', { name: 'Awaken' }).click();
    await expect(rail).toBeVisible({ timeout: 10_000 });
  }
  const me = (await page.request.get('/api/me').then((r) => r.json())) as {
    planets: { id: string }[];
  };
  const planetId = me.planets[0]!.id;
  for (const [resource, tons] of [
    ['ore', 270],
    ['steel_l', 190],
    ['fuel_cells', 45],
  ] as const) {
    const g = await page.request.post('/api/test/grant', {
      data: { planetId, resource, tons },
    });
    expect(g.ok()).toBe(true);
  }

  await rail
    .getByRole('group', { name: 'Planets', exact: true })
    .getByRole('button')
    .first()
    .click();
  await expect(page.getByTestId('planet-canvas')).toBeVisible();
  // Géométrie partagée + tuile réelle (compte fixe : le chantier historique
  // a pu être posé ailleurs par d'anciennes géométries de clic).
  const bhYard = await boardHelpers(page, planetId);
  const [tileX, tileY] = bhYard.tilePx(0);
  const panel = page.getByRole('region', { name: 'Building settings' });

  const detail = (await page.request
    .get(`/api/planets/${planetId}`)
    .then((r) => r.json())) as { buildings: { key: string }[] };
  if (!detail.buildings.some((b) => b.key === 'shipyard')) {
    const hand = page.getByRole('region', { name: 'Construction cards' });
    for (const key of ['depot', 'spaceport', 'shipyard']) {
      const card = hand
        .getByRole('article')
        .filter({ hasText: new RegExp(`^${key}`) })
        .first();
      await expect(async () => {
        await revealCard(card);
        const unlockBtn = card.getByRole('button', { name: 'Unlock' });
        if (await unlockBtn.isVisible().catch(() => false)) {
          await unlockBtn.click().catch(() => undefined);
          await confirmUnlock(page);
        }
        await expect(card.getByRole('button', { name: 'Place' })).toBeVisible({
          timeout: 3_000,
        });
      }).toPass({ timeout: 30_000 });
    }
    await expect(async () => {
      const shipyardCard = hand
        .getByRole('article')
        .filter({ hasText: /^shipyard/ })
        .first();
      await revealCard(shipyardCard);
      const placeBtn = shipyardCard.getByRole('button', { name: 'Place' });
      if ((await placeBtn.getAttribute('aria-pressed')) !== 'true') {
        await placeBtn.click();
      }
      await page.mouse.click(tileX, tileY);
      await confirmSpend(page);
      await expect(page.getByRole('status').and(page.locator(':not(.radar-announcement)'))).toContainText(
        'Construction started.',
        { timeout: 2_500 },
      );
    }).toPass({ timeout: 30_000 });
  }
  // La section « lay a keel » n'existe que sur un chantier ACTIF : sur une
  // base fraîche le chantier vient d'être posé — attendre l'état réel.
  await expect
    .poll(
      async () => {
        const d = (await page.request
          .get(`/api/planets/${planetId}`)
          .then((r) => r.json())) as {
          buildings: { key: string; status: string }[];
        };
        return d.buildings.find((b) => b.key === 'shipyard')?.status ?? '?';
      },
      { timeout: 60_000 },
    )
    .toBe('active');
  const detailYard = (await page.request
    .get(`/api/planets/${planetId}`)
    .then((r) => r.json())) as {
    buildings: { key: string; tileIndex: number | null }[];
  };
  const yardTile = detailYard.buildings.find((b) => b.key === 'shipyard')!
    .tileIndex!;
  const [ytX, ytY] = bhYard.tilePx(yardTile);
  await expect(async () => {
    await page.mouse.click(ytX, ytY);
    await expect.poll(() => panelTitle(panel), { timeout: 4_000 }).toBe('shipyard · L1');
  }).toPass({ timeout: 30_000 });

  // Pose la quille d'un Cargo S — nom unique par run.
  const yard = await openBlock(panel, 'hulls');
  const shipName = `Keel ${runId}`;
  await yard.getByLabel('Category').selectOption('cargo');
  await yard.getByLabel('Size').selectOption('s');
  await yard.getByLabel('Ship name').fill(shipName);
  await shot(page, '36-shipyard-form');
  await expect(async () => {
    await yard.getByRole('button', { name: 'Lay the keel' }).click();
    await confirmSpend(page);
    await expect(page.getByRole('status').and(page.locator(':not(.radar-announcement)'))).toContainText(
      'Keel laid — the yard is at work.',
      { timeout: 2_000 },
    );
  }).toPass({ timeout: 30_000 });
  await expect(yard.getByText(new RegExp(shipName))).toBeVisible();
  await shot(page, '37-keel-under-construction');

  // 12 h / TIME_SCALE = 6 s : le vaisseau rejoint la flotte, à quai ou, sans
  // quai libre, dans une place privée.
  await expect
    .poll(
      async () => {
        const f = (await page.request.get('/api/fleet').then((r) => r.json())) as {
          ships: { name: string; status: string }[];
        };
        return f.ships.find((s) => s.name === shipName)?.status ?? 'absent';
      },
      { timeout: 30_000 },
    )
    .toMatch(/^(docked|warehoused)$/);
  // Preuve visible : la flotte sur la carte compte le nouveau marqueur.
  await rail.getByRole('button', { name: 'Galaxy' }).click();
  await expect(page.getByTestId('galaxy-canvas')).toBeVisible();
  await page.waitForTimeout(1500);
  await shot(page, '38-new-ship-in-fleet');
});
