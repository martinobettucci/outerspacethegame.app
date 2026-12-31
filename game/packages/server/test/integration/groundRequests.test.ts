/** @spec docs/BACKLOG.md#O4-24 | docs/COMBAT.md §29.5 | docs/DAT.md §14.222 | docs/SCHEMA.md §172 */
/** @verifies docs/BACKLOG.md#O4-24 | docs/COMBAT.md §§29.5–6 | docs/DAT.md §14.222 */
/** @spec docs/BACKLOG.md#O4-23 | docs/COMBAT.md §29 | docs/DAT.md §§14.166, 14.169 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.170 | docs/MANUAL_PLAN.md §10.149 */
/** @verifies docs/BACKLOG.md#O4-23 | docs/COMBAT.md §29 | docs/DAT.md §§14.166, 14.169 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.170 | docs/MANUAL_PLAN.md §10.149 */
/** @spec docs/BACKLOG.md#O4-23 | docs/DAT.md §14.166 | docs/SCHEMA.md §155
 * @verifies docs/BACKLOG.md#O4-23 | docs/COMBAT.md §§1, 5, 29–30 | docs/DESIGN_GUIDE.md §4.4 | docs/MANUAL_PLAN.md §10.146 */
import { randomUUID } from 'node:crypto';
import type { FastifyInstance } from 'fastify';
import type pg from 'pg';
import { afterAll, afterEach, beforeAll, expect, it, vi } from 'vitest';
import { partySize, quayWaitHours, type CombatReport, type GroundDesk, type GroundReading, type PartyReview } from '@atg/shared';
import { buildServer } from '../../src/api/server.js';
import { config } from '../../src/config.js';
import { gameDaysToRealMs } from '../../src/sim/lazy.js';
import { createSession } from '../../src/services/sessions.js';
import { createTestPool } from './helpers.js';
import { district, ordered } from './groundFixtures.js';
import { opposed } from './leafletFixtures.js';

let pool: pg.Pool;
let app: FastifyInstance;
beforeAll(async () => {
  pool = await createTestPool();
  app = await buildServer({pool,config});
});
afterEach(() => { vi.restoreAllMocks(); });
afterAll(async () => { await app.close(); await pool.end(); });

const url = '/combat/ground';
async function session(player: string) {
  const cookie = 'atg_session=' + (await createSession(pool,player)).token;
  return {
    get: (path=url,viewer=player) => app.inject({method:'GET',url:path,headers:{cookie,'x-atg-viewer':viewer}}),
    post: (payload: object,viewer=player) => app.inject({method:'POST',url:url+'/orders',payload,
      headers:{cookie,'x-atg-viewer':viewer}}),
  };
}

