/** @verifies docs/BACKLOG.md#O1-57 | docs/DESIGN_SYSTEM_APP.md §14.241 | docs/MANUAL_PLAN.md §10.217 */
/** @verifies docs/BACKLOG.md#O4-27 | docs/COMBAT.md §32 | docs/DAT.md §14.224 | docs/DESIGN_SYSTEM_APP.md §14.235 | docs/MANUAL_PLAN.md §10.212 */
/** @spec docs/BACKLOG.md#O5-51 | docs/DAT.md §14.229 | docs/DESIGN_SYSTEM_APP.md §14.240 | docs/MANUAL_PLAN.md §10.215 */
/** @verifies docs/BACKLOG.md#O5-51 | docs/DAT.md §14.229 | docs/DESIGN_SYSTEM_APP.md §14.240 | docs/MANUAL_PLAN.md §10.215 */
/** @spec docs/BACKLOG.md#O5-29 | docs/DESIGN_GUIDE.md §6.0 | docs/DAT.md §14.164 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.166 | docs/MANUAL_PLAN.md §10.144 */
/** @verifies docs/BACKLOG.md#O5-29 | docs/DESIGN_GUIDE.md §6.0 | docs/DAT.md §14.164 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.166 | docs/MANUAL_PLAN.md §10.144 */
/** @verifies docs/BACKLOG.md#O6-72 */
/** @verifies docs/BACKLOG.md#O1-51 | docs/DAT.md §14.76 | docs/DESIGN_SYSTEM_APP.md §14.85 | docs/MANUAL_PLAN.md §5 */
/** @verifies docs/BACKLOG.md#O2-27 | docs/FLIGHT.md §22 | docs/GAME_BOOK.md §4/6/22 | docs/DESIGN_GUIDE.md §8.8/9.2/10.4 | docs/SCHEMA.md §102 | docs/MANUAL_PLAN.md §5/10.7/10.9 */
/** @verifies docs/BACKLOG.md#O4-18 | docs/DIPLOMACY.md §5 | docs/COMBAT.md §4 | docs/MANUAL_PLAN.md §6 */
/** @verifies docs/BACKLOG.md §P2 “Fret de véhicules” | docs/VEHICLE_FREIGHT.md | docs/COMBAT.md §4 | docs/DESIGN_SYSTEM_APP.md §5.1/14.43 | docs/MANUAL_PLAN.md §5 */
/** @verifies docs/BACKLOG.md#O3-3 | docs/EXCHANGE.md §2/3/7/8 | docs/DESIGN_GUIDE.md §3.5/6 | docs/MANUAL_PLAN.md §5 */
/** @verifies docs/BACKLOG.md#O4-10 | docs/COMBAT.md §21 | docs/DAT.md §14.48 | docs/DESIGN_SYSTEM_APP.md §14.69 | docs/MANUAL_PLAN.md §10.48 */
/** @verifies docs/BACKLOG.md#O4-3 | docs/BACKLOG.md#O4-4 | docs/COMBAT.md §§12–13 | docs/SCHEMA.md §089 | docs/DAT.md §§14.34–14.35 | docs/DESIGN_SYSTEM_APP.md §§14.58–14.59 | docs/MANUAL_PLAN.md §§10.35–10.36 */
/** @verifies docs/BACKLOG.md#O4 | docs/COMBAT.md §1–§7 | docs/MANUAL_PLAN.md §2/§6 | docs/DESIGN_SYSTEM_APP.md §5/§6/§14 */
/** @verifies docs/BACKLOG.md#O1 | docs/AUDIO_PLAN.md §8–10 | docs/DESIGN_SYSTEM_APP.md §14.19–14.20 | docs/ASSET_PIPELINE.md §10.7–10.8 | docs/DAT.md §14.3–14.4 | docs/MANUAL_PLAN.md §10 | docs/OVERHAUL.md §O6.11–O6.12 */
import type {ReactNode} from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { GroundLedger } from './Garrison';
import { LanguageScope } from '../i18n/session';
import { AudioProvider } from '../audio/useAudio';
import { describe, expect, it } from 'vitest';
import {
  ALL_UNIT_KEYS, COMBAT, UNIT_INSTALL_CONCURRENCY, UNITS, combatStats, unitBuildCost, unitStats,
  type CombatBoard, type CombatWatch, type CombatReport, type CombatShip, type GroundCard,
  type GroundLine, type GroundVehicle, type GroundWorld, type ShipContact,
  refusalDetail, refusals,
} from '@atg/shared';
import { AccountDefense, Confirmation, HullArt } from './Instruments';
import { ReportDetail } from './CombatReports';
import { ShipReadings, ShipRoster } from './FlightDeck';
import { ProductionOrder, productionCost, productionReason } from './Production';
import { Refit } from './Refit';
import { Scope } from './Scope';
import { StandingOrders } from './StandingOrders';
import { ContactManifest, TargetPanel } from './TargetPanel';
import { deploymentReason, freightReason } from './VehicleCommands';
import {rosters,shownRows,historicalShots} from './fleet/formation';
import { combatText, copy, format, unitNames, english } from './copy';
import { raidChoice, commandLock, contactLocks, planetLocks, cycleGroup, firingBand, scopeGroups, strikeCandidates } from './tactics';
import { mergeReports } from './useDefense';

