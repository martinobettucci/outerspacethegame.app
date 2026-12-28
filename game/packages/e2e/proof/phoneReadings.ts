/** @spec docs/BACKLOG.md#O6-90 | docs/DAT.md §14.171 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.172 | docs/MANUAL_PLAN.md §10.150 */
/** @verifies docs/BACKLOG.md#O6-90 | docs/DAT.md §14.171 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.172 | docs/MANUAL_PLAN.md §10.150 */
import { expect, type Locator, type Page } from '@playwright/test';
import { wheelIn } from './views';

/** Open the named spine with a finger or the mouse. The arrow keys can
 * travel the whole rack even when only a few spines are on screen. */
export async function plan(page: Page, phone: boolean, name: string, state: 'unlockable' | 'placeable') {
  const cards = page.locator('.ls-card-dock article[data-plan]');
  const wanted = page.locator('.ls-card-dock article[data-plan="' + name + '"]');
  await expect(wanted).toHaveAttribute('data-state', state);
  const position = { x: 16, y: 48 };
  await page.mouse.move(2, 2);
  if (phone) await cards.first().tap({ position });
  else await cards.first().click({ position });
  await expect(cards.first()).toBeFocused();
  for (let i = 0, count = await cards.count(); i < count; i++) {
    if (await wanted.and(page.locator(':focus')).count()) break;
    await page.keyboard.press('ArrowRight');
  }
  await expect(wanted).toBeFocused();
  await expect(wanted).toBeInViewport();
  await page.keyboard.press('Enter');
}

// Resolve the target again after a live resize. The picture, its
// keyboard target and the heading can each update on a different frame.
export async function pickSite(page: Page, target: Locator, finger: boolean) {
  const canvas = page.getByTestId('planet-canvas').locator('canvas');
  await expect(target).toHaveCount(1, { timeout: 30_000 });
  await expect(target).toBeInViewport({ ratio: .99, timeout: 30_000 });
  const point = () => target.evaluate(node => {
    const picture = document.querySelector('.planet-canvas canvas')!;
    const bounds = picture.getBoundingClientRect();
    const box = node.getBoundingClientRect();
    const heading = document.querySelector('.planet-plaque')!.getBoundingClientRect();
    const x = box.x + box.width / 2, y = box.y + box.height / 2;
    const px = parseFloat((node as HTMLElement).style.getPropertyValue('--x'));
    const py = parseFloat((node as HTMLElement).style.getPropertyValue('--y'));
    // A clamped button is no proof of a hit at the centre of the model.
    if (box.top < heading.bottom - 1 || Math.abs(bounds.left + px - x) >= 1 ||
        Math.abs(bounds.top + py - y) >= 1 || document.elementFromPoint(x, y) !== picture) return null;
    return { x: x - bounds.x, y: y - bounds.y };
  });
  await expect.poll(point, { message: 'unclamped target clear of the header, on the picture' }).not.toBeNull();
  const position = (await point())!;
  expect(position).not.toBeNull();
  if (finger) await canvas.tap({ position });
  else await canvas.click({ position });
}

/** Opening a live building sheet on a narrow or scaled bridge. No
 * movement of the sheet or camera between opening and measurement. */
export async function openingReading(page: Page, plot: Locator, code: string) {
  const hint = page.getByTestId('first-steps-hint');
  const label = page.locator('.work-beacon').filter({ hasText: new RegExp('^' + code + '$') });
  const sheet = page.locator('.ls-building-panel'), stage = sheet.locator('.site-stage');
  const name = stage.locator('strong'), progress = stage.locator('.site-stage__share');
  await expect(progress).toHaveText(/\d+\s*%/);
  const read = async () => {
    for (const box of [name, stage.locator('ol'), progress]) await expect(box).toBeInViewport({ ratio: .99 });
    expect(await sheet.evaluate(panel => panel.scrollTop)).toBe(0);
  };
  await read();
  // On the fast clock the receipt may still be on screen at first.
  await expect(hint).toBeInViewport({ ratio: .99, timeout: 20_000 });
  await expect(label).toBeInViewport({ ratio: .99 });
  await expect(plot).toBeInViewport({ ratio: .99 });
  await read();
  const help = (await hint.boundingBox())!, site = (await plot.boundingBox())!, sign = (await label.boundingBox())!;
  const stageBox = (await name.boundingBox())!, top = (await sheet.locator('header').first().boundingBox())!;
  expect(help.y + help.height).toBeLessThanOrEqual(Math.min(site.y, sign.y) + 1);
  expect(stageBox.y).toBeGreaterThanOrEqual(top.y + top.height - 1);
  return { help, site, sign, stageBox, top, progress: await progress.boundingBox() };
}

/** The title can live in a common heading or above the local value.
 * Measure the actual ink inside the title, not just its grid track. */
export async function wholeHeading(ledger: Locator, frame: Locator, fr: boolean) {
  const title = ledger.locator('.ledger-figure small:visible, .ledger-head span:visible')
    .filter({ hasText: fr ? /^Consommé/u : /^Used\b/ }).first();
  // A full row can be taller than the glass on the bridge held sideways.
  await wheelIn(frame, title);
  await expect(title).toBeInViewport({ ratio: .99 });
  const result = await title.evaluate(node => {
    const box = node.getBoundingClientRect();
    const range = document.createRange();
    range.selectNodeContents(node);
    const lines = [...range.getClientRects()].filter(line => line.width > 0);
    return {
      lines: lines.length,
      loss: Math.max(0, ...lines.flatMap(line =>
        [box.left - line.left, line.right - box.right, box.top - line.top, line.bottom - box.bottom])),
    };
  });
  expect(result.lines).toBeGreaterThan(0);
  expect(result.lines).toBeLessThanOrEqual(2);
  expect(result.loss).toBeLessThanOrEqual(1);
}

export async function workAmounts(account: Locator, fr: boolean) {
  const amounts = account.locator('li > strong');
  await expect(amounts.first()).toHaveText(fr ? /pris sur/ : /taken of/);
  const readings = await account.locator('li').allTextContents();
  for (const text of readings) {
    expect(text).toMatch(/\d\s*(T|kg)\b/u);
    expect(text).not.toMatch(/[.,]\d{4,}\s*T\b/u);
  }
}
