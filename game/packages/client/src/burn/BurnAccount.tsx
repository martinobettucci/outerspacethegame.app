/** @spec docs/BACKLOG.md#O5-45 | docs/DESIGN_GUIDE.md §6.5 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.194 | docs/MANUAL_PLAN.md §10.172 */
/** A burning under way, wherever a work shows: what burns, how much is left,
 * when it ends and the one key that stops it. */
import { Ban, Flame, Hourglass, TriangleAlert, type LucideIcon } from 'lucide-react';
import { builtMs, type ResourceId } from '@atg/shared';
import type { PlanetDetail, WorkReading } from '../api';
import { ResourceIcon } from '../components/InventoryVisuals';
import { workPercent } from '../components/WorksAccount';
import { takenNow } from '../scenes/three/works/progress';
import { remainingPair, useTimeBasis } from '../hooks/durations';
import { useGameClock } from '../hooks/useGameClock';
import { accountLabels, workMass } from '../i18n/accountLabels';
import { burnLabels } from '../i18n/burnLabels';
import { useLanguage } from '../i18n/session';
import { resourceName } from '../i18n/terms';
import { goodsList } from '../unlock/WorksPrice';
import { HappensBlock, SpendReview } from '../unlock/SpendReview';
import './burn.css';

type World = Pick<PlanetDetail, 'buildings'>;

/** Why it does or does not burn, and when it ends. */
function useBurnState(work: WorkReading, world: World | undefined) {
  const lang = useLanguage(), words = burnLabels[lang], now = useGameClock(), scale = useTimeBasis();
  const time = (at: string) => remainingPair(Math.max(0, Date.parse(at) - now), scale, lang);
  const host = world?.buildings.find((b) => b.id === work.subject?.hostId);
  const face: 'running' | 'short' | 'waiting' = work.state !== 'running' ? 'waiting' : work.stop ? 'short' : 'running';
  const Icon: LucideIcon = face === 'running' ? Flame : face === 'short' ? TriangleAlert : Hourglass;
  const state = work.state === 'running' ? words.burning
    : work.state !== 'waiting' ? words.held
    : work.waitingFor.length ? words.waitsFor(goodsList(work.waitingFor, lang))
    : host && host.status !== 'active' ? words.waitsSmelter : words.waitsCrew;
  const end = work.stop ? accountLabels[lang].runsShort(goodsList(work.stop.goods, lang), time(work.stop.at))
    : work.endsAt ? words.ends(time(work.endsAt)) : '';
  return { lang, words, face, Icon, state, end, now };
}

export function BurnAccount({ work, world, name, onStop, busy }: {
  work: WorkReading; world?: World; name: string; onStop: () => void; busy?: boolean;
}) {
  const { lang, words, face, Icon, state, end, now } = useBurnState(work, world);
  const doneMs = builtMs(work, now), good = work.subject?.name as ResourceId;
  return (
    <section className="order-account burn-account" aria-label={name} data-order="burn" data-state={face}>
      <p className="burn-account__state">
        <Icon size={15} aria-hidden />
        <span>
          <strong>{state}</strong>
          {face !== 'waiting' && !!work.perDay[good] && <small>{words.aDay(workMass(work.perDay[good]!, lang))}</small>}
          {end && <small>{end}</small>}
        </span>
      </p>
      {/* The state is said once when it changes. The clock is never read aloud. */}
      <span className="site-stage__spoken" aria-live="polite" aria-atomic="true">{state}</span>
      <ul>
        {([good, ...(Object.keys(work.price) as ResourceId[]).filter((r) => r !== good)]).map((r) => {
          const ordered = work.price[r] ?? 0, burned = takenNow(work, r, doneMs);
          return (
            <li key={r} data-good={r} data-short={work.waitingFor.includes(r) || undefined}>
              <ResourceIcon resource={r} size={22} decorative />
              <span>{resourceName(lang, r)}</span>
              <strong>{words.left(workMass(Math.max(0, ordered - burned), lang), workMass(ordered, lang))}</strong>
              {ordered > 0 && <progress max={ordered} value={burned} aria-hidden />}
            </li>
          );
        })}
      </ul>
      <button type="button" className="ls-button ls-button--danger" disabled={busy} onClick={onStop}>
        <Ban size={15} aria-hidden />{words.stop}
      </button>
    </section>
  );
}

/** The same order as one line of the works of the world. */
export function BurnRow({ work, world, name, onOpen, onStop, busy, review }: {
  work: WorkReading; world?: World; name: string; review: string; onOpen: () => void; onStop: () => void; busy?: boolean;
}) {
  const { lang, words, face, Icon, state, now } = useBurnState(work, world);
  const share = words.share(workPercent(builtMs(work, now) / work.totalMs, lang));
  return (
    <div className="work-row">
      <button type="button" data-work-site={work.id} data-order="burn" aria-haspopup="dialog"
        aria-label={`${review} · ${name}`} onClick={onOpen}>
        <span className="works-still" data-state={face}>
          <Icon size={15} aria-hidden />
          <span>
            <span className="works-still__label">{name}</span>
            <strong>{face === 'waiting' ? state : share}</strong>
            {face === 'waiting' && <small>{share}</small>}
          </span>
        </span>
      </button>
      <div className="crew-keys">
        <button type="button" className="ls-button ls-button--danger" title={`${words.stop} · ${name}`}
          aria-label={`${words.stop} · ${name}`} disabled={busy} onClick={onStop}>
          <Ban size={15} aria-hidden />
        </button>
      </div>
    </div>
  );
}

export function BurnStop({ work, where, pay, close }: {
  work: WorkReading; where: string; pay: () => Promise<void>; close: () => void;
}) {
  const lang = useLanguage(), words = burnLabels[lang];
  return <SpendReview where={where} title={words.stopTitle(resourceName(lang, work.subject?.name as ResourceId))}
    action={words.stop} cancelLabel={words.keep} icon={<Ban size={22} aria-hidden />} pay={pay} close={close}
    before={<HappensBlock lines={[words.stopped]} />} />;
}