it('takes a single reviewed manifest from the actual port and refuses a forged or replayed signature', async () => {
  const {s,a,b,draft,base,shipId,census,ship} = await district(pool);
  const own = await session(a), foreign = await session(b);
  vi.spyOn(Date,'now').mockReturnValue(s.now);
  expect((await app.inject({method:'GET',url})).statusCode).toBe(401);
  for (const path of [url,'/combat','/combat/reports']) {
    expect((await own.get(path,b)).statusCode).toBe(403);
  }
  const port = (await own.get()).json() as GroundDesk;
  expect(port.worlds.find(w => w.bodyId === base)?.portLimit).toBeGreaterThanOrEqual(120);
  expect(port.carriers.find(c => c.shipId === shipId)?.quayOpensAt).toBeUndefined();
  const visitor = (await foreign.get()).json() as GroundDesk;
  expect(visitor.worlds.some(w => w.bodyId === base)).toBe(false);
  expect(visitor.worlds.every(w => w.portLimit === null)).toBe(true);
  expect(visitor.carriers.some(c => c.shipId === shipId)).toBe(false);
  const before = await census(base);
  const form = {action:'review',draft:draft()};
  const bad = await own.post({...form,draft:{...form.draft,trades:{...form.draft.trades,soldier:1.5}}});
  expect(bad.statusCode).toBe(400);
  expect(bad.json().detail.key).toBe('guards.groundInvalid');
  expect((await foreign.post(form)).statusCode).toBe(409);
  expect((await own.post(form,b)).statusCode).toBe(403);
  const read = await own.post(form);
  expect(read.statusCode).toBe(200);
  expect(read.headers['cache-control']).toContain('no-store');
  const review = read.json() as PartyReview;
  expect(partySize(review.party)).toBe(120);
  expect(review.containers).toBe(2);
  expect(await census(base)).toEqual(before);
  expect((await ship())!.settlers).toBe(0);
  const confirm = {action:'confirm',shipId,reviewId:review.reviewId};
  expect((await foreign.post(confirm)).statusCode).toBe(409);
  expect((await own.post({...confirm,reviewId:randomUUID()})).statusCode).toBe(409);
  const newer = (await own.post(form)).json() as PartyReview;
  expect((await own.post(confirm)).statusCode).toBe(409);
  expect(await census(base)).toEqual(before);
  const sign = {...confirm,reviewId:newer.reviewId};
  const results = await Promise.all([own.post(sign),own.post(sign)]);
  expect(results.map(r => r.statusCode).sort()).toEqual([200,409]);
  expect((await census(base))!.population).toBe(before!.population-120);
  expect(await ship()).toMatchObject({settlers:120,vehicle_containers:2,ground_party:{aboard:newer.party}});
  const back = {kind:'return',shipId,bodyId:base,partyId:newer.reviewId};
  const receipt = (await own.post({action:'review',draft:back})).json() as PartyReview;
  expect(receipt.party).toEqual(newer.party);
  expect((await own.post({...confirm,reviewId:receipt.reviewId})).statusCode).toBe(200);
  expect(await ship()).toMatchObject({settlers:0,vehicle_containers:0,ground_party:null});
  const after = await census(base);
  expect(after!.population).toBe(before!.population);
  expect(after!.trades.active).toEqual(before!.trades.active);
  expect(after!.trades.senior ?? {}).toEqual(before!.trades.senior ?? {});
  expect(after!.trades.training ?? {}).toEqual(before!.trades.training ?? {});
  // The return writes the empty age bands that the opening census left out.
  const bands = (peoples: Record<string,object>) => Object.fromEntries(Object.entries(peoples)
    .map(([people,counts]) => [people,{children:0,seniors:0,...counts}]));
  expect(bands(after!.peoples)).toEqual(bands(before!.peoples));
});

it('shows a real berth opening only to its owner and honours an already open quay',async () => {
  const {s,a,b,base,shipId} = await district(pool);
  const own = await session(a), foreign = await session(b);
  const clock = vi.spyOn(Date,'now').mockReturnValue(s.now);
  const rate = 0.5;
  await pool.query('UPDATE bodies SET service_rates=$2 WHERE id=$1',[base,{spaceport:rate}]);
  await pool.query('UPDATE ships SET docked_at=$2 WHERE id=$1',[shipId,new Date(s.now)]);
  const at = Math.ceil(s.now + gameDaysToRealMs(quayWaitHours('m',rate) / 24,config.TIME_SCALE));
  const read = async () => ((await own.get()).json() as GroundDesk).carriers.find(c => c.shipId === shipId);
  expect((await read())?.quayOpensAt).toBe(at);
  const outsider = await foreign.get();
  expect(outsider.statusCode).toBe(200);
  expect(outsider.body).not.toContain('quayOpensAt');
  expect(outsider.body).not.toContain(shipId);
  clock.mockReturnValue(at-1);
  expect((await read())?.quayOpensAt).toBe(at);
  await pool.query(`UPDATE bodies SET config=coalesce(config,'{}'::jsonb)||$2::jsonb WHERE id=$1`,
    [base,{open_quays:{[shipId]:s.now}}]);
  expect(await read()).not.toHaveProperty('quayOpensAt');
  await pool.query(`UPDATE bodies SET config=config-'open_quays' WHERE id=$1`,[base]);
  clock.mockReturnValue(at);
  expect(await read()).not.toHaveProperty('quayOpensAt');
});

