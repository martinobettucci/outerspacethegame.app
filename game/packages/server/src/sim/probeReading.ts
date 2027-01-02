/** @spec docs/BACKLOG.md#O4-26 | docs/GAME_BOOK.md §22 | docs/DESIGN_GUIDE.md §10.4 | docs/FLIGHT.md §21 | docs/DAT.md §14.193 */
/** @spec docs/BACKLOG.md#O6-91 | docs/DAT.md §14.174 */
/** @spec docs/BACKLOG.md#O1-103 | docs/GAME_BOOK.md §4 | docs/DAT.md §14.156 | docs/SCHEMA.md §150 */
import { wallAt } from './devClock.js';
import type pg from 'pg';
import {
  COMBAT, earnsSanctuary, evalJunkAmount, hullRadar, intelTierFromSources, INTEL_TIER_DEEP_SIGHT,
  INTEL_TIER_STRATEGIC, PROBE_SCAN_PC, projectPlanetIntel, radarRunning, siteRate,
  shieldDeadlineMs, starFieldRadiusPc, starIsFlaring, surveyIntelCap, telescopeRangePc,
  type IntelSource, type IntelTier, type JournalPlanet, type PlanetIntel, type Plot, type ProbePicture, type ShipContact,
} from '@atg/shared';
import { config } from '../config.js';
import { shieldCovers } from '../services/combatRules.js';
import { evalStarFuel } from '../services/harvest.js';
import { planetFromRows } from '../services/planetReading.js';
import { flareFraction } from './hazardGrid.js';
import { inRangeAt, trackPoint, type Track } from './probePassages.js';
import { evalShipHull } from './shipDrain.js';

/** Private version of a chart object. Never spread facts into a reading. */
export interface ChartTrack {
  subject: string;
  family: 'body' | 'hull' | 'gate' | 'junk';
  owner_id: string | null;
  start_ms: number;
  end_ms: number | null;
  path: Track;
  facts: pg.QueryResultRow;
}

const distance = (a: Plot, b: Plot) => Math.hypot(a.x - b.x, a.y - b.y);
export function optics(track: ChartTrack) {
  return hullRadar({ hullCategory: track.facts.hull_category, probeLevel: track.facts.probe_level,
    accessories: track.facts.accessories });
}

/** An exit reads the left side of a simultaneous change of instrument.
 * An arrival reads the new state. */
function present(t: ChartTrack, at: number, before: boolean) {
  return before ? t.start_ms < at && (t.end_ms === null || at <= t.end_ms)
    : t.start_ms <= at && (t.end_ms === null || at < t.end_ms);
}

/** Same grade limits as bodyIntel and contactTier. The probe that caused
 * the crossing is already known to cover the boundary, even if mapping a
 * fractional millisecond back to a point loses a fraction of a parsec. */
function grades(probe: ChartTrack, subject: ChartTrack, ms: number, sources: ChartTrack[], before: boolean) {
  const covers = (source: ChartTrack, radius: number) => inRangeAt(source.path, subject.path, radius, ms, before);
  const owner = probe.owner_id!;
  const eye = optics(probe);
  let onSite = eye.radiusPc <= PROBE_SCAN_PC || covers(probe, PROBE_SCAN_PC);
  let ship: ShipContact['tier'] = eye.telescopeLevel;
  let survey = surveyIntelCap(probe.facts.accessories ?? []);
  const worlds: IntelSource[] = [];
  for (const source of sources) {
    const data = source.facts;
    if (source.family === 'body' && data.body_type === 'planet' &&
        (source.owner_id === owner || data.guests?.includes(owner))) {
      const level = data.telescope;
      if (!level || !covers(source, telescopeRangePc(level, siteRate(data.service_rates ?? {}, 'telescope')))) continue;
      if (level > ship) ship = level;
      if (source.subject !== subject.subject) {
        worlds.push({ telescopeLevel: level, scientificSource: data.scientist || data.roles.includes('scientist') });
      }
    } else if (source.family === 'hull' && source.owner_id === owner && radarRunning(data.status)) {
      const lens = optics(source);
      if (!covers(source, lens.radiusPc)) continue;
      if (lens.telescopeLevel > ship) ship = lens.telescopeLevel;
      if (!onSite && data.hull_category === 'probe' && covers(source, PROBE_SCAN_PC)) onSite = true;
      const cap = surveyIntelCap(data.accessories ?? []);
      if (cap > survey) survey = cap;
    }
  }
  const base = intelTierFromSources(worlds, { visible: true, probeOnSite: onSite });
  const floor = subject.facts.shared?.includes(owner) ? INTEL_TIER_STRATEGIC : 0;
  const planet = subject.owner_id === owner ? INTEL_TIER_DEEP_SIGHT
    : Math.max(floor, survey > base ? base + 1 : base) as IntelTier;
  return { planet, ship };
}

function privileges(world: ChartTrack, guest: string) {
  const rule = world.facts.permits?.find((p: { guest: string }) => p.guest === guest);
  return { excluded: !!rule?.banned || !!world.facts.enemies?.includes(guest), combat: !!rule?.combat };
}

function inSanctuary(ship: ChartTrack, sources: ChartTrack[]) {
  const h = ship.facts;
  if (h.status !== 'docked' || !h.docked_body_id || h.occupying) return false;
  const w = sources.find(s => s.family === 'body' && s.subject === h.docked_body_id);
  if (!w?.owner_id) return false;
  const { excluded, combat } = privileges(w, ship.owner_id!);
  if (w.owner_id !== ship.owner_id && (excluded || (h.hull_category === 'combat' && !combat))) return false;
  const level = w.facts.buildings.find((b: pg.QueryResultRow) =>
    b.key === 'diplomatic_district' && b.status === 'active')?.level ?? 0;
  return earnsSanctuary(w.facts.size, w.facts.roles, level);
}

