/** @spec docs/BACKLOG.md#O2-57 | docs/GAME_BOOK.md §10 | docs/DESIGN_GUIDE.md §§3.2-v2, 4.4 | docs/DAT.md §14.205 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.218 | docs/MANUAL_PLAN.md §10.196 */
/** @spec docs/BACKLOG.md#O1-116 | docs/BACKLOG.md#O1-110 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.196 | docs/MANUAL_PLAN.md §10.174 */
/** @spec docs/BACKLOG.md#O5-46 | docs/DESIGN_GUIDE.md §6.0 | docs/DAT.md §14.194 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.198 | docs/MANUAL_PLAN.md §10.176 */
/** @spec docs/BACKLOG.md#O5-40 | docs/DESIGN_GUIDE.md §6.4 | docs/DAT.md §14.183 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.183 | docs/MANUAL_PLAN.md §10.160 */
/** @spec docs/BACKLOG.md#O5-29 | docs/DESIGN_GUIDE.md §6.0 | docs/DAT.md §14.164 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.166 | docs/MANUAL_PLAN.md §10.144 */
/** @spec docs/BACKLOG.md#O5-35 | docs/BACKLOG.md#O5-37 | docs/DESIGN_GUIDE.md §6.0 | docs/DAT.md §14.154 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.158 | docs/MANUAL_PLAN.md §10.135 */
import { useEffect, useState, type ReactElement } from 'react';
import { Ban, Pause, Play } from 'lucide-react';
import {
  constructionPace, governancePrivileges, hasLivingResidents, PREFABRICATION, SCHOOL, SPECIALITY_MAX_ROLL, WORK_CREWS, WORK_MIN_DURATION,
  type ConstructionTerms, type ResourceId, type WorkLevel,
} from '@atg/shared';
import type { PlanetDetail, WorkReading } from '../api';
import { durationPair, remainingPair } from '../hooks/durations';
import { useGameClock } from '../hooks/useGameClock';
import { accountLabels } from '../i18n/accountLabels';
import { titleTerm } from '../i18n/catalogue';
import { crewWords, savingText, studySaving } from '../i18n/construction';
import { formatPeople } from '../i18n/displayUnits';
import { resourceName, type Language } from '../i18n/terms';
import { censusOf } from './colonyCensus';
import { CrewSlider } from './CrewSlider';
import { forecastCrew, visibleStudies } from '../unlock/worksForecast';
import { goodsList, takeAtPace } from '../unlock/WorksPrice';
import '../styles/construction-pace.css';

type Pace = ReturnType<typeof constructionPace>;
type World = Pick<PlanetDetail, 'tech' | 'worksStore' | 'peoples' | 'governance'>;
export type SiteCommand = (id: string, order: number | 'suspend' | 'resume') => Promise<void>;
export function crewLimit(world: World, level: WorkLevel, present = 0) {
  return Math.min(WORK_CREWS[level - 1]!, (world.worksStore.freeWorkers ?? 0) + present);
}

/** A smaller pool trims an unconfirmed order. A new actual crew cancels
 * the draft altogether. A larger pool must never raise the slider again. */
export function useCrewDraft(present: number, limit: number) {
  const [draft, setDraft] = useState({ present, amount: present });
  const workers = Math.min(draft.present === present ? draft.amount : present, limit);
  useEffect(() => {
    if (draft.present !== present || draft.amount !== workers) setDraft({ present, amount: workers });
  }, [draft, present, workers]);
  return [workers, (amount: number) => setDraft({ present, amount })] as const;
}

