/** @spec docs/BACKLOG.md#O1-30 | docs/FIRST_HOUR.md §1–2 | docs/GAME_BOOK.md §0/4/19 | docs/DESIGN_GUIDE.md §17/19 | docs/DESIGN_SYSTEM_APP.md §14.30 | docs/MANUAL_PLAN.md §10.8 | docs/DAT.md §14.12 */
import { INTEL_TIER_DEEP_SIGHT, type PlanetIntel } from '@atg/shared';
import type { GalaxyBody, PlanetBuilding, PlanetDetail, ShipView } from '../api.js';
import type { Facts } from './firstWatch.ts';
import { ReadingOrder } from '../hooks/readingOrder.ts';
import { deriveEvidence, type SiteObservation, type ProbeObservation } from './missionEvidence.ts';

type Bearing = Pick<
  GalaxyBody,
  'id' | 'owned' | 'isStarter' | 'ownerId' | 'shared' | 'annihilated' | 'bodyType'
>;
type Craft = Pick<ShipView, 'id' | 'hullCategory' | 'probeLevel' | 'status' | 'hoverBodyId' | 'mission'>;
type Reading = Pick<PlanetIntel, 'id' | 'tier'>;
type Plant = Pick<
  PlanetBuilding,
  'key' | 'id' | 'status' | 'condition' | 'effBatchesPerDay' | 'workforce' | 'runPct' | 'limiting'
>;
type Surface = Pick<PlanetDetail, 'id' | 'isStarter'> & { buildings: readonly Plant[] };
export type LogEntry =
  | { type: 'surface'; world: Surface }
  | { type: 'pilot'; aboard: boolean }
  | { type: 'sky'; bodies: readonly Bearing[]; ships: readonly Craft[]; reading: Reading | null }
  | { type: 'assignment'; world: Surface; site: string; before: number; requested: number }
  | { type: 'order'; mode: 'placement' | 'course' | null }
  | { type: 'curve' };

export const wake: Facts = {
  homeSeen: false,
  crewSeen: false,
  scope: 'absent',
  mine: 'absent',
  farm: 'absent',
  probe: 'absent',
  allocated: false,
  curveSeen: false,
  foreignSignal: false,
  canSurvey: false,
};

export type WatchState = {
  facts: Facts;
  origin?: string;
  visited: boolean;
  readyAt?: string;
  target?: string;
  survey?: string;
  contact?: string;
  pad: boolean;
  order?: 'placement' | 'course' | null;
  seenSky: boolean;
};
export const emptyWatch: WatchState = { facts: wake, visited: false, pad: false, seenSky: false };

export function describeSite(world: string, b: Plant): SiteObservation {
  const phase =
    b.status === 'constructing' || b.status === 'retooling'
      ? 'building'
      : b.condition?.abandoned
        ? 'abandoned'
        : b.status !== 'active'
          ? 'idle'
          : b.condition && b.condition.hp < b.condition.maxHp
            ? 'damaged'
            : b.key !== 'telescope' && b.runPct <= 0
              ? 'idle'
              : 'active';
  const kind = b.key === 'telescope' ? 'scope' : b.key === 'mine' || b.key === 'farm' ? b.key : 'other';
  return { id: b.id, planet: world, state: phase, kind, workers: b.workforce, flow: b.effBatchesPerDay };
}

