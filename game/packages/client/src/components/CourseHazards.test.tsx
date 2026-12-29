/** @verifies docs/BACKLOG.md#O4-26 | docs/GAME_BOOK.md §22 | docs/FLIGHT.md §21 | docs/DESIGN_SYSTEM_APP.md §14.195 | docs/MANUAL_PLAN.md §10.173 */
/** @verifies docs/BACKLOG.md#O2-30 | docs/DESIGN_GUIDE.md §8.3 | docs/MANUAL_PLAN.md §5 */
/** @verifies docs/BACKLOG.md#O2-29 | docs/DESIGN_GUIDE.md §8.3 | docs/MANUAL_PLAN.md §5 */
/** @verifies docs/BACKLOG.md#O2-26 | docs/FLIGHT.md §21 | docs/GAME_BOOK.md §22 | docs/DESIGN_GUIDE.md §8.8/10.4 | docs/DESIGN_SYSTEM_APP.md §14.5 | docs/MANUAL_PLAN.md §5 */
import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it } from 'vitest';
import { JUNK_HIT_MAX_HP, junkHitHp } from '@atg/shared';
import { CODEX_FACTS } from '../codex/facts';
import { CODEX_SECTIONS } from '../codex/sections';
import { hazardReport, reportsDebrisLoss } from '../i18n/hazardLabels';
import { CourseHazards, flownLeg, plottedLeg } from './CourseHazards';
import { Meters } from './ShipReadouts';
import { DebrisToll } from './DebrisToll';
import { LanguageScope } from '../i18n/session';
import type { GalaxyBody, ShipView } from '../api';

const ship = {
  hp: 100, id: 'hero', name: 'Spar', hull: {hp:100, maxHp:100, wearPerDay:0},
  shields: { hot:false, cold:false, radio:false }, engineType:'cold', accessories:[], conversions:{},
} as unknown as ShipView;
const sun = {
  id:'s', name:'Sol', bodyType:'star', x:0, y:0, starFieldPc:10, starFuelType:'cold', flaring:true,
} as GalaxyBody;
const route = { start:{x:-10,y:0}, end:{x:10,y:0}, startMs:0, endMs:86_400_000, timeScale:1 };
const debris = { id:'private-id', x:0.25, y:0.25, amountT:30 };
const props = {
  ship, leg:route, bodies:[sun], fields:[debris], codes:new Map([[debris.id,'ABC123']]),
  slingWear:0, escorts:[] as ShipView[], live:true,
};
const render = (overrides: Partial<Parameters<typeof CourseHazards>[0]> = {}) =>
  renderToStaticMarkup(<CourseHazards {...props} {...overrides}/>).replace(/<[^>]+>/g,'');

it('names only observed hazards and uses chart codes without leaking row ids or claiming a clear route', () => {
  const panel = render();
  expect(panel).toContain('Sol');
  expect(panel).toContain('Cold field');
  expect(panel).toContain('Flare');
  expect(panel).toContain('ABC123');
  expect(panel).not.toContain('private-id');
  expect(panel).toContain('Expected loss · 9.09 HP');
  expect(render({bodies:[], fields:[]})).toContain('None in sight');
  const stale = render({live:false});
  expect(stale).not.toMatch(/Sol|ABC123|HP/);
  expect(stale).toContain('Survey unavailable');
});

it('separates the costs after the arrival, protection and the actual cost of launch fittings', () => {
  const fitted = { ...ship, shields:{ ...ship.shields, radio:true }, accessories:['ram_scoop'],
    conversions:{ram_scoop:{runPct:25, direction:'forward',startedAtMs:0}} };
  const world = { id:'w', name:'Port', bodyType:'planet', x:10, y:0, climate:'temperate' } as unknown as GalaxyBody;
  const at = [{ ...debris, x:10.25 }];
  const safe = render({ ship:fitted, bodies:[sun, world], fields:at, slingWear:3 });
  expect(safe).toContain('Debris ABC123 · Landing1.48 HP');
  expect(safe).toContain('Debris ABC123 · In orbit0.07 HP/day');
  expect(safe).toContain('Shielded');
  expect(safe).toContain('Ram scoop');
  // Neither cost belongs to the trip.
  expect(safe).toContain('Expected loss · 12.10 HP');
  expect(safe).toContain('Costs after the arrival come on top.');
  // Nothing lands on empty space or in poison.
  for (const bodies of [[sun], [sun, { ...world, climate:'poison' } as GalaxyBody]]) {
    const open = render({ ship:fitted, bodies, fields:at });
    expect(open).not.toContain('Landing');
    expect(open).toContain('0.07 HP/day');
  }
});

