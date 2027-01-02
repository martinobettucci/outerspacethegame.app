/** @verifies docs/BACKLOG.md#O1-57 | docs/DESIGN_SYSTEM_APP.md §14.241 | docs/MANUAL_PLAN.md §10.217 */
/** @spec docs/BACKLOG.md#O4-24 | docs/COMBAT.md §29.5 | docs/DAT.md §14.222 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.190, 14.208, 14.233 | docs/MANUAL_PLAN.md §10.211 */
/** @verifies docs/BACKLOG.md#O4-24 | docs/COMBAT.md §29.5 | docs/DAT.md §14.222 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.190, 14.208, 14.233 | docs/MANUAL_PLAN.md §10.211 */
/** @spec docs/BACKLOG.md#O4-23 | docs/COMBAT.md §29 | docs/DAT.md §§14.166, 14.169 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.170 | docs/MANUAL_PLAN.md §10.149 */
/** @verifies docs/BACKLOG.md#O4-23 | docs/COMBAT.md §29 | docs/DAT.md §§14.166, 14.169 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.170 | docs/MANUAL_PLAN.md §10.149 */
import { useEffect } from 'react';
import { afterEach, expect, it } from 'vitest';
import {
  combatStats, crewNeeds, descentPlan, emptyParty, tradeCounts, type CombatBoard, type CombatReport,
  type CombatShip, type GroundDesk, type GroundReading, type GroundRequest, type PartyReview,
} from '@atg/shared';
import { AppStateProvider, useAppState } from '../../state';
import { mountScreen, type LiveScreen, type Service } from '../../testkit/liveScreen';
import { pressCheck } from '../../testkit/pressCheck';
import { CombatScreen } from '../CombatScreen';

const world = 'home-id', civil = 'civil-id', enemy = 'other-id', actor = 'guard-id';
const port: CombatShip = {
  id:civil, name:'Morning Ferry', category:'civil', size:'s', status:'docked', bodyId:world,
  hp:47, maxHp:70, crew:2, fuel:35, x:1, y:0, protected:false, anchored:false, occupied:false,
  containers:1, used:0, freight:[], installing:null, upgrades:{}, accessories:[], posture:'respond',
  priority:'focus', retaliate:true, evade:false,
  stats:combatStats({category:'civil',size:'s',crew:2,fuel:35,upgrades:{},externalObs:false,anchored:false}),
};
const guard: CombatShip = { ...port, id:actor, name:'Comet Watch', category:'combat', size:'m',
  crew:5, status:'hovering', hp:167, maxHp:180, bodyId:enemy };
const contacts = [{id:'building-a',key:'mine' as const,level:2},{id:'building-b',key:'mine' as const,level:2}];
const trades = tradeCounts({soldier:25},25);
const instructions = {call:trades,priority:[contacts[0]!.id],leaflet:'accept' as const};
const local = {bodyId:world,name:'Velix',version:3,available:tradeCounts({soldier:35},60),instructions,
  portLimit:28,contacts};
const party = { people:{human:25,forged:0,vess:0},trades };
const manifest = {id:'private-manifest',origin:world,containers:1,aboard:party,lost:emptyParty()};
const clock = {nowMs:1000,timeScale:3600};
const hull = {shipId:civil,name:port.name,bodyId:world,capacity:25,contacts:[]};
const flying = { ...hull, contacts,bodyId:enemy,manifest,descent:descentPlan(0,false,[]) };
const approach = { ...port, status:'hovering',bodyId:enemy };
const board: CombatBoard = { ...clock, ships:[port,guard],targets:[{...clock,x:4,y:3,id:enemy,
  name:'Rysh',ownerName:'Other',raidLock:null,occupyLock:null}], operations:[],contacts:[],worlds:[],
  militaryAuthority:true,shieldUntil:0,shieldVoided:false,receivedToday:0,primary:null,harvesting:[] };
const desk: GroundDesk = { ...clock,carriers:[hull],worlds:[local],operations:[] };
const front: GroundReading = { id:'assault-id',bodyId:enemy,name:'Rysh',version:7,phase:'fighting',
  side:'attack',hour:3,nextAt:2000,roll:party,lost:emptyParty(),priority:[],actorId:actor,
  contacts:[{...contacts[0]!,control:5099,posted:trades,lost:2},{...contacts[1]!,control:5100}] };
const defence: GroundReading = { ...front,bodyId:world,name:'Velix',side:'defence',actorId:undefined,
  instructions,priority:instructions.priority,callPending:false };
