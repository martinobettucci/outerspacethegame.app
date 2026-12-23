/** @spec docs/BACKLOG.md#O1-30 | docs/FIRST_HOUR.md §1–2 | docs/GAME_BOOK.md §0/4/19 | docs/DESIGN_GUIDE.md §17/19 | docs/DESIGN_SYSTEM_APP.md §14.30 | docs/MANUAL_PLAN.md §10.8 | docs/DAT.md §14.12 */
/**
 * Flight-school evidence: what a new player has demonstrably done, read only
 * from observations that player is already allowed to see.
 *
 * The rules lean one way on purpose: when an observation is missing, malformed
 * or contradictory, the lesson stays open. Nothing here awards progress that
 * was not observed.
 *
 * `deriveEvidence` is pure and linear in the number of observations. Its result
 * does not depend on the order of any list, and it carries only booleans and
 * fixed words, never an identifier, a quantity or a hidden record.
 */

export type SiteKind = 'scope' | 'mine' | 'farm' | 'other';
export type SiteState = 'building' | 'active' | 'idle' | 'damaged' | 'abandoned';
export type ProbeState = 'building' | 'ready' | 'inflight' | 'surveyed';
export type ContactSource = 'public' | 'local' | 'probe' | 'telescope' | 'allied';

export interface PilotObservation {
  bound: boolean;
  living: boolean;
}

export interface SiteObservation {
  id: string;
  planet: string;
  kind: SiteKind;
  state: SiteState;
  /** Observed output; null when it has not been observed. */
  flow: number | null;
  workers: number | null;
}

export interface ProbeObservation {
  id: string;
  level: number;
  state: ProbeState;
  confirmedReturn: boolean;
}

export interface ContactObservation {
  id: string;
  source: ContactSource;
  /** Null when the contact has been seen but not yet classified. */
  isForeign: boolean | null;
  visible: boolean;
}

export interface AssignmentObservation {
  site: string;
  before: number;
  /** Worker count acknowledged by the server; null while unacknowledged. */
  confirmed: number | null;
}

export interface Observations {
  owner: string;
  home: string | null;
  pilot: PilotObservation | null;
  /** The player's own sites, on any planet. */
  sites: readonly SiteObservation[];
  probes: readonly ProbeObservation[];
  contacts: readonly ContactObservation[];
  assignments: readonly AssignmentObservation[];
}

export type WorkStatus = 'absent' | 'building' | 'idle' | 'working';
export type ProbeStatus = 'absent' | 'building' | 'ready' | 'flying' | 'surveyed';

export interface Evidence {
  home: boolean;
  crew: boolean;
  scope: WorkStatus;
  mine: WorkStatus;
  farm: WorkStatus;
  probe: ProbeStatus;
  signal: boolean;
  readyToSurvey: boolean;
}

const WORK_RANK: Readonly<Record<WorkStatus, number>> = {
  absent: 0,
  building: 1,
  idle: 2,
  working: 3,
};

const PROBE_RANK: Readonly<Record<ProbeStatus, number>> = {
  absent: 0,
  building: 1,
  ready: 2,
  flying: 3,
  surveyed: 4,
};

/** Every observation sharing one site id, folded together. */
interface SiteSummary {
  readonly kind: SiteKind;
  readonly planet: string;
  status: WorkStatus;
  active: boolean;
  /** The id was reported for two different sites, so it identifies neither. */
  ambiguous: boolean;
}

function furtherWork(a: WorkStatus, b: WorkStatus): WorkStatus {
  return WORK_RANK[b] > WORK_RANK[a] ? b : a;
}

function furtherProbe(a: ProbeStatus, b: ProbeStatus): ProbeStatus {
  return PROBE_RANK[b] > PROBE_RANK[a] ? b : a;
}

function isNamed(value: string | null): value is string {
  return value !== null && value.trim() !== '';
}

function isHeadcount(value: number | null): value is number {
  return value !== null && Number.isFinite(value) && value >= 0;
}

function hasOutput(flow: number | null): boolean {
  return flow !== null && Number.isFinite(flow) && flow > 0;
}

function workStatusOf(site: SiteObservation): WorkStatus {
  switch (site.state) {
    case 'abandoned':
      return 'absent';
    case 'building':
      return 'building';
    case 'idle':
    case 'damaged':
      // A damaged site still stands, but leftover flow is not proof of work.
      return 'idle';
    case 'active':
      // A telescope yields sightings rather than goods, so it has no output
      // to observe; every other site must show some.
      return site.kind === 'scope' || hasOutput(site.flow) ? 'working' : 'idle';
  }
}

