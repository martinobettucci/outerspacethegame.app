/** @spec docs/BACKLOG.md#O2-17 | docs/FLEET_INSTRUCTIONS.md §1–8.1 | docs/GAME_BOOK.md §15 | docs/DESIGN_GUIDE.md §17 | docs/DAT.md §14.14 | docs/DESIGN_SYSTEM.md §6–9 | docs/DESIGN_SYSTEM_APP.md §14.30/14.33 | docs/MANUAL_PLAN.md §10.11 */
/** @verifies docs/BACKLOG.md#O2-17 | docs/FLEET_INSTRUCTIONS.md §1–8.1 | docs/GAME_BOOK.md §15 | docs/DESIGN_GUIDE.md §17 | docs/DAT.md §14.14 | docs/DESIGN_SYSTEM.md §6–9 | docs/DESIGN_SYSTEM_APP.md §14.30/14.33 | docs/MANUAL_PLAN.md §10.11 */
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { projectEndurance, RouteEndurance } from './RouteEndurance';
import type { RangeLeg, RouteEnduranceProps } from './RouteEndurance';

const leg = (over: Partial<RangeLeg> = {}): RangeLeg => ({
  name: 'Vega',
  pc: 4,
  days: 3,
  burn: 4,
  ...over,
});

const setup = (over: Partial<RouteEnduranceProps> = {}): RouteEnduranceProps => ({
  lang: 'en',
  legs: [leg()],
  fuel: 10,
  crewDays: 20,
  scope: 'patrol',
  launchRefill: 0,
  alarmDays: null,
  ...over,
});

const project = (over: Partial<RouteEnduranceProps> = {}) => projectEndurance(setup(over));
const html = (over: Partial<RouteEnduranceProps> = {}) =>
  renderToStaticMarkup(<RouteEndurance {...setup(over)} />);
/** Visible text, with every kind of space collapsed. */
const text = (over: Partial<RouteEnduranceProps> = {}) =>
  html(over)
    .replace(/<[^>]*>/g, ' ')
    .replace(/&lt;/g, '<')
    .replace(/\s+/g, ' ');

