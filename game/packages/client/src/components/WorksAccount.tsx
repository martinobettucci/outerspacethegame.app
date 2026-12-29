/** @spec docs/BACKLOG.md#O1-115 | docs/DESIGN_SYSTEM_APP.md §14.204 | docs/MANUAL_PLAN.md §10.182 */
/** @spec docs/BACKLOG.md#O1-114 | docs/DESIGN_SYSTEM_APP.md §14.202 | docs/MANUAL_PLAN.md §10.180 */
/** @spec docs/BACKLOG.md#O1-110 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.196 | docs/MANUAL_PLAN.md §10.174 */
/** @spec docs/BACKLOG.md#O5-42 | docs/DESIGN_GUIDE.md §6.0 | docs/DAT.md §14.190 | docs/DESIGN_SYSTEM_APP.md §14.158 | docs/MANUAL_PLAN.md §10.135 */
/** @spec docs/BACKLOG.md#O6-90 | docs/DAT.md §14.171 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.172 | docs/MANUAL_PLAN.md §10.150 */
/** @spec docs/BACKLOG.md#O5-29 | docs/DESIGN_GUIDE.md §6.0 | docs/DAT.md §14.164 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.166 | docs/MANUAL_PLAN.md §10.144 */
/** @spec docs/BACKLOG.md#O5-35 | docs/BACKLOG.md#O5-37 | docs/DESIGN_GUIDE.md §6.0 | docs/DAT.md §14.154 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.158 | docs/MANUAL_PLAN.md §10.135 */
/** @spec docs/BACKLOG.md#O5-34 | docs/DAT.md §14.153 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.157 | docs/MANUAL_PLAN.md §10.134 */
/** @spec docs/BACKLOG.md#O5-28 | docs/DESIGN_SYSTEM_APP.md §14.149 | docs/DAT.md §14.143 | docs/MANUAL_PLAN.md §10.127 */
import { orderWords } from '../i18n/orderWorks';
import { workTitle } from '../i18n/workTitle';
import { CircleCheck, Hammer, Hourglass, Pause, TriangleAlert, type LucideIcon } from 'lucide-react';
import { useId } from 'react';
import { builtMs, newWork, usedGrams, type ResourceId } from '@atg/shared';
import type { PlanetBuilding, WorkReading } from '../api';
import { remainingPair, useTimeBasis } from '../hooks/durations';
import { useGameClock } from '../hooks/useGameClock';
import { siteName } from '../i18n/genericMine';
import { crewWords } from '../i18n/construction';
import { percentText } from '../i18n/tradeLabels';
import { formatPeople } from '../i18n/displayUnits';
import { accountLabels, workMass } from '../i18n/accountLabels';
import { levelMark } from '../i18n/catalogue';
import { ledgerLabels } from '../i18n/ledgerLabels';
import { resourceName, type Language } from '../i18n/terms';
import { paceOf } from '../unlock/worksForecast';
import { goodsList } from '../unlock/WorksPrice';
import { InnerHelpMark } from '../codex/help';
import { ResourceIcon } from './InventoryVisuals';
import '../styles/works-account.css';

type Face = 'running' | 'short' | 'waiting' | 'prepaid' | 'held' | 'suspended';
const ICONS: Record<Face, LucideIcon> = {
  running: Hammer, short: TriangleAlert, waiting: Hourglass, prepaid: CircleCheck, held: Pause, suspended: Pause,
};
const faceOf = (w: WorkReading): Face =>
  w.state !== 'running' ? w.state : w.prepaid ? 'prepaid' : w.stop ? 'short' : 'running';

export const workPercent = (share: number, lang: Language) =>
  percentText(lang, Math.floor(share * 100 + 1e-9));

/** What a work has taken now, from the progress of the instant. */
export function takenNow(w: WorkReading, good: ResourceId, doneMs: number) {
  const price = w.price[good] ?? 0;
  if (w.prepaid) return price;
  if (w.steel) {
    const clock = { ...newWork({}, w.totalMs), ...w.steel };
    return (usedGrams(clock, Math.floor(doneMs))[good] ?? 0) / 1e6;
  }
  const prior = w.subject?.prior?.[good] ?? 0;
  // Order clocks have whole milliseconds. Use the same integer products
  // as the store even for the full cost of an orbital structure. A building
  // with a changed crew can have an equivalent fractional clock.
  const grams = w.subject && Number.isSafeInteger(w.totalMs) && Number.isFinite(doneMs)
    ? usedGrams(newWork({ [good]: price - prior }, w.totalMs), Math.floor(doneMs))[good] ?? 0
    : Math.floor((price - prior) * (doneMs / w.totalMs) * 1e6 + 1e-6);
  const now = (Math.round(prior * 1e6) + grams) / 1e6;
  return Math.min(price, Math.max(w.taken[good] ?? 0, now));
}

