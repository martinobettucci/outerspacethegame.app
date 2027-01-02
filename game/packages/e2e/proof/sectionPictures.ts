/** @spec docs/BACKLOG.md#O1-105 | docs/MOVEMENTS.md §§01–03, 30–31 | docs/ANIMATION.md §25 | docs/DAT.md §14.175 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.176 | docs/MANUAL_PLAN.md §10.153 */
/** @verifies docs/BACKLOG.md#O1-105 | docs/MOVEMENTS.md §§01–03, 30–31 | docs/ANIMATION.md §25 | docs/DAT.md §14.175 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.176 | docs/MANUAL_PLAN.md §10.153 */
import { expect, type Locator, type TestInfo } from '@playwright/test';
import { waterPlant } from '../../client/src/i18n/waterPlant';
import { button, shot } from './channelSteps';
import type { Lang } from './views';

type Press = (target: Locator) => Promise<void>;

/** Enter and leave in Machinery. Hold the same stroke for the pair and
 * the two angles, including when a slow crew has just begun its shift. */
export async function sectionPictures(monitor: Locator, press: Press, info: TestInfo, tag: string, lang: Lang) {
  const page = monitor.page(), fr = lang === 'fr';
  const picture = async (label: string) => {
    await page.mouse.move(2, 2);
    await page.waitForTimeout(650);
    await expect(monitor.locator('.work-frame')).toHaveAttribute('data-signal', 'on');
    await expect(monitor).toHaveAttribute('data-motion', 'hold');
    await shot(page, info, tag + '-' + label);
  };
  const still = monitor.locator('.work-shutter');
  const whole = button(monitor, fr ? 'Ensemble' : 'Whole site');
  const section = button(monitor, fr ? 'Machines' : 'Machinery');
  await expect(section).toHaveAttribute('aria-pressed', 'true');
  await press(still);
  await expect(monitor).toHaveAttribute('data-motion', 'hold');
  await press(whole);
  await expect(whole).toHaveAttribute('aria-pressed', 'true');
  await picture('pair');
  await press(section);
  await expect(section).toHaveAttribute('aria-pressed', 'true');
  await picture('section');
  await press(button(monitor, fr ? 'Monter la caméra' : 'Raise camera'));
  const turn = button(monitor, fr ? 'Tourner à droite' : 'Turn right');
  await press(turn);
  await press(turn);
  await picture('side-cut');
  await press(button(monitor, fr ? 'Recentrer' : 'Reset camera'));
  await press(still);
  await expect(monitor).toHaveAttribute('data-motion', 'live');
}

/** Use the visible names in their real tab order. On the phone a tap
 * selects the same item. Leave the description up for the photograph. */
export async function selectPart(monitor: Locator, press: Press, size: string, lang: Lang,
  names: string[], selected: readonly [string, string]) {
  const actions = waterPlant[lang];
  await press(button(monitor, actions.key));
  const keys = monitor.locator('.work-tools-list');
  await expect(keys.getByRole('button')).toHaveText(names);
  expect(await keys.evaluate(el => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1);
  const target = button(keys, selected[0]);
  expect(names).toContain(selected[0]);
  if (size === 'phone') await press(target);
  else {
    for (let n = 0; n <= names.indexOf(selected[0]); n++) await monitor.page().keyboard.press('Tab');
    await expect(target).toBeFocused();
    await monitor.page().keyboard.press('Enter');
  }
  await expect(monitor.getByRole('status')).toContainText(selected[1]);
  expect(await monitor.locator('.work-tool').evaluate(el => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1);
}