it('keeps the two versions, exact rolls, private gun and reports apart on authenticated requests', async () => {
  const d = await district(pool);
  const {s,a,b,base,bodyId,actorId,shipId,post} = d;
  const ally = await s.player('East'), third = await s.player('West');
  const tag = s.x.toString(36).toUpperCase().slice(-4);
  const house = await s.row(`INSERT INTO factions(owner_id,seat_id,name,tag,crest,charter,minted_at)
    VALUES($1,$2,$3,$4,'orbit','Watch',now()) RETURNING id`,[b,d.spare,'League '+tag,tag]);
  await pool.query("INSERT INTO faction_members(faction_id,player_id,role) VALUES($1,$2,'owner'),($1,$3,'member')",
    [house!.id,b,ally]);
  const attack = await session(a), defence = await session(b), friend = await session(ally), stranger = await session(third);
  const clock = vi.spyOn(Date,'now').mockReturnValue(s.now);
  const standing = {action:'standing',bodyId,version:0,instructions:{...ordered(7,[post]),leaflet:'accept'}};
  expect((await defence.post(standing)).statusCode).toBe(200);
  expect((await defence.post(standing)).statusCode).toBe(409);
  expect((await friend.post(standing)).statusCode).toBe(404);
  const partyId = await d.load();
  const arrived = await d.fly();
  clock.mockReturnValue(arrived);
  const read = async () => (await attack.get()).json() as GroundDesk;
  const before = await read();
  expect(before.carriers.find(r => r.shipId === shipId)?.contacts).toEqual([]);
  const gun = await s.unit(b,bodyId,'turret_light',1,true);
  expect(await read()).toEqual(before);
  const land = {action:'land',bodyId,actorId,shipId,partyId,priority:[post,randomUUID()]};
  expect((await stranger.post(land)).statusCode).toBe(409);
  const signed = await attack.post(land);
  expect(signed.statusCode).toBe(200);
  const id = signed.json().operationId as string;
  const path = url + '/' + id;
  const get = async (side: Awaited<ReturnType<typeof session>>) => {
    const reply = await side.get(path);
    expect(reply.statusCode).toBe(200);
    expect(reply.headers['cache-control']).toContain('no-store');
    return reply.json() as GroundReading;
  };
  const attackDraft = {action:'priorities',operationId:id,version:0,priority:[post]};
  const defend = {action:'defend',operationId:id,version:0,instructions:ordered(11,[post])};
  for (const other of [friend,stranger]) {
    const closed = await other.get(path);
    expect(closed.statusCode).toBe(404);
    expect(closed.json()).toEqual((await other.get(url+'/'+randomUUID())).json());
    expect((await other.post(defend)).statusCode).toBe(404);
    expect((await other.post(attackDraft)).statusCode).toBe(404);
    expect((await other.post({action:'withdraw',operationId:id,version:0})).statusCode).toBe(404);
  }
  expect((await attack.post(defend)).statusCode).toBe(404);
  expect((await defence.post(attackDraft)).statusCode).toBe(404);
  expect(await get(defence)).toMatchObject({instructions:standing.instructions,version:0,callPending:false});
  const blind = await get(attack);
  expect(blind).toMatchObject({side:'attack',version:0,priority:[],contacts:[]});
  expect(JSON.stringify(blind)).not.toContain(post);
  expect(blind).not.toHaveProperty('callPending');
  expect((await defence.post(defend)).statusCode).toBe(200);
  expect(await get(attack)).toEqual(blind);
  const live = await get(defence);
  expect(live).toMatchObject({instructions:defend.instructions,version:1,callPending:true});
  expect((await attack.post(attackDraft)).statusCode).toBe(200);
  expect((await attack.post(attackDraft)).statusCode).toBe(409);
  expect(await get(defence)).toEqual(live);
  for (let step=0; step<3; step++) {
    const edge = await s.edge('ground_descent',{id,step});
    clock.mockReturnValue(edge.dueAt.getTime());
    await s.apply(edge);
  }
  const left = await get(attack), right = await get(defence);
  expect(left.actorId).toBe(actorId);
  expect(right).not.toHaveProperty('actorId');
  expect(left.phase).toBe('fighting');
  expect(partySize(left.roll)).toBe(114);
  expect(partySize(right.roll)).toBe(11);
  expect(left.instructions).toBeUndefined();
  expect(right.landings).toBeUndefined();
  expect(left).not.toHaveProperty('callPending');
  expect(right.callPending).toBe(false);
  expect(right.instructions?.call).toEqual(defend.instructions.call);
  expect(JSON.stringify(right)).not.toContain(shipId);
  for (const side of [attack,defence,friend,stranger]) {
    const desk = await side.get(), board = await side.get('/combat'), reports = await side.get('/combat/reports');
    for (const response of [desk,board,reports]) {
      expect(response.statusCode).toBe(200);
      expect(response.body).not.toMatch(/"(earliest|denominator|eligible|attackDead|defenceDead|attackCarry|defenceCarry|attack_version|defence_version)"/);
      if (side !== defence) expect(response.body).not.toContain(gun);
      if (side === friend || side === stranger) expect(response.body).not.toContain(id);
    }
    const news = reports.json() as CombatReport[];
    if (side === attack || side === defence) {
      expect(board.json().groundAlert).toMatchObject({incident:id,title:'Party ashore · Frosthaven',
        french:{title:'Groupe à terre · Frosthaven'}});
      const volley = news.find(r => r.incident===id && r.hits.length)!;
      if (side === attack) expect(volley.hits[0]!.replay!.from).toEqual({kind:'screen'});
      else expect(volley.hits[0]!.replay!.from).toMatchObject({kind:'unit',ownId:gun});
    } else {
      expect(desk.json().operations).toEqual([]);
      expect(board.json().groundAlert).toBeUndefined();
    }
  }
  const scope = await s.building(base,'telescope',3);
  expect((await get(attack)).contacts[0]?.id).toBe(post);
  expect((await attack.post({...attackDraft,version:1})).statusCode).toBe(200);
  expect((await get(attack)).priority).toEqual([post]);
  await pool.query('DELETE FROM buildings WHERE id=$1',[scope]);
  expect(await get(attack)).toMatchObject({contacts:[],priority:[]});
  expect((await get(defence)).instructions).toEqual(defend.instructions);
}, 60_000);

