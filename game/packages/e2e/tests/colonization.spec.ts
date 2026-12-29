/** @verifies docs/BACKLOG.md#O1-110 | docs/DESIGN_SYSTEM_APP.md §14.196 */
/** @spec docs/BACKLOG.md#O1-107 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.190 | docs/MANUAL_PLAN.md §10.168 */
/** @verifies docs/BACKLOG.md#O1-107 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.190 | docs/MANUAL_PLAN.md §10.168 */
/** @verifies docs/BACKLOG.md#O5-27 | docs/DAT.md §14.98 (the notice names each food) */
/** @verifies docs/BACKLOG.md#O6-72 | docs/GAME_BOOK.md §19 */
/** @verifies docs/BACKLOG.md#O2-37 | docs/GAME_BOOK.md §11 | docs/FLIGHT.md §7 | docs/DESIGN_SYSTEM_APP.md §14.104 */
/** @verifies docs/BACKLOG.md#O2-39 | docs/GAME_BOOK.md §12/§19 | docs/DESIGN_SYSTEM_APP.md §14.117 | docs/MANUAL_PLAN.md §10.98 */
/** @verifies docs/BACKLOG.md#O2-37 | docs/GAME_BOOK.md §19 | docs/DESIGN_GUIDE.md §12 */
/** @verifies docs/BACKLOG.md#O1-71 | docs/GAME_BOOK.md §10 | docs/DESIGN_SYSTEM_APP.md §14.98 | docs/MANUAL_PLAN.md §10.80 */
/** @verifies docs/BACKLOG.md#O6-22 | docs/OVERHAUL.md §O6.22 | docs/DESIGN_SYSTEM_APP.md §14.40 | docs/MANUAL_PLAN.md §10.19 */
/** @verifies docs/BACKLOG.md#O1-69 | docs/BROADCAST.md §7.1 | docs/DESIGN_SYSTEM_APP.md §14.127 | docs/MANUAL_PLAN.md §10.109 */
import { confirmSpend, confirmUnlock } from '../proof/confirmUnlock';
import { takeColonizer,transportCrew } from './lib.js'
/** @verifies docs/BACKLOG.md#O6 | docs/OVERHAUL.md §O6.1/§O6.13 | docs/DAT.md §14.7 | CLAUDE.md §15/§16 */
/** @verifies This test file verifies: docs/BACKLOG.md §P3 “Settlers & colonization”; docs/GAME_BOOK.md §12/§19; docs/DESIGN_GUIDE.md §3.2-v2/§12. */
/**
 * E2E — colonisation (GB §19/§14/§12, DG §12/§3.2/§10.3) : le parcours
 * complet vers la deuxième planète — chaîne d'infrastructures, coque
 * Civil M, pilote lié, kit colonie provisionné, embarquement, vol, péage
 * de route, établissement 72 h, extinction avec héritage puis vraie
 * recolonisation du même monde et nouvelle grâce.
 * Échelle test : TIME_SCALE=7200 (72 h → 36 s) ; grants via /test/grant
 * (instrumentation §15).
 */
import { expect, test } from '@playwright/test';
import { foundingGovernors, peopleCounts, peoplesByNumber, settlerLosses, settlerTripRisk, type People, type PlanetSize, type Rarity, type Residents } from '@atg/shared';
import { boardHelpers, pickEmailByDna, registerSovereign, shot } from './lib.js';
import { openTab } from '../proof/shipTabs.js';
import { partyTotal } from '../proof/statsTabs.js';
import { openBlock } from './panelBlocks';

const runId = Date.now().toString(36);

/**
 * E-mail dont l'ADN tech contient déjà toute la chaîne (spaceport,
 * shipyard, workshop L2) AVANT d'inscrire — zéro roll perdu.
 */
const pickColonyEmail = (nth: number): string =>
  pickEmailByDna(
    `e2e-colony-${runId}`,
    (av) =>
      av.available.has('spaceport') &&
      av.available.has('shipyard') &&
      av.available.has('workshop') &&
      (av.maxLevel.get('workshop') ?? 0) >= 2,
    nth,
  );