const alert: CombatReport = {id:'7',kind:'ground',incident:front.id,eventAt:100,title:'Party ashore · Rysh',
  detail:'The first party has landed.',round:null,hits:[]};
const receipt: PartyReview = {draft:{kind:'load',shipId:civil,bodyId:world,trades},reviewId:'private-id',
  capacity:25,containers:1,needs:crewNeeds(party.people),party,remaining:tradeCounts({soldier:10},35),
  pupilsLost:3,vacancies:[{buildingId:'building-a',count:5},{workId:'hidden-work',count:2}],
  before:{ore:2.5,carbon:-0.002,water:1},after:{ore:1.75,carbon:0.004,water:1} };

let live: LiveScreen | undefined;
afterEach(async () => { await live?.close(); live = undefined; });

function Deck({ reports }: {reports:boolean}) {
  const {me,setView,view} = useAppState();
  useEffect(() => setView({ kind:'combat',tab:reports ? 'reports':'assaults' }), [reports,setView]);
  return view.kind === 'combat' && me ? <CombatScreen/> : null;
}

async function start(read: () => GroundDesk, options: {service?:Service; board?:CombatBoard; reports?:boolean} = {}) {
  const ui = live = await mountScreen(<AppStateProvider><Deck reports={!!options.reports}/></AppStateProvider>, request => {
    const other = options.service?.(request);
    if (other) return other;
    switch (request.path) {
      case '/me': return { body:{ player:{id:'captain'},planets:[],timeScale:3600 } };
      case '/combat': return { body:options.board ?? board };
      case '/combat/reports': return { body:[alert] };
      case '/combat/ground': return { body:read() };
      case '/combat/ground/orders': return {body:{accepted:true}};
    }
  });
  const button = (name:string|RegExp) => ui.find('button',name);
  const press = (name:string|RegExp) => ui.press(button(name));
  const content = (css = '.def') => ui.all(css).map(e => e.textContent).join(' ').replace(/\s/gu,' ');
  const orders = () => ui.orders().map(o => o.body as GroundRequest);
  return {ui,button,press,content,orders};
}

it('reviews the exact cost before a signature, survives cancellation, a refresh and a language change', async () => {
  const { ui,press,content,orders,button } = await start(() => desk,{
    service: r => (r.body as GroundRequest)?.action === 'review' ? {body:receipt} : undefined,
  });
  const soldiers = ui.find('input','Soldiers (thousands)');
  expect(content()).toContain('28k');
  // The carrier stands at the dock: the list and the card write that word.
  expect(content('.def-roster .def-ident small')).toContain('At the dock');
  expect(content('.gd-hull')).toContain('· At the dock');
  await ui.type(soldiers,'026');
  expect(button('Review embarkation').disabled).toBe(true);
  await ui.type(soldiers,'025');
  await ui.wait(7000);
  expect(ui.find('input','Soldiers (thousands)')).toBe(soldiers);
  expect(soldiers.value).toBe('025');
  await press('Review embarkation');
  expect(orders()).toEqual([{action:'review',draft:receipt.draft}]);
  const view = () => content('[role=dialog]');
  for (const word of ['Morning Ferry','Velix','5k','3k','2k','1.75','2.5','Daily','25k']) expect(view()).toContain(word);
  expect(view()).not.toMatch(/hidden-work|private-id|building-a|civil-id/);
  await ui.speak('fr');
  expect(content('.def-roster .def-ident small')).toContain('À quai');
  expect(view()).toContain('1,75');
  expect(view()).not.toContain('Daily');
  await press('Annuler');
  expect(ui.focused()).toBe(button('Vérifier l’embarquement'));
  expect(orders()).toHaveLength(1);
  expect(ui.find('input','Soldats (milliers)').value).toBe('025');
  await press('Vérifier l’embarquement');
  await press('Confirmer l’ordre');
  expect(orders()[2]).toEqual({action:'confirm',shipId:civil,reviewId:receipt.reviewId});
  for (const call of ui.orders()) expect(call.path).toBe('/combat/ground/orders');
});

it('returns only the group on the named carrier with an independent review', async () => {
  const back = {kind:'return',shipId:civil,bodyId:world,partyId:manifest.id};
  const {press,orders} = await start(() => ({...desk,carriers:[{...hull,manifest}]}),{
    service:r => (r.body as GroundRequest)?.action === 'review' ? {body:{...receipt,draft:back}} : undefined,
  });
  await press('Review return');
  expect(orders()).toEqual([{action:'review',draft:back}]);
  await press('Confirm order');
  expect(orders()[1]).toEqual({action:'confirm',shipId:civil,reviewId:receipt.reviewId});
});

