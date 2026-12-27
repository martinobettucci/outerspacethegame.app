/** @verifies docs/BACKLOG.md#O1-68 | docs/DESIGN_SYSTEM_APP.md §14.120 */
/** @spec docs/BACKLOG.md#O6-42 | docs/OVERHAUL.md §O6.42 | docs/DESIGN_SYSTEM_APP.md §14.84 | docs/MANUAL_PLAN.md §10.65 */
/** @verifies docs/BACKLOG.md#O6-42 | docs/OVERHAUL.md §O6.42 | docs/DESIGN_SYSTEM_APP.md §14.84 | docs/MANUAL_PLAN.md §10.65 */
/** @spec docs/BACKLOG.md#O6-17 | docs/OBSERVATORY.md §1–4 | docs/SCHEMA.md §079 | docs/BALANCE_LOG.md M1–M12 | docs/DESIGN_GUIDE.md §19 | docs/DAT.md §14.15 */
/** @verifies docs/BACKLOG.md#O6-17 | docs/OBSERVATORY.md §1–4 | docs/SCHEMA.md §079 | docs/BALANCE_LOG.md M1–M12 | docs/DESIGN_GUIDE.md §19 | docs/DAT.md §14.15 */
import { expect, test } from '@playwright/test';
test.use({ viewport: { width: 1366, height: 840 } });
test('Pay the census price, inspect a real recruit and witness a mandate on Relay', async ({
  page,
}, info) => {
  test.setTimeout(180000);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  const key = (value: string) => page.keyboard.press(value);
  const button = (name: string | RegExp) =>
    page.getByRole('button', { name, exact: typeof name === 'string' });
  const shot = async (name: string) => {
    await page.screenshot({ path: info.outputPath(name + '.jpeg'), type: 'jpeg', quality: 94 });
    expect(errors).toEqual([]);
  };
  const nav = page.getByRole('navigation', { name: 'Main' });
  const login = async () => {
    await page.getByLabel('E-mail', { exact: true }).click();
    await page.keyboard.type('flight-2628@atg.local');
    await key('Tab');
    await page.keyboard.type('OrbitStage-47');
    await key('Enter');
    await expect(nav).toBeVisible();
  };
  await page.goto('/');
  await login();
  const home = nav.getByRole('button', { name: /Ornev/ });
  await expect(home).toBeVisible();
  await key('m');
  await button('Recruitment').click();
  const roster = page.locator('.roster-card');
  const pays = page.getByRole('combobox', { name: 'Pay with' });
  const open = button(/^Open pod/);
  await expect(open).toBeEnabled();
  await shot('01-eligible');
  const rare = /rare|epic|legendary/i;
  let recruited = await roster.count();
  let eligible = (await roster.filter({ hasText: rare }).count()) > 0;
  for (const name of [
    'Ore',
    'Ore',
    'Ore',
    'Carbon',
    'Silicon',
    'Light steel',
    'Fuel cells',
    'Hydrogen',
    'Water',
    'Ore',
  ]) {
    if (eligible) break;
    const lines = await pays.getByRole('option').allTextContents();
    const i = lines.findIndex((t) => t.toLocaleLowerCase().startsWith(name.toLocaleLowerCase() + ' —'));
    if (i < 0) continue;
    await pays.click();
    await key('Home');
    for (let n = 0; n < i; n++) await key('ArrowDown');
    await key('Enter');
    await expect(pays.locator('option:checked')).toHaveText(lines[i]!);
    await open.click();
    await page.waitForTimeout(600);
    const status = page.locator('.ops-notice');
    await expect(status).toContainText(/Pod opened|Recruitment refused/);
    if ((await status.innerText()).includes('refused')) continue;
    await expect(roster).toHaveCount(recruited + 1);
    await shot('02-officer-' + recruited);
    recruited++;
    eligible = rare.test(await page.locator('.pod-reveal__heading').innerText());
  }
  await shot('03-candidates');
  // No role assignment, gift, override or seeded recruit. A whole
  // cohort without a governor is a measured outcome, never an appointment.
  test.skip(!eligible, 'No governor-grade officer in these actual paid pods');
  await home.click();
  const room = page.getByRole('region', { name: 'Governance' });
  const chooser = room.getByRole('combobox', { name: 'Install governor (PERMANENT)' });
  await expect(chooser).toBeVisible();
  await chooser.click();
  await key('Home');
  await key('ArrowDown');
  await key('Enter');
  const label = await chooser.locator('option:checked').innerText();
  expect(label).toMatch(rare);
  // The room gives the same facts as the list, with the figure on its own line.
  const facts = label.split(' · ');
  const officer = [facts.slice(0, 3).join(' · '), ...facts.slice(3)];
  await button('Preview mask').click();
  const preview = room.getByTestId('governance-preview');
  await expect(preview).toContainText('lost');
  const confirm = room.getByRole('textbox', { name: /Type the planet name/ });
  await confirm.click();
  await page.keyboard.type('Orne');
  await expect(button('Install forever')).toBeDisabled();
  await shot('04-mask');
  await page.keyboard.type('v');
  await expect(button('Install forever')).toBeEnabled();
  await key('Tab');
  await expect(button('Install forever')).toBeFocused();
  await key('Enter');
  for (const fact of officer) await expect(room).toContainText(fact);
  await expect(room.getByTestId('governance-g')).toContainText('1/');
  await shot('05-in-office');
  await button('News TV').click();
  const tv = page.getByRole('region', { name: 'Relay news receiver' });
  await expect(tv).toContainText('Governor appointed', { timeout: 20000 });
  await button('Full report').click();
  await expect(tv).toContainText('as governor on Ornev');
  await shot('06-breaking');
  await button('Close TV').click();
  await button('Log out').click();
  await login();
  await home.click();
  for (const fact of officer) await expect(room).toContainText(fact);
  await expect(room.getByTestId('governance-g')).toContainText('1/');
  await expect(room).toContainText('all required posts covered without it');
  const controls = async (label:string) => {
    const tools = page.getByRole('region',{name:label, exact:true}).getByRole('button');
    await expect(tools).toHaveCount(3);
    await tools.first().hover();
    for(const action of await tools.all()){
      await expect(action).toBeInViewport();
      await expect(action).toHaveCSS('white-space','nowrap');
      expect(await action.evaluate(el => el.scrollWidth <= el.clientWidth+1)).toBe(true);
    }
  };
  await controls('Colony diplomacy');
  await shot('07-permanent');
  await button('Bridge settings').click();
  await page.getByRole('radio',{name:'Français', exact:true}).click();
  await key('Escape');
  const fr = page.getByRole('region',{name:'Gouvernance', exact:true});
  await expect(fr).toContainText('tous les postes requis sont couverts sans lui');
  await expect(fr).toContainText(/(?:rare|épique|légendaire) · (?:peuple )?(?:Humain|Forgé|Vess)/i);
  await expect(fr).not.toContainText(/\b(?:scientist|engineer|human|forged|legendary|epic|merchant|militarist)\b/i);
  await controls('Diplomatie de la colonie');
  await shot('08-mandat');
});
