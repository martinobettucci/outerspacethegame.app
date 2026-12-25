/** @verifies docs/BACKLOG.md#O1-52 | docs/BACKLOG.md#O1-62 | docs/DESIGN_SYSTEM_APP.md §14.109 | docs/DAT.md §14.93 | docs/MANUAL_PLAN.md §10.93 */
import { expect, type Locator, type Page } from '@playwright/test';

/** Walks the bridge with the pointer and the keyboard, in either language.
 * Panels are found by their place on the bridge, never by their words, so
 * the English and the French pass open exactly the same screens. */
export type Lang = 'en' | 'fr';
export type Visit = (station: string) => Promise<void>;

export const rail = (page: Page) => page.locator('.ls-command-rail');

export async function speak(page: Page, lang: Lang) {
  await page.getByRole('button', { name: /^(Bridge settings|Réglages de passerelle)$/ }).click();
  await page.getByRole('radio', { name: lang === 'fr' ? 'Français' : 'English', exact: true }).click();
  await expect(rail(page)).toHaveAccessibleName(lang === 'fr' ? 'Navigation principale' : 'Main');
}

async function each(buttons: Locator, act: (button: Locator, index: number) => Promise<void>, most = 12) {
  const count = Math.min(await buttons.count(), most);
  for (let i = 0; i < count; i++) {
    const button = buttons.nth(i);
    if (await button.isVisible() && await button.isEnabled()) await act(button, i);
  }
}

export async function tour(page: Page, lang: Lang, visit: Visit) {
  const fr = lang === 'fr';
  const nav = rail(page);
  const go = async (en: string, french: string) => {
    await nav.getByRole('button', { name: new RegExp('^' + (fr ? french : en)) }).click();
    await page.waitForTimeout(900);
  };
  const dialog = page.getByRole('dialog');
  const leave = async () => {
    // In the hull and the warehouse the first Escape closes the open dossier.
    await expect(async () => {
      await page.keyboard.press('Escape');
      await expect(dialog).toHaveCount(0, { timeout: 700 });
    }).toPass({ timeout: 10_000 });
  };
  /** The dossier of each article carries its note and its commands. */
  const dossiers = async (station: string) => {
    await each(dialog.locator('.cmd-cell-grid button, .cmd-slot-cell, .cmd-cargo-cell, .cmd-vehicle-bank button'), async (cell, i) => {
      await cell.click();
      await visit(station + ' dossier ' + i);
    }, 60);
  };

  await visit('settings');
  await leave();

  await go('Galaxy', 'Galaxie');
  await visit('galaxy');

  await nav.locator('.world-ports').getByRole('button').first().click();
  const planet = page.locator('.planet-plaque');
  await expect(planet).toBeVisible({ timeout: 30_000 });
  await expect(page.locator('.ls-card-dock article').first()).toBeVisible({ timeout: 30_000 });
  await visit('planet');
  await planet.getByRole('button').nth(1).click();
  await expect(dialog).toBeVisible();
  await visit('planet statistics');
  await leave();
  await page.locator('.planet-tech-trigger').click();
  await expect(dialog).toBeVisible();
  await visit('technologies');
  await each(dialog.locator('.tech-tree-node'), async (node, i) => {
    await node.click();
    await visit('technology ' + i);
  }, 40);
  await leave();
  const surface = page.getByRole('group', { name: fr ? 'Cases de la planète' : 'Planet surface tiles' });
  await each(surface.getByRole('button'), async (tile, i) => {
    const name = (await tile.getAttribute('aria-label')) ?? (await tile.innerText());
    if (!/ [LN]\d/.test(name)) return;
    await tile.press('Enter');
    await page.waitForTimeout(500);
    await visit('building ' + i);
    const store = page.locator('.ls-button--accent[aria-haspopup=dialog]:visible').first();
    if (await dialog.count() === 0 && await store.count() && /warehouse|entrepôt/i.test(name)) {
      await store.click();
      await expect(dialog).toBeVisible();
      await visit('warehouse');
      await dossiers('warehouse');
      await leave();
    }
    await page.keyboard.press('Escape');
  }, 24);

  await go('Fleet', 'Flotte');
  await expect(page.locator('.fleet-choice').first()).toBeVisible({ timeout: 20_000 });
  const ships = Math.min(await page.locator('.fleet-choice').count(), 4);
  for (let i = 0; i < ships; i++) {
    await go('Fleet', 'Flotte');
    await page.locator('.fleet-choice').nth(i).click();
    await page.waitForTimeout(500);
    await visit('fleet ' + i);
    const command = page.locator('.atg-fleet-actions > .ls-button--accent').last();
    if (!await command.count()) continue;
    await command.click();
    const helm = page.locator('.galaxy-panel--ship');
    await expect(helm).toBeVisible({ timeout: 20_000 });
    await page.waitForTimeout(700);
    await visit('ship ' + i);
    await each(helm.locator('.helm-index').getByRole('button'), async (bank, n) => {
      await bank.click();
      await page.waitForTimeout(400);
      await visit('ship ' + i + ' instrument ' + n);
    });
    for (const [n, opener] of [helm.locator('.helm-pair button[aria-haspopup=dialog]'), helm.locator('.flight-tape')].entries()) {
      const key = opener.first();
      if (!await key.count() || !await key.isEnabled()) continue;
      await key.click();
      await expect(dialog.first()).toBeVisible({ timeout: 20_000 });
      await page.waitForTimeout(700);
      await visit('ship ' + i + (n ? ' programme' : ' hull'));
      if (!n) await dossiers('ship ' + i + ' hull');
      await leave();
    }
  }

  await go('Defense', 'Défense');
  await each(page.locator('.def nav').first().getByRole('button'), async (tab, i) => {
    await tab.click();
    await page.waitForTimeout(700);
    await visit('defense ' + i);
  });

  await go('Market', 'Marché');
  await each(page.locator('.market-tabs').getByRole('button'), async (tab, i) => {
    await tab.click();
    await page.waitForTimeout(700);
    await visit('market ' + i);
  });

  await go('Exchange', 'Bourse');
  await each(page.locator('main,[role=region]').getByRole('tab'), async (tab, i) => {
    await tab.click();
    await page.waitForTimeout(700);
    await visit('exchange ' + i);
  });

  await go('Comms', 'Communications');
  await each(page.locator('.dip-tabs').getByRole('tab'), async (tab, i) => {
    await tab.click();
    await page.waitForTimeout(700);
    await visit('comms ' + i);
  });
  await go('Factions', 'Factions');
  await visit('factions');

  await nav.locator('.ls-command-rail__group--codex').getByRole('button').first().click();
  await expect(dialog).toBeVisible();
  await visit('first watch');
  await leave();
}