/** The slider of every other crew (§14.191). It edits a draft. Only the order button commits it. */
export function CrewDial({ world, level, pace, workers, present = 0, onChange, scale, lang, remaining }: {
  world: World; level: WorkLevel; pace: Pace; workers: number; present?: number;
  onChange: (workers: number) => void; scale: number; lang: Language; remaining?: number;
}) {
  const copy = crewWords[lang];
  const full = WORK_CREWS[level - 1]!, limit = crewLimit(world, level, present);
  const time = (hours: number) => durationPair(Math.round(hours * 3_600_000), scale, lang);
  const result = remainingPair(remaining ?? pace.totalMs, scale, lang);
  return (
    <div className="crew-dial" data-testid="construction-pace">
      {/* Without a saving, the normal duration is the one written below. */}
      {pace.lines.length > 0 && <dl>
        <div><dt>{copy.normal}</dt><dd>{time(pace.normalHours)}</dd></div>
        {pace.lines.map(({ kind, saving }) => (
          <div key={kind} data-saving={kind}>
            <dt>{copy.lines[kind]}</dt>
            <dd>{saving < 0 ? '+' : '−'}{savingText(lang, Math.abs(saving))}</dd>
          </div>
        ))}
      </dl>}
      {pace.limited && <p className="crew-dial__limit">{copy.minimum(savingText(lang, WORK_MIN_DURATION))}</p>}
      {(remaining == null || workers !== present) && <div className="crew-dial__result">
        <span>{remaining == null ? copy.result : copy.remaining}</span>
        <strong aria-live={remaining == null ? 'polite' : 'off'} aria-atomic="true">{result}</strong>
      </div>}
      <CrewSlider value={workers} edit={amount => onChange(Math.min(limit, Math.max(0, Math.floor(amount))))}
        current={present} assigned={present} adults={(world.worksStore.freeWorkers ?? 0) + present}
        best={full} cap={full} title={copy.crew} testId="work-crew" />
      {!limit && <small>{copy.noHands}</small>}
    </div>
  );
}

/** Only mention an effect the player can already identify here. */
export function PaceHints({ world, building, level, workers, terms, lang }: {
  world: World; building?: string; level: WorkLevel; workers: number; terms?: ConstructionTerms; lang: Language;
}) {
  if (!terms) return null;
  const paceOf = (signed: ConstructionTerms, crew: number) => constructionPace(level, signed, crew, undefined, building);
  const pace = paceOf(terms, workers);
  if (pace.factor <= WORK_MIN_DURATION) return null;
  const tips: string[] = [], copy = crewWords[lang];
  const max = crewLimit(world, level);
  if (max > workers) {
    const gain = 1 - paceOf(terms, max).factor / pace.factor;
    tips.push(copy.add(formatPeople(lang, max - workers), savingText(lang, gain)));
  }
  if (max && !workers && terms.trade > 0) tips.push(copy.withTrade);
  else if (max && world.peoples?.trades && terms.trade < SCHOOL.maxPct / 100)
    tips.push(world.peoples.counts && !hasLivingResidents(censusOf(world)) ? copy.assign : copy.train);
  // The posts must be in place before signing. An existing reduction is
  // evidence that this effect has already been seen on the current world.
  const council = world.governance;
  const voices = world.tech.governingArchetypes ?? [];
  if (terms.industry < 1 && voices.includes('industrialist') && council?.governors.length < council?.max) {
    const industry = governancePrivileges([...voices, 'industrialist']).industrialDuration;
    const gain = 1 - paceOf({ ...terms, industry }, workers).factor / pace.factor;
    if (gain > 0) tips.push(copy.governor(savingText(lang, gain)));
  }
  if (terms.engineer > 0 && terms.engineer < SPECIALITY_MAX_ROLL) tips.push(copy.specialist);
  const next = PREFABRICATION[terms.rank];
  if (next && visibleStudies(world.tech).includes(next)) {
    tips.push(copy.study(titleTerm(lang, next), studySaving(lang, next)));
  }
  if (!tips.length) return null;
  return (
    <section className="unlock-block" data-wide data-testid="pace-hints">
      <h3>{copy.hints}</h3>
      <ul>{tips.map(tip => <li key={tip}>{tip}</li>)}</ul>
    </section>
  );
}

/** Preview against the owner's exact queue. A census can cut a draft down
 * but never puts a worker back without an explicit order. */