it('takes only the current signer, keeps instructions and guns private, and signs a counter once', async () => {
  const d = await opposed(pool,'accept');
  const {s,a,b,id,at,until,bodyId,front} = d;
  const third = await s.player('Not a signer');
  const attack = await session(a), defence = await session(b), outsider = await session(third);
  await until(36);
  const clock = vi.spyOn(Date,'now').mockReturnValue(at(36)+1);
  const path = url+'/'+id;
  const read = async (side:Awaited<ReturnType<typeof session>>): Promise<GroundReading> => {
    const response = await side.get(path);
    expect(response.statusCode).toBe(200);
    expect(response.headers['cache-control']).toContain('no-store');
    return response.json();
  };
  const offer = {action:'offer',operationId:id,version:0};
  expect((await outsider.get(path)).statusCode).toBe(404);
  expect((await outsider.post(offer)).statusCode).toBe(404);
  expect((await defence.post(offer)).statusCode).toBe(404);
  expect((await attack.post(offer,b)).statusCode).toBe(403);
  expect((await attack.post({...offer,envoy:randomUUID()})).statusCode).toBe(400);
  const before = await read(attack);
  expect(before.leaflet).toEqual({phase:'ready'});
  expect((await read(defence)).leaflet).toBeUndefined();
  // Same public order, another crew, hidden powered battery and opposite
  // fallback. The other reading, including its revision, must be identical.
  const hidden = await s.unit(b,bodyId,'turret_light',1,true);
  expect((await defence.post({action:'defend',operationId:id,version:0,instructions:ordered(14)})).statusCode).toBe(200);
  expect(await read(attack)).toEqual(before);
  const sent = await attack.post(offer);
  expect(sent.statusCode).toBe(200);
  expect(sent.json()).toEqual({accepted:true});
  const terms = {phase:'offered',dueAt:at(60)};
  const opened = await read(attack);
  expect(opened).toMatchObject({version:1,leaflet:terms});
  expect(opened).not.toHaveProperty('instructions');
  expect(JSON.stringify(opened)).not.toContain(hidden);
  expect(JSON.stringify(opened)).not.toContain(d.officer);
  expect(await read(defence)).toMatchObject({version:2,leaflet:terms,instructions:ordered(14)});
  expect((await attack.post({...offer,version:1})).statusCode).toBe(409);
  const answer = {action:'answer',operationId:id,version:2,answer:'counter'};
  expect((await outsider.post(answer)).statusCode).toBe(404);
  expect((await attack.post(answer)).statusCode).toBe(404);
  expect((await defence.post({...answer,version:1})).statusCode).toBe(409);
  expect((await defence.post({...answer,price:0})).statusCode).toBe(400);
  expect((await defence.post(answer)).statusCode).toBe(200);
  expect((await defence.post(answer)).statusCode).toBe(404);
  expect((await attack.post(answer)).statusCode).toBe(409);
  expect((await read(attack)).leaflet).toEqual({phase:'countered',dueAt:at(60)});
  clock.mockReturnValue(at(36)+2);
  expect((await attack.post({...answer,answer:'accept'})).statusCode).toBe(200);
  expect(await front()).toMatchObject({phase:'cancelled',leaflet_phase:'withdrawn'});
  expect(await d.ship(d.actorId)).toMatchObject({owner_id:a,status:'hovering',hover_body_id:bodyId});
  expect((await d.census())!.owner_id).toBe(b);
  expect(await s.count('SELECT FROM exchange_claims WHERE body_id=$1',[bodyId])).toBe(0);
  expect(await s.count("SELECT FROM combat_reports WHERE incident_id=$1 AND player_id=$2",[id,third])).toBe(0);
},90_000);

