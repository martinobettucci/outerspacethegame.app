/** @spec docs/BACKLOG.md#O6-17 | docs/OBSERVATORY.md §1–4 | docs/SCHEMA.md §079 | docs/BALANCE_LOG.md M1–M12 | docs/DESIGN_GUIDE.md §19 | docs/DAT.md §14.15 */
import {
  alliedStorageShare,
  assemblyIntervals,
  escrowShare,
  type EscrowInterval,
} from './intervalMeasures.js';
import { chronology, type Timeline } from './timeline.js';

export function durations(t: Timeline) {
  const w = { start: t.start, end: t.end };
  const shift = chronology(t, 'storage');
  const store = alliedStorageShare(
    shift.spans.map((s) => ({ ...s, allied: s.state.allied === true })),
    w,
  );
  const M10 = {
    stored: store.stored,
    allied: store.allied,
    share: store.share,
    hulls: store.subjects.length,
    open: shift.open,
    missing: shift.missing,
    late: shift.late,
  };

  const terms = chronology(t, 'empire');
  const worlds = terms.spans.map((s) => ({ ...s, empire: s.state.empire ?? null }));
  const refineries = worlds.flatMap((s) =>
    (s.state.sites ?? []).map((id, i) => ({
      id: s.id + '/' + i,
      subject: id,
      start: s.start,
      end: s.end,
      empire: s.empire,
    })),
  );
  const work = chronology(t, 'assembly');
  // Keep prior deliveries as context only for projects crossing this window.
  const active = new Set(
    work.spans
      .filter((s) => s.start < w.end && (s.end === null || s.end >= w.start))
      .map((s) => s.subject),
  );
  const history = work.spans.filter((s) => active.has(s.subject));
  const initial = new Set(history.filter((s) => s.state.initial).map((s) => s.subject));
  const projects = Array.from(active).map((id) => {
    const launchedAt = work.spans.find((s) => s.subject === id && s.close?.deployed)?.end ?? null;
    return { id, launchedAt };
  });
  const contributions = history.map((s) => ({
    id: s.id,
    project: s.subject,
    empire: s.state.empire ?? null,
    at: initial.has(s.subject) ? s.start : null,
    paid: true,
  }));
  const study = assemblyIntervals({ worlds, refineries, projects, contributions }, w);
  const M3 = {
    deliveries: history.filter((s) => s.start >= w.start && s.start < w.end).length,
    projects: projects.length,
    measured: study.projectQuality.measured,
    rows: study.rows.map(
      ({ assemblyDays, refinery, active, meanActiveRefineries, worldsAtLaunch, cohort }) => ({
        assemblyDays,
        refinery,
        active,
        meanActiveRefineries,
        worldsAtLaunch,
        cohort,
      }),
    ),
    outside: study.outsideCohorts,
    unknown: study.unknownCohorts,
    pooled: study.pooled,
    cohorts: study.cohorts,
    notLaunched: study.projectQuality.notLaunched,
    missing: study.projectQuality.missingOrigin,
    late: work.late + terms.late,
  };
  const lots = chronology(t, 'escrow');
  const eligible = lots.spans.flatMap((s) =>
    (s.state.display ?? []).map((id, i) => ({
      id: s.id + '/' + i,
      subject: id,
      start: s.start,
      end: s.end,
    })),
  );
  const articles = lots.spans.filter((s) => s.state.kind === 'item' && s.state.asset);
  // Reinstatement is recorded before the plunder draw in one transaction,
  // not at a fictitious earlier millisecond. Ordinary closes are independent.
  const escrow: EscrowInterval[] = articles.map((s) => ({
    id: s.id,
    subject: s.state.asset!,
    start: s.start,
    end: s.end,
    returnedAt: s.close?.beforePlunder ? s.end : null,
    plunderedAt: null,
  }));
  const risk = escrowShare({ eligible, escrow }, w);
  const during = articles.filter((s) => s.end !== null && s.end >= w.start && s.end < w.end);
  const M5 = {
    publicItemTime: risk.eligible,
    escrow: risk.escrow,
    share: risk.share,
    items: risk.subjects.length,
    unobservedMs: risk.escrowOutsideEligibleMs,
    open: articles.filter((s) => s.end === null || s.end >= w.end).length,
    closed: during.length,
    sold: during.filter((s) => s.close?.outcome === 'sold').length,
    returnedBeforePlunder: risk.outcomes.returnedBeforePlunder,
    missing: lots.missing,
    late: lots.late,
  };
  return { M3, M5, M10 };
}
