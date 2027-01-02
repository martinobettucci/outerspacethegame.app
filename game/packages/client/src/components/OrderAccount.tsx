/** @spec docs/BACKLOG.md#O1-115 | docs/DESIGN_SYSTEM_APP.md §14.204 | docs/MANUAL_PLAN.md §10.182 */
/** @spec docs/BACKLOG.md#O1-110 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.196 | docs/MANUAL_PLAN.md §10.174 */
/** @spec docs/BACKLOG.md#O5-45 | docs/DESIGN_SYSTEM_APP.md §14.194 | docs/MANUAL_PLAN.md §10.172 */
/** @spec docs/BACKLOG.md#O5-46 | docs/DESIGN_GUIDE.md §6.0 | docs/DAT.md §14.194 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.198 | docs/MANUAL_PLAN.md §10.176 */
/** @spec docs/BACKLOG.md#O6-90 | docs/DAT.md §14.171 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.172 | docs/MANUAL_PLAN.md §10.150 */
/** @spec docs/BACKLOG.md#O5-29 | docs/DESIGN_GUIDE.md §6.0 | docs/DAT.md §14.164 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.166 | docs/MANUAL_PLAN.md §10.144 */
import { Hammer, X } from 'lucide-react';
import { useId, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { ABANDON_RETURN, builtMs, type OrderKind, type ResourceId } from '@atg/shared';
import { api, type PlanetDetail, type WorkReading } from '../api';
import { remainingPair, useTimeBasis } from '../hooks/durations';
import { useGameClock } from '../hooks/useGameClock';
import { accountLabels, workMass } from '../i18n/accountLabels';
import { orderWords } from '../i18n/orderWorks';
import { problemText } from '../i18n/problems';
import { useLanguage } from '../i18n/session';
import { resourceName } from '../i18n/terms';
import { workTitle } from '../i18n/workTitle';
import { BurnAccount, BurnRow, BurnStop } from '../burn/BurnAccount';
import { HappensBlock, ReviewBlock, SpendReview } from '../unlock/SpendReview';
import { spendCopy } from '../unlock/spendCopy';
import { CrewEditor, WorkActions, WorkRow, type SiteCommand } from './ConstructionPace';
import { OperationTimer } from './OperationTimer';
import { takenNow } from '../scenes/three/works/progress';
import { StillWorks, workPercent, WorksAccount } from './WorksAccount';
import { useDialogFocus } from './useDialogFocus';
import { useOwnerFocus } from './useOwnerFocus';

type Store = { id: string; name: string };
interface OrderProps {
  work: WorkReading;
  owner: Store;
  refresh: () => Promise<unknown>;
  compact?: boolean;
  onReturn?: (returned: WorkReading['returns']) => void;
  /** The world of the order: a work with a crew changes it here. */
  world?: PlanetDetail;
}

function Details({ title, where, close, children }: {
  title: string; where: string; close: () => void; children: ReactNode;
}) {
  const lang = useLanguage(), id = useId();
  useOwnerFocus();
  const dialog = useDialogFocus(close);
  return createPortal(
    <div className="unlock-layer" data-testid="order-detail">
      <div className="unlock-review order-detail" role="dialog" aria-modal="true" tabIndex={-1}
        ref={dialog} aria-labelledby={id}>
        <header>
          <Hammer size={22} aria-hidden />
          <div><small>{where}</small><h2 id={id}>{title}</h2></div>
          <button type="button" className="unlock-close" aria-label={spendCopy[lang].close} onClick={close}>
            <X size={18} aria-hidden />
          </button>
        </header>
        <div className="unlock-body" tabIndex={0}>{children}</div>
      </div>
    </div>, document.body);
}

/** The name of an order and how far it is. `bare` leaves its state to the account below. */
function OrderProgress({ work, label, bare }: { work: WorkReading; label: string; bare?: boolean }) {
  const lang = useLanguage(), now = useGameClock(), scale = useTimeBasis();
  if (work.state !== 'running') return <StillWorks works={work} label={label} lang={lang} bare={bare} />;
  if (!work.stop && work.endsAt) return <OperationTimer label={label} completesAt={work.endsAt} compact tone="violet" />;
  const amount = workPercent(builtMs(work, now) / work.totalMs, lang);
  const words = accountLabels[lang];
  return <span className="works-still" data-state={work.stop ? 'short' : 'running'}>
    <Hammer size={15} aria-hidden /><span>
      <span className="works-still__label">{label}</span>
      {!bare && <strong>{work.stop ? words.runsShort(work.stop.goods.map(key => resourceName(lang, key)).join(', '),
        remainingPair(Math.max(0, Date.parse(work.stop.at) - now), scale, lang)) : words.running}</strong>}
      <small>{words.built(amount)}</small>
    </span>
  </span>;
}

/** Quote the same whole grams that the server would return at this instant.
 * The actual receipt is settled under the store lock on confirmation. */
export function returnLines(work: WorkReading, now: number) {
  const doneMs = builtMs(work, now);
  return (Object.keys(work.price) as ResourceId[]).map(good => {
    const taken = takenNow(work, good, doneMs);
    const back = Math.floor(Math.round(taken * 1e6) * ABANDON_RETURN) / 1e6;
    return { good, taken, back };
  });
}

function Withdrawal({ work, where, name, pay, close }: {
  work: WorkReading; name: string; where: string; pay: () => Promise<void>; close: () => void;
}) {
  const lang = useLanguage(), words = orderWords[lang], labels = accountLabels[lang];
  const lines = returnLines(work, useGameClock());
  const heading = work.kind === 'port' ? words.portReceipt : words.receipt;
  const parts = work.subject?.parts;
  const effect = work.kind === 'gate' && !work.subject?.shared ? words.stop : words.undo[work.kind as OrderKind] ?? words.stop;
  return <SpendReview where={where} title={labels.giveUp.title(name)} action={labels.abandon} pay={pay} close={close}
    cancelLabel={labels.giveUp.keep} before={<HappensBlock lines={[effect]} />}>
    <ReviewBlock title={heading} wide part="refund">
      {lines.length > 0 && <table className="level-table"><thead><tr>
        <th scope="col">{labels.plate}</th><th scope="col">{labels.giveUp.taken}</th><th scope="col">{heading}</th>
      </tr></thead><tbody>
        {lines.map(({ good, taken, back }) => <tr key={good}>
          <th scope="row">{resourceName(lang, good)}</th>
          <td>{workMass(taken, lang)}</td><td>{workMass(back, lang)}</td>
        </tr>)}
      </tbody></table>}
      {work.subject?.store === 'tank' ? <p>{words.tankReturn}</p> : work.kind !== 'port' && <p>{lines.some(line => line.taken > 0) ? labels.giveUp.rule : labels.giveUp.nothing}</p>}
      {parts && <p>{words.coreReturn(Math.floor(parts.fitted * ABANDON_RETURN))}</p>}
    </ReviewBlock>
  </SpendReview>;
}

/** One row in the world list, or the full account at the producer or aboard.
 * Both use the building keys. The identity of the work survives every refresh. */
export function OrderAccount({ work, owner, refresh, compact, onReturn, world }: OrderProps) {
  const lang = useLanguage(), name = workTitle(work, lang);
  const [detail, setDetail] = useState(false), [withdraw, setWithdraw] = useState(false);
  const [busy, setBusy] = useState(false), sent = useRef(false);
  const [error, setError] = useState<unknown>(null);
  const aboard = work.subject?.store !== 'world';
  const action: SiteCommand = async (id, command) => {
    // Only a work of a world takes a crew: a hold has no adults to send.
    if (sent.current || (aboard && typeof command === 'number')) return;
    sent.current = true;
    setBusy(true);
    setError(null);
    try {
      if (aboard) await api.commandAboard(owner.id, id, command as 'suspend' | 'resume');
      else await api.commandWork(owner.id, id, command);
      await refresh();
    } catch (reason) { setError(reason); }
    finally { sent.current = false; setBusy(false); }
  };
  const abandon = async () => {
    const receipt = aboard ? await api.commandAboard(owner.id, work.id, 'abandon') : await api.abandonWork(owner.id, work.id);
    onReturn?.(receipt.returned ?? {});
    await refresh();
  };
  // @spec docs/BACKLOG.md#O5-45. A burning takes no crew of its own and is only stopped.
  const burn = work.kind === 'burn';
  const finished = work.doneMs >= work.totalMs && !work.subject?.parts?.waiting;
  const keys = { work, lang, name, busy, onOrder: finished ? undefined : action, onAbandon: () => setWithdraw(true) };
  const refusal = error ? <small role="alert">{problemText(error, lang, true)}</small> : null;
  // A suspended or a held work has no crew to set.
  const editor = world && !finished && !!work.level && work.state !== 'suspended' && work.state !== 'held'
    ? <CrewEditor work={work} world={world} lang={lang} scale={86_400_000 / world.worksStore.dayMs} onOrder={action} busy={busy} /> : null;
  const panel = burn ? <>
    <BurnAccount work={work} world={world} name={name} busy={busy} onStop={() => setWithdraw(true)} />
    {refusal}
  </> : (<section className="order-account" aria-label={name} data-order={work.kind}>
    <OrderProgress label={name} work={work} bare />
    <WorksAccount works={work} lang={lang} crewBeside={!!editor} />
    {editor}
    <WorkActions {...keys} />
    {refusal}
  </section>);
  return <>
    {compact ? burn ? <BurnRow work={work} world={world} name={name} review={orderWords[lang].review} busy={busy}
      onOpen={() => setDetail(true)} onStop={() => setWithdraw(true)} /> : <WorkRow {...keys}>
      <button type="button" data-work-site={work.id} data-order={work.kind} aria-haspopup="dialog"
        aria-label={orderWords[lang].review + ' · ' + name} onClick={() => setDetail(true)}>
        <OrderProgress work={work} label={name} />
        {!detail && refusal}
      </button>
    </WorkRow> : panel}
    {compact && detail && <Details title={name} where={owner.name} close={() => setDetail(false)}>{panel}</Details>}
    {withdraw && (burn ? <BurnStop work={work} where={owner.name} close={() => setWithdraw(false)} pay={abandon} />
      : <Withdrawal work={work} where={owner.name} name={name} close={() => setWithdraw(false)} pay={abandon} />)}
  </>;
}