it('adds the take-off of a ship on the ground, once, and never that of an escort in orbit', () => {
  const world = { id:'w', name:'Port', bodyType:'planet', x:-10, y:0, climate:'temperate' } as unknown as GalaxyBody;
  const at = { bodies:[world], fields:[{ ...debris, x:-9.75 }] };
  const docked = { ...ship, status:'docked', dockedBodyId:'w' } as ShipView;
  const hit = junkHitHp(30).toFixed(2) + ' HP';
  const view = render({ ...at, ship:docked, escorts:[{ ...ship, name:'Trail', id:'escort' }] });
  expect(view).toContain('Debris ABC123 · Take-off' + hit);
  expect(view).toContain('Expected loss · ' + hit);
  expect(view).toContain('Escort · Trail0.00 HP');
  // In orbit, or berthed in a carrier, no ground is left.
  for (const status of ['hovering', 'idle', 'docked'])
    expect(render({ ...at, ship:{ ...ship, status, dockedBodyId:null } as ShipView })).not.toContain('Take-off');
});

it('caps one hit and leaves the last point, so no debris row ever announces a lost hull', () => {
  const view = render({ bodies:[], fields:[{ ...debris, amountT:1e6 }], escorts:[{ ...ship, id:'escort', name:'Trail', hull:{ ...ship.hull, hp:2 } }] });
  expect(view).toContain('Impact' + JUNK_HIT_MAX_HP.toFixed(2) + ' HP');
  expect(view).toContain('Escort · Trail1.00 HP');
  expect(view).not.toMatch(/hull loss|destroy/i);
});

it('shows live shared values in the flight chapter and gives the player a way back to the chart', () => {
  const Flight = CODEX_SECTIONS.find(section => section.id==='flight')!.Body;
  const text = renderToStaticMarkup(<Flight planetId={null}/>).replace(/<[^>]+>/g,'');
  expect(text).toContain('Known hazards');
  expect(text).toContain('Adjust course');
  const { radius, floor, percent, cell, debris: hit } = CODEX_FACTS.flight.hazards;
  for (const shown of [radius+' pc',percent+'%',floor+' HP',cell+' pc',
    hit.perTonne+' HP per tonne',hit.most+' HP at most',hit.wearMost+' HP a day'])
    expect(text).toContain(shown);
});

it('still lists visible contacts for an invulnerable personal craft without quoting damage', () => {
  const personal = { ...ship, hullCategory:'personal', hull:{hp:0,maxHp:0,wearPerDay:0} };
  const display = render({ship:personal});
  expect(display).toContain('Sol');
  expect(display).toContain('ABC123');
  expect(display).toContain('0.00 HP');
  expect(display).toContain('Personal craft');
  expect(display).not.toContain('Hull loss');
});

it('shows the whole panel in French with a decimal comma', () => {
  const escort = { ...ship, name:'Trail', id:'escort', hull:{...ship.hull, hp:2} };
  const world = { id:'w', name:'Port', bodyType:'planet', x:10, y:0, climate:'temperate' } as unknown as GalaxyBody;
  const panel = render({ lang:'fr', slingWear:3, bodies:[sun, world], escorts:[escort], fields:[debris, {...debris, id:'end', x:10.25}] });
  for (const shown of ['Dangers connus', 'Perte prévue', 'Champ froid', 'Débris ABC123 · Choc', 'Assistance gravitationnelle · Départ',
    'Débris · Atterrissage', 'Débris · En orbite', 'PV/jour', 'Escorte · Trail', 'Les coûts après l’arrivée s’ajoutent.']) expect(panel).toContain(shown);
  expect(panel).toMatch(/\d,\d\d PV/);
  expect(panel).not.toMatch(/ HP|hazard|Impact|Shielded|\d\.\d/i);
  expect(render({ lang:'fr', live:false })).toBe('Dangers connus · Relevé indisponible. Vérifiez à nouveau avant de partir.');
});

it('adds the unpaid toll of the course being left, from the last settled instant', () => {
  const day = 86_400_000, now = day / 2;
  // Half the flight at one twentieth of 100 HP per day, in the climate field only.
  const wide = { ...sun, starFieldPc:100, flaring:false } as GalaxyBody;
  const mission = { originX:-10, originY:0, destX:10, destY:0, destBodyId:null,
    departedAt:new Date(0).toISOString(), arrivesAt:new Date(day).toISOString() };
  const flying = { ...ship, status:'transit', mission } as ShipView;
  const turn = { ship:flying, bodies:[wide], fields:[], flown:flownLeg(flying, now, 1),
    leg:{ start:{x:0,y:0}, end:{x:0,y:10}, startMs:0, endMs:now, timeScale:1 } };
  expect(flownLeg(ship, now, 1)).toBeUndefined();
  expect(render(turn)).toContain('Course already flown2.55 HP');
  expect(render(turn)).toContain('Expected loss · 5.10 HP');
  const settled = { ...flying, hull:{ ...flying.hull, paidThrough:day / 4 } };
  expect(render({ ...turn, ship:settled })).toContain('Course already flown1.28 HP');
  expect(render({ ...turn, flown:undefined })).not.toContain('already flown');
  // The primer carried this ship over three quarters of the way in that half.
  const primed = { ...flying, mission:{ ...mission, payment:{ id:'leg', balance:{}, draws:[], bends:[{ atMs:now, share:0.75 }] } } } as ShipView;
  const near = { ...sun, x:5, starFieldPc:5, flaring:false } as GalaxyBody;
  expect(render({ ...turn, ship:primed, bodies:[near], flown:flownLeg(primed, now, 1) })).toContain('Course already flown0.85 HP');
});