// Only fold fields actually returned to the viewer. Keep the last visit to
// this commander's home separate from work on other colonies.
export function logEntry(old: WatchState, owner: string, event: LogEntry): WatchState {
  const state = { ...old, facts: { ...old.facts } };
  const facts = state.facts;
  if (event.type === 'order') state.order = event.mode;
  if (event.type === 'curve') facts.curveSeen = true;
  if (event.type === 'pilot') facts.crewSeen = event.aboard;
  if (event.type === 'surface' || event.type === 'assignment') {
    const world = event.world;
    if (world.isStarter || !state.origin) state.origin = world.id;
    const sites = world.buildings.map((b) => describeSite(world.id, b));
    const work = deriveEvidence({
      owner,
      home: null,
      pilot: null,
      contacts: [],
      sites,
      probes: [],
      assignments:
        event.type === 'assignment'
          ? [
              {
                site: event.site,
                before: event.before,
                confirmed:
                  sites.find((s) => s.id === event.site && s.workers === event.requested)?.workers ?? null,
              },
            ]
          : [],
    });
    if (work.crew) facts.allocated = true;
    if (state.origin === world.id) {
      state.visited = true;
      facts.scope = work.scope;
      facts.mine = work.mine;
      facts.farm = work.farm;
      const pad = world.buildings.find((b) => b.key === 'probe_pad');
      state.pad = !!pad && pad.status === 'active' && !pad.condition?.abandoned;
      if (facts.probe === 'absent' || facts.probe === 'building')
        facts.probe = pad?.status === 'constructing' ? 'building' : 'absent';
    }
  }
  if (event.type === 'sky') {
    const home =
      event.bodies.find((b) => b.owned && b.isStarter)?.id ??
      event.bodies.find((b) => b.owned && b.id === old.origin)?.id ??
      event.bodies.find((b) => b.owned)?.id;
    if (home !== old.origin) {
      state.origin = home;
      state.visited = false;
      state.pad = false;
      facts.scope = facts.mine = facts.farm = 'absent';
    }
    const reachable = event.bodies.filter(
      (b) => b.bodyType === 'planet' && !b.owned && !b.shared && !b.annihilated,
    );
    const foreign = reachable.filter((b) => b.ownerId && b.ownerId !== owner);
    state.contact = foreign[0]?.id;
    const probes = event.ships.filter((s) => s.hullCategory === 'probe');
    const onSite = probes.filter(
      (s) => s.status === 'hovering' && s.hoverBodyId && reachable.some((b) => b.id === s.hoverBodyId),
    );
    const confirmed = onSite.find(
      (s) => s.hoverBodyId === event.reading?.id && event.reading.tier === INTEL_TIER_DEEP_SIGHT,
    );
    state.survey = (confirmed ?? onSite[0])?.hoverBodyId ?? undefined;
    state.readyAt =
      probes.find(
        (p) => p.status === 'hovering' && event.bodies.some((b) => b.id === p.hoverBodyId && b.owned),
      )?.hoverBodyId ?? undefined;
    state.target = reachable[0]?.id;
    const rows: ProbeObservation[] = probes.flatMap((p) => {
      if (!['hovering', 'transit'].includes(p.status) && !p.mission) return [];
      return [
        {
          id: p.id,
          level: p.probeLevel,
          confirmedReturn: p === confirmed,
          state:
            p === confirmed
              ? 'surveyed'
              : p.mission || p.status === 'transit' || onSite.includes(p)
                ? 'inflight'
                : 'ready',
        },
      ];
    });
    const data = deriveEvidence({
      owner,
      home: home ?? null,
      pilot: null,
      sites: [],
      assignments: [],
      probes: rows,
      contacts: foreign.map((b) => ({ id: b.id, source: 'local', isForeign: true, visible: true })),
    });
    facts.foreignSignal = data.signal;
    if (data.probe !== 'absent' || facts.probe !== 'building') facts.probe = data.probe;
    facts.canSurvey = !!state.target && !!state.readyAt;
    state.seenSky = true;
  }
  facts.homeSeen = state.visited && facts.crewSeen;
  return (Object.keys(facts) as (keyof Facts)[]).every((k) => facts[k] === old.facts[k]) &&
    (Object.keys(state) as (keyof WatchState)[]).every((k) => k === 'facts' || state[k] === old[k])
    ? old
    : state;
}
// An answer read before a workforce change can neither consume that pending
// change nor overwrite a newer planet view.
/** @spec docs/BACKLOG.md#O1-54 | docs/DAT.md §14.68 */
export class ShiftReadings extends ReadingOrder {
  private waiting = new Map<string, { before: number; requested: number }>();
  accept(site: string, before: number, requested: number) {
    this.supersede();
    this.waiting.set(site, { before, requested });
  }
  /** The confirmed changes, or null when this answer must not be shown. */
  take(read: number, world: Surface): LogEntry[] | null {
    if (!this.settle(read)) return null;
    const entries: LogEntry[] = [];
    for (const [site, change] of this.waiting) {
      if (world.buildings.some((b) => b.id === site && b.workforce === change.requested)) {
        entries.push({ type: 'assignment', site, world, ...change });
      }
    }
    // A newer change or loss of the site cancels its pending proof too.
    this.waiting.clear();
    return entries;
  }
}