it('serialises two simultaneous acceptances and refuses an answer at the due instant before worker catch-up',async () => {
  const d = await opposed(pool);
  const {id,b,at,until,s,front} = d;
  const defence = await session(b);
  await until(36);
  await d.offer();
  const clock = vi.spyOn(Date,'now').mockReturnValue(at(36)+1);
  const sign = {action:'answer',operationId:id,version:1,answer:'accept'};
  const replies = await Promise.all([defence.post(sign),defence.post(sign)]);
  expect(replies.map(r => r.statusCode).sort()).toEqual([200,404]);
  expect(await front()).toMatchObject({phase:'taken',leaflet_phase:'surrendered'});
  expect(await s.count("SELECT FROM combat_reports WHERE incident_id=$1 AND title LIKE 'World surrendered%'",[id])).toBe(2);
  expect(await s.count("SELECT FROM exchange_claims WHERE body_id=$1 AND resource='gold'",[d.bodyId])).toBe(1);
  const late = await opposed(pool);
  const owner = await session(late.b);
  await late.until(36);
  await late.offer();
  await late.until(59);
  clock.mockReturnValue(late.at(60));
  expect((await owner.post({...sign,operationId:late.id})).statusCode).toBe(409);
  await late.until(60);
  expect(await late.front()).toMatchObject({phase:'fighting',leaflet_phase:'refused'});
  expect((await owner.post({...sign,operationId:late.id})).statusCode).toBe(409);
  expect((await late.census())!.owner_id).toBe(late.b);
},150_000);

it('admits one simultaneous offer and one of two opposed signatures without disclosing the other order',async () => {
  const d = await opposed(pool);
  const {s,a,b,id,at,until,front} = d;
  const attacker = await session(a), defender = await session(b);
  await until(36);
  const clock = vi.spyOn(Date,'now').mockReturnValue(at(36)+1);
  const offer = {action:'offer',operationId:id,version:0};
  const openings = await Promise.all([attacker.post(offer),attacker.post(offer)]);
  expect(openings.map(r=>r.statusCode).sort()).toEqual([200,409]);
  expect(await s.count("SELECT FROM combat_reports WHERE incident_id=$1 AND title LIKE 'Surrender requested%'",[id])).toBe(2);
  clock.mockReturnValue(at(36)+2);
  const sign = {action:'answer',operationId:id,version:1};
  const [yes,no] = await Promise.all([defender.post({...sign,answer:'accept'}),defender.post({...sign,answer:'refuse'})]);
  const gaveUp = yes.statusCode === 200;
  expect([yes.statusCode,no.statusCode]).toEqual(gaveUp ? [200,404] : [409,200]);
  expect((gaveUp ? yes : no).json()).toEqual({accepted:true});
  expect((await d.census())!.owner_id).toBe(gaveUp ? a : b);
  expect(await front()).toMatchObject({attack_version:2,defence_version:2,
    leaflet_phase:gaveUp ? 'surrendered' : 'refused',phase:gaveUp ? 'taken' : 'fighting'});
  expect(await s.count("SELECT FROM combat_reports WHERE incident_id=$1 AND kind='ground' AND event_at=$2",
    [id,new Date(at(36)+2)])).toBe(2);
},90_000);