it('prices the course under review at the speed held in each field', () => {
  // Half a day at 30 pc a day, then ten more parsecs at 10 pc a day.
  const paces = [{ speed:30, days:0.5 }, { speed:10, days:null }];
  for (const timeScale of [1, 3600]) {
    const plot = plottedLeg({x:0,y:0}, {x:25,y:0}, paces, timeScale);
    expect(plot.endMs).toBe(1.5 * 86_400_000 / timeScale);
    const near = { ...sun, x:5, starFieldPc:5, flaring:false } as GalaxyBody;
    // Ten parsecs inside each field: a third of a day, then a whole one.
    expect(render({ leg:plot, bodies:[near], fields:[] })).toContain('Expected loss · 1.70 HP');
    expect(render({ leg:plot, bodies:[{ ...near, x:20 }], fields:[] })).toContain('Expected loss · 5.10 HP');
  }
});

it('reads debris reports in the pilot’s language and leaves every other report alone', () => {
  const report = { kind:'hazard' as const, title:'Debris crossing · Debris · Spar', detail:'12.5 HP lost. The hull broke apart.' };
  expect(hazardReport(report, 'en')).toBe(report);
  expect(hazardReport(report, 'fr')).toMatchObject({
    title:'Traversée de débris · Debris · Spar', detail:'12,5 PV perdus. La coque s’est disloquée.' });
  expect(hazardReport({ ...report, detail:'3.0 HP lost.' }, 'fr').detail).toBe('3,0 PV perdus.');
  expect(hazardReport({ kind:'hazard' as const, title:'Debris · Spar', detail:'The hull broke apart while holding position in a debris field.' }, 'fr'))
    .toMatchObject({ title:'Débris · Spar', detail:'La coque s’est disloquée à l’arrêt dans un champ de débris.' });
  for (const [title, french] of [['Debris landing · Spar', 'Débris à l’atterrissage · Spar'], ['Debris take-off · Spar', 'Débris au décollage · Spar']]) {
    const surface = { kind:'hazard' as const, title:title!, detail:'1.1 HP lost.' };
    expect(hazardReport(surface, 'fr')).toMatchObject({ title:french, detail:'1,1 PV perdus.' });
    expect(reportsDebrisLoss(surface)).toBe(false);
  }
  const other = { kind:'hazard' as const, title:'Stellar wave', detail:'All clear.' };
  expect(hazardReport(other, 'fr')).toEqual(other);
});

it('gives the time left on the hull gauge only when the field can outlast the hull', () => {
  const gauge = (hp: number, wearPerDay: number, kineticPerDay: number, lang: 'en' | 'fr' = 'en') => renderToStaticMarkup(
    <LanguageScope lang={lang}><Meters bodies={[]} ship={{
      ...ship, fuel:{}, tankU:0, fuelRatePerDay:0, status:'idle', hullCategory:'cargo',
      hull:{ hp, maxHp:80, wearPerDay, kineticPerDay },
    } as unknown as ShipView}/></LanguageScope>);
  // A common field thins out long before the hull is in danger.
  expect(gauge(80, 0.05, 0.05)).toContain('Debris is wearing this hull');
  // Even the densest field loses its bite before it takes a sound hull.
  expect(gauge(80, 0.15, 40)).toContain('Debris is wearing this hull');
  expect(gauge(30, 0.15, 40)).toMatch(/Debris would destroy this hull in [^<]*\d/);
  expect(gauge(30, 0.15, 40, 'fr')).toContain('Les débris détruiraient cette coque dans');
});

it('gives the cost of the next landing or take-off beside its key, and nothing under a clear sky', () => {
  const at = { ...ship, x:0.1, y:0.1, status:'docked', dockedBodyId:'w' } as ShipView;
  const toll = (over: Partial<ShipView>, order: 'landing' | 'takeoff', fields = [debris], lang: 'en' | 'fr' = 'en') =>
    renderToStaticMarkup(<LanguageScope lang={lang}><DebrisToll ship={{ ...at, ...over } as ShipView} fields={fields} order={order}/></LanguageScope>)
      .replace(/<[^>]+>/g, '');
  expect(toll({}, 'takeoff')).toBe('Debris overhead · Take-off −1.5 HP');
  expect(toll({}, 'landing', [debris], 'fr')).toBe('Débris au-dessus du port · Atterrissage −1,5 PV');
  expect(toll({ accessories:['ballast_shielding'] }, 'landing')).not.toContain('−1.5 HP');
  // The last point always stays, so the figure never exceeds the real loss.
  expect(toll({ hull:{ hp:1.5, maxHp:100, wearPerDay:0 } }, 'landing')).toContain('−0.5 HP');
  expect(toll({}, 'takeoff', [])).toBe('');
  expect(toll({}, 'takeoff', [{ ...debris, x:5 }])).toBe('');
  expect(toll({ hull:{ hp:0, maxHp:0, wearPerDay:0 } }, 'takeoff')).toBe('');
});
