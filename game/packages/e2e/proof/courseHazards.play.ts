/** @verifies docs/BACKLOG.md#O2-26 | docs/FLIGHT.md §8/21 | docs/GAME_BOOK.md §22 | docs/DESIGN_SYSTEM_APP.md §14.5 | docs/MANUAL_PLAN.md §5 */
/** @spec docs/BACKLOG.md#O2-26 | docs/FLIGHT.md §21 | docs/GAME_BOOK.md §22 | docs/DESIGN_GUIDE.md §8.8/10.4 | docs/DESIGN_SYSTEM_APP.md §14.5 | docs/MANUAL_PLAN.md §5 */
import { expect, test } from '@playwright/test';

if (process.env.ATG_SMALL_VIEW === '1')
  test.use({ viewport: { width: 1152, height: 720 }, contextOptions: { reducedMotion: 'reduce' } });

test('read a known field, change the proposal, fly and compare hull readings from the bridge', async ({ page }, info) => {
  test.slow();
  page.setDefaultTimeout(150_000);
  const errors: string[] = [];
  page.on('pageerror', e => errors.push(e.message));
  const key = (name:string) => page.keyboard.press(name);
  const button = (name:string) => page.getByRole('button', {name, exact:true});
  const shot = (name:string) => page.screenshot({ path: info.outputPath(name + '.jpeg'), type:'jpeg', quality:94 });
  await page.goto('/');
  if (process.env.ATG_SMALL_VIEW === '1') await button('CRT picture').click();
  await button('No account? Awaken a new Sovereign').click();
  await page.getByLabel('E-mail', {exact:true}).click();
  await page.keyboard.type('alder-hazards@atg.local');
  await key('Tab');
  await page.keyboard.type(crypto.randomUUID());
  await page.getByLabel('Sovereign name', {exact:true}).click();
  await page.keyboard.type('Alder');
  await button('Awaken').click();
  const sun = page.locator('.galaxy-label[data-body=star]').first();
  await expect(sun).toBeVisible({timeout:90_000});
  const name = (await sun.locator('span').innerText()).trim();
  await button('Codex').click();
  await page.getByRole('button', {name:/Flight & settlement/}).click();
  const rule = page.getByRole('heading', {name:'Known hazards'});
  await page.getByText(/Each unshielded stellar field/).hover();
  await expect(page.getByText(/Match a debris code to the chart/)).toBeInViewport({timeout:20_000});
  await expect(rule).toBeInViewport({timeout:20_000});
  await shot('01-manual');
  await key('Escape');
  await button('Fleet').click();
  const fleet = page.getByRole('complementary', {name:'Fleet roster'});
  await fleet.getByRole('button', {name:/First hauler/i}).click();
  await button('Command ship').click();
  const hull = page.getByRole('region', {name:'Hull', exact:true});
  const visibleHp = async () => Number((await hull.innerText()).match(/([0-9.]+)\s*\/\s*[0-9.]+ HP/i)?.[1]);
  const initial = await visibleHp();
  expect(initial).toBeGreaterThan(0);
  await button('Send ship').click();
  await sun.click();
  const review = page.getByRole('dialog', { name:'Review course' });
  const hazards = review.getByRole('region', { name:'Known hazards' });
  await expect(hazards).toContainText(name, {timeout:20_000});
  await expect(hazards).toContainText(/field/i);
  await hazards.hover();
  await shot('02-plot');
  await button('Adjust course').click();
  await expect(review).not.toBeVisible({timeout:30_000});
  const target = button('Target ' + name);
  await expect(target).toBeInViewport({timeout:30_000});
  await target.press('Enter');
  await expect(hazards).toContainText(name, {timeout:20_000});
  const quote = await hazards.innerText();
  const loss = Number(quote.match(/Expected loss\s*·?\s*([0-9.]+) HP/i)?.[1]);
  expect(loss).toBeGreaterThan(0);
  await button('Launch').click();
  await expect(page.getByRole('progressbar', {name:'First hauler flight progress'})).toBeVisible({timeout:30_000});
  await shot('03-departure');
  await expect(hull).toContainText('HP/day', { timeout: 200_000 });
  const final = await visibleHp();
  expect(final).toBeLessThan(initial);
  expect(Math.abs(initial - final - loss)).toBeLessThan(1);
  console.log('Observed course', name, 'departure HP', initial, 'quoted loss', loss, 'first hover HP', final);
  await shot('04-hover');
  expect(errors).toEqual([]);
});