const noop = () => undefined;
const controls = { busy: false, send: noop, confirm: noop };
const site = { x: 10, y: 0 };
const ops: CombatShip = {
  ...site, id: 'alpha', name: 'Albatross', category: 'combat', size: 's',
  status: 'idle', protected: false, hp: 43.33, maxHp: 60, fuel: 20, crew: 1,
  anchored: false, occupied: false, upgrades: {}, accessories: [], bodyId: null,
  containers: 0, used: 0, freight: [], installing: null, posture: 'respond', priority: 'focus',
  retaliate: true, evade: false,
  stats: combatStats({ category: 'combat', size: 's', crew: 1, fuel: 20, upgrades: {},
    externalObs: false, anchored: false }),
};
const sight: ShipContact = {
  ...site, id: 'omega', ownerName: 'Visitor', name: 'Icarus', category: 'cargo',
  size: 'm', status: 'hovering', protected: false, tier: 0,
};
const board: CombatBoard = {
  nowMs: 200, timeScale: 100, shieldUntil: 100, shieldVoided: false, primary: site,
  receivedToday: 0, militaryAuthority: false, ships: [ops], contacts: [sight], worlds: [],
  targets: [], operations: [], harvesting: [],
};
const vehicle: GroundVehicle = {
  id: 'ion', name: 'Sovereign', own: true, key: 'turret_light', level: 1, size: 's',
  hp: 150, status: 'stored', powered: false, transitionAt: null, serviceAt: null,
  warehouse: true, posture: 'respond', priority: 'focus',
};
const line: GroundLine = {
  id: 'line', workforce: 10, optimal: 10, runPct: 100, level: 1, durationMs: 36000, jobs: [],
};
const card: GroundCard = { key: 'turret_light', unlocked: true, available: true, missing: [],
  unlockCost: { ore: 24, steel_l: 8 } };
const world: GroundWorld = {
  ...site, id: 'ground', name: 'Cradle', own: true, siege: false, nowMs: 100, timeScale: 100,
  canInstall: true, sanctuary: false, military: true, bindUntil: null, graceUntil: null,
  capacity: { s: 8, m: 6, l: 2 }, stored: { s: 1, m: 0, l: 0 }, slots: 24,
  occupied: 0, transitions: 0, units: [vehicle], cards: [card], lines: [line], structures: [],
  supplies: { ore: 500, steel_l: 500, steel_h: 500, fuel_cells: 500 }, visitors: [sight],
};

const render = (element: ReactNode) => renderToStaticMarkup(<AudioProvider>{element}</AudioProvider>);

it('keeps the paid line available and explains private-space limits before committing', () => {
  const full = { ...world, privateFree: { s: 0, m: 1, l: 0 } };
  const panel = render(<ProductionOrder world={full} variant={{ key: card.key, level: 1 }}
    district={line} choose={noop} controls={controls} />);
  expect(panel).toMatch(/move a unit or make a warehouse private/i);
  expect(productionReason(full, card, 1, line)).toBeNull();
  expect(deploymentReason(full, { ...vehicle, status: 'installed' })).toMatch(/make a warehouse private/i);
  expect(freightReason(full, { ...vehicle, status: 'cargo' }, ops)).toMatch(/make a warehouse private/i);
  const french = render(<LanguageScope lang="fr"><ProductionOrder world={full} variant={{ key: card.key, level: 1 }}
    district={line} choose={noop} controls={controls} /></LanguageScope>);
  expect(french).toContain('Places privées libres');
  expect(french).toContain('Déplacez une unité ou rendez un entrepôt privé.');
  expect(deploymentReason(world, { ...vehicle, status: 'installed' })).toBeNull();
});