/** On the panel of a waiting work: the amount that starts it, and when. A good
 * that an older work claims while the store holds enough keeps its name alone. */
function toStartLabel(w: WorkReading, lang: Language, time: (at: string) => string) {
  const figured = w.waitingFor.filter(good => w.toStart?.[good]);
  if (!figured.length) return waitLabel(w, lang);
  const words = accountLabels[lang];
  const amounts = figured.map(good => words.tonsOf(workMass(w.toStart![good]!, lang, 'price'), resourceName(lang, good)));
  const line = words.toStart(w.doneMs > 0, new Intl.ListFormat(lang).format(amounts), w.startsAt ? time(w.startsAt) : '');
  const others = w.waitingFor.filter(good => !w.toStart![good]);
  return others.length ? `${line}. ${words.waiting(goodsList(others, lang))}` : line;
}

function waitLabel(w: WorkReading, lang: Language) {
  const words = orderWords[lang];
  if (w.kind === 'port') return words.waitSteel;
  if (w.subject?.shared && w.doneMs >= w.totalMs) return words.sharePaid;
  return w.subject?.parts?.waiting ? words.waitPart : w.subject?.missingLine ? words.missingLine
    : !w.waitingFor.length ? words.queue : accountLabels[lang].waiting(goodsList(w.waitingFor, lang));
}

/** The goods of a work under way: taken, still to take, waited for, its end. */
export function WorksAccount({ works: w, lang, crewBeside }: {
  works: WorkReading; lang: Language;
  /** The slider under this account already gives the crew. */
  crewBeside?: boolean;
}) {
  const now = useGameClock(), basis = useTimeBasis(), words = accountLabels[lang];
  const face = faceOf(w), Icon = ICONS[face], doneMs = builtMs(w, now);
  const dayMs = basis ? 86_400_000 / basis : 86_400_000;
  const time = (at: string) => remainingPair(Math.max(0, Date.parse(at) - now), basis, lang);
  const crew = crewWords[lang], posted = w.workers ?? 0;
  const wanted = w.requestedWorkers ?? 0;
  // A suspended work holds nobody: its crew is not missing.
  const loss = face !== 'suspended' && wanted > posted ? crew.fewer(formatPeople(lang, posted), formatPeople(lang, wanted)) : '';
  const state = {
    suspended: crew.suspended, running: words.running, prepaid: words.prepaid, held: words.held,
    waiting: toStartLabel(w, lang, time),
    short: w.stop ? words.runsShort(goodsList(w.stop.goods, lang), time(w.stop.at)) : '',
  }[face];
  const spoken = face === 'waiting' ? toStartLabel(w, lang, () => '') : state;
  return (
    <section className="works-account" aria-label={words.plate} data-state={face} data-testid="works-account">
      <div className="ls-help-row"><h4>{words.plate}</h4><InnerHelpMark topic="works" /></div>
      <p className="works-account__state">
        <Icon size={15} aria-hidden />
        <span>
          <strong>{state}</strong>
          {face === 'suspended' && <small>{crew.paused(wanted ? formatPeople(lang, wanted) : '')} {w.kind === 'level' && crew.level}</small>}
          {loss ? (
            <small className="crew-dial__limit">{loss}</small>
          ) : posted > 0 && !crewBeside && <small>{crew.posted(formatPeople(lang, posted))}</small>}
          {face === 'waiting' && posted > 0 && <small>{crew.waiting}</small>}
          {face === 'waiting' && !w.waitingFor.length && !w.subject?.parts?.waiting && !w.subject?.missingLine && w.doneMs < w.totalMs &&
            <small>{orderWords[lang].queueHint} {w.endsAt && words.end(time(w.endsAt))}</small>}
          {face === 'waiting' && w.waitingFor.length > 0 && <small>{!w.startsAt && words.waitingHint} {w.endsAt ? words.end(time(w.endsAt)) : words.noEnd}</small>}
          {face === 'short' && <small>{w.endsAt ? words.end(time(w.endsAt)) : words.noEnd}</small>}
        </span>
      </p>
      {/* The state is said once when it changes. The clock is never read aloud. */}
      <span className="site-stage__spoken" aria-live="polite" aria-atomic="true">
        {face === 'short' ? words.shortSoon(goodsList(w.stop!.goods, lang)) : spoken}{loss && ' · ' + loss}
      </span>
      {w.subject?.parts && <small>{orderWords[lang].module(w.subject.parts.fitted, w.subject.parts.total)}</small>}
      {w.subject?.store === 'tank' && <small>{orderWords[lang].tank}</small>}
      {w.kind === 'port' && <small>{orderWords[lang].steel}</small>}
      {w.subject?.shared && <small>{orderWords[lang].gate}</small>}
      {!Object.keys(w.price).length && <small>{orderWords[lang].noCost}</small>}
      <ul>
        {(Object.keys(w.price) as ResourceId[]).map((good) => {
          const price = w.price[good]!, taken = takenNow(w, good, doneMs);
          const { unit, amount } = paceOf(w.perDay[good] ?? 0, w.totalMs, dayMs);
          return (
            <li key={good} data-short={w.waitingFor.includes(good) || undefined}>
              <ResourceIcon resource={good} size={22} decorative />
              <span>{resourceName(lang, good)}</span>
              <strong>{words.taken(workMass(taken, lang), workMass(price, lang))}</strong>
              {!w.prepaid && (
                <small>
                  {words.left(workMass(Math.max(0, Math.round((price - taken) * 1e6) / 1e6), lang))}
                  {amount > 0 && face !== 'suspended' && face !== 'held' && <> · {words.pace[unit](workMass(amount, lang))}</>}
                </small>
              )}
              {price > 0 && <progress max={price} value={taken} aria-hidden />}
            </li>
          );
        })}
      </ul>
    </section>
  );
}