test('colonisation : de la première colonie à la deuxième planète', async ({
  page,
}) => {
  test.setTimeout(420_000);

  // 1. Inscription — l'ADN tech est garanti par pickColonyEmail ; la poche
  // garantit ≥ 2 mondes sauvages ; on re-roule (borné à 3) seulement si le
  // climat ne laisse aucun wild non-poison.
  let planetId = '';
  let wild: { id: string; name: string } | null = null;
  for (let attempt = 0; attempt < 3 && !wild; attempt++) {
    const email = pickColonyEmail(attempt);
    planetId = await registerSovereign(page, email, `Pathfinder ${attempt}`);
    const galaxy = (await page.request.get('/api/galaxy').then((r) => r.json())) as {
      bodies: {
        id: string;
        name: string;
        bodyType: string;
        ownerId: string | null;
        climate: string | null;
      }[];
    };
    wild =
      galaxy.bodies.find(
        (b) => b.bodyType === 'planet' && !b.ownerId && b.climate !== 'poison',
      ) ?? null;
    if (!wild) {
      await page.getByRole('button', { name: 'Log out' }).click();
      await expect(page.getByLabel('E-mail')).toBeVisible();
    }
  }
  expect(wild, 'aucun monde sauvage non-poison après 3 poches').toBeTruthy();

  // 2. Trésorerie de chantier (instrumentation §15 — les coûts T2/T3
  // dépassent l'économie d'un starter neuf).
  for (const [resource, tons] of [
    ['ore', 500],
    ['steel_l', 500],
    ['fuel_cells', 550],
    ['steel_h', 15],
    ['crystal_temperate', 8],
    ['crystal_cold', 8],
    ['crystal_hot', 8],
    ['silicon', 30],
    ['oxygen', 90],
    ['food_1', 160],
    ['water', 160],
  ] as const) {
    const g = await page.request.post('/api/test/grant', {
      data: { planetId, resource, tons },
    });
    expect(g.ok()).toBe(true);
  }
  // v2 : le starter naît à 350 (191 actifs) — embarquer 300 settlers
  // exige un monde mûri (§15 ; la natalité réelle y arrive vers J+40).
  const gp = await page.request.post('/api/test/grant-population', {
    data: { planetId, total: 1200 },
  });
  expect(gp.ok()).toBe(true);

  // 3. Chaîne d'infrastructures : depot→spaceport→shipyard→workshop (L2).
  const rail = page.getByRole('navigation', { name: 'Main' });
  await rail
    .getByRole('group', { name: 'Planets', exact: true })
    .getByRole('button')
    .first()
    .click();
  const { tilePx, panel, unlockCard, placeCard, openPanel } = await boardHelpers(
    page,
    planetId,
  );
  const TILE = { a: tilePx(0), b: tilePx(1), c: tilePx(2) } as const;

  // Chaîne de prérequis réelle : depot → spaceport → shipyard ; mine →
  // workshop (mine et depot sont never-masked — déterministes).
  for (const key of ['depot', 'mine', 'spaceport', 'shipyard', 'workshop']) {
    await unlockCard(key);
  }
  await placeCard('spaceport', TILE.a);
  await placeCard('shipyard', TILE.b);
  await placeCard('workshop', TILE.c);

  // Workshop → L2 (le terraform core exige un atelier de niveau 2).
  await openPanel(TILE.c, /workshop · L1/);
  await openBlock(panel, 'change');
  await panel.getByRole('button', { name: /Level up/ }).click();
  await confirmSpend(page);
  await expect(page.getByRole('status').and(page.locator(':not(.radar-announcement)'))).toContainText('Level-up construction started.');
  await openPanel(TILE.c, /workshop · L2/);

  // colony_program : un PROGRAMME (jamais masqué), déverrouillé depuis la
  // section Programs de la barre latérale.
  await page.keyboard.press('Escape')
  await expect(panel).toBeHidden()
  const programs = page.getByRole('region', { name: 'Programs' });
  await programs.scrollIntoViewIfNeeded();
  await expect(async () => {
    const btn = programs.getByRole('button', { name: /colony program/ });
    if (await btn.isVisible().catch(() => false)) {
      await btn.click().catch(() => undefined);
      await confirmUnlock(page);
    }
    await expect(
      programs.getByText(/This world has issued its free colonizer/),
    ).toBeVisible({ timeout: 3_000 });
  }).toPass({ timeout: 30_000 });

  // 4. Coque Civil M au chantier.
  await openPanel(TILE.b, /shipyard · L1/);
  const yard = await openBlock(panel, 'hulls');
  await yard.getByLabel('Category').selectOption('civil');
  await yard.getByLabel('Size').selectOption('m');
  const arkName = `Ark ${runId}`;
  await yard.getByLabel('Ship name').fill(arkName);
  await expect(async () => {
    await yard.getByRole('button', { name: 'Lay the keel' }).click();
    await confirmSpend(page);
    await expect(page.getByRole('status').and(page.locator(':not(.radar-announcement)'))).toContainText('Keel laid', {
      timeout: 2_000,
    });
  }).toPass({ timeout: 30_000 });
  await shot(page, 'col-01-keel-laid');
  await expect
    .poll(
      async () => {
        const f = (await page.request.get('/api/fleet').then((r) => r.json())) as {
          ships: { name: string; status: string }[];
        };
        return f.ships.find((s) => s.name === arkName)?.status ?? 'absent';
      },
      { timeout: 40_000 },
    )
    .toBe('docked');

  // 5. Un équipage complet et un véritable module de colonisation.
  await transportCrew(page)
  await rail.getByRole('button', { name: 'Galaxy' }).click();
  await expect(page.getByTestId('galaxy-canvas')).toBeVisible();
  await page.waitForTimeout(1500);
  // L'Arche (éventail idx 2, angle 4,8 rad ≈ +32 px SOUS le corps) tombe
  // pile sur le bouton-étiquette « Inspect » qui intercepte le clic depuis
  // la refonte UI : on la sélectionne par l'index de contacts (chemin
  // clavier canonique), pas par le sprite.
  const arkPanel = page.getByRole('complementary', { name: arkName });
  const fleetForAsk = (await page.request
    .get('/api/fleet')
    .then((r) => r.json())) as { ships: { id: string; name: string }[] };
  const arkListedId = fleetForAsk.ships.find((s) => s.name === arkName)!.id;
  await expect(async () => {
    await page
      .getByLabel('Galaxy contact index')
      .selectOption(`ship:${arkListedId}`);
    await expect(arkPanel).toBeVisible({ timeout: 1_500 });
  }).toPass({ timeout: 40_000 });

  await arkPanel.getByRole('button',{name:/Crew manifest/}).click()
  const roster=page.getByRole('dialog',{name:/Crew manifest/})
  for(let n=3;n>0;n--){
    const candidates=roster.locator('.crew-list').getByRole('button')
    await expect(candidates).toHaveCount(n)
    await candidates.first().click()
    await roster.getByRole('button',{name:'Assign crew'}).click()
  }
  await expect(roster).toContainText('All stations staffed')
  await roster.getByRole('button',{name:'Return to ship'}).click()
  await openTab(arkPanel, 'Berth');
  await arkPanel.getByRole('button',{name:'Refuel',exact:true}).click()
  await expect(page.locator('.galaxy-notice')).toContainText('Tank refueled.')
  await arkPanel.getByRole('button',{name:'Provision',exact:true}).click()
  await expect(page.locator('.galaxy-notice')).toContainText(/Loaded · .*(Staple rations|Preserved food|Cultured meals|Fuel cells) /)
  await openTab(arkPanel, 'Cabin');
  await arkPanel.getByRole('button',{name:'Load colonizer',exact:true}).click()
  await expect(arkPanel.getByText('Colonizer aboard')).toBeVisible()
  // Who travels: every people in proportion, or a single one.
  const who = arkPanel.getByRole('group', { name: 'Who travels' });
  await expect(who.getByRole('radio')).toHaveCount(4);
  await expect(who.getByRole('radio', { name: 'All peoples, in proportion' })).toBeChecked();
  await who.getByRole('radio', { name: 'Forged only' }).check();
  await expect(arkPanel.getByRole('spinbutton', { name: 'Settlers — Children' })).toHaveValue('0');
  await shot(page, 'col-01b-forged-only');
  await who.getByRole('radio', { name: 'All peoples, in proportion' }).check();
  await arkPanel.getByRole('spinbutton', { name: 'Settlers — Children' }).fill('60');
  await arkPanel.getByRole('spinbutton', { name: 'Settlers — Actives' }).fill('180');
  await arkPanel.getByRole('spinbutton', { name: 'Settlers — Seniors' }).fill('60');
  await arkPanel.getByRole('button', { name: 'Embark', exact: true }).click();
  await expect(page.locator('.galaxy-notice')).toContainText('Settlers transferred.')
  await expect(arkPanel).toContainText('300k/800k')
  // One line for each people, and together everyone aboard.
  const party = arkPanel.getByRole('list', { name: 'Who travels' });
  await expect(party.locator('[data-people]')).toHaveCount(3);
  expect(await partyTotal(party)).toBeCloseTo(300, 1);
  await shot(page, 'col-02-ark-ready');
  // The same choice in French, then on small screens: nothing leaves the panel.
  const speak = async (lang: 'Français' | 'English') => {
    await page.getByRole('button', { name: /^(Bridge settings|Réglages de passerelle)$/ }).click();
    await page.getByRole('radio', { name: lang, exact: true }).click();
    await page.keyboard.press('Escape');
  };
  const wide = page.viewportSize()!;
  await speak('Français');
  const choice = page.getByRole('group', { name: 'Qui voyage' });
  // A phone held sideways lays the page out on 1280 points (index.html).
  for (const [view, width, height] of [['wide', wide.width, wide.height], ['small', 1152, 720], ['phone', 1280, 533]] as const) {
    await page.setViewportSize({ width, height });
    await choice.getByRole('radio', { name: 'Forgés seulement' }).scrollIntoViewIfNeeded();
    await shot(page, `col-02b-qui-voyage-${view}`);
    await expect(choice.getByRole('radio', { name: 'Forgés seulement' })).toBeInViewport();
    expect(await choice.evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1);
  }
  await page.setViewportSize(wide);
  await speak('English');

  // Péage attendu : mêmes fonctions partagées que le serveur, avec le tirage
  // du pilote lié, s’il en a un. La fonction n’en retient qu’un sixième.
  const fleetNow = (await page.request.get('/api/fleet').then((r) => r.json())) as {
    ships: { id: string; name: string }[];
  };
  const arkId = fleetNow.ships.find((s) => s.name === arkName)!.id;
  const { npcs } = (await page.request.get('/api/npcs').then((r) => r.json())) as {
    npcs: {
      role: string;
      boundHostType: string | null;
      boundHostId: string | null;
      statRolls: Record<string, number>;
    }[];
  };
  const reductions = npcs
    .filter((n) => n.role === 'pilot' && n.boundHostType === 'ship' && n.boundHostId === arkId)
    .map((n) => Number(n.statRolls.settler_risk_reduction ?? 0));
  expect(reductions.length).toBe(1);
  // Route neuve (origine et destination propres à ce compte) → report 0.
  const expectedDeaths = settlerLosses(300, settlerTripRisk(reductions), 0).deaths;

  // 6. Vol vers le monde sauvage (clic sur son label projeté).
  await arkPanel.getByRole('button', { name: 'Send ship' }).click();
  // Sélecteur de destination (mode ciblage) : robuste au cadrage caméra.
  await page.getByLabel('Choose destination').selectOption(`body:${wild!.id}`);
  // The last review before leaving names those who will govern the new world.
  const { npcs: aboard } = (await (await page.request.get('/api/npcs')).json()) as {
    npcs: { id: string; rarity: Rarity; boundHostId: string | null }[];
  };
  const chart = (await (await page.request.get('/api/galaxy')).json()) as { bodies: { id: string; size: PlanetSize }[] };
  const governors = foundingGovernors(
    aboard.filter((n) => n.boundHostId === arkId), chart.bodies.find((b) => b.id === wild!.id)!.size);
  const review = page.getByRole('dialog', { name: 'Review course' });
  await expect(review.getByTestId('founding-governor')).toHaveCount(governors.length);
  // Three Rare crew aboard a founding ship: a medium world seats one of them.
  expect(governors).toHaveLength(1);
  await expect(review.getByTestId('founding-governor')).toBeInViewport({ ratio: 1 });
  await shot(page, 'col-02c-review-governors');
  const desk = page.viewportSize()!;
  await page.setViewportSize({ width: 390, height: 844 });
  await review.getByTestId('founding-governor').scrollIntoViewIfNeeded();
  await shot(page, 'col-02d-review-governors-phone');
  await page.setViewportSize(desk);
  await review.getByRole('button',{name:'Launch'}).click()
  await expect(page.locator('.galaxy-notice')).toContainText('Course plotted.', {
    timeout: 10_000,
  });

  // Arrivée : le péage de route a prélevé EXACTEMENT sa part déterministe
  // (base 5 % − tirage du pilote ÷ 6, accumulateur de route à report 0).
  let settlersAfter = 0;
  let peoplesAfter: unknown;
  await expect
    .poll(
      async () => {
        const f = (await page.request.get('/api/fleet').then((r) => r.json())) as {
          ships: { name: string; status: string; settlers: number; settlerPeoples: unknown }[];
        };
        const ark = f.ships.find((s) => s.name === arkName);
        settlersAfter = ark?.settlers ?? 0;
        peoplesAfter = ark?.settlerPeoples;
        return ark?.status ?? 'absent';
      },
      { timeout: 60_000 },
    )
    .toBe('hovering');
  expect(settlersAfter).toBe(300 - expectedDeaths);

  // 7. Coloniser — re-sélection de l'Arche par l'index de contacts (même
  // motif : les clics-sprite près des étiquettes sont interceptés).
  await expect(async () => {
    await page
      .getByLabel('Galaxy contact index')
      .selectOption(`ship:${arkListedId}`);
    await expect(arkPanel).toBeVisible({ timeout: 1_500 });
  }).toPass({ timeout: 40_000 });
  await shot(page, 'col-03-hovering-wild');
  const held = ((await (await page.request.get('/api/me')).json()) as { planets: unknown[] }).planets.length;
  await arkPanel.getByRole('button', { name: 'Colonize', exact: true }).click();
  const founding = page.getByTestId('spend-review');
  await expect(founding.getByTestId('founding-governor')).toHaveCount(governors.length);
  await founding.getByTestId('founding-governor').scrollIntoViewIfNeeded();
  await shot(page, 'col-03b-founding-governors');
  await page.getByRole('button',{name:'Confirm establishment'}).click()
  await expect(page.getByRole('timer', { name: /^Colony establishment/ }).first()).toBeVisible()
  await expect(arkPanel.getByRole('timer', { name: /^Colony establishment/ })).toBeVisible({
    timeout: 10_000,
  });
  await shot(page, 'col-04-establishing');

  // 8. 72 h (36 s à l'échelle test) : la colonie apparaît dans le rail.
  await expect
    .poll(
      async () => {
        const me = (await page.request.get('/api/me').then((r) => r.json())) as {
          planets: { id: string; name: string }[];
        };
        return me.planets.length;
      },
      { timeout: 90_000 },
    )
    .toBe(held + 1);
  // Read at once: the new colony lives several game hours while its page loads.
  const detail = (await page.request
    .get(`/api/planets/${wild!.id}`)
    .then((r) => r.json())) as {
    population: number;
    peoples: { counts: unknown };
    graceUntil: string | null;
    buildings: { id: string; key: string; status: string }[];
  };
  await rail.getByRole('button', { name: wild!.name }).click();
  await expect(page.getByTestId('planet-canvas')).toBeVisible();
  // Badge de grâce 14 j + population = settlers livrés + coque convertie
  // (depot et spaceport actifs sur les tuiles 0/1 — visibles au plateau).
  await expect(page.getByText(/Colony grace until/)).toBeVisible();
  await expect(page.getByText('Population')).toBeVisible();
  expect(detail.population).toBe(settlersAfter);
  // The people who landed are the people who left.
  expect(detail.peoples.counts).toEqual(peoplesAfter);
  expect(detail.graceUntil).toBeTruthy();
  expect(
    detail.buildings
      .filter((b) => ['depot', 'spaceport'].includes(b.key))
      .every((b) => b.status === 'active'),
  ).toBe(true);
  const inheritedBuildingIds = detail.buildings
    .filter((b) => ['depot', 'spaceport'].includes(b.key))
    .map((b) => b.id)
    .sort();
  // The news names the people who landed, the largest group first (O1.69).
  const named = peoplesByNumber(peopleCounts(peoplesAfter as Residents));
  expect(named.length).toBeGreaterThan(0);
  const listed = (names: Record<People, string>, and: string) =>
    named
      .map((people) => names[people])
      .join(', ')
      .replace(/, ([^,]+)$/, ` ${and} $1`);
  const bulletin = {
    English: `Its settlers are ${listed({ human: 'Human', forged: 'Forged', vess: 'Vess' }, 'and')}.`,
    Français: `Ses colons appartiennent ${named.length > 1 ? 'aux peuples' : 'au peuple'} ${listed({ human: 'Humain', forged: 'Forgé', vess: 'Vess' }, 'et')}.`,
  };
  for (const lang of ['Français', 'English'] as const) {
    if (lang === 'Français') await speak(lang);
    await page.keyboard.press('n');
    const receiver = page.getByRole('region', {
      name: lang === 'English' ? 'Relay news receiver' : 'Récepteur du journal télévisé',
    });
    await expect(receiver.locator('.relay-lines')).toContainText(bulletin[lang], { timeout: 15_000 });
    await expect(receiver.locator('.relay-lines')).toContainText(wild!.name);
    await shot(page, `col-05b-news-${lang === 'English' ? 'en' : 'fr'}`);
    await receiver.getByRole('button', { name: lang === 'English' ? 'Close TV' : 'Fermer la télévision' }).click();
    await expect(receiver).toHaveCount(0);
    if (lang === 'Français') await speak('English');
  }
  // « The ship is spent » : l'Arche n'existe plus.
  const fleetAfter = (await page.request.get('/api/fleet').then((r) => r.json())) as {
    ships: { name: string }[];
  };
  expect(fleetAfter.ships.some((s) => s.name === arkName)).toBe(false);
  await page.waitForTimeout(1200);
  await shot(page, 'col-05-second-world');

  // 9. Extinction réelle via l'instrumentation §15 : elle appelle la même
  // transition autoritative que les horloges de famine/oxygène. Le monde
  // quitte immédiatement le rail et redevient sauvage.
  const extinct = await page.request.post('/api/test/grant-population', {
    data: { planetId: wild!.id, total: 0 },
  });
  expect(extinct.ok()).toBe(true);
  await expect
    .poll(async () => {
      const me = (await page.request.get('/api/me').then((r) => r.json())) as {
        planets: { id: string }[];
      };
      return me.planets.some((planet) => planet.id === wild!.id);
    })
    .toBe(false);
  const extinctGalaxy = (await page.request
    .get('/api/galaxy')
    .then((r) => r.json())) as {
    bodies: { id: string; ownerId: string | null }[];
  };
  expect(extinctGalaxy.bodies.find((body) => body.id === wild!.id)?.ownerId).toBeNull();
  expect((await page.request.get(`/api/planets/${wild!.id}`)).status()).toBe(403);

  // 10. Une seconde arche est construite sur le starter resté possédé.
  // Les grants ne sautent aucune règle métier : chantier, fitting,
  // embarquement et établissement restent les vraies commandes.
  for (const [resource, tons] of [
    ['ore', 500],
    ['steel_l', 500],
    ['fuel_cells', 550],
    ['steel_h', 15],
    ['crystal_temperate', 8],
    ['crystal_cold', 8],
    ['crystal_hot', 8],
    ['silicon', 30],
    ['oxygen', 90],
    ['food_1', 160],
    ['water', 160],
  ] as const) {
    expect(
      (
        await page.request.post('/api/test/grant', {
          data: { planetId, resource, tons },
        })
      ).ok(),
    ).toBe(true);
  }
  const phoenixName = `Phoenix ${runId}`;
  const secondKeel = await page.request.post(`/api/planets/${planetId}/ships`, {
    data: { category: 'civil', size: 'm', name: phoenixName },
  });
  expect(secondKeel.ok()).toBe(true);
  let phoenixId = '';
  await expect
    .poll(
      async () => {
        const f = (await page.request.get('/api/fleet').then((r) => r.json())) as {
          ships: { id: string; name: string; status: string }[];
        };
        const phoenix = f.ships.find((ship) => ship.name === phoenixName);
        phoenixId = phoenix?.id ?? '';
        return phoenix?.status ?? 'absent';
      },
      { timeout: 40_000 },
    )
    .toBe('docked');
  await transportCrew(page,phoenixId)
  // The second voyage must pay for its own module. Use the actual
  // survey-derived bill even when neither mineral is ore.
  const home=await page.request.get(`/api/planets/${planetId}`).then(r=>r.json())
  expect(home.colony.stored).toBe(0)
  for(const [resource,tons] of Object.entries(home.colony.cost)){
    const supply=await page.request.post('/api/test/grant',{data:{planetId,resource,tons}})
    expect(supply.ok()).toBe(true)
  }
  const made=await page.request.post(`/api/planets/${planetId}/items`,{data:{itemKey:'colonizer'}})
  expect(made.ok(),await made.text()).toBe(true)
  await expect.poll(async()=>(await page.request.get(`/api/planets/${planetId}`).then(r=>r.json())).colony.stored,{timeout:45000}).toBe(1)
  await takeColonizer(page,phoenixId)
  const secondManifest = { children: 40, actives: 120, seniors: 40 };
  const loaded = await page.request.post(`/api/ships/${phoenixId}/settlers`, {
    data: { ...secondManifest, direction: 'embark' },
  });
  expect(loaded.ok()).toBe(true);
  expect((await loaded.json()).manifest).toEqual(secondManifest);
  expect(
    (
      await page.request.post('/api/test/ship-fuel', {
        data: { shipId: phoenixId, units: 100 },
      })
    ).ok(),
  ).toBe(true);
  expect(
    (
      await page.request.post('/api/test/relocate-ship', {
        data: { shipId: phoenixId, bodyId: wild!.id },
      })
    ).ok(),
  ).toBe(true);

  // 11. Recolonisation par l'UI : le manifeste est visible, la coque est
  // consommée, l'héritage garde ses IDs et les compteurs repartent à zéro.
  await page.reload();
  await expect(page.getByRole('navigation', { name: 'Main' })).toBeVisible();
  await page.getByRole('navigation', { name: 'Main' }).getByRole('button', { name: 'Galaxy' }).click();
  await expect(page.getByTestId('galaxy-canvas')).toBeVisible();
  await page.getByLabel('Galaxy contact index').selectOption(`ship:${phoenixId}`);
  const phoenixPanel = page.getByRole('complementary', { name: phoenixName });
  await expect(phoenixPanel).toBeVisible();
  await openTab(phoenixPanel, 'Cabin');
  const settlers = phoenixPanel.getByRole('list', { name: 'Who travels' });
  await expect(settlers).toBeVisible();
  expect(await partyTotal(settlers)).toBeCloseTo(200, 1);
  await shot(page, 'col-06-extinct-recolonization-ready');
  await phoenixPanel.getByRole('button', { name: 'Colonize', exact: true }).click();
  await page.getByRole('button',{name:'Confirm establishment'}).click()
  await expect(page.getByRole('timer', { name: /^Colony establishment/ }).first()).toBeVisible()
  await expect
    .poll(
      async () => {
        const me = (await page.request.get('/api/me').then((r) => r.json())) as {
          planets: { id: string }[];
        };
        return me.planets.some((planet) => planet.id === wild!.id);
      },
      { timeout: 90_000 },
    )
    .toBe(true);

  const reborn = (await page.request
    .get(`/api/planets/${wild!.id}`)
    .then((r) => r.json())) as {
    population: number;
    pyramid: { children: number; actives: number; seniors: number };
    graceUntil: string | null;
    buildings: { id: string; key: string }[];
  };
  expect(reborn.population).toBe(200);
  expect(reborn.pyramid).toEqual(secondManifest);
  expect(reborn.graceUntil).toBeTruthy();
  expect(
    reborn.buildings
      .filter((building) => inheritedBuildingIds.includes(building.id))
      .map((building) => building.id)
      .sort(),
  ).toEqual(inheritedBuildingIds);
  const rebornIntel = (await page.request
    .get(`/api/bodies/${wild!.id}/intel`)
    .then((r) => r.json())) as {
    intel: {
      demographicHistory: {
        deaths: { children: number; actives: number; seniors: number };
        exodus: { children: number; actives: number; seniors: number };
      };
    };
  };
  expect(rebornIntel.intel.demographicHistory).toEqual({
    deaths: { children: 0, actives: 0, seniors: 0 },
    exodus: { children: 0, actives: 0, seniors: 0 },
  });
  await page.reload();
  await expect(page.getByRole('navigation', { name: 'Main' })).toBeVisible();
  await page.getByRole('navigation', { name: 'Main' }).getByRole('button', { name: wild!.name }).click();
  await expect(page.getByText(/Colony grace until/)).toBeVisible();
  await shot(page, 'col-07-recolonized-windfall');
});