describe('Defense · contact instruments', () => {
  it('attributes activity at the covered site without needing a ship contact', () => {
    const view = { ...board, contacts: [],
      harvesting: [{ ...site, starName: 'Amber', shipName: 'Dawn', ownerName: 'East' }],
    };
    const html = render(<TargetPanel board={view} contacts={[]} select={noop} ground={false}
      openGround={noop} controls={controls} />);
    for (const name of ['Amber', 'Dawn', 'East']) expect(html).toContain(name);
    expect(html).not.toContain('Hail ship');
  });

  it('plots true positions, cycles coincident ships without omitting one and clips the outer boundary', () => {
    const next = { ...sight, id: 'next', x: site.x + 0.02 };
    const edge = { ...sight, id: 'edge', x: site.x + COMBAT.baseRadiusPc };
    const far = { ...edge, id: 'far', x: edge.x + 0.01 };
    const contacts = [sight,next,edge,far];
    const groups = scopeGroups(ops,contacts,COMBAT.baseRadiusPc);
    expect(groups).toHaveLength(2);
    expect(groups[1]).toMatchObject({ x: 1, y: 0 });
    expect(cycleGroup(groups[0]!)).toBe(sight);
    expect(cycleGroup(groups[0]!,sight.id)).toBe(next);
    expect(cycleGroup(groups[0]!,next.id)).toBe(sight);
    const markup = render(<Scope ship={ops} contacts={contacts} selected={sight} select={noop} />);
    expect(markup).toContain('aria-label="' + copy.radar + '"');
    expect(markup).toContain('aria-pressed="true"');
    expect(markup).toContain('Cycle contacts');
    expect(markup).toContain('hull-combat_s.webp');
    expect(markup).toContain('3 / 4');
  });

  it('keeps projected contact data distinct between local, movement and strategic grades', () => {
    const low = render(<ContactManifest contact={sight} />);
    expect(low).not.toContain(copy.destination);
    expect(low).not.toContain(copy.flight);
    expect(low).not.toContain(copy.harvesting);
    const high = render(<ContactManifest contact={{ ...sight, tier: 3, heading: site, destination: site,
      manifest: { cargo: { ore: 7 }, items: ['harvest_rig'], accessories: ['trim_vanes'], upgrades: { obs: 3 },
        hp: 7.5, maxHp: 60, harvesting: true, units: [{ key: 'tank_ground', level: 2 }] } }} />);
    for (const token of [copy.destination, copy.flight, copy.harvesting, 'gear-obs_l3.webp', 'unit-tank_ground-2.webp',
      'resource-ore.webp', 'gear-trim_vanes.webp', 'gear-harvest_rig.webp', '7.5 / 60 HP']) expect(high).toContain(token);
    expect(render(<HullArt ship={{ ...sight, category: 'probe', size: null, probeLevel: 3 }} />)).toContain('hull-probe_3.webp');
  });

  it('names a packed hull like any other hull, in both languages, and only at the strategic grade', () => {
    const seen: ShipContact = { ...sight, tier: 3, manifest: { cargo: {}, items: [], accessories: [], upgrades: {},
      hp: 60, maxHp: 60, harvesting: false, units: [], hulls: [{ category: 'civil', size: 'm' }] } };
    for (const lang of ['en', 'fr'] as const) {
      const html = render(<LanguageScope lang={lang}><ContactManifest contact={seen} /></LanguageScope>);
      expect(html).toContain('hull-civil_m.webp');
      expect(html).toContain(combatText(lang).format.hull({ category: 'civil', size: 'm' }));
      expect(html).not.toContain(combatText(lang).copy.emptyHold);
    }
  });

  it('reads the server’s own answer for a ground unit before the order is sent', () => {
    const open = { s: null, m: null, l: null };
    const port = (delivery: Partial<NonNullable<GroundWorld['freight']>['delivery']>, pickupPaused = false): GroundWorld =>
      ({ ...world, freight: { delivery: { ...open, ...delivery }, pickupPaused } });
    const aboard = { ...vehicle, status: 'cargo' as const };
    expect(freightReason(port({}), aboard, ops)).toBeNull();
    expect(freightReason(port({ [vehicle.size]: 'full' }), aboard, ops)).toBe(copy.privateFull);
    expect(freightReason({ ...port({ [vehicle.size]: 'full' }), own: false }, aboard, ops)).toBe(copy.noSpace);
    expect(freightReason(port({ [vehicle.size]: 'parking' }), aboard, ops)).toBe(copy.landDenied);
    expect(freightReason(port({ [vehicle.size]: 'paused' }), aboard, ops)).toBe(copy.portPaused);
    expect(freightReason(port({}, true), vehicle, ops)).toBe(copy.portPaused);
  });

  it('shows ship condition, unsupported fire, shield status and hails while explicitly locking a protected target', () => {
    const selected = { ...sight, protected: true };
    const markup = render(<TargetPanel board={board} ship={ops} selected={selected} contacts={[selected]}
      select={noop} ground={false} openGround={noop} controls={controls} />);
    expect(markup).toContain('hull-cargo_m.webp');
    expect(markup).toContain(copy.protectedTarget);
    expect(markup).toContain('Hail ship');
    expect(markup.match(/disabled=""/g)).toHaveLength(2);
    // The contact and the roster write the place, not the state key.
    expect(markup.replace(/<!-- -->/g, '')).toContain('· In orbit</small>');
    expect(render(<ShipReadings ship={ops} />)).toContain(copy.fighterPenalty);
    expect(render(<AccountDefense board={board} />)).toContain(copy.shieldExpired);
    const roster = render(<ShipRoster ships={[ops]} selected={ops} choose={noop} />);
    expect(roster).toContain('role="meter"');
    expect(roster).toContain('aria-valuenow="43.33"');
  });

  it('restricts operational groups and distinguishes contact and boarding reach without inferring hidden fuel', () => {
    expect(contactLocks(ops,sight)).toMatchObject({ fire: null, board: null });
    expect(contactLocks(ops,{ ...sight, x: site.x + 1 }).board).toBe(copy.boardRange);
    expect(contactLocks(ops,{ ...sight, category: 'probe' }).board).toBe(copy.boardImpossible);
    expect(contactLocks(ops,{ ...sight, status: 'transit' }).board).toBe(copy.noBoard);
    expect(contactLocks(ops,{ ...sight, x: 100 }).fire).toBe(copy.outOfRange);
    expect(commandLock({ ...ops, crew: 0 })).toBe(format.resupply(1));
    expect(format.resupply(1)).toBe('Supply 1 more crew member.');
    expect(format.resupply(2)).toBe('Supply 2 more crew members.');
    expect(combatText('fr').format.resupply(1)).toBe('Complétez l’équipage de 1 personne.');
    expect(combatText('fr').format.resupply(2)).toBe('Complétez l’équipage de 2 personnes.');
    expect(commandLock({ ...ops, anchored: true })).toBe(copy.anchored);
    const helper = { ...ops, id: 'partner', status: 'hovering', bodyId: world.id };
    const team = [ops,helper,{ ...helper,id: 'out', x: 300 }, { ...helper,id: 'dock',status: 'docked' }];
    expect(strikeCandidates(team, ops, sight)).toEqual([helper]);
    expect(strikeCandidates(team, ops, { ...world, ownerName: 'Guest', raidLock: null, occupyLock: null })).toEqual([helper]);
  });

  it('reserves offensive orders for armed hulls and warns about irreversible confirmation', () => {
    const noncombat = render(<StandingOrders subject={{ ship: { ...ops, category: 'cargo' } }} controls={controls} />);
    expect(noncombat).toContain(copy.automatic);
    expect(noncombat).not.toContain(copy.returnFire);
    expect(render(<StandingOrders subject={{ ship: ops }} controls={controls} />)).toContain(copy.returnFire);
    const dialog = render(<Confirmation cancel={noop} accept={noop} pending={{
      target: 'Icarus', heading: copy.engage, detail: copy.attackCost, order: { action: 'attack', shipIds: [], targetId: 'target' },
    }} />);
    expect(dialog).toContain('role="dialog"');
    expect(dialog).toContain('aria-modal="true"');
    expect(dialog).toContain(copy.attackCost);
    expect(dialog).toContain(copy.cancel);
  });

  it('mounts the hovering large-hull controls with compatible stock and no passenger freight', () => {
    const vessel: CombatShip = { ...ops, size: 'l', status: 'hovering', accessories: ['trim_vanes'],
      refit: { bodyId: world.id, name: world.name, items: [{ key: 'weapon_l3', count: 2 }, { key: 'colonizer', count: 1 }] } };
    const result = render(<Refit ship={vessel} controls={controls} siege={false} />);
    expect(result).toContain(copy.refit);
    expect(result).toContain('gear-weapon_l3.webp');
    expect(result).toContain('gear-trim_vanes.webp');
    expect(result).not.toContain('gear-colonizer.webp');
    expect(render(<Refit ship={vessel} controls={controls} siege />)).toContain(copy.siegeHint);
  });
});

