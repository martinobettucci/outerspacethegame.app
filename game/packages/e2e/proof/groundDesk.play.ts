/** @verifies docs/BACKLOG.md#O1-57 | docs/DESIGN_SYSTEM_APP.md §14.241 */
/** @spec docs/BACKLOG.md#O4-24 | docs/COMBAT.md §29.5 | docs/DAT.md §14.222 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.190, 14.208, 14.233 | docs/MANUAL_PLAN.md §10.211 */
/** @verifies docs/BACKLOG.md#O4-24 | docs/COMBAT.md §29.5 | docs/DAT.md §14.222 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.190, 14.208, 14.233 | docs/MANUAL_PLAN.md §10.211 */
/** @spec docs/BACKLOG.md#O4-23 | docs/COMBAT.md §29 | docs/DAT.md §§14.166, 14.169 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.170 | docs/MANUAL_PLAN.md §10.149 */
/** @verifies docs/BACKLOG.md#O4-23 | docs/COMBAT.md §29 | docs/DAT.md §§14.166, 14.169 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.170 | docs/MANUAL_PLAN.md §10.149 */
/** Fresh conquest ground desk at ×1200 for each language and view.
 * The first party actually crosses the sector under the player's orders.
 * Fly while the second captain prepares the defence. */
import { expect, test, type Locator } from '@playwright/test';
import { GROUND, LANDING_SEATS, people } from '@atg/shared';
import { groundDeskCourse } from '../../server/src/db/groundCourse';
import { groundLabels } from '../../client/src/i18n/groundLabels';
import { collectClipping } from '../tests/clipping';
import { board, french, reach, screen, secondBridge, t, type Bridge } from './conquestBridge';
import { openTab } from './shipTabs';
import { wheelTo } from './wheelTo';

test.use(screen);
const touch = process.env.ATG_PHONE === '1';
const language = french ? 'fr' : 'en';
const labels = groundLabels(language);
const soldiers = t('Soldiers (thousands)','Soldats (milliers)');
const civilians = t('Civilians (thousands)','Civils (milliers)');
const station = (b:Bridge) => b.page.locator('.gd-station');
const review = (b:Bridge) => b.page.getByRole('dialog').and(b.page.locator('.gd-window'));
const key = (b:Bridge, name:string | RegExp) => b.button(name,station(b));
const sites = (b:Bridge) => station(b).locator('.gd-site button[aria-pressed]');
const confirm = (b:Bridge) => b.button(t('Confirm order','Confirmer l’ordre'),review(b));

async function inspect(b:Bridge, root:Locator, name:string) {
  await b.shot(name);
  expect(await root.evaluate(collectClipping)).toEqual([]);
  const faults = await root.evaluate((el,phone) => {
    const issues:string[] = [];
    for (const n of [el,...el.querySelectorAll('.def-lane,.def-header,.hw-window__glass,.gd-fields,.gd-table')]) {
      if (n.clientWidth && n.scrollWidth > n.clientWidth + 2) issues.push(n.className + ' · ' + (n.scrollWidth-n.clientWidth));
    }
    if (phone) for (const n of el.querySelectorAll('button,input,summary')) {
      const r = n.getBoundingClientRect();
      if (r.height && (r.height<44 || r.width<44)) issues.push(n.tagName + ' · ' + n.textContent);
    }
    return issues;
  },touch);
  expect(faults).toEqual([]);
}

async function defense(b:Bridge) {
  await b.press(b.button(t('Defense','Défense'),b.nav));
  await expect(b.page.locator('.def-header')).toBeVisible({timeout:25_000});
}
async function assaults(b:Bridge) {
  await defense(b);
  await b.press(b.button(t(/^Assaults/,/^Assauts/),b.page.locator('.def-header')));
  await expect(station(b)).toBeVisible({timeout:25_000});
}
async function number(b:Bridge,name:string,amount:number) {
  const box = station(b).getByRole('textbox',{name,exact:true});
  await reach(b,box);
  await expect(box).toBeEditable();
  await b.page.keyboard.press('Control+a');
  await b.page.keyboard.type(String(amount));
  await expect(box).toHaveValue(String(amount));
}
/** A game day lasts 72 seconds here. When it turns during a review the world
 * recounts its people and the window asks for a new reading: a player closes
 * it and opens the review `again` with the entry still in place. */
async function sign(b:Bridge,done:string,again?:string) {
  if (again) await expect(async () => {
    if (await review(b).getByText(labels.changed).isVisible()) {
      await b.page.keyboard.press('Escape');
      await expect(review(b)).toBeHidden();
      await reach(b,key(b,again));
    }
    await expect(confirm(b)).toBeEnabled({timeout:3_000});
  }).toPass({timeout:30_000});
  await b.press(confirm(b));
  await expect(review(b)).toBeHidden();
  await expect(b.page.locator('.gd-notice')).toContainText(done,{timeout:20_000});
}
async function operations(b:Bridge,side:'attack'|'defence') {
  await b.press(b.button(t(/^Reports/,/^Rapports/),b.page.locator('.def-header')));
  const panel = b.page.getByRole('region',{name:t('Operations','Opérations'),exact:true});
  const link = panel.getByRole('button',{name:/Rysh/});
  await expect(link).toContainText(labels.side[side],{timeout:20_000});
  await expect(panel).not.toContainText(labels.noOperations);
  await inspect(b,b.page.locator('.def-reports'),side+'-operations');
  await reach(b,link);
  await expect(station(b).locator('.gd-heading h2')).toHaveText('Rysh');
}

