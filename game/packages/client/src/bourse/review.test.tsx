/** @verifies docs/BACKLOG.md#O3-8 | docs/EXCHANGE.md §11.7 | docs/DAT.md §14.133 */
/** @verifies docs/BACKLOG.md#O3-7 | docs/BOURSE.md §§3/11 | docs/BALANCE_LOG.md Round 34 | docs/MANUAL_PLAN.md §10.83 */
/** @verifies docs/BACKLOG.md#O1-39 | docs/DESIGN_GUIDE.md §17 | docs/DESIGN_SYSTEM_APP.md §8/§14.79 */
/** @verifies docs/BACKLOG.md#O3-2f | docs/BOURSE.md §§5/12 | docs/DAT.md §14.31 | docs/DESIGN_SYSTEM_APP.md §14.52 | docs/ANIMATION.md §7 | docs/MANUAL_PLAN.md §10.30 */
/** @verifies docs/BACKLOG.md#O3-4 | docs/BOURSE.md §§2–5/10/11 | docs/DAT.md §14.31 | docs/SCHEMA.md §087 | docs/BALANCE_LOG.md Round 26 | docs/MANUAL_PLAN.md §10.30 */
/** @verifies docs/BACKLOG.md#O3-2e | docs/BOURSE.md §§1–13 | docs/SCHEMA.md §088 | docs/DAT.md §14.32 | docs/DESIGN_SYSTEM_APP.md §14.53 | docs/MANUAL_PLAN.md §10.31 */
/** @verifies docs/BACKLOG.md#O3-2 | O3.2d | docs/BOURSE.md §§1–6, 9 | docs/BACKLOG.md#O1-37 | docs/AUDIO_PLAN.md §11 | docs/BROADCAST.md §7 | docs/DESIGN_SYSTEM_APP.md §§8, 14.21 | docs/MANUAL_PLAN.md §§2, 5 */
import type { ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { BOURSE_DEFAULT_SHARE_PCT, BOURSE_MAX_SHARE_PCT, COMBAT, BOURSE_LOAD_HOURS, netBoursePosition, type BourseBook, type BourseDesk, type BoursePosition,
  type BourseReceipt, type BourseTrip as Trip } from '@atg/shared';
import { bourseApi } from './api';
import { Depth, selectPlace, type Selection } from './Book';
import { CommandSummary, Edit } from './Command';
import { copy } from './copy';
import { DeskContext, gameDuration, type Context, type Review } from './instruments';
import { Depots, Orders, Positions } from './Ledger';
import { Manifest } from './Manifest';
import { available, formats, loadingShips, loadLimit, parcelReward, titleFor, unpledged, type Language } from './market';
import { freightPhase } from './CargoMonitor';
import { Receipt, type Draft } from './Receipt';
import { confirmedCue, current, initialFields, instruction, oreTaken, type Action } from './review';

const date = '2026-12-24T12:00:00Z';
const place = { bodyId:'o', name:'Ornev', open:true, own:false, suspended:false, canOpen:false, x:1, y:3 };
const depot = { bodyId:'d', name:'Dawn', stock:{water:20000}, free:{water:15000}, sharePct:{water:40}, keeps:{oxygen:false,silicon:false} };
const ship = { id:'s', name:'Pilot', bodyId:'d', freeContainers:4 };
const title: BoursePosition = { maturityAt:null, bodyId:'o', place:place.name, resource:'ore', mT:3000, onSiteMt:2000,
  dueAt:null, depotBodyId:null, lockedMt:0, bondMt:0 };
const trip: Trip = { id:'t', from:{bodyId:'d',name:'Dawn'}, to:{bodyId:'o',name:'Ornev'}, resource:'water',
  mT:2500, dueAt:date, containers:3, atDestination:false, status:'ready', shipId:null, reward:null, mine:true };
const offer: Trip = {...trip,id:'pilot',status:'offered',reward:{resource:'ore',mT:1000},mine:false};
const desk: BourseDesk = {
  places:[place], positions:[title], orders:[], options:[], trips:[trip], carrierOffers:[offer],
  depots:[depot], ships:[ship], serverNow:date, timeScale:1,
};
const draft: Draft = {kind:'order',place,ticket:{
  bodyId:'o',give:'water',get:'ore',mT:10000,price:2000000,hours:72,depot:{kind:'world',bodyId:'d'},
}};
const receipt: BourseReceipt = {maturityAt:null,ok:true,refusal:null,missingMt:null,lockMt:20000,bondMt:2000,feeMt:9,
  fills:[{price:2000000,mT:3500}],restingMt:6500,dueAt:date,protection:null};

function context(data = desk, lang: Language = 'en'): Context {
  return {api:bourseApi('viewer'), desk:data, lang, f:formats(lang), t:copy[lang], revision:0,
    refresh:() => {}, review:() => {}};
}

function render(node: ReactNode, data = desk, lang: Language = 'en') {
  return renderToStaticMarkup(<DeskContext.Provider value={context(data,lang)}>{node}</DeskContext.Provider>);
}

describe('Ore taken from a world', () => {
  const sale = (depot: Draft['ticket']['depot'], give = 'ore'): Draft =>
    ({ ...draft, ticket: { ...draft.ticket, give, get: 'water', depot } });
  const home = { kind: 'world', bodyId: 'd' } as const;
  it('counts the cover and the bond of an order backed by a world', () => {
    expect(oreTaken(sale(home), null, receipt)).toEqual({ worldId: 'd', tons: 22 });
  });
  it('ignores other goods, refused orders, unread receipts and titles held at the place', () => {
    expect(oreTaken(sale(home, 'carbon'), null, receipt)).toBeUndefined();
    expect(oreTaken(sale(home), null, { ...receipt, ok: false })).toBeUndefined();
    expect(oreTaken(sale(home), null, null)).toBeUndefined();
    expect(oreTaken(sale({ kind: 'title' }), null, receipt)).toBeUndefined();
  });
  it('counts a carrier reward paid in ore and nothing else a command moves', () => {
    const offerOf = (resource: string) => ({ kind: 'offer' as const,
      body: { tripId: 't', reward: { resource, mT: 2500, depotBodyId: 'd' } } });
    const item: Action = { kind: 'offer', trip };
    expect(oreTaken(item, offerOf('ore'), null)).toEqual({ worldId: 'd', tons: 2.5 });
    expect(oreTaken(item, offerOf('water'), null)).toBeUndefined();
    expect(oreTaken({ kind: 'unoffer', trip }, { kind: 'unoffer', body: { tripId: 't' } }, null)).toBeUndefined();
  });
});

describe('Command review', () => {
  it('distinguishes confirmed trades, printed orders and physical movements from pending or refused actions', () => {
    expect(confirmedCue('order', {orderId:'T',receipt})).toBe('bell');
    expect(confirmedCue('order', {orderId:'T',receipt:{...receipt,fills:[],restingMt:10000}})).toBe('teletype');
    expect(confirmedCue('order', {orderId:null,receipt:{...receipt,ok:false,refusal:'suspended'}})).toBeNull();
    expect(confirmedCue('order', {})).toBeNull();
    expect(confirmedCue('load')).toBeNull();
    expect(confirmedCue('deliver')).toBeNull();
    expect(confirmedCue('load', {})).toBe('load');
    expect(confirmedCue('deliver', {})).toBe('delivery');
    for (const kind of ['seal','accept','offer','withdraw','share','place','cancel','unoffer'] as const) {
      expect(confirmedCue(kind, {})).toBeNull();
    }
  });

  it('keeps the pair but clears commitments on a change of place', () => {
    const s: Selection = { ...draft.ticket, depot:depot.bodyId, query:'or', shipId:'s', quantity:'10', limit:'2' };
    expect(selectPlace(place,s)).toMatchObject({query:'',depot:'d',limit:'2'});
    expect(selectPlace({...place,bodyId:'other'},s)).toMatchObject({bodyId:'other',give:'water',get:'ore',
      quantity:'10',hours:72,limit:'',depot:'',query:''});
  });

  it('invalidates an order if its place closes, disappears or loses its selected cover', () => {
    const fields = initialFields(draft,context());
    expect(current(draft,fields,desk)).toBe(true);
    for (const change of [{places:[]}, {places:[{...place,suspended:true}]}, {places:[{...place,open:false}]}, {depots:[]}])
      expect(current(draft,fields,{...desk,...change})).toBe(false);
    const sale: Draft = {...draft,ticket:{...draft.ticket,give:'ore',get:'water',mT:3000,depot:{kind:'title'}}};
    expect(current(sale,fields,desk)).toBe(true);
    expect(current(sale,fields,{...desk,positions:[{...title,bodyId:'elsewhere'}]})).toBe(false);
    expect(titleFor(desk,'elsewhere','ore')).toBeUndefined();
  });

  it('limits withdrawals to the title and vault, even at a closed place', () => {
    const item: Action = {kind:'withdraw',position:title};
    const fields = initialFields(item,context());
    expect(fields.amount).toBe('2');
    expect(available({...title,mT:-1})).toBe(0);
    expect(available({...title,onSiteMt:12000})).toBe(3000);
    expect(instruction(item,{...fields,amount:'2.001'},desk)).toBeNull();
    expect(instruction(item,{...fields,amount:'0,001'},desk)).toEqual({kind:'withdraw',body:{bodyId:'o',resource:'ore',mT:1}});
    expect(current(item,fields,{...desk,places:[]})).toBe(true);
    expect(current(item,fields,{...desk,positions:[{...title,onSiteMt:1010}]})).toBe(false);
    const seal: Action = {kind:'seal',position:title};
    expect(instruction(seal,fields,desk)).toBeNull();
    expect(instruction(seal,{...fields,worldId:place.bodyId},desk)).toBeNull();
    expect(instruction(seal,{...fields,worldId:'d'},desk)).toMatchObject({body:{toBodyId:'d',mT:2000}});
  });

  it('subtracts pledged titles once and never labels them as incoming shipments', () => {
    const held = {...title,mT:8000,lockedMt:5000,onSiteMt:2000};
    expect(unpledged(held)).toBe(3000);
    expect(available(held)).toBe(2000);
    const open = render(<Positions resell={() => {}} />, {...desk,positions:[held]});
    expect(open).toContain('>1 T<');
    expect(open).not.toContain('>6 T<');
    const data = {...desk,positions:[{...held,lockedMt:8000,onSiteMt:0}]};
    expect(titleFor(data,'o','ore')).toBeUndefined();
    const locked = render(<Positions resell={() => {}} />,data);
    expect(locked).toContain(copy.en.pledged);
    expect(locked).not.toContain('Resell · Ornev');
    expect(locked).not.toContain('Withdraw · Ornev');
  });

  it('opens a remote cap from nothing to the whole stock and keeps the default at first', () => {
    const item: Action = {kind:'share',depot,resource:'water'};
    const fields = initialFields(item,context());
    expect(fields.pct).toBe(depot.sharePct.water);
    const markup = render(<Edit item={item} fields={fields} change={() => {}} />);
    expect(markup).toContain('max="' + BOURSE_MAX_SHARE_PCT + '"');
    for (const pct of [-1,0.5,BOURSE_MAX_SHARE_PCT + 1,NaN])
      expect(instruction(item,{...fields,pct},desk)).toBeNull();
    for (const pct of [0,BOURSE_DEFAULT_SHARE_PCT,BOURSE_DEFAULT_SHARE_PCT + 1,BOURSE_MAX_SHARE_PCT])
      expect(instruction(item,{...fields,pct},desk)).toMatchObject({body:{pct}});
    const fresh: Action = {...item,depot:{...depot,sharePct:{}}};
    expect(initialFields(fresh,context()).pct).toBe(BOURSE_DEFAULT_SHARE_PCT);
  });

  it.each(['en','fr'] as const)('says what a conquest can no longer take before the cap is signed in %s', lang => {
    const item: Action = {kind:'share',depot,resource:'water'};
    const fields = {...initialFields(item,context(desk,lang)),pct:100};
    const t = copy[lang];
    const raid = t.shareRaid.replace('{plunder}', String(COMBAT.plunderFraction * 100));
    for (const view of [<Edit item={item} fields={fields} change={() => {}} />,
      <CommandSummary item={item} fields={fields} />]) {
      const markup = render(view,desk,lang);
      for (const text of [t.shareReach,raid,t.shareVital]) expect(markup).toContain(text);
      // 20 000 mT of stock, locks included, at the chosen cap.
      expect(markup).toContain(t.shareReach + '</dt><dd>' + context(desk,lang).f.quantity(20_000));
    }
    const ore: Action = {kind:'share',depot,resource:'ore'};
    expect(render(<Edit item={ore} fields={{...fields,pct:0}} change={() => {}} />,desk,lang))
      .not.toContain(t.shareVital);
  });

  it.each(['en','fr'] as const)('names the reserves that this world keeps, and no other, in %s', lang => {
    const note = (oxygen: boolean, silicon: boolean, resource: 'water' | 'oxygen' | 'silicon') => {
      const item: Action = {kind:'share',depot:{...depot,keeps:{oxygen,silicon}},resource};
      const markup = render(<Edit item={item} fields={initialFields(item,context(desk,lang))} change={() => {}} />,desk,lang);
      return /<small>([^<]*(?:vital reserve|réserve vitale)[^<]*)<\/small>/.exec(markup)?.[1] ?? null;
    };
    const oxygenWord = lang === 'en' ? /oxygen/i : /oxygène/i, siliconWord = lang === 'en' ? /silicon/i : /silicium/i;
    expect(note(false,false,'water')).not.toMatch(oxygenWord);
    expect(note(false,false,'water')).not.toMatch(siliconWord);
    expect(note(false,false,'oxygen')).toBeNull();
    expect(note(false,false,'silicon')).toBeNull();
    expect(note(true,false,'oxygen')).toMatch(oxygenWord);
    expect(note(false,true,'silicon')).toMatch(siliconWord);
    expect(note(false,true,'water')).not.toMatch(oxygenWord);
    expect(note(true,true,'water')).toMatch(oxygenWord);
    expect(note(true,true,'water')).toMatch(siliconWord);
  });

  it('takes an explicit reward depot and a ship at the origin for a partial load', () => {
    const posting: Action = {kind:'offer',trip};
    const fields = initialFields(posting,context());
    expect(instruction(posting,fields,desk)).toBeNull();
    const reward = {...fields,amount:'2,005',worldId:'d',resource:'ore'};
    expect(instruction(posting,reward,desk)).toEqual({kind:'offer',body:{tripId:'t',
      reward:{resource:'ore',mT:2005,depotBodyId:'d'}}});
    const load: Action = {kind:'load',trip};
    expect(initialFields(load,context(desk,'fr'))).toMatchObject({amount:'2,5',shipId:ship.id});
    expect(instruction(load,{...fields,shipId:'s',amount:'2.501'},desk)).toBeNull();
    expect(instruction(load,{...fields,shipId:'s',amount:'1.2'},desk)).toMatchObject({body:{shipId:'s',mT:1200}});
    expect(loadingShips(desk,{...trip,shipId:'other'})).toEqual([]);
    expect(current(load,{...fields,shipId:'s'}, {...desk,ships:[{...ship,bodyId:null}]})).toBe(false);
  });

  it('lists a reward in two goods on the manifest and shares both over a parcel', () => {
    const two: Trip = {...offer,reward:{resource:'ore',mT:1001},rewardFuel:{resource:'fuel_cold',mT:501},
      status:'accepted',shipId:ship.id};
    const data = {...desk,ships:[{...ship,freeContainers:1}],carrierOffers:[{...two,status:'offered' as const}]};
    const listed = render(<Manifest offers />, data);
    expect(listed).toContain('1.001 T');
    expect(listed).toContain('0.501 T');
    const load: Action = {kind:'load',trip:two};
    const sheet = render(<CommandSummary item={load} fields={initialFields(load,context(data))} />, {...data,trips:[two]});
    expect(sheet).toContain('0.4 T Ore + 0.2 T Cold');
    // A share too small to divide stays with the remainder: only the good is named.
    const thin = {...two,rewardFuel:{resource:'fuel_cold',mT:2}};
    expect(render(<CommandSummary item={{kind:'load',trip:thin}} fields={initialFields(load,context(data))} />,
      {...data,trips:[thin]})).not.toContain('0 T Cold');
    expect(current(load, initialFields(load,context(data)), {...data,trips:[{...two,rewardFuel:{resource:'fuel_cold',mT:1}}]}))
      .toBe(false);
  });

  it('counts only the ore that leaves the depot when fuel completes a cover', () => {
    const sale: Draft = { ...draft, ticket: { ...draft.ticket, give: 'ore', get: 'water', depot: { kind: 'world', bodyId: 'd' } } };
    const mixed: BourseReceipt = { ...receipt, paid: [{ resource: 'ore', principalMt: 4000, bondMt: 400 },
      { resource: 'fuel_cold', principalMt: 3000, bondMt: 300 }] };
    expect(oreTaken(sale, null, mixed)).toEqual({ worldId: 'd', tons: 4.4 });
    expect(oreTaken(sale, null, { ...mixed, paid: mixed.paid!.slice(1) })).toBeUndefined();
  });

  it('caps a partial parcel at the actual hold space and shows the rounded-down reward', () => {
    const reward = {...offer,reward:{resource:'ore',mT:1001},status:'accepted' as const,shipId:ship.id};
    const vessel = {...ship,freeContainers:1};
    const data = {...desk,ships:[vessel],trips:[reward]};
    const load: Action = {kind:'load',trip:reward};
    const fields = initialFields(load,context(data));
    expect(fields.amount).toBe('1');
    expect(loadLimit(reward,vessel)).toBe(1000);
    expect(parcelReward(reward,1000)).toBe(400);
    expect(instruction(load,{...fields,amount:'1.001'},data)).toBeNull();
    expect(instruction(load,{...fields,amount:'0.001'},data)).toBeNull();
    expect(instruction(load,fields,data)).toMatchObject({body:{mT:1000,tripId:reward.id}});
    const paid = render(<CommandSummary item={load} fields={fields} />,data);
    expect(paid).toContain('0.4 T Ore');
    expect(paid).toContain(copy.en.usedBoxes);
    const full = {...data,ships:[{...vessel,freeContainers:0}]};
    expect(instruction(load,fields,full)).toBeNull();
    expect(instruction({kind:'accept',trip:offer},fields,full)).toBeNull();
    expect(render(<Manifest />,full)).toContain(copy.en.noRoom);
  });

  it('cannot confirm a stale manifest or a reward that has changed during review', () => {
    const accept: Review = {kind:'accept',trip:offer};
    const fields = {...initialFields(accept,context()),shipId:'s'};
    expect(current(accept,fields,desk)).toBe(true);
    for (const change of [{carrierOffers:[]}, {ships:[]}, {carrierOffers:[{...offer,mT:100}]},
      {carrierOffers:[{...offer,reward:{resource:'ore',mT:1001}}]}, {carrierOffers:[{...offer,mine:true}]}])
      expect(current(accept,fields,{...desk,...change})).toBe(false);
    expect(render(<CommandSummary item={accept} fields={fields} />)).toContain(BOURSE_LOAD_HOURS + ' game h');
  });
});

describe('Visible market information', () => {
  it('holds the crane on the actual state until acknowledgement', () => {
    const load = { kind:'load' as const, trip:{...trip,status:'accepted' as const} };
    const arrival = { kind:'deliver' as const, trip:{...trip,atDestination:true,status:'aboard' as const} };
    expect(freightPhase({kind:'accept',trip:offer},false)).toBe('available');
    expect(freightPhase({kind:'accept',trip:offer},true)).toBe('reserved');
    expect(freightPhase(load,false)).toBe('reserved');
    expect(freightPhase(load,true)).toBe('loaded');
    expect(freightPhase(arrival,false)).toBe('loaded');
    expect(freightPhase(arrival,true)).toBe('delivered');
  });

  it('needs a fresh arrival even for a shipper with no access to the carrier ship', () => {
    const sealed = { ...trip, atDestination:true, status:'aboard' as const };
    const arrival:Action = {kind:'deliver',trip:sealed};
    const fields = initialFields(arrival,context());
    const waiting = {...sealed,atDestination:false};
    expect(current(arrival,fields,{...desk,trips:[sealed]})).toBe(true);
    expect(current(arrival,fields,{...desk,trips:[waiting]})).toBe(false);
    expect(instruction({...arrival,trip:waiting},fields,desk)).toBeNull();
    expect(instruction(arrival,fields,desk)).toEqual({kind:'deliver',body:{tripId:sealed.id}});
  });

  it('renders the fee-free Ornev example from net positions without pooling other places', () => {
    const ore = netBoursePosition(10000,-7000,0);
    const water = netBoursePosition(-20000,17500,2000);
    const data = {...desk,positions:[
      {...title,mT:ore.positionMt}, {...title,resource:'water',mT:water.positionMt,onSiteMt:0,depotBodyId:'d',
        lockedMt:water.lockMt,bondMt:water.bondMt,dueAt:date},
      {...title,bodyId:'v',place:'Vesta',mT:17000,onSiteMt:0},
    ]};
    const html = render(<Positions resell={() => {}} />,data);
    for (const value of ['+3 T','−2.5 T','+17 T','0.25 T','Withdraw · Ornev · Ore','Resell · Ornev · Ore',
      'Seal parcel · Ornev · Ore','Vesta',copy.en.netting]) expect(html).toContain(value);
    expect(html).not.toContain('Withdraw · Vesta');
    expect(html).not.toContain('Withdraw · Ornev · Water');
  });

  it.each(['en','fr'] as const)('shows all receipt terms, risk first and a distinct refusal in %s', lang => {
    const t = copy[lang], f = formats(lang);
    const html = render(<Receipt item={draft} value={receipt} signed={false} />,desk,lang);
    for (const value of [t.risk,t.convoy,t.cover,t.depot,t.bond,t.fee,t.deadline,t.protection,t.estimate,
      'Ornev','Dawn',f.material(20000,'water'),f.material(2000,'water'),t.netReceipt,t.minFee,f.material(9,'ore'),f.material(3491,'ore'),f.quantity(6500)])
      expect(html).toContain(value);
    expect(html.indexOf(t.risk)).toBeLessThan(html.indexOf(t.depot));
    const failed = render(<Receipt item={draft} value={{...receipt,ok:false,refusal:'vital_minimum',
      missingMt:2001}} signed={false} />,desk,lang);
    expect(failed).toContain(f.material(2001,'water'));
    expect(failed).not.toContain(t.estimate);
    const signed = render(<Receipt item={draft} value={receipt} signed orderId="Z-725" />,desk,lang);
    expect(signed).toContain('Z-725');
    expect(signed).not.toContain(t.estimate);
  });

  it('keeps depth accessible as text and distinguishes the last trade and levels', () => {
    const book: BourseBook = {maturityAt:null,options:[],bodyId:'o',base:'ore',quote:'water',bids:[{price:1500000,mT:9000}],asks:[],
      feeBp:0,last:{price:1550000,at:date},vault:{ore:6800}};
    const html = render(<Depth book={book} setLimit={() => {}} />);
    for (const value of ['<table','Use price · Bids · 1.5 · Water / Ore','9 T','6.8 T','1.55',copy.en.noAsk,
      'aria-hidden="true"']) expect(html).toContain(value);
    const blank = render(<Depth book={{...book,bids:[],last:null}} setLimit={() => {}} />);
    expect(blank).toContain(copy.en.noDepth);
    expect(blank).toContain(copy.en.noTrade);
    expect(blank).not.toContain('Use price');
    expect(gameDuration(90000,copy.fr)).toBe('1 j 1 h');
    expect(gameDuration(3900,copy.en)).toBe('1 h 5 min');
  });

  it('keeps pilot offers separate from private balances and filters the viewer’s own trip', () => {
    const own: Trip = {...offer,id:'own',mine:true,reward:{resource:'ore',mT:7101}};
    const html = render(<Manifest offers />, {...desk,carrierOffers:[offer,own]});
    for (const value of ['Ornev','Dawn',copy.en.accept,copy.en.risk,copy.en.reward]) expect(html).toContain(value);
    for (const value of ['7.101 T','15 T',copy.en.offer,copy.en.unoffer]) expect(html).not.toContain(value);
  });

  it.each(['en','fr'] as const)('names the five distinct empty ledgers in %s', lang => {
    const t = copy[lang];
    const html = render(<><Orders /><Positions resell={() => {}} /><Manifest /><Manifest offers /><Depots /></>,
      {...desk,positions:[],trips:[],carrierOffers:[],depots:[]},lang);
    for (const value of [t.noOrders,t.noPositions,t.noTrips,t.noOffers,t.noDepots]) expect(html).toContain(value);
  });
});