/** A work that has no countdown: it waits, or its world stands still. */
export function StillWorks({ works: w, label, lang, bare }: {
  works: WorkReading; label: string; lang: Language;
  /** The account under this head already says the state. */
  bare?: boolean;
}) {
  const words = accountLabels[lang], face = faceOf(w), Icon = ICONS[face];
  return (
    <span className="works-still" data-state={face}>
      <Icon size={15} aria-hidden />
      <span>
        <span className="works-still__label">{label}</span>
        {!bare && <strong>{face === 'suspended' ? crewWords[lang].suspended
          : face === 'waiting' ? waitLabel(w, lang) : words.held}</strong>}
        <small>{words.built(workPercent(w.doneMs / w.totalMs, lang))}</small>
      </span>
    </span>
  );
}

/** « telescope L2 · plot 7 »: the level that the works bring. */
export const worksName = (site: PlanetBuilding, lang: Language) =>
  `${siteName(lang, site)} ${levelMark(lang, site.upgradeTo ?? site.level)}${site.tileIndex !== null ? ` · ${ledgerLabels[lang].plot(site.tileIndex + 1)}` : ''}`;

const openWorks = (buildings: readonly PlanetBuilding[], orders: readonly WorkReading[] = []) => [
  ...buildings.flatMap(site => (site.works && !site.works.prepaid ? [{ site, works: site.works }] : [])),
  ...orders.filter(w => !w.prepaid).map(works => ({ site: undefined, works })),
];
export const awaitedGoods = (buildings: readonly PlanetBuilding[], orders?: readonly WorkReading[]) =>
  new Set(openWorks(buildings, orders).flatMap(({ works }) => Object.keys(works.price) as ResourceId[]));

/** In the resource ledger: what each work still has to take of one good. */
export function WorksTakes({ good, buildings, orders, lang }: {
  good: ResourceId; buildings: readonly PlanetBuilding[]; orders?: readonly WorkReading[]; lang: Language;
}) {
  const now = useGameClock(), basis = useTimeBasis(), heading = useId(), words = accountLabels[lang];
  const open = openWorks(buildings, orders).filter(({ works }) => (works.price[good] ?? 0) > 0);
  if (!open.length) return null;
  return (
    <section className="ledger-side ledger-side--daily" aria-labelledby={heading} data-testid="works-takes">
      <h5 id={heading}>{words.takes}</h5>
      <ul>
        {open.map(({ site, works: w }) => {
          const price = w.price[good]!, taken = takenNow(w, good, builtMs(w, now)), face = faceOf(w), Icon = ICONS[face];
          return (
            <li key={w.id} data-source="works" data-state={face}>
              <Icon size={15} aria-hidden />
              <span>
                <span className="ledger-source">{site ? worksName(site, lang) : workTitle(w, lang)}</span>
                <small>{words.taken(workMass(taken, lang), workMass(price, lang))}</small>
                <small>{face === 'suspended' ? crewWords[lang].suspended
                  : face === 'waiting' ? waitLabel(w, lang) : face === 'held' ? words.held
                  : w.endsAt ? words.end(remainingPair(Math.max(0, Date.parse(w.endsAt) - now), basis, lang)) : words.noEnd}</small>
              </span>
              <strong>{workMass(Math.max(0, Math.round((price - taken) * 1e6) / 1e6), lang)}</strong>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
