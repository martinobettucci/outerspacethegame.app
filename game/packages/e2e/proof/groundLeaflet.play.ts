/** @spec docs/BACKLOG.md#O4-24 | docs/COMBAT.md §29.5 | docs/DAT.md §14.222 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.190, 14.208, 14.233 | docs/MANUAL_PLAN.md §10.211 */
/** @verifies docs/BACKLOG.md#O4-24 | docs/COMBAT.md §29.5 | docs/DAT.md §14.222 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.190, 14.208, 14.233 | docs/MANUAL_PLAN.md §10.211 */
/** A fresh conquest leaflet career at normal speed for each visit.
 * Both languages take all three roads. Each starts at the same alert. */
import { expect, test, type Locator } from '@playwright/test';
import { groundLabels } from '../../client/src/i18n/groundLabels';
import { collectClipping } from '../tests/clipping';
import { board, french, reach, roster, screen, secondBridge, t, type Bridge } from './conquestBridge';
import { wheelTo } from './wheelTo';

test.use(screen);
const touch = process.env.ATG_PHONE === '1';
const small = process.env.ATG_SMALL_VIEW === '1';
const labels = groundLabels(french ? 'fr' : 'en');
const { terms,action } = labels;
const chosen = touch ? terms.counter : small ? terms.refuse : terms.cede;
const station = (b:Bridge) => b.page.locator('.gd-station');
const review = (b:Bridge) => b.page.locator('.gd-window[role=dialog]');
const key = (b:Bridge,name:string) => b.button(name,station(b));
const confirm = (b:Bridge) => b.button(t('Confirm order','Confirmer l’ordre'),review(b));
const open = (b:Bridge) => b.page.locator('.def-ground-alert');

async function inspect(b:Bridge, root:Locator, name:string) {
  await b.shot(name);
  expect(await root.evaluate(collectClipping)).toEqual([]);
  expect(await root.evaluate((el,phone) => {
    const issues:string[] = [];
    for (const n of [el,...el.querySelectorAll('.def-lane,.hw-window__glass,.gd-terms,.gd-facts,.gd-table')]) {
      if (n.clientWidth && n.scrollWidth > n.clientWidth + 2) issues.push(n.className);
    }
    if (phone) for (const n of el.querySelectorAll('button,summary,.confirm-check')) {
      const r = n.getBoundingClientRect();
      if (r.height && (r.height<44 || r.width<44)) issues.push(n.tagName + ' · ' + n.textContent);
    }
    return issues;
  },touch)).toEqual([]);
}

async function defense(b:Bridge) {
  await b.press(b.button(t('Defense','Défense'),b.nav));
  await expect(open(b)).toContainText('Rysh',{timeout:25_000});
}

/** Press through the review once. Cancelling after the tick must still
 * leave the order unsigned and the next review unchecked. */
async function decide(b:Bridge, name:string, shot:string, send:boolean) {
  const button = key(b,name);
  await reach(b,button);
  const dialog = review(b);
  await expect(dialog).toHaveAccessibleName(name);
  await expect(dialog).toContainText('Rysh');
  await expect(confirm(b)).toBeDisabled();
  const box = dialog.getByRole('checkbox');
  await expect(box).not.toBeChecked();
  await reach(b,box);
  await expect(confirm(b)).toBeEnabled();
  await inspect(b,dialog,shot);
  if (send) await b.press(confirm(b));
  else await b.page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  if (!send && !touch) await expect(button).toBeFocused();
}

async function prepare(b:Bridge) {
  await defense(b);
  await reach(b,open(b));
  const roster = station(b).locator('.def-roster');
  await reach(b,b.button('Rysh',roster));
  await expect(key(b,terms.refuse)).toHaveAttribute('aria-pressed','true');
  await expect(station(b)).toContainText(terms.next);
  await reach(b,key(b,terms.cede));
  await expect(station(b)).toContainText(terms.warning);
  await inspect(b,station(b),'01-standing');
  // Touchdown has already fixed the current reply. Change the next one.
  await decide(b,action.standing,'02-next-landing',true);
  await expect(b.page.locator('.gd-notice')).toContainText(labels.done.standing,{timeout:20_000});
  await expect(key(b,terms.cede)).toHaveAttribute('aria-pressed','true');
}

async function offer(b:Bridge) {
  await defense(b);
  await reach(b,open(b));
  await expect(station(b).locator('.gd-heading')).toContainText(labels.side.attack);
  await decide(b,action.offer,'03-cancel',false);
  await decide(b,action.offer,'04-offer',true);
  const reading = station(b).locator('.gd-terms');
  await expect(reading).toContainText(terms.waiting,{timeout:20_000});
  await expect(reading).not.toContainText(terms.silence);
  await expect(reading).not.toContainText(terms.cede);
  await expect(key(b,action.offer)).toHaveCount(0);
  await expect(key(b,action.withdraw)).toHaveCount(0);
  await expect(station(b).locator('time')).toHaveCount(1);
  await inspect(b,station(b),'05-await-defense');
  return reading.locator('time').getAttribute('datetime');
}