it('uses the Civil risk and a chosen M, names ordered sites and declares war only at confirmation', async () => {
  const atTarget = { ...desk,carriers:[flying] };
  const {ui,content,press,orders} = await start(() => atTarget,{board:{...board,ships:[approach,guard]}});
  await press(/Comet Watch/);
  const keys = ui.all('.gd-site button[aria-pressed]');
  await ui.press(keys[1]!);
  await ui.press(keys[0]!);
  await press('Land the party');
  const dialog = content('[role=dialog]');
  for (const required of ['47 HP','Incoming fire unknown','declares war','Rysh','Comet Watch','Morning Ferry'])
    expect(dialog).toContain(required);
  expect(orders()).toEqual([]);
  await press('Confirm order');
  expect(orders()).toEqual([{action:'land',shipId:civil,bodyId:enemy,partyId:manifest.id,actorId:actor,
    priority:['building-b','building-a']}]);
});

it('answers only the current defence, never repeats a spent call, and freezes a draft on a newer order', async () => {
  let reading = defence;
  const {ui,content,press,orders,button} = await start(() => ({...desk,operations:[reading]}));
  const field = ui.find('input','Soldiers (thousands)');
  expect(field.value).toBe('0');
  await ui.type(field,'007');
  await press('Answer the assault');
  reading = {...reading,version:8,instructions:{...instructions,leaflet:'refuse'},callPending:true};
  await ui.wait(6500);
  expect(button('Confirm order').disabled).toBe(true);
  await press('Cancel');
  expect(field.value).toBe('007');
  expect(button('Answer the assault').disabled).toBe(true);
  await press('Reuse my entry');
  await press('Answer the assault');
  await press('Confirm order');
  expect(orders()).toEqual([{action:'defend',version:8,operationId:front.id,
    instructions:{...reading.instructions,call:tradeCounts({soldier:7},7)}}]);
  expect(content()).not.toMatch(/leaflet|tract de bataille|private-manifest|assault-id/i);
  expect(content()).toContain('36');
});

it('never silently discards a refused standing call or exposes it after a change of viewer', async () => {
  let session = true, count = 0;
  const {ui,orders,press,content} = await start(() => desk,{
    service:r => {
      if (r.path === '/combat/ground') {
        count++;
        if (!session) return {status:403,body:{error:'session_changed'}};
      }
      if (r.method === 'POST') return { status:409,body:{error:'not_available',detail:{key:'guards.groundStale'}} };
    },
  });
  await press(/^Velix/);
  const field = ui.find('input','Soldiers (thousands)');
  await ui.type(field,'006');
  const before = count;
  await press('Save standing orders');
  await pressCheck(ui,ui.all('input[type=checkbox]')[0]!);
  await press('Confirm order');
  expect(orders()).toEqual([{action:'standing',bodyId:world,version:3,
    instructions:{...instructions,call:tradeCounts({soldier:6},6)}}]);
  expect(count).toBeGreaterThan(before);
  expect(field.value).toBe('006');
  expect(content()).toContain('order has changed');
  await press(/^Reports/);
  await press(/^Assaults/);
  expect(ui.find('input','Soldiers (thousands)').value).toBe('006');
  session = false;
  await ui.wait(6500);
  expect(content()).not.toContain('Velix');
  expect(ui.all('input')).toHaveLength(0);
  session = true;
  await ui.wait(6500);
  expect(ui.find('input','Soldiers (thousands)').value).toBe('006');
  expect(orders()).toHaveLength(1);
});

it.each([front, defence])('lists the $side in Operations and opens the correct fight from Reports',async reading => {
  const {ui,content,press} = await start(() => ({ ...desk,operations:[reading] }),{reports:true});
  const list = content('.def-reports .def-right');
  expect(list).toContain(reading.name);
  expect(list).not.toMatch(/No boarding|No operations/);
  await ui.press(ui.all('.def-reports .def-right button')[0]!);
  expect(content('.gd-station')).toContain('50.99%');
  expect(content('.gd-station')).toContain('Unknown');
  expect(content('.gd-station')).not.toContain('building-a');
  await press(/^Reports/);
  await press('Open assault');
  expect(content('.gd-station')).toContain('51%');
  // @verifies docs/BACKLOG.md#O1-127 | docs/DESIGN_SYSTEM_APP.md §14.243
  const [mine, theirs] = reading.side === 'attack' ? ['Your party ashore', 'Your defenders'] : ['Your defenders', 'Your party ashore'];
  expect(content('.gd-station')).toContain(mine);
  expect(content('.gd-station')).not.toContain(theirs);
});