describe('Defense · garrison', () => {
  it('renders every real variant from the same inventory and uses its unlock price before its build price', () => {
    for (const key of ALL_UNIT_KEYS) {
      const current = { ...card, key };
      for (let level = 1; level <= UNITS[key].levels; level++) {
        const panel = render(<ProductionOrder world={{ ...world, cards: [current] }} variant={{ key, level }}
          district={{ ...line,level: 3 }} choose={noop} controls={controls} />);
        expect(panel).toContain('unit-' + key + '-' + level + '.webp');
        expect(panel).toContain(unitNames[key]);
        expect(panel).toContain(copy.build);
        expect(productionCost({ ...current, unlocked: false }, level)).toEqual(card.unlockCost);
        expect(productionCost(current, level)).toEqual(unitBuildCost(key, level));
        expect(productionReason(world,current,level,{ ...line, level: 3 })).toEqual(null);
      }
    }
  });

  it('opens the unlock between the payable price and the catalogue price', () => {
    const locked = { ...card, unlocked: false };
    const panel = (ore: number) => {
      const supplies = { ore, steel_l: card.unlockCost.steel_l! };
      expect(productionReason({ ...world, supplies }, locked, 1)).toBe(ore < card.unlockCost.ore! ? copy.needStock : null);
      return render(<ProductionOrder world={{ ...world, supplies, cards: [locked] }} variant={{ key: 'turret_light', level: 1 }}
        choose={noop} controls={controls} />);
    };
    const between = (card.unlockCost.ore! + UNITS.turret_light.cardUnlockCost.ore!) / 2;
    expect(panel(between)).not.toContain('disabled=""');
    expect(panel(between)).not.toContain(copy.missing);
    expect(panel(card.unlockCost.ore! - .01)).toContain('disabled=""');
    // Loading the quantity shown must be enough, even for a few kilograms.
    const lack = (tons: number) => /([\d.]+) T/.exec(panel(card.unlockCost.ore! - tons).split(copy.missing)[1]!)![1];
    expect([.01, .34, .5, 2].map(lack)).toEqual(['0.1', '0.4', '0.5', '2']);
  });

  it('distinguishes locks before committing a cost', () => {
    expect(productionReason(world, { ...card, unlocked: false, available: false },1)).toBe(copy.noTech);
    expect(productionReason({ ...world, military: false },card,1,line)).toBe(copy.noPolitics);
    expect(productionReason(world,card,1)).toBe(copy.noDistrict);
    expect(productionReason(world,card,2,line)).toBe(copy.levelBlocked);
    expect(productionReason(world,card,1,{ ...line,durationMs:null })).toBe(copy.noRate);
    expect(productionReason({ ...world, supplies: {} },card,1,line)).toBeNull();
    expect(productionReason({ ...world,capacity:{ ...world.capacity,l:0 } },
      { ...card, key:'cannon' },1,line)).toBe(copy.needSpace);
  });

  it('checks deployment capacity, siege, host and weighted freight', () => {
    expect(deploymentReason({ ...world, siege:true },vehicle)).toBe(copy.siegeHint);
    expect(deploymentReason({ ...world, occupied:world.slots },vehicle)).toBe(copy.needSlots);
    expect(deploymentReason({ ...world, transitions:UNIT_INSTALL_CONCURRENCY },vehicle)).toBe(copy.noTeam);
    expect(deploymentReason({ ...world, canInstall:false },vehicle)).toBe(copy.noRights);
    const heavy: GroundVehicle = { ...vehicle, key:'cannon',size:'l' };
    const n = unitStats(heavy.key,heavy.level).containers;
    expect(freightReason(world,heavy,{ ...ops, containers:n })).toBeNull();
    expect(freightReason(world,heavy,{ ...ops, containers:n, used:1 })).toBe(copy.noContainers);
    expect(freightReason(world,{ ...heavy, status:'cargo' })).toBe(copy.noCarriers);
    expect(firingBand(world,vehicle)).toEqual([sight]);
    expect(firingBand(world,{ ...vehicle,key:'tank_ground' })).toEqual([]);
  });
});