function hullPicture(
  target: ChartTrack, point: Plot, tier: ShipContact['tier'], ms: number, sources: ChartTrack[], before: boolean,
): ProbePicture {
  const h = target.facts;
  const base = { id: target.subject, ...point, name: h.name, category: h.hull_category, size: h.hull_size };
  if (h.status === 'derelict') return { ...base, kind: 'wreck' };
  // A ship can enter a shield or arrive at the exact instant the probe
  // loses it. Keep the point on the edge but read the approaching ship.
  const shield = h.shield;
  const covered = before && shield?.primary
    ? !shield.voided && wallAt(ms) <= shieldDeadlineMs(shield.createdMs) &&
      inRangeAt(shield.primary, target.path, COMBAT.shieldPc, ms, true)
    : shieldCovers(shield, point, ms);
  const contact: ShipContact = { ...base, tier, status: h.status, ownerName: h.owner_name,
    protected: covered || inSanctuary(target, sources) };
  const flight = target.path.flight;
  const to = flight?.to;
  const from = before && flight?.arriveMs === ms ? target.path : point;
  const pc = to && distance(from, to);
  if (tier >= 1) contact.heading = to && pc ? { x: (to.x - from.x) / pc, y: (to.y - from.y) / pc } : null;
  if (tier >= 2) contact.destination = to && pc ? { x: Math.round(to.x), y: Math.round(to.y) } : null;
  if (tier >= INTEL_TIER_STRATEGIC) {
    if (h.hull_category === 'probe') contact.probeLevel = h.probe_level;
    const { hp, maxHp } = evalShipHull(h, ms);
    contact.manifest = {
      cargo: h.cargo ?? {}, items: h.items ?? [], units: h.units ?? [], hulls: h.hulls ?? [],
      accessories: h.accessories ?? [], upgrades: h.upgrades ?? {}, engineType: h.engine_type ?? undefined,
      harvesting: !!h.harvesting_star_id, hp, maxHp,
    };
  }
  return { ...contact, kind: 'hull' };
}

/** The shared whitelist decides the grade. Match what the chart actually
 * prints within that grade. A journal entry cannot originate a hail. */
function chartFigures(reading: PlanetIntel): JournalPlanet {
  const { id, name, x, y, bodyType, ownerId, scan, deposits, techDna, ...shown } = reading;
  return {
    ...shown,
    ...(deposits && { deposits: deposits.map(d => ({
      resource: d.resource, remainingT: Math.round(d.remainingT), initialT: Math.round(d.initialT),
    })) }),
    ...(techDna && { techDna: { available: techDna.available } }),
  };
}

export function probePicture(
  probe: ChartTrack, target: ChartTrack, ms: number, context: ChartTrack[], before = false,
): ProbePicture {
  const point = trackPoint(target.path, ms);
  const sources = context.filter(t => present(t, ms, before));
  const owner = probe.owner_id!;
  const d = target.facts;
  const base = { id: target.subject, name: d.name, ...point };
  if (target.family === 'gate') {
    const ends = sources.filter(t => t.family === 'body' && d.ends.includes(t.subject));
    const admitted = ends.length === 2 && ends.every(w => w.owner_id || w.facts.annihilated) &&
      (ends.some(w => w.owner_id === owner) || ((!d.restricted || d.permits.includes(owner)) &&
        ends.every(w => !privileges(w, owner).excluded)));
    return { ...base, kind: 'gate', status: d.status, restricted: d.restricted, admitted,
      tollResource: d.toll_resource, tollAmount: d.toll_amount, completesAt: d.completes_at };
  }
  const grade = grades(probe, target, ms, sources, before);
  const strategic = grade.ship >= INTEL_TIER_STRATEGIC;
  if (target.family === 'hull') return hullPicture(target, point, grade.ship, ms, sources, before);
  if (target.family === 'junk') {
    const mass = evalJunkAmount(d.amount, d.asOfMs, ms, config.TIME_SCALE);
    return { ...base, kind: 'debris', name: null, amountT: Math.round(mass * 10) / 10 };
  }
  if (d.body_type === 'black_hole') return { ...base, kind: 'black_hole' };
  if (d.body_type === 'star') {
    return { ...base, kind: 'star', starClass: d.star_class, fuelType: d.star_fuel_type,
      fieldPc: starFieldRadiusPc(Number(d.r_nova ?? 0)),
      flaring: starIsFlaring(evalStarFuel(d, ms), Number(d.star_fuel_initial ?? 0), flareFraction(d)),
      ...(strategic && { harvesters: sources.filter(s => s.family === 'hull' && s.facts.harvesting_star_id === target.subject)
        .map(s => ({ ownerName: s.facts.owner_name, shipName: s.facts.name,
          ...(s.owner_id === owner && s.facts.issued_name && { issuedName: s.facts.issued_name }) })) }),
    };
  }
  const full = planetFromRows({ ...d, ...base, owner_id: target.owner_id }, ms,
    d.buildings, d.deposits, d.defenses);
  return { ...base, kind: 'planet', intel: chartFigures(projectPlanetIntel(grade.planet, full)),
    artificial: !!d.artificial, annihilated: !!d.annihilated };
}
