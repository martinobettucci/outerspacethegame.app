/** @verifies docs/BACKLOG.md#O4-1 | docs/OVERHAUL.md §O4.1 | docs/COMBAT.md §10 | docs/ANIMATION.md §6 | docs/DESIGN_SYSTEM_APP.md §14.51 | docs/MANUAL_PLAN.md §10.29 */
import { describe, it, expect } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { STRUCTURE_FIRE_HOURS, siteQuote, type StructureCondition } from '@atg/shared';
import { readSite, SightPlate, ParcelStatus } from './SiteSight';

const when = Date.UTC(2026, 11, 24);
const fresh: StructureCondition = {
  ...siteQuote(2, 2250, false),
  revision: 18,
  incidentAt: when,
  abandoned: false,
  repairDueAt: null,
};

describe('visible condition outside the building panel', () => {
  it.each([1, 60, 240, 260, 400, 3600, 10500])(
    'keeps the active signal through the fire boundary at ×%i',
    (scale) => {
      const end = when + Math.round((STRUCTURE_FIRE_HOURS * 3600000) / scale);
      const live = readSite(fresh, 'active', end - 1, scale)!;
      expect(live).toMatchObject({
        phase: 'fire',
        label: 'Damaged · Fire',
        status: 'Active',
        armour: '2,250 / 3,000 HP',
      });
      expect(readSite(fresh, 'active', end, scale, when)).toMatchObject({
        phase: 'damage',
        label: 'Damaged · Scorched',
        status: 'Active',
        hp: 2250,
        maximum: 3000,
      });
      const plate = renderToStaticMarkup(
        <SightPlate sight={live} site="Pier 3" name="probe pad" level={2} />,
      );
      const fallback = renderToStaticMarkup(<ParcelStatus sight={live} />);
      for (const text of ['Fire', 'Active', '2,250', '3,000']) {
        expect(plate).toContain(text);
        expect(fallback).toContain(text);
      }
      expect(plate).toContain('Pier 3');
      expect(plate).toContain('probe pad');
    },
  );
  it('keeps a cold inherited site separate from one that just took a hit', () => {
    const ruin = { ...fresh, incidentAt: null, abandoned: true, ...siteQuote(2, null, true) };
    expect(readSite(ruin, 'active', when, 1)).toMatchObject({
      phase: 'ruins',
      label: 'Abandoned',
      hp: 3000,
    });
    expect(readSite({ ...fresh, abandoned: true }, 'retooling', when, 1)).toMatchObject({
      phase: 'fire',
      abandoned: true,
      status: 'Retooling',
    });
    expect(readSite({ ...fresh, incidentAt: null }, 'active', when, 1)?.label).toBe('Damaged');
  });
  it('marks a paid order as pending at the due instant until the server restores the site', () => {
    const work = { ...fresh, repairDueAt: when + 26000 };
    expect(readSite(work, 'active', when + 25999, 1)?.phase).toBe('repair');
    expect(readSite(work, 'active', when + 26000, 1)).toMatchObject({ phase: 'awaiting', hp: 2250 });
    expect(readSite(work, 'active', when + 26000, 1, when + 11000)).toMatchObject({
      phase: 'repair',
      label: 'Repair paused',
    });
    expect(readSite({ ...work, repairDueAt: null, revision: 20 }, 'active', when + 26000, 1)?.phase).toBe(
      'fire',
    );
    expect(readSite({ ...fresh, ...siteQuote(2, null, false) }, 'active', when + 26000, 1)).toBeNull();
  });
  it('does not infer an incident in healthy or restricted information', () => {
    for (const site of [
      undefined,
      { ...fresh, ...siteQuote(2, null, false) },
      { ...fresh, hp: 0 },
      { ...fresh, maxHp: 0 },
    ]) {
      expect(readSite(site, 'active', when, 1)).toBeNull();
    }
    expect(renderToStaticMarkup(<ParcelStatus sight={null} />)).toBe('');
  });
});
