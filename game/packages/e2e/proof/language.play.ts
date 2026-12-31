/** @verifies docs/BACKLOG.md#O1-55 | docs/BOURSE.md §9 | docs/BROADCAST.md §§7.2/7.4 | docs/DESIGN_SYSTEM_APP.md §14.21 | docs/MANUAL_PLAN.md §10.32 */
/** @spec docs/BACKLOG.md#O6-34 | docs/DESIGN_GUIDE.md §1 | docs/OVERHAUL.md §O6.34 | docs/DESIGN_SYSTEM_APP.md §14.56 | docs/MANUAL_PLAN.md §10.34 | docs/DAT.md §2.7 */
/** @verifies docs/BACKLOG.md#O6-34 | docs/DESIGN_GUIDE.md §1 | docs/OVERHAUL.md §O6.34 | docs/DESIGN_SYSTEM_APP.md §14.56 | docs/MANUAL_PLAN.md §10.34 | docs/DAT.md §2.7 */
/** @spec docs/BACKLOG.md#O1-40 | docs/DESIGN_SYSTEM_APP.md §§14.47/14.54 | docs/BROADCAST.md §7.4 | docs/OVERHAUL.md §O1.40 | docs/MANUAL_PLAN.md §10.32 */
/** @verifies docs/BACKLOG.md#O1-40 | docs/DESIGN_SYSTEM_APP.md §§14.47/14.54 | docs/BROADCAST.md §7.4 | docs/OVERHAUL.md §O1.40 | docs/MANUAL_PLAN.md §10.32 */
/** @verifies docs/BACKLOG.md#O1-57 | docs/DESIGN_SYSTEM_APP.md §14.241 */
import { assertPublicTime } from '../../client/src/i18n/timeDisplayAudit';
import { collectClipping } from '../tests/clipping';
import { test, expect } from '@playwright/test';
import { aboard, button, key, shot } from './channelSteps';