describe('Defense · active engagements',()=>{
  const engagement:CombatWatch={id:'watch',mode:'duel',side:'attack',round:2,nextAt:1200,
    ships:[ops.id],ready:ops.id,contacts:[sight.id,'lost'],ground:[],targets:[sight.id]}
  const incident:CombatReport={id:'rec-3',incident:'watch',eventAt:100,kind:'round',title:'Salvo',detail:'Third round',round:3,
    hits:[1,2].map(mark=>({source:ops.name,target:'Twins',damage:7.25,marks:[-1,mark],action:{tactic:'spread',cover:false},
      replay:{from:{kind:'ship',ownId:ops.id,category:'combat',size:'s'},to:{kind:'ship',category:'combat',size:'m'},
        returnDamage:0,sourceLost:false,targetLost:mark===2}}))}
  it('only places observed contacts and never turns a replay into a new sighting',()=>{
    const shown=rosters({...engagement,last:incident},board,english,true)
    expect(shown.own[0]).toMatchObject({title:ops.name,hp:ops.hp,wing:-1})
    expect(shown.opposing).toHaveLength(1)
    expect(shown.opposing[0]?.hp).toBeUndefined()
    expect(shown.opposing[0]?.model?.accessories).toBeUndefined()
    expect(rosters({...engagement,last:incident},{...board,contacts:[]},english,false).opposing).toEqual([])
  })
  it('preserves distinct targets with the same name and resolves a lethal return once',()=>{
    const replay=historicalShots(incident,english,true)
    expect(replay.units.map(u=>u.title)).toEqual([ops.name,'Twins','Twins'])
    expect(replay.shots.map(s=>s.to)).toEqual(['film/1','film/2'])
    expect(replay.lost).toEqual(['film/2'])
    const back=incident.hits[1]!
    const second=historicalShots({...incident,hits:[...incident.hits,{source:back.target,target:back.source,damage:16,
      marks:[2,-1],replay:{from:back.replay!.to,to:back.replay!.from,returnDamage:back.damage,targetLost:false,sourceLost:true}}]},english,true)
    expect(second.units).toHaveLength(3)
    expect(second.shots[2]).toMatchObject({from:'film/2',to:ops.id})
    expect(new Set(second.lost)).toEqual(new Set(['film/2']))
  })
  it('does not replace a highlighted reserve by the fifth visible hull',()=>{
    const formation=rosters(engagement,board,english,true).own[0]!
    const all=Array.from({length:11},(_,n)=>({...formation,id:'h'+n}))
    expect(shownRows(all,'h9').map(h=>h.id)).toEqual(['h0','h1','h2','h3','h9'])
    expect(shownRows(all,null)).toEqual(all.slice(0,5))
    expect(shownRows(all,'h2')).toEqual(all.slice(0,5))
  })
  it('records only the authorized details supplied for either observer',()=>{
    const out=(r:CombatReport)=>render(<ReportDetail report={r} entries={[r]} choose={noop}/>)
    expect(out(incident)).toContain('Fan fire')
    const entry=incident.hits[0]!
    const repaired=out({...incident,hits:[{...entry,action:{tactic:'patch',cover:false,patch:{hp:9,source:'repair_cassette'}}}]})
    expect(repaired).toContain('+9 HP')
    expect(repaired).toContain('cassette')
    const damage=out({...incident,hits:[{...entry,action:undefined,fault:'sensors'}]})
    expect(damage).toContain('Aim disrupted')
    expect(damage).not.toContain('Fan fire')
  })
})

