/** @spec docs/BACKLOG.md#O5-35 | docs/BACKLOG.md#O5-37 | docs/DESIGN_GUIDE.md §6.0 | docs/DAT.md §14.154 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.158 | docs/MANUAL_PLAN.md §10.135 */
/** @spec docs/BACKLOG.md#O5-34 | docs/DAT.md §14.153 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.157 | docs/MANUAL_PLAN.md §10.134 */
/** @spec docs/BACKLOG.md#O5-28 | docs/DESIGN_SYSTEM_APP.md §14.149 | docs/DAT.md §14.143 | docs/MANUAL_PLAN.md §10.127 */
import { CircleCheck, Hammer, Hourglass, Pause, TriangleAlert, type LucideIcon } from 'lucide-react';
import { useId } from 'react';
import { builtMs, type ResourceId } from '@atg/shared';
import type { PlanetBuilding, WorkReading } from '../api';
import { remainingPair, useTimeBasis } from '../hooks/durations';
import { useGameClock } from '../hooks/useGameClock';
import { siteName } from '../i18n/genericMine';
import { crewWords } from '../i18n/construction';
import { formatPeople } from '../i18n/displayUnits';
import { accountLabels } from '../i18n/accountLabels';
import { levelMark } from '../i18n/catalogue';
import { ledgerLabels } from '../i18n/ledgerLabels';
import { resourceName, type Language } from '../i18n/terms';
import { tonnes } from '../unlock/unlockCopy';
import { paceOf } from '../unlock/worksForecast';
import { goodsList } from '../unlock/WorksPrice';
import { HelpMark } from '../codex/help';
import { ResourceIcon } from './InventoryVisuals';
import '../styles/works-account.css';

type Face = 'running' | 'short' | 'waiting' | 'prepaid' | 'held' | 'suspended';
const ICONS: Record<Face, LucideIcon> = {
  running: Hammer, short: TriangleAlert, waiting: Hourglass, prepaid: CircleCheck, held: Pause, suspended: Pause,
};
const faceOf = (w: WorkReading): Face =>
  w.state !== 'running' ? w.state : w.prepaid ? 'prepaid' : w.stop ? 'short' : 'running';

const percent = (share: number, lang: Language) =>
  Math.floor(share * 100 + 1e-9) + (lang === 'fr' ? '\u00a0%' : '%');

/** What a work has taken now, from the progress of the instant. */
function takenNow(w: WorkReading, good: ResourceId, share: number) {
  const price = w.price[good] ?? 0;
  return w.prepaid ? price : Math.max(w.taken[good] ?? 0, Math.floor(price * share * 100 + 1e-6) / 100);
}

/** The goods of a work under way: taken, still to take, waited for, its end. */
export function WorksAccount({ works: w, lang }: { works: WorkReading; lang: Language }) {
  const now = useGameClock(), basis = useTimeBasis(), words = accountLabels[lang];
  const face = faceOf(w), Icon = ICONS[face], share = builtMs(w, now) / w.totalMs;
  const dayMs = basis ? 86_400_000 / basis : 86_400_000;
  const time = (at: string) => remainingPair(Math.max(0, Date.parse(at) - now), basis, lang);
  const crew = crewWords[lang], posted = w.workers ?? 0;
  const wanted = w.requestedWorkers ?? 0;
  const loss = wanted > posted ? crew.fewer(formatPeople(lang, posted), formatPeople(lang, wanted)) : '';
  const state = {
    suspended: crew.suspended, running: words.running, prepaid: words.prepaid, held: words.held,
    waiting: words.waiting(goodsList(w.waitingFor, lang)),
    short: w.stop ? words.runsShort(goodsList(w.stop.goods, lang), time(w.stop.at)) : '',
  }[face];
  return (
    <section className="works-account" aria-label={words.plate} data-state={face} data-testid="works-account">
      <div className="ls-help-row"><h4>{words.plate}</h4><HelpMark topic="works" /></div>
      <p className="works-account__state">
        <Icon size={15} aria-hidden />
        <span>
          <strong>{state}</strong>
          {face === 'suspended' && <small>{crew.paused} {w.kind === 'level' && crew.level}</small>}
          {loss ? (
            <small className="crew-dial__limit">{loss}</small>
          ) : posted > 0 && <small>{crew.posted(formatPeople(lang, posted))}</small>}
          {face === 'waiting' && posted > 0 && <small>{crew.waiting}</small>}
          {face === 'waiting' && <small>{w.endsAt ? `${words.waitingHint} ${words.end(time(w.endsAt))}` : `${words.waitingHint} ${words.noEnd}`}</small>}
          {face === 'short' && <small>{w.endsAt ? words.end(time(w.endsAt)) : words.noEnd}</small>}
        </span>
      </p>
      {/* The state is said once when it changes. The clock is never read aloud. */}
      <span className="site-stage__spoken" aria-live="polite" aria-atomic="true">
        {face === 'short' ? words.shortSoon(goodsList(w.stop!.goods, lang)) : state}{loss && ' · ' + loss}
      </span>
      <ul>
        {(Object.keys(w.price) as ResourceId[]).map((good) => {
          const price = w.price[good]!, taken = takenNow(w, good, share);
          const { unit, amount } = paceOf(w.perDay[good] ?? 0, w.totalMs, dayMs);
          return (
            <li key={good} data-short={w.waitingFor.includes(good) || undefined}>
              <ResourceIcon resource={good} size={22} decorative />
              <span>{resourceName(lang, good)}</span>
              <strong>{words.taken(tonnes(taken, lang), tonnes(price, lang))}</strong>
              {!w.prepaid && (
                <small>
                  {words.left(tonnes(Math.max(0, Math.round((price - taken) * 100) / 100), lang))}
                  {face !== 'suspended' && face !== 'held' && <> · {words.pace[unit](tonnes(Math.round(amount * 100) / 100, lang))}</>}
                </small>
              )}
              <progress max={price} value={taken} aria-hidden />
            </li>
          );
        })}
      </ul>
    </section>
  );
}