describe('projectEndurance', () => {
  it('accumulates ordered legs, stops and gates against fuel plus launch refill', () => {
    const p = project({
      legs: [
        leg(),
        leg({ name: 'Dock', pc: 0, days: 0, burn: 0 }),
        leg({ name: 'Gate', pc: 30, days: 1, burn: 0, gate: true }),
        leg({ name: 'Rigel', pc: 2.5, days: 2.5, burn: 3 }),
      ],
      launchRefill: 2,
    });
    expect(p).toMatchObject({
      pc: 36.5,
      burned: 7,
      flown: 6.5,
      fuelStart: 12,
      fuelLeft: 5,
      crewLeft: 13.5,
      fuel: 'ok',
      crew: 'ok',
    });
    expect(p.legs.map((r) => r.fuelLeft)).toEqual([8, 8, 8, 5]);
    expect(p.legs.map((r) => r.crewLeft)).toEqual([17, 17, 16, 13.5]);
  });

  it('separates an exactly empty tank from a shortage, without floating-point dust', () => {
    const legs = [leg({ burn: 0.1, days: 0.1 }), leg({ burn: 0.2, days: 0.2 })];
    expect(project({ legs, fuel: 0.3 })).toMatchObject({ fuel: 'dry', fuelLeft: 0, shortFrom: -1 });
    expect(project({ legs, crewDays: 0.3 })).toMatchObject({ crew: 'fatal', crewLeft: 0, fatalFrom: 1 });
  });

  it('keeps a shortage that double arithmetic would absorb', () => {
    const legs = [leg({ burn: 1e15 }), leg({ burn: 0.001 })];
    expect(1e15 - (1e15 + 0.001)).toBe(0);
    expect(project({ legs, fuel: 1e15 })).toMatchObject({ fuel: 'short', fuelLeft: -0.001, shortFrom: 1 });
  });

  it('reads exponent notation exactly', () => {
    expect(project({ legs: [leg({ burn: 1.5e-9 })], fuel: 1e-9 })).toMatchObject({
      fuel: 'short',
      fuelLeft: -5e-10,
    });
  });

  it.each([
    [12.999, 'fatal'],
    [13, 'fatal'],
    [13.001, 'alarm'],
    [17, 'alarm'],
    [18, 'alarm'],
    [18.09, 'alarm'],
    [18.1, 'ok'],
  ] as const)('with %s crew days, 13 flown and an alarm at 5, reads %s', (crewDays, state) => {
    expect(project({ legs: [leg({ days: 13 })], crewDays, alarmDays: 5 }).crew).toBe(state);
  });

  it('locates the first leg in alarm and the first fatal leg separately', () => {
    const legs = [leg(), leg(), leg(), leg()];
    expect(project({ legs, crewDays: 9, alarmDays: 3 })).toMatchObject({
      crew: 'fatal',
      alarmFrom: 1,
      fatalFrom: 2,
    });
  });

  it.each([Number.NaN, Number.POSITIVE_INFINITY, -1])('never clears telemetry reading %s', (bad) => {
    expect(project({ fuel: bad }).fuel).toBe('unknown');
    expect(project({ launchRefill: bad }).fuel).toBe('unknown');
    expect(project({ crewDays: bad }).crew).toBe('unknown');
    expect(project({ alarmDays: bad }).crew).toBe('unknown');
    expect(project({ legs: [leg({ burn: bad })] })).toMatchObject({ fuel: 'unknown', crew: 'ok' });
    expect(project({ legs: [leg({ days: bad })] })).toMatchObject({ fuel: 'ok', crew: 'unknown' });
    expect(project({ legs: [leg({ pc: bad })] })).toMatchObject({ pc: null, fuel: 'ok', crew: 'ok' });
  });

  it('keeps a proven shortage when a later leg is unreadable', () => {
    const legs = [leg({ burn: 11, days: 20 }), leg({ burn: Number.NaN, days: Number.NaN })];
    expect(project({ legs })).toMatchObject({
      fuel: 'short',
      crew: 'fatal',
      fuelLeft: null,
      crewLeft: null,
    });
  });

  it('counts stop time only when the preview lists it', () => {
    const stop = leg({ name: 'Dock', pc: 0, days: 0, burn: 0 });
    expect(project({ legs: [leg(), stop] }).flown).toBe(3);
    expect(project({ legs: [leg(), { ...stop, days: 2 }] }).flown).toBe(5);
  });

  it('charges a gate for crew time but never for drive burn', () => {
    const p = project({ legs: [leg({ gate: true, burn: 50, days: 2 })], fuel: 1 });
    expect(p).toMatchObject({ burned: 0, flown: 2, fuelLeft: 1, fuel: 'ok' });
    expect(p.legs[0]?.gateBurnIgnored).toBe(true);
    expect(project({ legs: [leg({ gate: true, burn: 0 })] }).legs[0]?.gateBurnIgnored).toBe(false);
  });
});