it('opens an old private receipt by its own incident and never substitutes another operation',async () => {
  const {ui,content} = await start(() => ({ ...desk,operations:[{...defence,id:'other'}] }),{
    board:{...board,groundAlert:alert},service:r => r.path === '/combat/ground/'+alert.incident
      ? {body:{...front,phase:'repelled',nextAt:undefined}} : undefined,
  });
  await ui.press(ui.all('.def-ground-alert')[0]!);
  expect(content('.gd-station')).toContain('Rysh');
  expect(content('.gd-station')).not.toContain('Withdraw from the assault');
  expect(ui.requests.some(r => r.path === '/combat/ground/'+front.id)).toBe(true);
});

it('redirects by rank, reviews a second Civil, waits for its posting and withdraws only on confirmation',async () => {
  let reading:GroundReading = {...front,landings:[]};
  const {ui,content,press,orders} = await start(() => ({...desk,carriers:[flying],operations:[reading]}),{
    board:{...board,ships:[approach,guard]},
  });
  const sites = ui.all('.gd-site button[aria-pressed]');
  for (const key of sites) await ui.press(key);
  await press(/^Move up · 02/);
  await press('Send priorities');
  await press('Confirm order');
  expect(orders()).toEqual([{ action:'priorities',operationId:front.id,version:7,priority:['building-b','building-a'] }]);
  reading = {...front,version:8,priority:['building-b','building-a']};
  await ui.wait(3000);
  await press('Send relief · Morning Ferry');
  expect(content('[role=dialog]')).toContain('47 HP');
  expect(content('[role=dialog]')).toContain('next hour');
  await press('Confirm order');
  expect(orders()[1]).toEqual({action:'relieve',operationId:front.id,version:8,shipId:civil,partyId:manifest.id});
  reading = {...reading,version:9,landings:[{shipId:civil,manifest,phase:'waiting',plan:flying.descent}]};
  await ui.wait(3000);
  expect(content('summary')).toContain('Ashore, waiting for the next hour');
  await press('Withdraw from the assault');
  expect(content('[role=dialog]')).toContain('waiting relief');
  expect(content('[role=dialog]')).toContain('Morning Ferry');
  await press('Cancel');
  expect(orders()).toHaveLength(2);
  await press('Withdraw from the assault');
  await press('Confirm order');
  expect(orders()[2]).toEqual({action:'withdraw',operationId:front.id,version:9});
  reading = {...reading,phase:'cancelled',nextAt:undefined};
  await ui.wait(3000);
  expect(content('.gd-watch')).toContain('Assault ended early');
  expect(content('.gd-station')).not.toMatch(/Withdraw from the assault|Send relief|Send priorities/);
});

it('binds a small reinforcement to a fighting front and never signs a substituted review', async () => {
  const {ui,press,button,content,orders} = await start(() => ({...desk,operations:[front]}), {
    service:r => r.method==='POST' ? {body:receipt} : undefined,
  });
  await press(/^Morning Ferry/);
  const field = ui.find('input','Soldiers (thousands)');
  await ui.type(field,'004');
  expect(button('Review embarkation').disabled).toBe(true);
  await press('Relief for · Rysh');
  await press('Review embarkation');
  expect(orders()).toEqual([{action:'review',draft:{kind:'load',bodyId:world,shipId:civil,
    operationId:front.id,trades:tradeCounts({soldier:4},4)}}]);
  expect(ui.all('[role=dialog]')).toHaveLength(0);
  expect(content()).toContain('Your entry is still here');
  expect(field.value).toBe('004');
});

it('says why a quay, a port or a survey is missing without guessing an opposing order',async () => {
  let current:GroundDesk = {...desk,carriers:[{...hull,quayOpensAt:100000}]};
  const {ui,content,press,button} = await start(() => current);
  await ui.type(ui.find('input','Soldiers (thousands)'),'025');
  expect(content()).toContain('Quay opens');
  expect(button('Review embarkation').disabled).toBe(true);
  current = {...desk,worlds:[{...local,portLimit:null}]};
  await ui.wait(3000);
  expect(content()).toContain('Activate a spaceport');
  current = {...desk,operations:[{...front,contacts:[]}]};
  await ui.wait(3000);
  await press(/^Rysh/);
  const view = content('.gd-station .def-cockpit');
  expect(view).toContain('telescope');
  expect(view).not.toContain('Usual order');
  expect(view).not.toMatch(/25k.*(Call waiting|Last call applied)|36 game hours|eligible|award/i);
  expect(content('.def-right')).not.toContain('Send priorities');
});

