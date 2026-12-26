/** @verifies docs/BACKLOG.md#O3-8 | docs/EXCHANGE.md §11.7 | docs/DAT.md §14.133 */
/** @verifies docs/BACKLOG.md#O1-51 | docs/DAT.md §14.76 | docs/DESIGN_SYSTEM_APP.md §14.85 | docs/MANUAL_PLAN.md §5 */
/** @verifies docs/BACKLOG.md#O3-2e | docs/BOURSE.md §§1–13 | docs/SCHEMA.md §088 | docs/DAT.md §14.32 | docs/DESIGN_SYSTEM_APP.md §14.53 | docs/MANUAL_PLAN.md §10.31 */
/** @verifies docs/BACKLOG.md#O3-2 | O3.2d | docs/BOURSE.md §§1–6, 9 | docs/BROADCAST.md §7 | docs/DESIGN_SYSTEM_APP.md §§8, 14.21 | docs/MANUAL_PLAN.md §§2, 5 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { BourseReceipt } from '@atg/shared';
import { bourseApi, Refusal, type Instruction, type Ticket } from './api';
import { refusalDetail, refusals } from '@atg/shared';
import { describeError, protectionNote, uncertain } from './refusals';
import { copy } from './copy';

const signal = new AbortController().signal;
const api = bourseApi('viewer-A');
const ticket: Ticket = { bodyId:'A', give:'water', get:'ore', mT:1000, price:2000000,
  hours:0, depot:{ kind:'world', bodyId:'B' } };
const receipt: BourseReceipt = { maturityAt:null, ok:true, refusal:null, missingMt:null, lockMt:2000, bondMt:200, feeMt:2,
  fills:[{ price:2000000, mT:1000 }], restingMt:0, dueAt:'2026-12-24T12:00:00Z', protection:null };

function stub(...values: Response[]) {
  const mock = vi.fn(async (_url: string, _init: RequestInit) => values.shift()!);
  vi.stubGlobal('fetch', mock);
  return mock;
}
afterEach(() => vi.unstubAllGlobals());

describe('Private receiver transport', () => {
  it('pins a traded maturity and refuses a reply from a different series',async()=>{
    const maturityAt = '2027-01-03T08:30:00Z';
    const forward = {...ticket,termDays:7 as const,expectedMaturityAt:maturityAt};
    const mock=stub(Response.json({...receipt,maturityAt}),Response.json(receipt),Response.json({...receipt,maturityAt:'2027-01-01T00:00:00Z'}),Response.json({...receipt,maturityAt}));
    expect((await api.preview(forward,signal)).maturityAt).toBe(maturityAt);
    expect(JSON.parse(String(mock.mock.calls[0]![1].body))).toEqual(forward);
    await expect(api.preview(forward,signal)).rejects.toThrow(Refusal);
    await expect(api.preview(forward,signal)).rejects.toThrow(Refusal);
    await expect(api.preview(ticket,signal)).rejects.toThrow(Refusal);
  });
  it('checks private revision, released pledge and the absence of proceeds from a withdrawn listing',async()=>{
    const input={action:'cancel' as const,optionId:'right',bodyId:'Z',revision:2};
    const r={ok:true,refusal:null,missingMt:null,optionId:'right',revision:2,expiresAt:'2027-01-01T12:00:00Z',dueAt:null,
      pending:false,protection:null,lock:{resource:'ore',principalMt:1000,bondMt:100},receive:null};
    const mock=stub(Response.json(r),Response.json({...r,revision:null}),Response.json({...r,revision:3}),
      Response.json({...r,revision:3,lock:null}),Response.json({...r,lock:null,receive:{resource:'water',grossMt:100,feeMt:0}}));
    expect((await api.option(input,signal,true)).lock).toEqual(r.lock);
    expect((await api.option(input,signal,false)).revision).toBeNull();
    expect(mock.mock.calls[0]![0]).toMatch(/option\/preview$/);
    expect(mock.mock.calls[1]![0]).toMatch(/option$/);
    await expect(api.option(input,signal,true)).rejects.toThrow(Refusal);
    expect((await api.option(input,signal,false)).lock).toBeNull();
    await expect(api.option(input,signal,true)).rejects.toThrow(Refusal);
  });
  it('reads an exercise paid wholly in fuel, and refuses a cover that holds nothing', async () => {
    const cover = { depot: { kind: 'world', bodyId: 'B' }, resource: 'carbon', lockedMt: 0, bondMt: 0,
      fuel: { resource: 'fuel_hot', principalMt: 1000, bondMt: 100 } };
    const right = { id: 'right', revision: 2, bodyId: 'A', kind: 'put', base: 'carbon', quote: 'ore', mT: 1000,
      strike: 2000000, quoteMt: 2000, premium: { resource: 'carbon', mT: 50 }, expiresAt: '2027-01-01T12:00:00Z',
      writer: false, holder: true, resale: false, pending: true, listed: false, cover };
    const desk = (held: object) => Response.json({ places: [], orders: [], positions: [], trips: [], carrierOffers: [],
      depots: [], ships: [], options: [{ ...right, cover: held }], serverNow: '2026-12-24T12:00:00Z', timeScale: 1 });
    stub(desk(cover), desk({ ...cover, fuel: undefined }),
      desk({ ...cover, fuel: { resource: 'ore', principalMt: 1000, bondMt: 100 } }));
    expect((await api.desk(signal)).options[0]!.cover).toEqual(cover);
    await expect(api.desk(signal)).rejects.toThrow(Refusal);
    await expect(api.desk(signal)).rejects.toThrow(Refusal);
  });
  it('encodes place, resources, ship and quantity, and scopes every read to this viewer', async () => {
    const mock = stub(
      Response.json({ places:[], orders:[], positions:[], options:[], trips:[], carrierOffers:[], depots:[], ships:[],
        serverNow:'2026-12-24T12:00:00Z', timeScale:3600 }),
      Response.json({bodyId:'a/b',options:[],maturityAt:null,base:'ore',quote:'water',bids:[],asks:[],last:null,feeBp:25,vault:{}}),
      Response.json({ rows:[] }), Response.json({ rows:[] }),
    );
    await api.desk(signal);
    await api.book('a/b','ore','water',signal);
    await api.compare('water','ore',1000,'H+2',signal);
    await api.compare('water','ore',1000,'',signal);
    expect(mock.mock.calls.map(call => call[0])).toEqual([
      '/api/bourse','/api/bourse/a%2Fb/book?base=ore&quote=water',
      '/api/bourse/compare?give=water&get=ore&mT=1000&shipId=H%2B2',
      '/api/bourse/compare?give=water&get=ore&mT=1000',
    ]);
    for (const [, init] of mock.mock.calls) {
      expect(init).toMatchObject({ method:'GET', cache:'no-store', credentials:'include', body:undefined,
        headers:{ 'X-ATG-Viewer':'viewer-A' } });
      expect(init.signal).toBe(signal);
    }
  });

  it('uses the identical immutable terms for the preview and signature, accepting a null order ID', async () => {
    const mock = stub(Response.json(receipt), Response.json({orderId:null, receipt}));
    const terms = Object.freeze(ticket);
    expect(await api.preview(terms,signal)).toEqual(receipt);
    expect(await api.order(terms,signal)).toEqual({orderId:null, receipt});
    expect(mock.mock.calls.map(([url, init]) => [url,init.method,JSON.parse(String(init.body))])).toEqual([
      ['/api/bourse/preview','POST',ticket],['/api/bourse/order','POST',ticket],
    ]);
  });

  it('transmits only each documented command body, including a zero share and partial load', async () => {
    const commands: Instruction[] = [
      {kind:'place',body:{bodyId:'A',open:false}},
      {kind:'share',body:{bodyId:'B',resource:'water',pct:0}},
      {kind:'cancel',body:{orderId:'E'}},
      {kind:'withdraw',body:{bodyId:'A',resource:'ore',mT:1000}},
      {kind:'load',body:{tripId:'T',shipId:'S',mT:502}},
      {kind:'deliver',body:{tripId:'T'}},
      {kind:'seal',body:{bodyId:'A',resource:'ore',mT:3000,toBodyId:'B'}},
      {kind:'offer',body:{tripId:'T',reward:{resource:'water',mT:500,depotBodyId:'B'}}},
      {kind:'unoffer',body:{tripId:'T'}},
      {kind:'accept',body:{tripId:'T',shipId:'S'}},
    ];
    const mock = stub(...commands.map(() => new Response(null,{status:204})));
    for (const command of commands) await api.submit(command, signal);
    expect(mock).toHaveBeenCalledTimes(commands.length);
    commands.forEach((command, i) => {
      const [url, init] = mock.mock.calls[i]!;
      expect(url).toBe('/api/bourse/' + command.kind);
      expect(init).toMatchObject({ method:'POST', cache:'no-store',credentials:'include',headers:{
        'X-ATG-Viewer':'viewer-A','Content-Type':'application/json' } });
      expect(JSON.parse(String(init.body))).toEqual(command.body);
    });
  });

  it('keeps refusals and missing amounts even when the response is nominally successful', async () => {
    const rejected = {...receipt,ok:false,refusal:'vital_minimum',missingMt:719};
    stub(Response.json(rejected),Response.json({orderId:null,receipt:rejected}),
      Response.json({ok:false,refusal:'self_trade',conflictingOrderId:'E'}));
    expect(await api.preview(ticket,signal)).toEqual(rejected);
    expect((await api.order(ticket,signal)).receipt).toEqual(rejected);
    await expect(api.submit({kind:'cancel',body:{orderId:'E'}},signal)).rejects.toMatchObject({
      code:'self_trade',conflict:'E',
    });
  });

  it('does not disclose a hidden place or an infrastructure error, and never retries a write', async () => {
    const mock = stub(Response.json({error:'not_found',message:'SECRET',orderId:'SECRET'},{status:404}),
      Response.json({message:'SECRET'},{status:503}));
    const hidden = await api.book('X','ore','water',signal).catch(e => e);
    expect(hidden).toMatchObject({ code:'not_found',message:'',conflict:'' });
    const lost = await api.order(ticket,signal).catch(e => e);
    for (const lang of ['en','fr'] as const) {
      expect(describeError(hidden,lang)).toBe(copy[lang].notFound);
      expect(describeError(lost,lang,true)).toBe(copy[lang].unknownWrite);
      expect(describeError(new Refusal('unmapped','Exact reason'),lang)).toContain('Exact reason');
    }
    expect(mock).toHaveBeenCalledTimes(2);
  });

  it('carries structured refusal details and translates the current engine codes', async () => {
    stub(Response.json({code:'self_match',conflictingOrderId:'K-900'},{status:409}),
      Response.json({code:'share_cap',missingMt:1000},{status:409}));
    await expect(api.order(ticket,signal)).rejects.toMatchObject({code:'self_match',conflict:'K-900'});
    await expect(api.preview(ticket,signal)).rejects.toMatchObject({code:'share_cap',missingMt:1000});
    for (const lang of ['en','fr'] as const) {
      expect(describeError(new Refusal('self_match: K-900'),lang)).toContain(copy[lang].conflict + ' · K-900');
      for (const code of ['invalid_resource','same_resource','invalid_pair','invalid_side','invalid_amount',
        'invalid_limit','zero_quote','invalid_duration','invalid_depot','invalid_order','invalid_time',
        'invalid_stock','invalid_share','overflow','insufficient_stock','insufficient_title','vital_minimum',
        'share_cap','self_match','siege','market_unavailable','transfer_not_available','not_at_origin','not_at_destination','hold_full','receipt_limit']) {
        const text = describeError(new Refusal(code),lang);
        if (code === 'siege') expect(text).toBe(lang === 'en' ? 'A siege blocks this order.' : 'Un siège empêche cet ordre.');
        else expect(text).not.toContain(code);
        expect(text).not.toContain(copy[lang].refused);
      }
    }
  });

  it('passes on the accepted loading deadline and actual quantity, including a partial withdrawal', async () => {
    const loadUntil = '2026-12-24T16:00:00Z';
    stub(Response.json({ok:true,mT:725}),Response.json({ok:true,loadUntil}),Response.json({ok:true}));
    expect(await api.submit({kind:'withdraw',body:{resource:'ore',bodyId:'B',mT:900}},signal)).toEqual({mT:725});
    expect(await api.submit({kind:'accept',body:{tripId:'T',shipId:'S'}},signal)).toEqual({loadUntil});
    expect(await api.submit({kind:'unoffer',body:{tripId:'T'}},signal)).toEqual({});
  });

  it('localizes player notices, preserving uncertain and known outcomes separately', () => {
    const { chooseVesselFreeContainers: noRoom } = refusals.notices;
    const noHold = new Refusal('not_available',noRoom.en,null,'',409,undefined,refusalDetail(noRoom));
    expect(uncertain(noHold)).toBe(false);
    expect(describeError(noHold,'fr')).toBe(noRoom.fr);
    expect(describeError(noHold,'en')).toBe(noRoom.en);
    // Without a name the sentence has one language only.
    expect(describeError(new Refusal('not_available',noRoom.en),'fr')).toBe(copy.fr.refused);
    expect(uncertain(new Refusal('unavailable'))).toBe(true);
    expect(uncertain(new Error())).toBe(true);
    expect(describeError(new Refusal('self_match AZ-1'),'fr')).toContain('Ordre en conflit · AZ-1');
    expect(protectionNote('An execution ends your initial protection.','fr')).toContain('lève votre protection');
    expect(protectionNote('8.125 T remaining on 2026-12-24 UTC.','fr')).toBe('8,125 T restantes le 2026-12-24 UTC.');
    expect(protectionNote(null,'en')).toBe(copy.en.conditional);
    expect(protectionNote('Additional notice','fr')).toBe('Additional notice');
  });

  it('refuses inconsistent previews before the confirm button can be enabled', async () => {
    const broken = [
      {...receipt,fills:[{price:ticket.price + 1,mT:ticket.mT}]},
      {...receipt,fills:[{price:ticket.price,mT:ticket.mT + 1}]},
      {...receipt,fills:[],restingMt:ticket.mT},
      {...receipt,fills:[],restingMt:-1},
      {...receipt,feeMt:0.1},
      {...receipt,lockMt:-1},
    ];
    stub(...broken.map(value => Response.json(value)));
    for (const _ of broken) await expect(api.preview(ticket,signal)).rejects.toThrow(Refusal);
  });

  it('rejects mismatched books, corrupt clocks and incomplete previews before signature', async () => {
    stub(Response.json({bodyId:'other',base:'ore',quote:'water',bids:[],asks:[],vault:{}}),
      Response.json({timeScale:0,serverNow:'bad'}),Response.json({...receipt,bondMt:undefined}),
      Response.json({...receipt,fills:[{price:1,mT:0}]}));
    await expect(api.book('here','ore','water',signal)).rejects.toThrow(Refusal);
    await expect(api.desk(signal)).rejects.toThrow(Refusal);
    await expect(api.preview(ticket,signal)).rejects.toThrow(Refusal);
    await expect(api.preview(ticket,signal)).rejects.toThrow(Refusal);
  });
});
