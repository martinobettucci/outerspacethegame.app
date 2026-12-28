/** @spec docs/BACKLOG.md#O5-40 | docs/DESIGN_GUIDE.md §6.4 | docs/DAT.md §14.183 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.183 | docs/MANUAL_PLAN.md §10.160 */
/** @spec docs/BACKLOG.md#O6-90 | docs/DAT.md §14.171 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.172 | docs/MANUAL_PLAN.md §10.150 */
/** @spec docs/BACKLOG.md#O5-29 | docs/DESIGN_GUIDE.md §6.0 | docs/DAT.md §14.164 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.166 | docs/MANUAL_PLAN.md §10.144 */
/** @spec docs/BACKLOG.md#O5-35 | docs/BACKLOG.md#O5-37 | docs/DESIGN_GUIDE.md §6.0 | docs/DAT.md §14.154 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.158 | docs/MANUAL_PLAN.md §10.135 */
/** @spec docs/BACKLOG.md#O5-34 | docs/DAT.md §14.153 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.157 | docs/MANUAL_PLAN.md §10.134 */
/** @spec docs/BACKLOG.md#O5-28 | docs/DESIGN_SYSTEM_APP.md §14.149 */
/** @spec docs/BACKLOG.md#O1-88 | docs/BACKLOG.md#O2-46 | docs/DESIGN_SYSTEM_APP.md §14.142 */
import { useId, type ReactNode } from 'react';
import { CircleCheck, Clock, Coins, Info, TriangleAlert } from 'lucide-react';
import { ALL_RESOURCE_IDS, type CostBundle, type ResourceId } from '@atg/shared';
import { ResourceIcon } from '../components/InventoryVisuals';
import { durationPair } from '../hooks/durations';
import { problemText } from '../i18n/problems';
import { useLanguage } from '../i18n/session';
import { resourceName, type Language } from '../i18n/terms';
import { spendCopy } from './spendCopy';
import { workMass } from '../i18n/accountLabels';
import { bill, tonnes } from './unlockCopy';
import type { MaterialLine } from './unlockBrief';
import { ReviewDialog, useOrderOnce } from './UnlockReview';
import type { BuildingKey, WorkLevel } from '@atg/shared';
import type { PlanetDetail } from '../api';
import { CrewDial, PaceHints, crewLimit, useCrewDraft } from '../components/ConstructionPace';
import { crewWords } from '../i18n/construction';
import { forecastWorks, type WorksForecast } from './worksForecast';
import { ShortSoon, WorksPrice } from './WorksPrice';

/** The lines of a price against the store that pays it. */
export function spendLines(cost: CostBundle, held: (key: ResourceId) => number): MaterialLine[] {
  return ALL_RESOURCE_IDS.flatMap((key) => {
    const need = (cost as Partial<Record<ResourceId, number>>)[key] ?? 0;
    if (!(need > 0)) return [];
    const have = held(key);
    return [{ key, need, held: have, missing: Math.max(0, Math.round((need - have) * 100) / 100) }];
  });
}

/** One titled part of a review. A wide part takes the whole row. */
export function ReviewBlock({ title, icon, wide, id, part, children }: {
  title: string; icon?: ReactNode; wide?: boolean; id?: string; part?: string; children: ReactNode;
}) {
  return (
    <section className="unlock-block" data-wide={wide || undefined} data-part={part} id={id}>
      <h3>{icon} {title}</h3>
      {children}
    </section>
  );
}

/** What the thing is for, before its price (§14.139). */
export function AboutBlock({ text }: { text: string }) {
  const lang = useLanguage();
  return <ReviewBlock title={spendCopy[lang].about} icon={<Info size={15} aria-hidden />} wide><p>{text}</p></ReviewBlock>;
}

/** What the order does besides taking goods. */
export function HappensBlock({ lines, title }: { lines: string[]; title?: string }) {
  const lang = useLanguage();
  return (
    <ReviewBlock title={title ?? spendCopy[lang].happens} icon={<TriangleAlert size={15} aria-hidden />} wide>
      {lines.map((line) => <p key={line}>{line}</p>)}
    </ReviewBlock>
  );
}

/** Game hours, shown with the time they take on the clock. */
export function TimeBlock({ hours, scale, note }: { hours: number; scale: number; note?: string }) {
  const lang = useLanguage();
  return (
    <ReviewBlock title={spendCopy[lang].duration} icon={<Clock size={15} aria-hidden />}>
      <p>{durationPair(hours * 3_600_000, scale, lang)}</p>
      {note && <p>{note}</p>}
    </ReviewBlock>
  );
}

