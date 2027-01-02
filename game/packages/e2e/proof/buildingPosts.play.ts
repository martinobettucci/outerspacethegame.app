/** @verifies docs/BACKLOG.md#O1-110 | docs/DESIGN_SYSTEM_APP.md §14.196 */
/** @spec docs/BACKLOG.md#O2-51 | docs/DESIGN_GUIDE.md §4.3 | docs/DAT.md §14.155 */
/** @verifies docs/BACKLOG.md#O2-51 | docs/DESIGN_GUIDE.md §4.3 | docs/DAT.md §14.155 */
/** @verifies docs/DESIGN_SYSTEM_APP.md §14.159 | docs/MANUAL_PLAN.md §10.136
 * A fresh copy of the conquest posts career at TIME_SCALE=1 for every view.
 * The depot has a keeper. A captain chooses a second person for the ore mine. */
import { expect, test, type Locator } from '@playwright/test';
import { board, reach, screen, t } from './conquestBridge';
import { tabTo } from './tabTo';
import { wheelTo } from './wheelTo';
import { blockOf, openBlock } from '../tests/panelBlocks';

test.use(screen);
const touch = process.env.ATG_PHONE === '1';
const number = (value: string) => Number(value.replace(',', '.'));

test('A permanent post changes the output by the amount in the review', async ({ page }, info) => {
  test.setTimeout(360_000);
  page.setDefaultTimeout(40_000);
  const errors: string[] = [];
  const b = await board(page, info, 'atlas-30476766', errors);
  const tiles = page.getByRole('group', { name: t('Planet surface tiles', 'Cases de la planète') });
  const panel = page.locator('.ls-building-panel');
  const post = panel.getByTestId('building-post');
  const review = page.getByTestId('spend-review');
  const read = async (target: Locator) => {
    await expect(target).toBeVisible();
    if (touch) await target.tap();
    else {
      // The card can be a long way down a hand built by opening pods.
      const middle = page.viewportSize()!.height / 2;
      for (let turn = 0; turn < 80; turn++) {
        const box = await target.boundingBox();
        if (!box) break;
        const away = box.y + box.height / 2 - middle;
        if (Math.abs(away) < middle) break;
        await page.mouse.move(box.x + box.width / 2, middle);
        await page.mouse.wheel(0, Math.max(-700, Math.min(700, away)));
        await page.waitForTimeout(120);
      }
      await wheelTo(target);
    }
    await expect(target).toBeInViewport();
  };
  const open = async (name: RegExp) => {
    await tabTo(tiles.getByRole('button', { name }).first());
    await page.keyboard.press('Enter');
    await expect(panel).toBeVisible();
  };
  const close = async (target: Locator) => {
    await page.keyboard.press('Escape');
    await expect(target).toHaveCount(0);
  };
  await b.press(b.nav.getByRole('button', { name: /Rysh/ }));
  await expect(tiles).toBeAttached({ timeout: 45_000 });

  await open(/depot|dépôt/i);
  await openBlock(panel, 'post', b.press);
  await expect(post).toContainText(t('In charge', 'En poste'));
  await read(post.locator('.atg-portrait'));
  await expect(post.locator('b')).toContainText('%');
  await b.shot('1-depot');
  await close(panel);

  // The number comes from the forecast in the panel, not from the card.
  await open(/mine [LN]3/i);
  const production = blockOf(panel, 'make').locator('.shift-forecast tr[data-made=true] td').first();
  const output = async () => number(await production.innerText());
  const before = await output();
  expect(before).toBeGreaterThan(0);
  await openBlock(panel, 'post', b.press);
  await expect(post).toContainText(t('Open post', 'Poste libre'));
  await expect(post.locator('h4')).toContainText(t(/engineer or scientist/i, /ingénieur ou scientifique/i));
  await read(post.locator('h4'));
  await b.shot('2-vacant');
  await reach(b, post.locator('summary'));
  const choice = post.locator('.building-post__choice').filter({ hasText: '→' }).first();
  await expect(choice).toBeVisible();
  const person = (await choice.locator('strong').innerText()).trim();
  const gain = await choice.locator('b').innerText();
  const prediction = await choice.getByTestId('post-result').innerText();
  const [, from, to] = prediction.match(/([\d.,]+)\s*→\s*([\d.,]+)/)!;
  expect(number(from!)).toBe(before);
  expect(number(to!)).toBeGreaterThan(before);
  if (!touch) await wheelTo(choice);
  else await tabTo(choice);
  await b.shot('3-choice');

  await b.press(choice);
  await expect(review).toContainText(t('Permanent assignment', 'Affectation définitive'));
  await expect(review).toContainText(gain);
  await expect(review).toContainText(prediction);
  const confirm = review.locator('.unlock-confirm');
  await expect(confirm).toHaveAttribute('aria-disabled', 'true');
  await read(review.getByTestId('post-result'));
  await b.shot('3b-permanent');
  await close(review);
  expect(await output()).toBe(before);
  await b.press(choice);
  await b.press(review.getByRole('checkbox', { name: t('I confirm this choice', 'Je confirme ce choix') }));
  await expect(confirm).toHaveAttribute('aria-disabled', 'false');
  await b.shot('4-review');
  await b.press(confirm);
  await expect(review).toHaveCount(0);
  await expect(post.locator('strong')).toHaveText(person);
  await expect(post.locator('b')).toHaveText(gain);
  await expect(post.locator('.atg-portrait')).toBeVisible();
  await expect.poll(output).toBe(number(to!));
  await read(production);
  await b.shot('5-production');
  await read(post.locator('strong'));
  await b.shot('5b-holder');

  await openBlock(panel, 'change', b.press);
  await reach(b, b.button(t('Demolish', 'Démolir'), panel));
  const loss = review.getByText(t('You will lose ' + person + ' for good', 'vous perdez définitivement ' + person));
  await read(loss);
  await b.shot('6-loss');
  await b.press(review.locator('.unlock-cancel'));
  await expect(review).toHaveCount(0);
  await expect(post.locator('strong')).toHaveText(person);
  await close(panel);

  // The level review still has its own cost and no appointment field.
  await open(/mine [LN]1/i);
  await openBlock(panel, 'change', b.press);
  await reach(b, b.button(t(/^Level up/, /^Améliorer/), panel));
  await expect(review).toBeVisible();
  await expect(review.getByRole('textbox')).toHaveCount(0);
  await expect(review.locator('.unlock-confirm')).toBeVisible();
  await b.shot('7-level');
  await close(review);
  await close(panel);

  await b.press(b.button(t('Market', 'Marché'), b.nav));
  await b.press(b.button(t('Recruitment', 'Recrutement')));
  const card = page.locator('.roster-card').filter({ hasText: person }).filter({ hasText: /mine · Rysh/i });
  await read(card.locator('strong'));
  await expect(card).toContainText(t('Serves at', 'En poste'));
  await b.shot('8-roster');
  expect(errors).toEqual([]);
});