describe('Defense · reports', () => {
  it.each(['en', 'fr'] as const)('shows the cargo of a lost ship only on a hit that carries it in %s', lang => {
    const event: CombatReport = { id: '10', incident: 'one', eventAt: 100, kind: 'lost', title: 'Intercept',
      detail: 'Hull lost', round: 2, hits: [{ source: 'Alpha', target: 'Omega', damage: 5 }] };
    const read = (r: CombatReport) => render(<LanguageScope lang={lang}>
      <ReportDetail report={r} entries={[r]} choose={noop} />
    </LanguageScope>);
    const sent = read({ ...event, hits: [{ ...event.hits[0]!, floating: { ore: 1.5 } }, ...event.hits] });
    expect(sent).toContain(lang === 'fr' ? 'Minerai' : 'Ore');
    expect(sent).toContain(lang === 'fr' ? '1,5 T' : '1.5 T');
    expect(sent.match(/resource-ore.webp/g)).toHaveLength(1);
    expect(sent).not.toContain('aria-pressed');
    expect(read(event)).not.toContain('drift-goods');
  });
  it('merges page boundaries without losing chronology or showing duplicate damage', () => {
    const event: CombatReport = { id:'10', incident:'one', eventAt:100, kind:'round', title:'Intercept',
      detail:'Hull hit', round: 2, hits:[{ source:'Alpha',target:'Omega',damage:7.25 }] };
    const events = mergeReports([event],[{ ...event,id:'9',round:1 },{ ...event, title:'Obsolete' }]);
    expect(events.map((e) => e.id)).toEqual(['10','9']);
    const panel = render(<ReportDetail report={events[0]!} entries={events} choose={noop} />);
    expect(panel).not.toContain('Obsolete');
    expect(panel).toContain('7.25 HP');
    expect(panel).toContain(copy.previous);
    expect(panel).toContain('Omega');
  });
});

