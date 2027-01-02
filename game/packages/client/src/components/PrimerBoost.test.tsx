/** @verifies docs/BACKLOG.md#O2-30 | docs/DESIGN_GUIDE.md §8.3 | docs/BALANCE_LOG.md Round 26 | docs/OVERHAUL.md §O1.40 | docs/MANUAL_PLAN.md §5 */
import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { flightDrive, type TripPace } from '@atg/shared';
import { DurationProvider } from '../hooks/durations';
import { LanguageScope } from '../i18n/session';
import { interpolatedShip } from '../scenes/three/chartLayout';
import { readVoyage } from '../watch/FleetOrders';
import { boostSummary, BoostLeft } from './PrimerBoost';
import { courseDeparture, type CourseShip } from './courseTurn';

const day = 86_400_000;
const paces: TripPace[] = [{ speed: 36, days: 0.25 }, { speed: 24, days: null }];

describe('Primer boost before the order', () => {
  it('names the end of the boost and the speed that follows', () => {
    expect(boostSummary(paces, 24, 'en')).toBe('ends after 6 h in game, 9.00 pc out, then 24.00 pc/day');
    expect(boostSummary(paces, 24, 'fr')).toBe('s’arrête après 6 h en jeu, à 9,00 pc du départ, puis 24,00 pc/jour');
  });
  it('says when the boost lasts long enough, and stays silent without one', () => {
    expect(boostSummary(paces, 9, 'en')).toBe('covers the whole trip');
    expect(boostSummary(paces, 5, 'fr')).toBe('couvre tout le trajet');
    expect(boostSummary([{ speed: 24, days: null }], 24, 'en')).toBeNull();
    expect(boostSummary(undefined, 24, 'en')).toBeNull();
  });
  it('lists each change of speed of a fleet', () => {
    const fleet: TripPace[] = [{ speed: 36, days: 0.25 }, { speed: 30, days: 0.5 }, { speed: 24, days: null }];
    expect(boostSummary(fleet, 48, 'en')!.split(' · ')).toHaveLength(2);
  });
  it('counts the armed boost down on both clocks', () => {
    const html = (lang: 'en' | 'fr') => renderToStaticMarkup(
      <DurationProvider value={3600}><LanguageScope lang={lang}><BoostLeft until={Date.now() + 25_000} /></LanguageScope></DurationProvider>,
    );
    expect(html('en')).toMatch(/^Jump boost left · 1 d.* in game · 2\d s real time$/);
    expect(html('fr')).toMatch(/^Accélération restante · 1 j.* en jeu · 2\d s en temps réel$/);
  });
});

describe('Primer boost during the flight', () => {
  // Nine parsecs in a quarter of a day, then fifteen parsecs at 24 pc a day.
  const mission = {
    originX: 0, originY: 0, destX: 24, destY: 0, destBodyId: null,
    departedAt: new Date(0).toISOString(), arrivesAt: new Date(0.875 * day).toISOString(),
    payment: { id: 'leg', balance: { cold: 0 }, draws: [{ grade: 'cold', units: 6 }], bends: [{ atMs: day / 4, share: 9 / 24 }] },
  };
  const ship = { status: 'transit', mission, fuel: { cold: 0 }, x: 0, y: 0 } as unknown as CourseShip;
  it('puts the chart, the turning point, the fuel not burned and the voyage gauge at the same place', () => {
    for (const [t, pc] of [[0.125, 4.5], [0.25, 9], [0.5, 15], [0.875, 24]] as const) {
      expect(interpolatedShip(ship as never, t * day).x).toBeCloseTo(pc, 9);
      const turn = courseDeparture(ship, t * day);
      expect(turn.x).toBeCloseTo(pc, 9);
      expect(turn.unburned?.cold ?? 0).toBeCloseTo(6 * (1 - pc / 24), 9);
      const voyage = readVoyage({ departMs: 0, arrivalMs: 0.875 * day, bends: mission.payment.bends }, t * day, 1);
      expect(voyage.progress).toBeCloseTo(pc / 24, 9);
    }
  });
  it('plans the same trip as the drive of the ship', () => {
    const drive = flightDrive({
      hullCategory: 'cargo', hullSize: 's', engineType: 'cold', containers: 3, used: 0, upgrades: {},
      accessories: ['jump_primer'], conversions: { jump_primer: { boostUntilMs: day / 4 } },
    }, 0, false, day)!;
    expect(drive.paces).toEqual(paces);
  });
});