export function CrewEditor({ world, work, building, lang, scale, onOrder, busy }: {
  world: PlanetDetail; work: WorkReading; /** Its key sets the normal hours. */ building?: string; lang: Language; scale: number; onOrder: SiteCommand; busy?: boolean;
}) {
  const clock = useGameClock();
  const count = work.workers ?? 0;
  const [workers, setDraft] = useCrewDraft(count, work.level ? crewLimit(world, work.level, count) : 0);
  if (!work.level || !work.terms || work.state === 'held' || work.state === 'suspended') return null;
  const now = world.receivedAtMs == null ? clock : world.serverNowMs + Math.max(0, clock - world.receivedAtMs);
  const preview = forecastCrew(world.worksStore, work, workers, now, building);
  if (!preview) return null;
  const copy = crewWords[lang], words = accountLabels[lang];
  const time = (ms: number) => remainingPair(ms, scale, lang);
  return (
    <section className="crew-editor" data-testid="crew-editor">
      <CrewDial world={world} level={work.level} pace={preview.pace} workers={workers} present={count}
        onChange={setDraft} scale={scale} lang={lang} remaining={preview.remaining} />
      {/* The account above gives the present pace of each good, and what the present crew waits for. */}
      {workers !== count && Object.entries(preview.perDay).map(([key, amount]) => (
        <div className="crew-editor__rate" key={key}>
          <span>{resourceName(lang, key as ResourceId)}</span>
          <strong>{takeAtPace(amount!, preview.pace.totalMs, world.worksStore.dayMs, lang)}</strong>
        </div>
      ))}
      {workers !== count && preview.stop && <p className="crew-dial__limit">
        {preview.stop.atMs ? words.runsShort(goodsList(preview.stop.goods, lang), time(preview.stop.atMs))
          : words.waitsFor(goodsList(preview.stop.goods, lang))}.{' '}
        {preview.endMs === null ? words.noEnd : words.end(time(preview.endMs))}
      </p>}
      <button type="button" className="ls-button ls-button--block" data-preview={workers !== count} disabled={busy || workers === count} onClick={async () => {
        await onOrder(work.id, workers);
        setDraft(count);
      }}>{workers === 0 && count > 0 ? copy.recall : copy.apply}</button>
    </section>
  );
}

interface ActionKeys {
  lang: Language; name: string; onOrder?: SiteCommand; onAbandon: (id: string) => void; busy?: boolean;
}

/** Keep a single timer as the row for jobs without construction orders.
 * The list measures one child per job, including those with several keys. */
export function WorkRow({ children, work, ...keys }: ActionKeys & {
  children: ReactElement; work?: WorkReading | null;
}) {
  if (!work) return children;
  return <div className="work-row">{children}<WorkActions {...keys} work={work} compact /></div>;
}

/** The list and the plot use identical orders. Keep the same button on a
 * state change so the player's keyboard stays on the chosen work. */
export function WorkActions({ work, lang, name, onOrder, onAbandon, busy, compact }: ActionKeys & {
  work: WorkReading; compact?: boolean;
}) {
  const copy = crewWords[lang], suspended = work.state === 'suspended';
  const action = suspended ? copy.resume : copy.suspend;
  const Icon = suspended ? Play : Pause;
  const abandon = accountLabels[lang].abandon;
  const label = (text: string) => compact ? text + ' · ' + name : text;
  return (
    <div className={compact ? 'crew-keys' : 'ls-building-actions ls-building-actions--works'} data-testid="work-actions">
      {onOrder && work.state !== 'held' && (
        <button type="button" className="ls-button" aria-label={label(action)} title={label(action)}
          data-testid="work-toggle" aria-disabled={!!busy}
          onClick={() => { if (!busy) void onOrder(work.id, suspended ? 'resume' : 'suspend'); }}>
          <Icon size={16} aria-hidden />{!compact && action}
        </button>
      )}
      <button type="button" className="ls-button ls-button--danger" title={label(abandon)}
        aria-label={label(abandon)} disabled={busy} onClick={() => onAbandon(work.id)}>
        <Ban size={15} aria-hidden />{!compact && abandon}
      </button>
    </div>
  );
}