it('requires a new choice after loss of a precision target',()=>{
 const target={...site,id:'world',name:'Zeta',ownerName:'Guest',raidLock:null,occupyLock:null}
 const a={id:'a',key:'depot' as const,level:2}, b={...a,id:'b'}
 expect(raidChoice({...target,buildings:[a,b]},'b')).toEqual({chosen:b,lost:false})
 expect(raidChoice({...target,buildings:[a]},'b')).toEqual({chosen:undefined,lost:true})
 expect(raidChoice(target,'b').lost).toBe(true)
 expect(raidChoice(target,'').lost).toBe(false)
})

describe('the reasons sent by the server for a foreign world',()=>{
  const { protectedColony, initialBond } = refusals.guards;
  const world={...site,id:'world',name:'Zeta',ownerName:'Guest',raidLock:null,occupyLock:initialBond.en,occupyDetail:refusalDetail(initialBond)}
  it('are written in the active language',()=>{
    expect(planetLocks(world,'fr')).toEqual({raid:null,occupy:initialBond.fr})
    expect(planetLocks(world,'en')).toEqual({raid:null,occupy:initialBond.en})
    const covered={...world,raidLock:protectedColony.en,raidDetail:refusalDetail(protectedColony)}
    expect(planetLocks(covered,'fr').raid).toBe(protectedColony.fr)
  })
  it('keep the English sentence of a server that sends no detail',()=>{
    expect(planetLocks({...world,occupyDetail:undefined},'fr').occupy).toBe(initialBond.en)
  })
})

it.each(['en', 'fr'] as const)('names the owner’s damaged separator in the garrison · %s', lang => {
  const report: GroundWorld = { ...world, structures: [{ name: 'mine', level: 3, hp: 17, genericMine: true }] };
  const panel = render(<LanguageScope lang={lang}><GroundLedger world={report} /></LanguageScope>);
  expect(panel).toContain(lang === 'fr' ? 'Mine générique autonome N3' : 'Autonomous Generic Mine L3');
  expect(panel).toContain('/generated/models/generic-mine-3.webp');
});
