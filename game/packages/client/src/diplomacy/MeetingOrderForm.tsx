/** @spec docs/BACKLOG.md#O3-17 | docs/EXCHANGE.md §13.3 | docs/COMBAT.md §31 | docs/DAT.md §14.189 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.189 | docs/MANUAL_PLAN.md §10.167 */
/** @spec docs/BACKLOG.md#O3-15 | docs/EXCHANGE.md §13.1 | docs/GAME_BOOK.md §§4–5, 13, 21 | docs/DAT.md §14.182 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.182 | docs/MANUAL_PLAN.md §10.159 */
import { useEffect, useRef, useState, type MutableRefObject } from 'react';
import type { MeetingCard, MeetingDraft, MeetingOrder, MeetingReview, MeetingRoster } from '@atg/shared';
import { call, type GalaxyBody } from '../api';
import { useCalendarClock } from '../hooks/useGameClock';
import { useLanguage } from '../i18n/session';
import { meetingWords } from '../i18n/meetings';
import { MeetingChoice } from './MeetingChoice';
import { PassageReview, Terms } from './MeetingReadings';
import { explain, requestUpdate, useFeed } from './orders';

/** The attack signs another reading and has its own confirmation. */
export type Action = Exclude<MeetingOrder['kind'], 'attack'>;
interface Props {
  action: Action;
  card?: MeetingCard;
  scale: number;
  viewer: string;
  path: string;
  back: () => void;
  done: () => void;
  busy: MutableRefObject<boolean>;
  cancel: MutableRefObject<(() => void) | null>;
}

export function flightOrder(action: Action, card?: MeetingCard, draft?: MeetingDraft, review?: MeetingReview): MeetingOrder {
  if (action === 'propose') return { kind: action, ...draft! };
  const stamp = { id: card!.id, revision: card!.revision };
  switch (action) {
    case 'counter': return { kind: action, ...stamp, ...draft! };
    case 'accept': return { kind: action, ...stamp, ships: draft!.ships };
    case 'depart': return { kind: action, ...stamp, review: review!.review };
    default: return { kind: action, ...stamp };
  }
}

/** This frame owns one frozen revision. The chooser stays mounted under
 * its review. A rejected signature cannot erase a point or a ship list. */
export function MeetingOrderForm({ path, action, viewer, card, scale, back, done, cancel, busy }: Props) {
  const lang = useLanguage(), t = meetingWords[lang];
  const now = useCalendarClock();
  const choosing = action === 'propose' || action === 'counter' || action === 'accept';
  const flying = choosing || action === 'depart';
  const ownChart = action === 'propose' || action === 'counter';
  const roster = useFeed<MeetingRoster>(flying ? path + '/fleet' : null, 0, viewer);
  const sky = useFeed<{ bodies: GalaxyBody[] }>(ownChart ? '/galaxy' : null, 0, viewer);
  const [checked, set] = useState<{ draft: MeetingDraft; review: MeetingReview }>();
  const [loading, pending] = useState(false);
  const [fault, fail] = useState<{ reason: unknown }>();
  const previous = useRef<HTMLButtonElement>(null);
  const warning = useRef<HTMLParagraphElement>(null);
  const initial = useRef(false);

  function undo() {
    if (busy.current) return;
    if (choosing && checked) {
      fail(undefined);
      set(undefined);
    } else back();
  }
  useEffect(() => {
    cancel.current = undo;
    return () => { cancel.current = null; };
  });
  useEffect(() => {
    if (fault) warning.current?.focus();
    else previous.current?.focus();
  }, [checked, fault]);

  async function order(draft?: MeetingDraft) {
    if (busy.current) return;
    pending(true);
    busy.current = true;
    fail(undefined);
    try {
      if (draft) {
        const review = await call<MeetingReview>('POST', path + '/review', draft, viewer);
        set({ draft, review });
      } else {
        const input = flightOrder(action, card, checked?.draft, checked?.review);
        await call('POST', path, input, viewer);
        done();
        requestUpdate();
      }
    } catch (reason) {
      if (action === 'depart') set(undefined);
      fail({ reason });
      if (!draft) requestUpdate();
    } finally {
      busy.current = false;
      pending(false);
    }
  }

  useEffect(() => {
    if (!initial.current && action === 'depart' && card) {
      initial.current = true;
      void order({ terms: card.terms, ships: card.ships });
    }
  }, [action, card]);

  const terms = checked?.draft.terms ?? card?.terms;
  const waiting = checked?.review.bills.some(b => b.waiting);
  const late = checked && checked.review.arrival + Math.max(0, now - checked.review.now) > checked.draft.terms.date;
  const incomplete = (flying && !roster.data) || (ownChart && !sky.data);
  const signing = !flying || !!checked;
  const retry = () => {
    if (roster.error || action === 'depart') roster.retry();
    if (sky.error) sky.retry();
    if (action === 'depart' && card) void order({ terms: card.terms, ships: card.ships });
  };
  return <>
    <button className="hw-key meet-cancel" ref={previous} type="button" onClick={undo} disabled={loading}>{t.cancel}</button>
    {(fault || roster.error || sky.error) && <p className="meet-warning" role="alert" tabIndex={-1} ref={warning}>
      {fault ? explain(fault.reason, lang, true) : roster.error ?? sky.error}
      {(!!roster.error || !!sky.error || action === 'depart') &&
        <button className="hw-key" type="button" disabled={loading} onClick={retry}>{t.retry}</button>}
    </p>}
    {choosing && roster.data && (!ownChart || sky.data) && <div hidden={signing}>
      <MeetingChoice mode={action} card={card} roster={roster.data} bodies={sky.data?.bodies}
        busy={loading} scale={scale} review={draft => void order(draft)} />
    </div>}
    {(loading || (incomplete && !roster.error && !sky.error)) && <p role="status">{t.loading}</p>}
    {signing && terms && !incomplete && <>
      <Terms terms={terms} scale={scale} window={action === 'counter' || action === 'propose' ? undefined : card} />
      {checked && roster.data ? <>
        <PassageReview review={checked.review} limit={terms.limit} scale={scale} roster={roster.data} />
        {late && <p role="alert" className="meet-warning">{t.late}</p>}
        {choosing && <p>{t.noCharge}</p>}
      </> : <p>{t.leave}</p>}
      <div className="meet-actions">
        <button className="hw-key" type="button" onClick={undo} disabled={loading}>{t.back}</button>
        <button className="hw-key meet-main" type="button" disabled={loading || !!late}
          onClick={() => void order()}>
          {action === 'depart' && waiting ? t.waitKey : action === 'decline' || action === 'withdraw' ? t[action] :
            t[`${action}Key`]}
        </button>
      </div>
    </>}
  </>;
}