async function embark(b:Bridge) {
  await number(b,civilians,groundDeskCourse.first.civilian);
  await number(b,soldiers,groundDeskCourse.first.soldier);
  const submit = key(b,labels.action.load);
  await expect(submit).toBeEnabled();
  await reach(b,submit);
  await expect(review(b)).toHaveAccessibleName(labels.confirmLoad);
  await expect(review(b)).toContainText(people(LANDING_SEATS.s,language));
  for (const term of [labels.vacancies,labels.lessons,labels.net,labels.daily])
    await expect(review(b)).toContainText(term);
}
async function prepare(b:Bridge) {
  await assaults(b);
  await reach(b,b.button(/Morning Ferry/,station(b).locator('.def-roster')));
  await embark(b);
  await inspect(b,review(b),'01-departure');
  await b.page.keyboard.press('Escape');
  await expect(key(b,labels.action.load)).toBeFocused();
  await expect(station(b).getByRole('textbox',{name:soldiers})).toHaveValue(String(groundDeskCourse.first.soldier));
  await inspect(b,b.page.locator('section.def'),'02-at-port');
  await b.page.keyboard.press('Enter');
  await expect(review(b)).toHaveAccessibleName(labels.confirmLoad);
  await sign(b,labels.done.load,labels.action.load);
  await reach(b,key(b,labels.action.return));
  await expect(review(b)).toHaveAccessibleName(labels.confirmReturn);
  await expect(review(b)).toContainText(labels.returnHint);
  await inspect(b,review(b),'03-return');
  await sign(b,labels.done.return,labels.action.return);
  await embark(b);
  await sign(b,labels.done.load,labels.action.load);
  await expect(key(b,labels.action.return)).toBeEnabled();
}

/** The ship key brings the player to the normal flight instruments.
 * The native destination list is opened and searched by typing its name. */
async function cross(b:Bridge) {
  await reach(b,key(b,labels.shipOrders));
  const helm = b.page.getByRole('complementary',{name:'Morning Ferry',exact:true});
  const hand = {press:touch ? 'tap' as const : 'click' as const};
  await openTab(helm,'Berth',hand);
  await b.press(b.button(t('Provision','Avitailler'),helm));
  await expect(b.page.locator('.galaxy-notice')).toContainText(t('Loaded ·','Chargé ·'));
  await openTab(helm,'Flight',hand);
  await b.press(b.button(t('Send ship','Envoyer le vaisseau'),helm));
  const destination = b.page.getByRole('combobox',{name:t('Choose destination','Choisir la destination')});
  await expect(destination.getByRole('option',{name:'Rysh',exact:true})).toHaveCount(1,{timeout:25_000});
  await b.press(destination);
  await b.page.keyboard.press('Home');
  await b.page.keyboard.type('Rysh',{delay:30});
  await b.page.keyboard.press('Enter');
  const course = b.page.getByRole('dialog',{name:t('Review course','Vérifier la route')});
  await expect(course).toContainText('Rysh');
  await b.shot('04-rysh');
  await b.press(b.button(t('Launch','Lancer'),course));
  await expect(course).toBeHidden();
  await expect(helm.locator('.helm-signal strong')).toHaveText(t('in flight','en vol'),{timeout:25_000});
  await assaults(b);
  await reach(b,b.button(/Morning Ferry/,station(b).locator('.def-roster')));
}

async function stand(b:Bridge) {
  await assaults(b);
  await reach(b,b.button(/Rysh/,station(b).locator('.def-roster')));
  await expect(station(b).locator('.gd-heading')).toContainText(labels.worlds);
  await number(b,soldiers,1);
  await reach(b,sites(b).first());
  await inspect(b,station(b),'05-standing');
  await reach(b,key(b,labels.action.standing));
  await expect(review(b)).toContainText(labels.standing);
  await expect(confirm(b)).toBeDisabled();
  await reach(b,review(b).getByRole('checkbox'));
  await sign(b,labels.done.standing);
  await expect(station(b).locator('.def-cockpit .gd-table tfoot')).toContainText(people(1,language));
}