test.use({
  viewport:
    process.env.ATG_SMALL_VIEW === '1'
      ? { width: 1152, height: 720 }
      : process.env.ATG_FLOOR_VIEW === '1'
        ? { width: 1280, height: 800 }
        : { width: 1440, height: 900 },
});
test('Follow the same player through each station and the television', async ({ page }, proof) => {
  test.setTimeout(280000);
  // The histories are the same age in game days. The account shield
  // uses human days and remains active on the accelerated test career.
  const atParity = Number(process.env.TIME_SCALE ?? 1) === 1;
  const samples = {
    star: [
      ['Sector chart', 'Contact index'],
      ['Carte du secteur', 'Répertoire des contacts'],
    ],
    colony: [
      [
        'Back to galaxy',
        'Technology DNA',
        'temperate',
        'Oxygen',
        'basic',
        'Shift efficiency',
        'Probe pad',
        'placeable',
      ],
      [
        'Retour à la galaxie',
        'ADN technologique',
        'tempéré',
        'Oxygène',
        'de base',
        'Rendement de l’équipe',
        'rampe de sondes',
        'prêt à placer',
      ],
    ],
    fleet: [
      ['Orbital command', 'Drive idle', 'metamorphic hull'],
      ['Commandement orbital', 'Moteur à l’arrêt', 'coque métamorphe'],
    ],
    defense: [
      ['Garrison', 'Reports', 'At the dock', atParity ? 'Shield expired' : 'Founder shield'],
      ['Garnison', 'Rapports', 'À quai', atParity ? 'Bouclier expiré' : 'Bouclier fondateur'],
    ],
    market: [
      ['Port authority', 'Census', 'Auctions', 'Oxygen', 'basic'],
      ['Capitainerie', 'Recensement', 'Enchères', 'Oxygène', 'de base'],
    ],
    exchange: [
      ['Galactic Exchange', 'Quantity', 'Depots'],
      ['Bourse galactique', 'Quantité', 'Dépôts'],
    ],
    comms: [
      ['Signals', 'Charts', 'Access', '0 open', '0 waiting'],
      ['Signaux', 'Cartes', 'Accès', '0 ouverts', '0 en attente'],
    ],
    factions: [
      ['Membership and invitations', 'Founding requirements', 'Visit your colony'],
      ['Adhésion et invitations', 'Conditions de fondation', 'Visiter votre colonie'],
    ],
  } as const;
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await aboard(page, 'exchange-176');
  const nav = page.getByRole('navigation', { name: /^(Main|Navigation principale)$/ });
  async function photo(id: string) {
    await page.waitForTimeout(1250);
    await shot(page, proof, id);
    await assertPublicTime(page.locator('body'), {
      lang: id.startsWith('fr-') ? 'fr' : 'en',
      forbiddenRate: Number(process.env.TIME_SCALE ?? 1),
    });
    // Observe the ink bounds only. Gameplay uses the public controls.
    const clipped = await page.locator('body').evaluate(collectClipping);
    if (clipped.length) console.log('CLIPPING', id, JSON.stringify(clipped));
    expect.soft(clipped, id + ' clipped controls').toEqual([]);
    console.log('SCREEN', id, JSON.stringify((await page.locator('body').innerText()).slice(0, 3200)));
  }
  await expect(nav).toBeVisible();
  for (const lang of ['en', 'fr'] as const) {
    const fr = lang === 'fr';
    if (fr) {
      await button(page, 'Bridge settings').click();
      await page.getByRole('radio', { name: 'Français', exact: true }).click();
      await expect(nav).toHaveAccessibleName('Navigation principale');
      await photo('fr-controls');
      await key(page, 'Escape');
    }
    const opener = button(page, fr ? 'Durées' : 'Durations');
    await opener.click();
    const table = page.getByRole('dialog', { name: fr ? 'Durées' : 'Durations' }).getByRole('table');
    await expect(table).toBeVisible();
    await expect(table.getByRole('row')).toHaveCount(4);
    await expect(table.getByRole('columnheader')).toHaveText(
      fr ? ['Temps de jeu', 'Temps réel'] : ['Game time', 'Real time'],
    );
    await expect(table.getByRole('rowheader').nth(1)).toHaveAccessibleName(
      fr ? '1 jour de jeu' : '1 game day',
    );
    const base = Number(process.env.TIME_SCALE ?? 1);
    if (base === 1 || base === 3600) {
      const real =
        base === 1
          ? fr
            ? ['1 heure', '1 jour', '7 jours']
            : ['1 hour', '1 day', '7 days']
          : fr
            ? ['1 seconde', '24 secondes', '2 minutes 48 secondes']
            : ['1 second', '24 seconds', '2 minutes 48 seconds'];
      for (const [index, name] of real.entries())
        await expect(table.getByRole('cell').nth(index)).toHaveAccessibleName(name);
    }
    await photo(lang + '-durations');
    if (fr) await button(page, 'Fermer les durées').click();
    else await key(page, 'Escape');
    await expect(opener).toBeFocused();
    for (const [id, title] of [
      ['star', fr ? 'Galaxie' : 'Galaxy'],
      ['colony', 'Zemi'],
      ['fleet', fr ? 'Flotte' : 'Fleet'],
      ['defense', fr ? 'Défense' : 'Defense'],
      ['market', fr ? 'Marché' : 'Market'],
      ['exchange', fr ? 'Bourse' : 'Exchange'],
      ['comms', fr ? 'Communications' : 'Comms'],
      ['factions', 'Factions'],
    ] as const) {
      const station = button(nav, new RegExp('^' + title));
      await station.click();
      await photo(lang + '-' + id);
      await expect(page.locator('html')).toHaveAttribute('lang', lang);
      if (id === 'colony') {
        // With proportional losses the telescope can keep its shift.
        const state = page.locator('.ls-efficiency__state');
        await expect(state).toHaveText(fr ? /^(?:[1-9]\d* EN SERVICE|À L’ARRÊT)$/i : /^(?:[1-9]\d* ONLINE|OFFLINE)$/i);
      }
      const screen = (await page.locator('body').innerText()).toLowerCase().replace(/\s+/gu, ' ');
      for (const label of samples[id][fr ? 1 : 0])
        expect
          .soft(screen.includes(label.toLowerCase()), lang + ' ' + id + ' missing ' + label)
          .toBe(true);
      for (const other of samples[id][fr ? 0 : 1])
        expect
          .soft(screen.includes(other.toLowerCase()), lang + ' ' + id + ' leaked ' + other)
          .toBe(false);
    }
    await button(nav, fr ? 'Galaxie' : 'Galaxy').click();
    await key(page, 'n');
    await key(page, '1');
    const set = page.locator('#relay-receiver');
    const presets = set.getByRole('group', { name: fr ? 'Chaînes du téléviseur' : 'Channel presets' });
    async function checkReceiver(channel: number) {
      await expect(presets.getByRole('button')).toHaveCount(3);
      for (const [i, name] of ['Elias', 'Sable', 'Iri'].entries()) {
        const number = i + 1;
        const preset = presets.getByRole('button', {
          name: new RegExp('^' + (fr ? 'Chaîne' : 'Channel') + ' ' + number + ' ·'),
        });
        await expect(preset).toHaveAttribute('aria-keyshortcuts', String(number));
        await expect(preset).toHaveAttribute('aria-pressed', String(number === channel));
        await expect(preset.getByText(name, { exact: true })).toBeVisible();
      }
    }
    await checkReceiver(1);
    await expect(set.getByText(fr ? 'Rédaction' : 'Signal desk')).toBeVisible();
    await photo(lang + '-news');
    await presets.getByRole('button', { name: /Sable Nine/ }).click();
    await checkReceiver(2);
    await key(page, '3');
    await checkReceiver(3);
    await key(page, '4');
    await checkReceiver(3);
    await key(page, 'Escape');
    await expect(set).toHaveCount(0);
    await button(nav, 'Codex').click();
    await photo(lang + '-manual');
    await key(page, 'Escape');
    await button(nav, fr ? 'Formation' : 'First watch').click();
    await photo(lang + '-school');
    await key(page, 'Escape');
  }
  await Promise.all([
    page.waitForEvent('load'),
    page.getByRole('link', { name: 'Revenir à la passerelle' }).click(),
  ]);
  await expect(nav).toHaveAccessibleName('Navigation principale');
  await photo('fr-return');
  expect(errors).toEqual([]);
});