it('announces a new hour once and keeps focus and unsent ranks across polls and lost sight',async () => {
  const many = Array.from({length:123},(_,i) => ({...contacts[0]!,id:'contact-'+i}));
  let reading:GroundReading = {...front,name:'Long'.repeat(46),contacts:many};
  const {ui,content,button,press} = await start(() => ({...desk,operations:[reading]}));
  const keys = ui.all('.gd-site button[aria-pressed]');
  expect(keys).toHaveLength(many.length);
  await ui.press(keys.at(-1)!);
  const before = content('.gd-speech');
  await ui.wait(3000);
  expect(ui.focused()).toBe(keys.at(-1));
  expect(content('.gd-speech')).toBe(before);
  reading = {...reading,hour:4,nextAt:4000,contacts:[]};
  await ui.wait(3000);
  expect(ui.all('.gd-speech[role=status]')).toHaveLength(1);
  expect(content('.gd-speech')).toContain('4');
  expect(content('.gd-speech')).not.toBe(before);
  expect(ui.focused()).toBe(ui.all('.gd-heading h2')[0]);
  expect(button('Send priorities').disabled).toBe(true);
  expect(content()).not.toContain('contact-122');
  reading = {...reading,contacts:many};
  await ui.wait(3000);
  expect(ui.all('.gd-site button[aria-pressed=true]')).toHaveLength(1);
  await press('Send priorities');
  expect(content('[role=dialog]')).toContain('123');
});

it('opens a defence directly from the alert and keeps the waiting call unless replaced',async () => {
  const attack = {...front,id:'other'};
  const waiting = {...defence,callPending:true};
  const {ui,content,press,orders} = await start(() => ({...desk,operations:[attack,waiting]}),{
    board:{...board,groundAlert:{...alert,title:'Under attack · Velix'}},
  });
  await ui.press(ui.all('.def-ground-alert')[0]!);
  expect(content('.gd-heading')).toContain('Velix');
  expect(content('.def-cockpit')).toContain('Call waiting');
  expect(content('.def-right')).not.toContain('Leave counts at zero');
  expect(ui.find('input','Soldiers (thousands)').value).toBe('25');
  await ui.press(ui.all('.gd-site button[aria-pressed]')[1]!);
  await press('Answer the assault');
  await press('Confirm order');
  expect(orders()).toEqual([{action:'defend',operationId:front.id,version:front.version,
    instructions:{...instructions,priority:contacts.map(c=>c.id)}}]);
});

it('keeps Reports honest on a failed ground reading, a successful empty one and a lost session',async () => {
  let status = 503;
  const {content,ui} = await start(() => desk,{
    reports:true, service:r => r.path === '/combat/ground' && status ? {status,body:{error:'unavailable'}}:undefined,
  });
  expect(content('.def-right')).not.toContain('No boarding');
  expect(ui.all('.def-right button')).toHaveLength(1);
  status = 0;
  await ui.press(ui.all('.def-right button')[0]!);
  expect(content('.def-right')).toContain('No boarding, forced landing or ground assault underway');
  status = 403;
  await ui.wait(6500);
  expect(content()).toContain('Sign in again');
  expect(content()).not.toContain('Rysh');
});

it('shows how to begin without any hull, world or operation',async () => {
  const {content,ui} = await start(() => ({...desk,operations:[],worlds:[],carriers:[]}));
  expect(content()).toContain('No assaults to follow');
  expect(ui.all('input')).toHaveLength(0);
});

