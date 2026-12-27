/** @verifies docs/BACKLOG.md#O2-52 | docs/DESIGN_GUIDE.md §6.0 | docs/FLIGHT.md §20 | docs/DESIGN_SYSTEM_APP.md §14.148 | docs/MANUAL_PLAN.md §10.126 */
import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import type { ShipView } from '../api';
import { fleetIndex } from '../watch/fleetIndex';
import { tankNow } from './courseTurn';
import { processShip } from './OutputForecast';
import { TripFuel, tripFuel } from './TripFuel';

const END = 1_000_000;
const flight = (balance: Record<string, number>, scoop?: object, extra: object = {}) => ({
  id: 'swift', name: 'Swift', status: 'transit', fuel: { cold: 999 }, fuelType: 'cold', tankU: 60,
  mission: {
    originX: 0, originY: 0, destX: 24, destY: 0, destBodyId: null,
    departedAt: new Date(0).toISOString(), arrivesAt: new Date(END).toISOString(),
    payment: { id: 'leg', balance, draws: [{ grade: 'cold', units: 8 }], scoop },
  },
  ...extra,
}) as unknown as ShipView;
const text = (ship: ShipView, share: number, lang: 'en' | 'fr' = 'en') =>
  renderToStaticMarkup(<TripFuel ship={ship} now={END * share} lang={lang} />);

describe('The fuel of a trip under the gauge', () => {
  it('lowers the gauge with the distance, not with the last reply', () => {
    const ship = flight({ cold: 42 });
    expect([0, 0.25, 0.5, 1].map(t => tankNow(ship, END * t).cold)).toEqual([50, 48, 46, 42]);
    expect(tripFuel(ship, END / 4)).toEqual({ left: 48, burn: 6, pickup: 0, arrival: 42 });
  });
  it('says in both languages what the trip will burn and what will be left', () => {
    const ship = flight({ cold: 42 });
    expect(text(ship, 0.25)).toMatch(/Trip will still burn<\/dt><dd>6\.0 u.*Left at the arrival<\/dt><dd>42\.0 u/);
    expect(text(ship, 0.25, 'fr')).toMatch(/Le trajet brûlera encore<\/dt><dd>6,0 u.*Restera à l’arrivée<\/dt><dd>42,0 u/);
    expect(text(ship, 0.25)).not.toContain('data-low');
  });
  it('marks a tank that will be empty at the arrival, in words', () => {
    expect(text(flight({ cold: 0 }), 0.5)).toMatch(/data-low="true".*0\.0 u · empty/);
    expect(text(flight({ cold: 0 }), 0.5, 'fr')).toContain('0,0 u · vide');
  });
  it('separates the pickup to come from the fuel aboard', () => {
    const ship = flight({ cold: 45 }, { grade: 'cold', unearned: 3, limit: 60 });
    expect(tripFuel(ship, 0)).toEqual({ left: 50, burn: 8, pickup: 3, arrival: 45 });
    expect(text(ship, 0)).toContain('Scoop will still collect</dt><dd>3.0 u');
  });
  it('shows nothing at rest, without a tank, or for a leg without a receipt', () => {
    const ship = flight({ cold: 42 });
    expect(text({ ...ship, status: 'idle' }, 0.5)).toBe('');
    expect(tankNow({ ...ship, status: 'idle' }, 0)).toEqual({ cold: 999 });
    expect(text({ ...ship, tankU: 0 }, 0.5)).toBe('');
    const old = { ...ship, mission: { ...ship.mission!, payment: undefined } };
    expect(text(old, 0.5)).toBe('');
    expect(tankNow(old, END / 2)).toEqual({ cold: 999 });
  });
  it('gives a system aboard only the fuel that the trip leaves free', () => {
    const ship = flight({ cold: 1 }, undefined, {
      hull: { hp: 80, maxHp: 80 }, cargo: {}, containers: 3, accessories: [], conversions: {}, upgrades: {},
    });
    expect(processShip(ship, END / 2)).toMatchObject({ fuel: 1, tank: 56 });
  });
  it('calls a tank empty only once it is', () => {
    const now = Date.now();
    const ship = flight({ cold: 0 }, undefined, {
      hull: { hp: 80, maxHp: 80, wearPerDay: 0 }, crewCount: 0, crewPeople: { human: 0, forged: 0, vess: 0 }, accessories: [],
      survival: { food: 1, cultured: 0, water: 1, oxygen: 1, cells: 0, silicon: 0, standby: false, watch: null },
    });
    const alerts = (share: number) => {
      const start = now - share * END;
      const mission = { ...ship.mission!, departedAt: new Date(start).toISOString(), arrivesAt: new Date(start + END).toISOString(),
        payment: { ...ship.mission!.payment!, draws: [{ grade: 'cold', units: 60 }] } };
      return fleetIndex([{ code: 'A', port: 'Ornev', hull: 'Cargo S', minimum: 0, ship: { ...ship, mission } }],
        '', 'alerts', now, 'en').hits.length;
    };
    expect(alerts(0.5)).toBe(0);
    expect(alerts(1)).toBe(1);
  });
});