/** A work that has no countdown: it waits, or its world stands still. */
export function StillWorks({ works: w, label, lang }: { works: WorkReading; label: string; lang: Language }) {
  const words = accountLabels[lang], face = faceOf(w), Icon = ICONS[face];
  return (
    <span className="works-still" data-state={face}>
      <Icon size={15} aria-hidden />
      <span>
        <span className="works-still__label">{label}</span>
        <strong>{face === 'suspended' ? crewWords[lang].suspended
          : face === 'waiting' ? words.waiting(goodsList(w.waitingFor, lang)) : words.held}</strong>
        <small>{words.built(percent(w.doneMs / w.totalMs, lang))}</small>
      </span>
    </span>
  );
}

/** « telescope L2 · plot 7 »: the level that the works bring. */
export const worksName = (site: PlanetBuilding, lang: Language) =>
  `${siteName(lang, site)} ${levelMark(lang, site.upgradeTo ?? site.level)}${site.tileIndex !== null ? ` · ${ledgerLabels[lang].plot(site.tileIndex + 1)}` : ''}`;

const openWorks = (buildings: readonly PlanetBuilding[]) =>
  buildings.flatMap((site) => (site.works && !site.works.prepaid ? [{ site, works: site.works }] : []));
export const awaitedGoods = (buildings: readonly PlanetBuilding[]) =>
  new Set(openWorks(buildings).flatMap(({ works }) => Object.keys(works.price) as ResourceId[]));

/** In the resource ledger: what each work still has to take of one good. */
export function WorksTakes({ good, buildings, lang }: { good: ResourceId; buildings: readonly PlanetBuilding[]; lang: Language }) {
  const now = useGameClock(), basis = useTimeBasis(), heading = useId(), words = accountLabels[lang];
  const open = openWorks(buildings).filter(({ works }) => (works.price[good] ?? 0) > 0);
  if (!open.length) return null;
  return (
    <section className="ledger-side ledger-side--daily" aria-labelledby={heading} data-testid="works-takes">
      <h5 id={heading}>{words.takes}</h5>
      <ul>
        {open.map(({ site, works: w }) => {
          const price = w.price[good]!, taken = takenNow(w, good, builtMs(w, now) / w.totalMs), face = faceOf(w), Icon = ICONS[face];
          return (
            <li key={site.id} data-source="works" data-state={face}>
              <Icon size={15} aria-hidden />
              <span>
                <span className="ledger-source">{worksName(site, lang)}</span>
                <small>{words.taken(tonnes(taken, lang), tonnes(price, lang))}</small>
                <small>{face === 'suspended' ? crewWords[lang].suspended
                  : face === 'waiting' ? words.waiting(goodsList(w.waitingFor, lang)) : face === 'held' ? words.held
                  : w.endsAt ? words.end(remainingPair(Math.max(0, Date.parse(w.endsAt) - now), basis, lang)) : words.noEnd}</small>
              </span>
              <strong>{tonnes(Math.max(0, Math.round((price - taken) * 100) / 100), lang)}</strong>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