async function land(b:Bridge) {
  const escort = key(b,/Comet Watch/);
  await expect(escort).toBeEnabled({timeout:900_000});
  await reach(b,escort);
  await expect(station(b).locator('.def-right')).toContainText('Rysh');
  await expect(station(b).locator('.gd-risk')).toContainText(t('Incoming fire unknown','Tirs possibles inconnus'));
  await reach(b,sites(b).nth(1));
  await reach(b,sites(b).first());
  await expect(sites(b).first()).toContainText(labels.priority+' 2');
  await reach(b,key(b,new RegExp('^'+labels.up+' · 01')));
  await expect(sites(b).first()).toContainText(labels.priority+' 1');
  await inspect(b,station(b),'06-approach');
  await reach(b,key(b,labels.action.land));
  await expect(review(b)).toContainText(t('declares war','déclare la guerre'));
  await expect(review(b)).toContainText('Morning Ferry');
  await expect(review(b)).toContainText('Comet Watch');
  await inspect(b,review(b),'07-declaration');
  await sign(b,labels.done.land);
  await expect(station(b).locator('.gd-watch')).toContainText(labels.phase.fighting,{timeout:30_000});
}

/** At this speed a game hour lasts three seconds. Use the deadline on
 * the dial to leave time to read and sign before the next posting. */
async function liveOrder(b:Bridge,button:Locator) {
  await expect(button).toBeVisible({timeout:25_000});
  if (!touch) await wheelTo(button);
  const next = station(b).locator('.gd-watch time');
  await expect.poll(async () => Date.parse(await next.getAttribute('datetime') ?? '') - Date.now(),{
    intervals:[100,200],timeout:24_000,
  }).toBeGreaterThan(1650);
  await b.press(button);
}

async function answer(b:Bridge) {
  const alert = b.page.locator('.def-ground-alert');
  await expect(alert).toContainText('Rysh',{timeout:25_000});
  await b.shot('08-alarm');
  await reach(b,alert);
  const front = station(b).locator('.def-cockpit');
  await expect(front.locator('.gd-heading h2')).toBeFocused();
  await expect(front).toContainText(labels.side.defence);
  await expect(front).toContainText(String(GROUND.absentHours));
  await expect(front).toContainText(labels.phase.fighting,{timeout:20_000});
  await expect(front).not.toContainText('Morning Ferry');
  await expect(station(b).getByRole('textbox',{name:soldiers})).toHaveValue('0');
  await number(b,soldiers,1);
  await reach(b,sites(b).nth(1));
  await liveOrder(b,key(b,labels.action.defend));
  await sign(b,labels.done.defend);
  await inspect(b,station(b),'09-answer');
  await operations(b,'defence');
}

async function redirect(b:Bridge) {
  await operations(b,'attack');
  await expect(station(b).locator('.gd-control').first()).toContainText(labels.control);
  await expect(station(b).locator('.def-cockpit')).toContainText(labels.next);
  await expect(station(b)).not.toContainText(labels.protection);
  await reach(b,sites(b).first());
  await expect(sites(b).nth(1)).toContainText(labels.priority+' 1');
  await liveOrder(b,key(b,labels.action.priorities));
  await sign(b,labels.done.priorities);
  await expect(station(b).locator('.def-cockpit .gd-priority li')).toHaveCount(1);
  const relief = key(b,labels.action.relieve+' · Evening Ferry');
  await liveOrder(b,relief);
  await expect(review(b)).toContainText(labels.waitRelief);
  await inspect(b,review(b),'10-relief');
  await sign(b,labels.done.relieve);
  const flight = station(b).locator('summary').filter({hasText:'Evening Ferry'});
  await expect(flight).toHaveText(new RegExp(' · '+labels.landing.ashore+'$'),{timeout:25_000});
  await reach(b,flight);
  await inspect(b,station(b),'11-relief-ashore');
  await liveOrder(b,key(b,labels.action.withdraw));
  await expect(review(b)).toContainText(labels.withdrawn);
  await b.page.keyboard.press('Escape');
  await expect(key(b,labels.action.withdraw)).toBeFocused();
  await b.page.keyboard.press('Enter');
  await sign(b,labels.done.withdraw);
}

test('Two captains command the landing, the defence and the withdrawal at Rysh',async ({page,browser},info) => {
  test.setTimeout(1_320_000);
  const errors:string[] = [];
  const attacker = await board(page,info,'combat-1288',errors);
  await prepare(attacker);
  await cross(attacker);
  const defender = await secondBridge(browser,info,'atlas-30476766',errors);
  try {
    await stand(defender);
    // Private feeds pause when their browser tab is out of sight.
    await attacker.page.bringToFront();
    await land(attacker);
    await defender.page.bringToFront();
    await answer(defender);
    await attacker.page.bringToFront();
    await redirect(attacker);
    for (const [i,b] of [attacker,defender].entries()) {
      await b.page.bringToFront();
      await expect(station(b).locator('.gd-watch')).toContainText(labels.phase.cancelled,{timeout:25_000});
      await expect(station(b).locator('.def-right')).toContainText(labels.settled);
      await inspect(b,station(b),'12-closed-'+i);
      await b.press(b.button(t(/^Reports/,/^Rapports/),b.page.locator('.def-header')));
      await expect(b.page.locator('.def-reports .def-right')).toContainText(labels.noOperations,{timeout:20_000});
      await reach(b,b.button(labels.open,b.page.locator('.def-reports .def-cockpit')));
      await expect(station(b).locator('.gd-watch')).toContainText(labels.phase.cancelled);
    }
    expect(errors).toEqual([]);
  } finally { await defender.page.context().close(); }
});