it.each(['/combat','/combat/ground/orders','/combat/ground/assault-id','/combat/reports','/combat/reports?before=1'])(
  'hides the entire private console when %s loses the session',async denied => {
    let lost = false;
    const {ui,content,press} = await start(() => desk,{
      reports:denied.includes('reports'),board:{...board,groundAlert:alert},
      service:r => {
        if (lost && r.path === denied) return {status:403,body:{error:'session_changed'}};
        if (r.path === '/combat/reports') return {body:Array.from({length:40},(_,i) => ({
          ...alert,id:String(40-i),eventAt:40-i,
        }))};
      },
    });
    lost = true;
    if (denied.endsWith('/orders')) {
      await ui.type(ui.find('input','Soldiers (thousands)'),'025');
      await press('Review embarkation');
    } else if (denied.endsWith('assault-id')) {
      await ui.press(ui.all('.def-ground-alert')[0]!);
    } else if (denied.includes('before=')) {
      await ui.press(ui.all('.def-roster button').at(-1)!);
    } else await ui.wait(5000);
    expect(content()).toContain('Sign in again');
    expect(content()).not.toMatch(/Rysh|Velix|Morning Ferry/);
    for (const selector of ['input','.def-header','[role=dialog]']) expect(ui.all(selector).length).toBe(0);
    expect(ui.all('[role=alert]')).toHaveLength(1);
    lost = false;
    await ui.press(ui.all('.def button')[0]!);
    expect(content()).not.toContain('Sign in again');
    if (denied.endsWith('/orders')) expect(ui.find('input','Soldiers (thousands)').value).toBe('025');
  });

it('sends a Civil over a home world to Fleet, and names an unconfirmed target without guessing its owner',async () => {
  const localFlight = {...flying,bodyId:world};
  let ships = [{...approach,bodyId:world},guard];
  let carriers = [localFlight];
  const {ui,content} = await start(() => ({...desk,carriers}),{
    service:r => r.path === '/combat' ? {body:{...board,ships,targets:[]}} : undefined,
  });
  expect(content('.gd-station')).not.toMatch(/Land the party|declares war|Incoming fire/);
  expect(content('.def-right')).toContain('dock the Civil');
  ships = [approach,guard];
  carriers = [flying];
  await ui.wait(5000);
  expect(content('.def-right')).toContain('No foreign colony identified');
  expect(content('.def-right')).not.toContain('Rysh');
});

it('refuses to confirm a declaration against a new ruler or an occupied corridor',async () => {
  let target = board.targets[0]!;
  let current = {...desk,carriers:[flying]};
  const {ui,content,press,orders,button} = await start(() => current,{
    service:r => r.path === '/combat' ? {body:{...board,ships:[approach,guard],targets:[target]}} : undefined,
  });
  await press(/Comet Watch/);
  await ui.press(ui.all('.gd-site button[aria-pressed]')[0]!);
  await press('Land the party');
  expect(content('[role=dialog]')).toContain('Other');
  target = {...target,ownerName:'New ruler'};
  await ui.wait(4700);
  expect(button('Confirm order').disabled).toBe(true);
  expect(content('[role=dialog]')).toContain('Conditions changed');
  await press('Cancel');
  expect(ui.all('.gd-site button[aria-pressed=true]')).toHaveLength(1);
  await press('Land the party');
  expect(content('[role=dialog]')).toContain('New ruler');
  current = {...current,operations:[front]};
  await ui.wait(3000);
  expect(button('Confirm order').disabled).toBe(true);
  expect(orders()).toHaveLength(0);
});

it('does not present a missing call status as a spent order or replace an unknown instruction',async () => {
  let reading:GroundReading = {...defence,callPending:undefined};
  const {ui,content,button,orders} = await start(() => ({...desk,operations:[reading]}));
  expect(content('.def-cockpit')).not.toContain('Last call applied');
  expect(content('.def-right')).toContain('Call status unknown');
  expect(button('Answer the assault').disabled).toBe(true);
  reading = {...defence,instructions:undefined};
  await ui.wait(3000);
  expect(content('.def-cockpit')).toContain('Unknown');
  expect(button('Answer the assault').disabled).toBe(true);
  expect(orders()).toEqual([]);
});

it('never offers an empty operation list from a stale combat board', async () => {
  let failed = false;
  const {ui,content} = await start(() => desk,{
    reports:true, service:r => r.path === '/combat' && failed ? {status:503,body:{error:'unavailable'}}:undefined,
  });
  expect(content('.def-right')).toContain('No boarding');
  failed = true;
  await ui.wait(5000);
  expect(content('.def-right')).not.toContain('No boarding');
  failed = false;
  await ui.wait(5000);
  expect(content('.def-right')).toContain('No boarding');
});

it('keeps the numbers writable while the combat board refreshes and holds only the order', async () => {
  let failed = false;
  const {ui,button} = await start(() => ({...desk,operations:[defence]}),{
    service:r => r.path === '/combat' && failed ? {status:503,body:{error:'unavailable'}}:undefined,
  });
  failed = true;
  await ui.wait(5000);
  const field = () => ui.find('input','Soldiers (thousands)');
  expect(button('Answer the assault').disabled).toBe(true);
  expect(field().getAttribute('readonly')).toBeNull();
  await ui.type(field(),'13');
  failed = false;
  await ui.wait(5000);
  expect(field().value).toBe('13');
  expect(button('Answer the assault').disabled).toBe(false);
});

