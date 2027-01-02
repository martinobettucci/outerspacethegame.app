/** @verifies docs/BACKLOG.md#O1-79 | docs/AUDIO_PLAN.md §12.8 */
/** Selecting a ship asks for the voice of its pilot, in the language of the interface. The proof
 * is the requests seen by the page: it says which file is asked for, not how it sounds. */
import { expect, test, type Page } from '@playwright/test';
import { speak, type Lang } from './frenchTour.js';
import { registerSovereign, shot } from './lib.js';

const run = Date.now().toString(36);

interface Ship {
  id: string;
  hullCategory: string;
  hullSize: string | null;
  voice: { people: string; gender: string } | null;
}

/** Language-independent: the contact index is found by the ship it offers. */
async function pick(page: Page, id: string) {
  const value = 'ship:' + id;
  await page.locator(`select:has(option[value="${value}"])`).selectOption(value);
}

test('selecting a ship asks for the voice of its pilot in the language of the interface', async ({ page }) => {
  const asked: string[] = [];
  page.on('request', (request) => {
    const file = /\/audio\/radio\/(.+)\.(?:ogg|mp3)$/.exec(new URL(request.url()).pathname)?.[1];
    if (file) asked.push(file);
  });

  await registerSovereign(page, `e2e-voices-${run}@atg.local`, 'Vox');
  const { ships } = (await (await page.request.get('/api/fleet')).json()) as { ships: Ship[] };
  const hauler = ships.find((ship) => ship.hullCategory === 'cargo')!;
  const helm = ships.find((ship) => ship.hullCategory === 'personal')!;
  const { npcs } = (await (await page.request.get('/api/npcs')).json()) as {
    npcs: { people: string; gender: string; role: string; boundHostId: string | null }[];
  };
  const pilot = npcs.find((npc) => npc.role === 'pilot' && npc.boundHostId === hauler.id)!;
  expect(hauler.voice).toEqual({ people: pilot.people, gender: pilot.gender });

  const line = (lang: Lang) =>
    new RegExp(`^cargo-${hauler.hullSize}-${pilot.people}-${pilot.gender}-${lang}-select-[123]$`);
  for (const lang of ['en', 'fr'] as const) {
    await speak(page, lang);
    await page.keyboard.press('Escape');
    // The automatic helm first, so that the hauler is a new selection, then past its reply.
    await pick(page, helm.id);
    await expect.poll(() => asked.filter((file) => file.startsWith(`personal-human-androgynous-${lang}-select-`)))
      .not.toEqual([]);
    await page.waitForTimeout(5_000);
    asked.length = 0;
    await pick(page, hauler.id);
    await expect.poll(() => asked.filter((file) => line(lang).test(file))).not.toEqual([]);
    // No other voice is asked for this selection.
    expect(asked.filter((file) => !line(lang).test(file))).toEqual([]);
    await shot(page, `voices-${lang}-hauler`);
    await page.waitForTimeout(5_000);
  }
});