function Price({ lines, lang, id }: { lines: MaterialLine[]; lang: Language; id: string }) {
  const copy = spendCopy[lang];
  return (
    <ReviewBlock title={copy.price} icon={<Coins size={15} aria-hidden />} wide id={id} part="spend">
      <ul className="unlock-bill">
        {lines.map((line) => (
          <li key={line.key} data-short={line.missing > 0 || undefined}>
            <ResourceIcon resource={line.key} size={26} decorative />
            <span>{resourceName(lang, line.key)}</span>
            <strong>{tonnes(line.need, lang)}</strong>
            <small>
              {tonnes(line.held, lang, 'stock')} {copy.inStore}
              {line.missing > 0
                ? <b> · {copy.short(tonnes(line.missing, lang))}</b>
                : <> · {tonnes(line.held - line.need, lang, 'stock')} {copy.afterwards}</>}
            </small>
          </li>
        ))}
      </ul>
      <p className="unlock-final">{copy.noRefund}</p>
    </ReviewBlock>
  );
}

export interface SpendReviewProps {
  /** Place or hull whose store pays. */
  where?: string;
  title: string;
  /** Verb phrase of the key. The price follows it. */
  action: string;
  cost?: CostBundle;
  held?: (key: ResourceId) => number;
  /** Paid as the order progresses. A shortage is a warning. */
  works?: WorksForecast;
  /** Why the order would be refused, known before the payment. */
  refusal?: string | null;
  /** A permanent choice may need a typed confirmation, independent of price. */
  confirmed?: boolean;
  icon?: ReactNode;
  /** Words of the key that gives up, when they say more than « Cancel ». */
  cancelLabel?: string;
  /** Parts shown before the price, then after it. */
  before?: ReactNode;
  children?: ReactNode;
  /** Sends the order. Resolves once it is accepted and throws when refused. */
  pay: () => Promise<void>;
  close: () => void;
}

/** The review of any spending, or of any step that cannot be undone. */
export function SpendReview({
  where, title, action, cost: price, held, works, refusal: blocked, confirmed = true, icon, cancelLabel, before, children, pay, close,
}: SpendReviewProps) {
  const lang = useLanguage();
  const copy = spendCopy[lang];
  const id = useId();
  const order = useOrderOnce(pay, close);
  const { busy, refusal } = order;
  const cost = works?.cost ?? price;
  const lines = cost ? spendLines(cost, held ?? (() => 0)) : [];
  const short = works ? [] : lines.filter((line) => line.missing > 0);
  const reason = busy ? null : blocked
    ?? (short.length
      ? copy.missing(short.map((line) => tonnes(line.missing, lang) + ' ' + resourceName(lang, line.key)).join(', '))
      : null);
  const ready = confirmed && !busy && !reason;

  return (
    <ReviewDialog
      testId="spend-review"
      order={order}
      eyebrow={(cost && !works ? copy.eyebrow : copy.confirmEyebrow) + (where ? ' · ' + where : '')}
      title={title}
      icon={icon ?? (cost ? <Coins size={22} aria-hidden /> : <TriangleAlert size={22} aria-hidden />)}
      closeLabel={copy.close}
      cancelLabel={cancelLabel ?? copy.cancel}
      describedBy={lines.length ? id + '-paid' : undefined}
      ready={ready}
      answer={refusal ? <p role="alert">{problemText(refusal.error, lang, true)}</p> : reason ? <p>{reason}</p> : works && !busy ? <ShortSoon works={works} lang={lang} /> : null}
      action={<>
        {cost ? <Coins size={16} aria-hidden /> : <CircleCheck size={16} aria-hidden />}
        <span>{busy ? copy.busy : lines.length ? action + ' · ' + bill(lines, lang, works ? workMass : tonnes) : action}</span>
      </>}
    >
      {before}
      {lines.length > 0 && (works
        ? <WorksPrice works={works} lines={lines} lang={lang} id={id + '-paid'} />
        : <Price lines={lines} lang={lang} id={id + '-paid'} />)}
      {children}
    </ReviewDialog>
  );
}

/** A placement and a level share one draft. Price, first hour, stoppages and
 * the number in the order are recalculated together from this reading. */
export function ConstructionReview({
  world, building, level, raised, scale, pay, before, children, ...rest
}: Omit<SpendReviewProps, 'works' | 'pay'> & {
  world: PlanetDetail; building: BuildingKey; level: WorkLevel; raised?: string; scale: number;
  pay: (workers: number) => Promise<void>;
}) {
  const lang = useLanguage();
  const [workers, setDraft] = useCrewDraft(0, crewLimit(world, level));
  const works = forecastWorks(world, building, level, { workers, raised });
  return (
    <SpendReview {...rest} works={works} pay={() => pay(workers)} before={<>
      {before}
      <ReviewBlock title={spendCopy[lang].time} icon={<Clock size={15} aria-hidden />} wide>
        <CrewDial world={world} lang={lang} level={level} scale={scale} workers={workers}
          pace={works.pace!} onChange={setDraft} />
        <p className="unlock-final">{crewWords[lang].price}</p>
      </ReviewBlock>
    </>}>
      <PaceHints world={world} building={building} lang={lang} level={level} workers={workers} terms={world.tech.construction} />
      {children}
    </SpendReview>
  );
}