it('waits out a posting the server says is already due and keeps the selected site', async () => {
  let reading:GroundDesk = {...desk,operations:[front]};
  const {ui,content,button,orders,press} = await start(() => reading);
  await ui.press(ui.all('.gd-site button[aria-pressed]')[0]!);
  reading = {...reading,nowMs:front.nextAt!};
  await ui.wait(3000);
  expect(content('.gd-watch')).toContain('Awaiting the result');
  for (const key of ['Send priorities','Withdraw from the assault']) expect(button(key).disabled).toBe(true);
  reading = {...reading,operations:[{ ...front,hour:4,nextAt:4000 }]};
  await ui.wait(3000);
  expect(button('Send priorities').disabled).toBe(false);
  await press('Send priorities');
  await press('Confirm order');
  expect(orders()).toEqual([{ action:'priorities',operationId:front.id,version:front.version,
    priority:[contacts[0]!.id] }]);
});

it('keeps the latest stored answer when a standing order changes before touchdown without a front revision',async () => {
  let reading:GroundReading = {...defence,phase:'descent',nextAt:undefined,hour:0};
  const {ui,content,button,press,orders} = await start(() => ({...desk,operations:[reading]}));
  const field = ui.find('input','Soldiers (thousands)');
  await ui.type(field,'004');
  await press('Answer the assault');
  reading = {...reading,instructions:{...instructions,leaflet:'refuse'}};
  await ui.wait(3000);
  expect(button('Confirm order').disabled).toBe(true);
  await press('Cancel');
  await press('Reuse my entry');
  expect(field.value).toBe('004');
  await press('Answer the assault');
  expect(content('[role=dialog]')).not.toMatch(/refuse|accept|leaflet/i);
  await press('Confirm order');
  expect(orders()).toEqual([{ action:'defend',operationId:reading.id,version:reading.version,
    instructions:{...reading.instructions,call:tradeCounts({soldier:4},4)} }]);
});

const responseDue = {phase:'offered',dueAt:2_000_000} as const;
const negotiate = (reading: GroundReading) => ({...reading,hour:36,nextAt:50_000});
const tick = (ui:LiveScreen) => pressCheck(ui,ui.all('input[type=checkbox]')[0]!);

it('replaces an offer with its clock, suppresses new landings and requires fresh consent',async () => {
  let reading:GroundReading = {...negotiate(front),leaflet:{phase:'ready'}};
  const {ui,content,press,orders,button} = await start(() => ({...desk,operations:[reading]}),{
    service:r => {
      if (r.method!=='POST') return;
      reading = {...reading,version:8,leaflet:responseDue};
      return {body:{accepted:true}};
    },
  });
  await press('Ask for surrender');
  expect(button('Confirm order').disabled).toBe(true);
  await tick(ui);
  await press('Cancel');
  expect(orders()).toEqual([]);
  await press('Ask for surrender');
  expect(button('Confirm order').disabled).toBe(true);
  await tick(ui);
  await press('Confirm order');
  expect(orders()).toEqual([{ action:'offer',operationId:front.id,version:7 }]);
  expect(content()).toContain('Waiting for the defender');
  expect(content('.gd-link')).not.toContain('Truce');
  expect(content('.gd-terms')).toContain('If the defender surrenders');
  expect(ui.all('.gd-when')).toHaveLength(1);
  expect(content()).not.toMatch(/Ask for surrender|Next posting|Send priorities|Send relief|Withdraw from the assault|Give up the world/);
  expect(ui.all('.gd-notice')).toHaveLength(0);
  await ui.speak('fr');
  expect(content()).toContain('Réponse de la défense attendue');
  expect(content()).not.toContain('Waiting for the defender');
});

it.each(['Give up the world','Request withdrawal','Refuse'] as const)('reviews and signs only %s', async label => {
  const reading = {...negotiate(defence),leaflet:responseDue};
  const {ui,content,press,orders,button} = await start(() => ({...desk,operations:[reading]}));
  expect(content()).not.toMatch(/Answer the assault|Next posting/);
  expect(ui.all('.gd-when')).toHaveLength(1);
  await press(label);
  expect(ui.all('[role=dialog] .gd-when')).toHaveLength(1);
  expect(content('[role=dialog] .gd-when')).toBe(content('.gd-station .gd-when'));
  expect(button('Confirm order').disabled).toBe(true);
  await tick(ui);
  await press('Confirm order');
  expect(orders()).toEqual([{ action:'answer',operationId:reading.id,version:reading.version,
    answer:label === 'Refuse' ? 'refuse' : label === 'Request withdrawal' ? 'counter' : 'accept' }]);
});