function probeStatusOf(probe: ProbeObservation): ProbeStatus {
  switch (probe.state) {
    case 'building':
      return 'building';
    case 'ready':
      return 'ready';
    case 'inflight':
      return 'flying';
    case 'surveyed':
      // Until its return is confirmed, the probe is still away.
      return probe.confirmedReturn ? 'surveyed' : 'flying';
  }
}

/**
 * Folds observations by site id. Repeated sightings of one site keep the
 * furthest status any single sighting supports; fields from separate sightings
 * are never combined to reach a status that none of them shows.
 */
function summariseSites(sites: readonly SiteObservation[]): ReadonlyMap<string, SiteSummary> {
  const byId = new Map<string, SiteSummary>();
  for (const site of sites) {
    const status = workStatusOf(site);
    const active = site.state === 'active';
    const known = byId.get(site.id);
    if (known === undefined) {
      byId.set(site.id, {
        kind: site.kind,
        planet: site.planet,
        status,
        active,
        ambiguous: false,
      });
    } else if (known.kind !== site.kind || known.planet !== site.planet) {
      known.ambiguous = true;
    } else {
      known.status = furtherWork(known.status, status);
      known.active ||= active;
    }
  }
  return byId;
}

function bestWork(sites: ReadonlyMap<string, SiteSummary>): Record<SiteKind, WorkStatus> {
  const best: Record<SiteKind, WorkStatus> = {
    scope: 'absent',
    mine: 'absent',
    farm: 'absent',
    other: 'absent',
  };
  for (const site of sites.values()) {
    if (!site.ambiguous) best[site.kind] = furtherWork(best[site.kind], site.status);
  }
  return best;
}

/** True once the server has confirmed a real change of workers on an active site. */
function hasConfirmedCrew(
  assignments: readonly AssignmentObservation[],
  sites: ReadonlyMap<string, SiteSummary>,
): boolean {
  return assignments.some(({ site: id, before, confirmed }) => {
    if (!isHeadcount(before) || !isHeadcount(confirmed) || before === confirmed) return false;
    const site = sites.get(id);
    return site !== undefined && site.active && !site.ambiguous;
  });
}

function bestProbe(probes: readonly ProbeObservation[]): ProbeStatus {
  let best: ProbeStatus = 'absent';
  for (const probe of probes) best = furtherProbe(best, probeStatusOf(probe));
  return best;
}

/**
 * True when some probe is on the pad now. An id also reported in another state
 * may already have left, so it does not count.
 */
function hasLaunchableProbe(probes: readonly ProbeObservation[]): boolean {
  const readyThroughout = new Map<string, boolean>();
  for (const { id, state } of probes) {
    readyThroughout.set(id, (readyThroughout.get(id) ?? true) && state === 'ready');
  }
  for (const ready of readyThroughout.values()) {
    if (ready) return true;
  }
  return false;
}

function isDirectSighting({ source, visible }: ContactObservation): boolean {
  return visible && (source === 'local' || source === 'probe' || source === 'telescope');
}

/**
 * True when the player's own instruments show something that is not known to be
 * theirs. An unclassified contact counts: a signal claims detection, not
 * identity. Hidden and second-hand records are skipped before anything is read
 * from them, so they cannot influence the answer in either direction.
 */
function hasDirectSignal(contacts: readonly ContactObservation[]): boolean {
  const possiblyForeign = new Map<string, boolean>();
  for (const contact of contacts) {
    if (!isDirectSighting(contact)) continue;
    const soFar = possiblyForeign.get(contact.id) ?? true;
    possiblyForeign.set(contact.id, soFar && contact.isForeign !== false);
  }
  for (const foreign of possiblyForeign.values()) {
    if (foreign) return true;
  }
  return false;
}

/** Interprets the player's visible observations as flight-school evidence. */
export function deriveEvidence(input: Observations): Evidence {
  const { owner, pilot, probes } = input;
  const identified = isNamed(owner);
  const sites = summariseSites(input.sites);
  const work = bestWork(sites);

  const home = identified && isNamed(input.home) && pilot !== null && pilot.bound && pilot.living;
  const signal = hasDirectSignal(input.contacts);

  return {
    home,
    crew: identified && hasConfirmedCrew(input.assignments, sites),
    scope: work.scope,
    mine: work.mine,
    farm: work.farm,
    probe: bestProbe(probes),
    signal,
    // A survey needs somewhere to leave from, something to send and somewhere to go.
    readyToSurvey: home && signal && hasLaunchableProbe(probes),
  };
}