describe('RouteEndurance', () => {
  it('gives margins, use and per-leg arrivals in English', () => {
    const out = text({ legs: [leg(), leg({ name: 'Rigel', burn: 2 })], launchRefill: 1.5 });
    expect(out).toContain('Patrol · 2 legs · 8.0 pc');
    expect(out).toContain('Fuel 6.0 / 11.5 u +5.5 u Reserve');
    expect(out).toContain('Crew 6.0 / 20.0 d +14.0 d Reserve');
    expect(out).toContain('2. Rigel 4.0 pc 2.0 u left +5.5 u 3.0 d left +14.0 d');
    expect(out).toContain('10.0 u aboard, plus 1.5 u added at launch');
    expect(out).toContain('Resupply along the route is unconfirmed');
    expect(out).toContain('Time at stops and waiting is excluded');
    expect(out).toContain('current fittings');
  });

  it('gives the same readings in French', () => {
    const out = text({ lang: 'fr', scope: 'trade', legs: [leg({ burn: 11 })], crewDays: 7, alarmDays: 5 });
    expect(out).toContain('Commerce · 1 étape · 4,0 pc');
    expect(out).toContain('Carburant 11,0 / 10,0 u −1,0 u Manque');
    expect(out).toContain('Carburant insuffisant dès l’étape 1 (Vega) : il manque 1,0 u');
    expect(out).toContain(
      'Alerte équipage dès l’étape 1 (Vega) : seuil de 5,0 j atteint. Il survit au trajet avec 4,0 j',
    );
    expect(html({ lang: 'fr' })).toContain('lang="fr"');
  });

  it('never rounds a tiny shortage to zero or a tiny reserve to a full tenth', () => {
    const short = text({ legs: [leg({ burn: 10.000000001 })] });
    expect(short).toContain('−0.1 u Short');
    expect(short).toContain('Not enough fuel from leg 1 (Vega): 0.1 u missing');
    expect(text({ crewDays: 3.04 })).toContain('< 0.1 d Reserve');
    expect(text({ crewDays: 3 })).toContain('0.0 d Fatal');
  });

  it('words a fatal shortage differently from an alarm', () => {
    const alarm = text({ crewDays: 5, alarmDays: 5 });
    expect(alarm).toContain('Crew alarm from leg 1 (Vega)');
    expect(alarm).toContain('They survive the route with 2.0 d left');
    expect(alarm).not.toContain('Fatal for the crew');
    const fatal = text({ crewDays: 3, alarmDays: 5 });
    expect(fatal).toContain('Fatal for the crew');
    expect(fatal).not.toContain('They survive');
    expect(fatal).not.toContain('Crew alarm from');
  });

  it('reports empty tanks, whether or not the route burns fuel', () => {
    expect(text({ fuel: 0 })).toContain('4.0 / 0.0 u −4.0 u Short');
    const gateOnly = text({ fuel: 0, legs: [leg({ gate: true, burn: 0 })] });
    expect(gateOnly).toContain('0.0 u Dry');
    expect(gateOnly).toContain('Tanks empty on final arrival');
  });

  it('shows unreadable telemetry without leaking NaN into figures or drawing', () => {
    const bad = {
      fuel: Number.NaN,
      crewDays: Number.NaN,
      launchRefill: Number.NaN,
      alarmDays: Number.NaN,
      legs: [leg({ pc: Number.NaN, days: Number.NaN, burn: Number.NaN })],
    };
    expect(html(bad)).not.toMatch(/NaN|Infinity/);
    expect(text(bad)).toContain('Fuel telemetry unreadable');
    expect(text(bad)).toContain('survival cannot be confirmed');
    expect(text({ alarmDays: Number.NaN })).toContain('Crew alarm threshold unreadable');
  });

  it('gives a crewless ship no crew verdict', () => {
    const out = text({ crewDays: null, alarmDays: 5 });
    expect(out).toContain('Crew 3.0 d — No crew');
    expect(out).not.toMatch(/Crew alarm|Fatal|is fatal/);
    expect(text({ lang: 'fr', crewDays: null })).toContain('Sans équipage');
  });

  it('says when a gate burn was left out', () => {
    expect(text({ legs: [leg({ gate: true, burn: 5 })] })).toContain(
      'reports a drive burn on the gate at leg 1 (Vega)',
    );
  });

  it('stays on standby without a route', () => {
    const out = text({ legs: [], crewDays: 0 });
    expect(out).toContain('No leg plotted.');
    expect(out).toContain('Standby');
    expect(out).not.toContain('Fatal for the crew');
    expect(html({ legs: [] })).not.toContain('<table');
  });

  it('falls back to the leg number for a blank name and escapes others', () => {
    expect(text({ fuel: 0, legs: [leg({ name: ' ' })] })).toContain('Not enough fuel from leg 1:');
    expect(html({ legs: [leg({ name: '<b>x</b>' })] })).not.toContain('<b>');
  });

  it('is a labelled region with a quiet live region and a folded native panel', () => {
    const out = html();
    const id = /aria-labelledby="([^"]+)"/.exec(out)?.[1];
    expect(id).toBeTruthy();
    expect(out).toContain(`<h3 id="${id}"`);
    expect(out).toMatch(/role="status"><\/div>/);
    expect(out).toMatch(/<details class="endurance-details"><summary>/);
    expect(out).not.toMatch(/<(button|input|select|a)[\s>]/);
  });

  it('draws one mark per leg, and scopes every class name', () => {
    const out = html({
      legs: [leg(), leg({ pc: 0, days: 0, burn: 0 }), leg({ gate: true, days: 0, burn: 0 }), leg()],
    });
    expect(out.match(/<rect class="endurance-block /g)).toHaveLength(4);
    expect(out.match(/<line class="endurance-pip/g)).toHaveLength(4);
    expect(out.match(/<line class="endurance-limit"/g)).toHaveLength(2);
    const classes = [...out.matchAll(/class="([^"]*)"/g)].flatMap((m) => (m[1] ?? '').split(' '));
    expect(classes.filter((name) => !name.startsWith('endurance-'))).toEqual([]);
  });
});