test('turn away inside a stellar field in French and read the wear already owed', async ({ page }, info) => {
  test.slow();
  const errors: string[] = [];
  page.on('pageerror', e => errors.push(e.message));
  const key = (name:string) => page.keyboard.press(name);
  const button = (name:string) => page.getByRole('button', {name, exact:true});
  const shot = (name:string) => page.screenshot({ path: info.outputPath(name + '.jpeg'), type:'jpeg', quality:94 });
  await page.goto('/');
  await button('No account? Awaken a new Sovereign').click();
  await page.getByLabel('E-mail', {exact:true}).click();
  await page.keyboard.type('maia-' + Date.now() + '@atg.local');
  await key('Tab');
  await page.keyboard.type(crypto.randomUUID());
  await page.getByLabel('Sovereign name', {exact:true}).click();
  await page.keyboard.type('Maia');
  await button('Awaken').click();
  const sun = page.locator('.galaxy-label[data-body=star]').first();
  await expect(sun).toBeVisible({timeout:90_000});
  const star = (await sun.locator('span').innerText()).trim();
  const home = (await page.locator('.galaxy-label--owned span').first().innerText()).trim();
  await button('Bridge settings').click();
  await page.getByRole('radio', {name:'Français', exact:true}).click();
  await key('Escape');
  await key('f');
  await page.getByRole('complementary', {name:'Liste des vaisseaux'}).getByRole('button', {name:/First hauler|Premier cargo/i}).click();
  await button('Commander le vaisseau').click();
  await button('Envoyer le vaisseau').click();

  const choose = async (target:string) => {
    const list = page.getByRole('combobox', {name:'Choisir la destination', exact:true});
    const options = (await list.getByRole('option').allTextContents()).map(s => s.trim());
    const steps = options.findIndex(s => s.startsWith(target));
    expect(steps).toBeGreaterThan(0);
    await list.click();
    await expect(list).toBeFocused();
    await key('Home');
    for (let i = 0; i < steps; i++) await key('ArrowDown');
    await key('Enter');
  };
  const review = page.getByRole('dialog', {name:'Vérifier la route'});
  const hazards = review.getByRole('region', {name:'Dangers connus'});
  await choose(star);
  await expect(hazards).toContainText('Perte prévue', {timeout:20_000});
  await expect(hazards).not.toContainText('Trajet déjà parcouru');
  await shot('01-aller');
  await button('Lancer').click();
  await button('Changer de cap').click();
  await choose(home);
  // The outer half of the course is empty. The owed wear appears by itself
  // in the open review when the ship enters the field.
  await expect(hazards.getByText('Trajet déjà parcouru')).toBeVisible({timeout:60_000});
  const owed = async () => Number((await hazards.innerText())
    .match(/Trajet déjà parcouru\s*([0-9]+(?:[.,][0-9]+)?)/)?.[1]?.replace(',', '.'));
  const first = await owed();
  expect(first).toBeGreaterThan(0);
  await expect.poll(owed).toBeGreaterThan(first);
  expect(await review.evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true);
  await shot('02-virage');
  await button('Lancer').click();
  await expect(review).toBeHidden();
  await expect(button('Changer de cap')).toBeVisible();
  const hull = page.getByRole('region', {name:'Coque', exact:true});
  const reading = async () => Number((await hull.innerText()).match(/([0-9]+(?:[.,][0-9]+)?)\s*\/\s*80/)?.[1]?.replace(',', '.'));
  // The gauge follows the next reading of the ship.
  await expect.poll(reading, { timeout:20_000 }).toBeLessThan(80);
  console.log('Turn owed', first, 'hull after the turn', await reading());
  await shot('03-retour');
  expect(errors).toEqual([]);
});