async function answer(b:Bridge, due:string) {
  await b.page.bringToFront();
  await expect(open(b)).toContainText(t('Surrender requested','Reddition demandée'),{timeout:25_000});
  await b.shot('06-alert');
  await reach(b,open(b));
  const reading = station(b).locator('.gd-terms');
  await expect(reading).toContainText(terms.offered,{timeout:25_000});
  await expect(reading).toContainText(terms.silence+' · '+terms.refuse);
  await expect(reading.locator('time')).toHaveAttribute('datetime',due);
  await expect(station(b)).not.toContainText('Comet Watch');
  await expect(station(b)).not.toContainText('Morning Ferry');
  await expect(key(b,action.defend)).toHaveCount(0);
  await inspect(b,station(b),'07-reply');
  const answers = [terms.cede,terms.counter,terms.refuse];
  for (const [i,name] of answers.entries()) {
    await expect(key(b,name)).toBeVisible();
    if (name !== chosen) await decide(b,name,'08-preview-'+i,false);
  }
  await decide(b,chosen,'09-sign',true);
  if (touch) {
    await expect(reading).toContainText(terms.waitingAttack,{timeout:25_000});
    await expect(reading).not.toContainText(terms.silence);
    await expect(reading.locator('time')).toHaveAttribute('datetime',due);
    await inspect(b,station(b),'10-await-attacker');
  }
}

async function withdraw(b:Bridge, due:string) {
  await b.page.bringToFront();
  const reading = station(b).locator('.gd-terms');
  await expect(reading).toContainText(terms.countered,{timeout:25_000});
  await expect(reading.locator('time')).toHaveAttribute('datetime',due);
  await expect(key(b,terms.counter)).toHaveCount(0);
  await expect(key(b,terms.cede)).toHaveCount(0);
  await decide(b,terms.refuse,'11-decline-preview',false);
  await decide(b,terms.withdraw,'12-withdraw',true);
}

async function result(b:Bridge, side:'attack'|'defence') {
  await b.page.bringToFront();
  const status = touch ? terms.withdrawn : small ? terms.refused : terms.surrendered;
  const summary = station(b).getByText(status,{exact:true});
  await expect(summary).toBeVisible({timeout:25_000});
  if (!touch) await wheelTo(summary);
  await expect(key(b,action.offer)).toHaveCount(0);
  await expect(station(b).locator('.gd-terms,.gd-relief')).toHaveCount(0);
  if (small && side==='attack') await expect(station(b)).toContainText(terms.closed);
  await inspect(b,station(b),'13-result-'+side);
  await b.press(b.button(t(/^Reports/,/^Rapports/),b.page.locator('.def-header')));
  const reports = b.page.locator('.def-reports');
  const heading = (touch ? t('Withdrawal agreed','Retrait accepté') :
    small ? t('Terms refused','Accord refusé') : t('World surrendered','Planète cédée')) + ' · Rysh';
  const log = reports.locator('.def-roster .def-choice').filter({hasText:heading});
  await reach(b,log);
  await expect(reports.locator('.def-cockpit').getByRole('heading',{name:heading,exact:true})).toBeVisible();
  await b.shot('14-report-'+side);
}

/** The same reserve changes hands in an ordinary conquest. After
 * surrender, revisit each bridge to check the deed and the exception. */
async function titleAndShip(attacker:Bridge,defender:Bridge) {
  await attacker.page.bringToFront();
  await attacker.reload();
  await expect(attacker.button(/Rysh/,attacker.nav)).toBeVisible({timeout:25_000});
  await expect(await roster(attacker,'Comet Watch')).toHaveCount(1);
  await expect(attacker.button(/Daybreak/)).toHaveCount(0);
  await attacker.shot('15-new-owner');
  await defender.page.bringToFront();
  await defender.reload();
  const reserve = await roster(defender,'Daybreak');
  await expect(reserve).toHaveCount(1);
  await expect(defender.button(/Rysh/,defender.nav)).toHaveCount(0);
  await reach(defender,reserve);
  await defender.shot('16-kept-ship');
}

test('Two captains negotiate the surrender of Rysh',async ({page,browser},info) => {
  test.setTimeout(360_000);
  const errors:string[] = [];
  const attacker = await board(page,info,'combat-1288',errors);
  const defender = await secondBridge(browser,info,'atlas-30476766',errors);
  try {
    await prepare(defender);
    await attacker.page.bringToFront();
    const due = await offer(attacker);
    if (!due) throw Error('Missing date on the truce clock');
    await answer(defender,due);
    if (touch) await withdraw(attacker,due);
    await result(attacker,'attack');
    await result(defender,'defence');
    if (!touch && !small) await titleAndShip(attacker,defender);
    expect(errors).toEqual([]);
  } finally { await defender.page.context().close(); }
});