it('gives a counter to the attacker alone and invalidates a checked review at the deadline',async () => {
  let reading:GroundReading = {...negotiate(front),leaflet:{...responseDue,phase:'countered'}};
  const {ui,press,content,button,orders} = await start(() => ({...desk,operations:[reading]}));
  expect(content()).not.toMatch(/Give up the world|Request withdrawal|Send relief/);
  await ui.speak('fr');
  await press('Accepter le retrait');
  await tick(ui);
  expect(button('Confirmer l’ordre').disabled).toBe(false);
  reading = {...reading,leaflet:{phase:'refused'},version:8};
  await ui.wait(6500);
  expect(button('Confirmer l’ordre').disabled).toBe(true);
  await press('Annuler');
  expect(orders()).toEqual([]);
  expect(content()).not.toContain('Envoyer des renforts');
  expect(content()).toContain('Envoyer les priorités');
});

it('saves an explicit standing choice with the same call and priorities',async () => {
  const {ui,press,orders,button} = await start(() => desk);
  await press(/^Velix/);
  expect(button('Give up the world').getAttribute('aria-pressed')).toBe('true');
  await press('Refuse');
  await press('Save standing orders');
  expect(button('Confirm order').disabled).toBe(true);
  await tick(ui);
  await press('Confirm order');
  expect(orders()).toEqual([{action:'standing',bodyId:world,version:3,
    instructions:{...instructions,leaflet:'refuse'}}]);
});

it('distinguishes orders for the next assault from the reply already in force',async () => {
  const reading = {...negotiate(defence),leaflet:responseDue};
  const {ui,content,press,orders} = await start(() => ({...desk,operations:[reading]}));
  await press(/^Velix$/);
  expect(content('.gd-station')).toContain('These orders apply to the next assault.');
  await press('Refuse');
  await press('Save standing orders');
  expect(content('[role=dialog]')).toContain('These orders apply to the next assault.');
  await ui.speak('fr');
  expect(content('[role=dialog]')).toContain('Ces consignes valent pour le prochain assaut.');
  await press('Annuler');
  expect(orders()).toEqual([]);
});

it('stops a checked answer when the clock runs out between readings and on reopening the operation',async () => {
  const reading = {...negotiate(defence),nextAt:2_400,leaflet:{...responseDue,dueAt:2_400}};
  const {ui,content,press,button,orders} = await start(() => ({...desk,operations:[reading]}));
  await press('Refuse');
  await tick(ui);
  expect(button('Confirm order').disabled).toBe(false);
  await ui.wait(2100);
  expect(button('Confirm order').disabled).toBe(true);
  await press('Cancel');
  await press(/^Velix$/);
  await ui.press(ui.all('button.gd-link')[0]!);
  expect(button('Refuse').disabled).toBe(true);
  expect(content('.gd-when')).toContain('Awaiting the result');
  expect(orders()).toEqual([]);
});

it('stops a checked offer in the last open hour before the next reading',async () => {
  const reading = {...front,hour:95,nextAt:2400,leaflet:{phase:'ready' as const}};
  const {ui,press,button,orders} = await start(() => ({...desk,operations:[reading]}));
  await press('Ask for surrender');
  await tick(ui);
  await ui.wait(2100);
  expect(button('Confirm order').disabled).toBe(true);
  await press('Cancel');
  expect(button('Ask for surrender').disabled).toBe(true);
  expect(orders()).toEqual([]);
});

it('requires a new review if the current landing gets its own orders before the signature',async () => {
  let reading:GroundDesk = {...desk,operations:[{ ...defence,phase:'descent',hour:0,nextAt:undefined }]};
  const {ui,content,press,orders,button} = await start(() => reading);
  await press(/^Velix$/);
  await press('Save standing orders');
  await tick(ui);
  expect(button('Confirm order').disabled).toBe(false);
  reading = {...desk,operations:[defence]};
  await ui.wait(3000);
  expect(button('Confirm order').disabled).toBe(true);
  await press('Cancel');
  await press('Save standing orders');
  expect(content('[role=dialog]')).toContain('These orders apply to the next assault.');
  expect(button('Confirm order').disabled).toBe(true);
  expect(orders()).toEqual([]);
});
