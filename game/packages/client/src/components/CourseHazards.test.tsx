/** @verifies docs/BACKLOG.md#O2-30 | docs/DESIGN_GUIDE.md §8.3 | docs/MANUAL_PLAN.md §5 */
/** @verifies docs/BACKLOG.md#O2-29 | docs/DESIGN_GUIDE.md §8.3 | docs/MANUAL_PLAN.md §5 */
/** @verifies docs/BACKLOG.md#O2-26 | docs/FLIGHT.md §21 | docs/GAME_BOOK.md §22 | docs/DESIGN_GUIDE.md §8.8/10.4 | docs/DESIGN_SYSTEM_APP.md §14.5 | docs/MANUAL_PLAN.md §5 */
import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it } from 'vitest';
import { CODEX_FACTS } from '../codex/facts';
import { CODEX_SECTIONS } from '../codex/sections';
import { hazardReport } from '../i18n/hazardLabels';
import { CourseHazards, flownLeg, plottedLeg } from './CourseHazards';
import { Meters } from './ShipReadouts';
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
  expect(panel).toContain('21.83 HP');
  expect(render({bodies:[], fields:[]})).toContain('None in sight');
  const stale = render({live:false});
  expect(stale).not.toMatch(/Sol|ABC123|HP/);
  expect(stale).toContain('Survey unavailable');
});

it('separates stationary damage, protection, lethal debris and the actual cost of launch fittings', () => {
  const fitted = { ...ship, shields:{ ...ship.shields, radio:true }, accessories:['ram_scoop'],
    conversions:{ram_scoop:{runPct:25, direction:'forward',startedAtMs:0}} };
  const safe = render({ship:fitted, fields:[{...debris,x:10.25}], slingWear:3});
  expect(safe).toContain('13.50 HP/day');
  expect(safe).toContain('Shielded');
  expect(safe).toContain('Ram scoop');
  expect(safe).toContain('12.10 HP');
  const escort = {...ship, name:'Trail', id:'escort', hull:{...ship.hull, hp:2} };
  const danger = render({escorts:[escort]});
  expect(danger).toContain('Trail');
  expect(danger).toMatch(/hull loss/i);
});

it('shows live shared values in the flight chapter and gives the player a way back to the chart', () => {
  const Flight = CODEX_SECTIONS.find(section => section.id==='flight')!.Body;
  const text = renderToStaticMarkup(<Flight planetId={null}/>).replace(/<[^>]+>/g,'');
  expect(text).toContain('Known hazards');
  expect(text).toContain('Adjust course');
  const { radius, floor, percent, cell, impact, stopped } = CODEX_FACTS.flight.hazards;
  for (const shown of [radius+' pc',percent+'%',floor+' HP',cell+' pc',
    impact+' HP per tonne present at entry',stopped+' HP per tonne left in the field per game day'])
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

it('quotes escorts only up to the loss of their carrier', () => {
  const carrier = { ...ship, hull:{...ship.hull, hp:2} };
  const escort = { ...ship, name:'Trail', id:'escort' };
  const danger = render({ ship:carrier, escorts:[escort] });
  expect(danger).toContain('Escort · Trail');
  expect(danger).toContain('18.03 HP');
  expect(danger).toContain('separation');
});

it('shows the whole panel in French with a decimal comma', () => {
  const escort = { ...ship, name:'Trail', id:'escort', hull:{...ship.hull, hp:2} };
  const panel = render({ lang:'fr', slingWear:3, escorts:[escort], fields:[debris, {...debris, id:'end', x:10.25}] });
  for (const shown of ['Dangers connus', 'Perte prévue', 'Champ froid', 'Débris ABC123 · Choc', 'Assistance gravitationnelle · Départ',
    'À l’arrivée', 'PV/jour', 'Escorte · Trail', 'Perte du vaisseau', 'Les taux journaliers']) expect(panel).toContain(shown);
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
  const other = { kind:'hazard' as const, title:'Stellar wave', detail:'All clear.' };
  expect(hazardReport(other, 'fr')).toEqual(other);
});

it('announces a possible loss on the hull gauge only while the field can still take the whole hull', () => {
  const gauge = (hp: number, rate: number) => renderToStaticMarkup(<Meters bodies={[]} ship={{
    ...ship, fuel:{}, tankU:0, fuelRatePerDay:0, status:'idle', hullCategory:'cargo',
    hull:{ hp, maxHp:80, wearPerDay:rate, kineticPerDay:rate },
  } as unknown as ShipView}/>);
  // Two tonnes start at 1 HP per day and thin out after less than 10 HP.
  expect(gauge(80, 1)).toContain('Debris is wearing this hull');
  expect(gauge(80, 1)).not.toContain('Debris can destroy this hull');
  expect(gauge(9, 1)).toContain('Debris can destroy this hull');
  expect(gauge(80, 15)).toContain('Debris can destroy this hull');
});
