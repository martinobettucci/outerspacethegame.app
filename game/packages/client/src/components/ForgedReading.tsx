/** @spec docs/BACKLOG.md#O5-39 | docs/GAME_BOOK.md §10 | docs/DESIGN_GUIDE.md §3.2-v2 n | docs/DAT.md §14.180 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.180 | docs/MANUAL_PLAN.md §10.157 */
import { forgedParts, forgedPace, GAME_DAY_SECONDS, percentSign, type AgeMovements, type Pyramid } from '@atg/shared';
import type { PlanetDetail } from '../api';
import { durationPair, useTimeBasis } from '../hooks/durations';
import { ageLabels } from '../i18n/ageLabels';
import { formatMetric, formatPeople, type L } from '../i18n/displayUnits';
import { peopleLabels } from '../i18n/peopleLabels';
import { ToneIcon } from './SurfaceNotes';
import './forgedReading.css';

export type ChassisCounts = Pick<Pyramid, 'actives' | 'seniors'>;
export const dailyFigure = (lang: L, n: number) =>
  n > 0 && n < 0.001 ? `<${formatPeople(lang, 0.001, 3)}` : formatPeople(lang, n, 3);

/** Whole counts are apportioned for posts. Read the actual census for wear. */
export function worldForged(planet: PlanetDetail) {
  return planet.ageForecast?.points[0]?.residents.forged ?? planet.peoples.counts.forged;
}

/** The stored active and senior bands also hold chassis. An age
 * breakdown for passengers or residents counts only the living. */
export function livingAges(all: Pyramid, forged?: ChassisCounts | null): Pyramid {
  return forged ? {
    children: all.children,
    actives: Math.max(0, all.actives - forged.actives),
    seniors: Math.max(0, all.seniors - forged.seniors),
  } : all;
}

export function ForgedSplit({ counts, lang, share, standby }: {
  counts: ChassisCounts; lang: L; share?: string; standby?: number;
}) {
  const { total, inService, wornOut } = forgedParts(counts);
  // Flex factors below one would leave part of a small population bar empty.
  const shareInService = total ? inService / total : 0;
  const words = peopleLabels[lang].chassis;
  return (
    <span className="forged-split" data-testid="forged-split">
      <span className="forged-total">{ageLabels[lang].total} <strong>{formatPeople(lang, total, 3)}</strong>
        {share && <small>{share}</small>}</span>
      <span className="forged-bar" aria-hidden="true">
        <span style={{ flexGrow: shareInService }} /><span style={{ flexGrow: total ? 1 - shareInService : 0 }} />
      </span>
      <span className="forged-parts">
        <span>{words.service} <strong>{formatPeople(lang, inService, 3)}</strong></span>
        <span>{words.worn} <strong>{formatPeople(lang, wornOut, 3)}</strong></span>
      </span>
      {standby != null && standby > 0 && <span className="forged-standby">
        {words.standby(dailyFigure(lang, Math.min(standby, inService)))}
      </span>}
    </span>
  );
}

export function ForgedPace({ lang, counts, day, withWear = true }: {
  lang: L; counts: ChassisCounts; day: AgeMovements['forged']; withWear?: boolean;
}) {
  const scale = useTimeBasis();
  const words = peopleLabels[lang].chassis;
  const { daysLeft, loss, caughtUp } = forgedPace(counts, day);
  const reading = daysLeft
    ? words.until(dailyFigure(lang, loss), durationPair(daysLeft * GAME_DAY_SECONDS * 1000, scale, lang))
    : caughtUp ? words.caught : counts.actives > 0 ? words.steady : '';
  return <span className="forged-pace" data-testid="forged-pace">
    {withWear && <span>{words.wear} <strong>{dailyFigure(lang, day.worn)}</strong></span>}
    {counts.actives === 0 && <span>{words.empty}</span>}
    {reading && <span>{reading}</span>}
  </span>;
}

/** One quiet notice in the current desk. No reannouncement on polling. */
export function ForgedNotice({ planet, lang, onWorkshop }: {
  planet: PlanetDetail; lang: L; onWorkshop?: () => void;
}) {
  const counts = worldForged(planet);
  if (!planet.ageForecast || !forgedPace(counts, planet.ageForecast.movements.forged).warn) return null;
  const share = formatMetric(lang, 100 * counts.seniors / (counts.actives + counts.seniors), '', 1) + percentSign(lang);
  const words = peopleLabels[lang].chassis;
  const site = planet.buildings.some(b => b.key === 'workshop');
  return <aside className="ls-survival-alert forged-notice" data-tone="warning" data-testid="forged-warning" role="note">
    <ToneIcon tone="warning" size={16} />
    <div className="ls-survival-alert__body">
      <strong>{words.warning(share)}</strong>
      {onWorkshop && <button type="button" className="hw-key" data-testid="go-workshop"
        onClick={onWorkshop}>{site ? words.open : words.plan}</button>}
    </div>
  </aside>;
}

export function BirthSplit({ lang, movements }: { lang: L; movements: AgeMovements }) {
  const { names, chassis } = peopleLabels[lang];
  return <div className="birth-split" data-testid="birth-split">
    <span>{chassis.births}</span>
    <span>{names.human} <strong>{dailyFigure(lang, movements.human.born)}</strong></span>
    <span>{names.vess} <strong>{dailyFigure(lang, movements.vess.born)}</strong></span>
    <span>{names.forged} <strong>{formatPeople(lang, 0)}</strong></span>
  </div>;
}
