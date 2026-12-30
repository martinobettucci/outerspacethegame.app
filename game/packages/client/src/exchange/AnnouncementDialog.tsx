/** @spec docs/BACKLOG.md#O1-119 | docs/DESIGN_SYSTEM_APP.md §14.214 | docs/DAT.md §14.203 | docs/MANUAL_PLAN.md §10.192 */
/** @spec docs/BACKLOG.md#O3-14 | docs/EXCHANGE.md §13 | docs/DAT.md §14.179 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.179 | docs/MANUAL_PLAN.md §10.156 */
import { useMemo, useState } from 'react';
import { announcementAmount, announcementGood, announcementName, type Announcement, type AnnouncementDraft } from '@atg/shared';
import { call } from '../api';
import { GoodPicture } from '../components/AnnouncementGoods';
import { useHail } from '../diplomacy/HailPlace';
import { post, requestUpdate } from '../diplomacy/orders';
import { announcementLabels } from '../i18n/announcementLabels';
import { AnnouncementForm } from './AnnouncementTerms';
import { ExchangeDialog } from './ExchangeDialog';
import type { Decision, ReviewRow } from './desk';
import { usePortText } from './portText';

export const announcementsPath = '/exchange/announcements';
export type Selection = 'new' | Announcement;

export function AnnouncementDialog({ selection, waiting, reading, close, complete }: {
  selection: Selection;
  /** The board says a hail to the author awaits; `reading` is that board. */
  waiting: boolean; reading: unknown;
  /** `waited`: the review ended on the sentence that stands in for the send key. */
  close: (waited: boolean) => void; complete: (action: Decision, answer: unknown) => void;
}) {
  const [draft, setDraft] = useState<AnnouncementDraft>();
  const hail = useHail(waiting, reading);
  const port = usePortText();
  const { lang, date, exchangeText } = port;
  const t = announcementLabels[lang];
  // The dialog focuses the next step on change of decision. Never interrupt
  // a signature for a clock tick or a fresh reading of the board.
  const decision = useMemo((): Decision | undefined => {
    const terms = selection === 'new' ? draft : selection;
    if (!terms) return;
    const good = announcementGood(terms.good)!;
    const rows: ReviewRow[] = [
      [t[terms.kind], <span className="ex-line"><GoodPicture good={good} />{announcementName(lang, good)}</span>],
      [exchangeText.quantity, announcementAmount(lang, good, terms.amount)],
    ];
    if (selection === 'new' && draft) return {
      title: t.review, rows: [...rows, [t.lifetime, t.days(draft.days)]],
      note: t.public, confirm: t.publish, done: 'announced',
      execute: () => call('POST', announcementsPath, draft),
    };
    if (selection === 'new') return;
    const { author, faction, id, own, expiresAt } = selection;
    rows.push([t.captain, author], [t.faction, faction ? `[${faction.tag}] ${faction.name}` : t.alone],
      [t.expires, date(expiresAt)]);
    return own ? {
      title: t.takeDown, rows, note: t.stays, confirm: t.withdraw, done: 'noticeWithdrawn',
      execute: () => call('POST', announcementsPath + '/withdraw', { id }),
    } : {
      title: t.contact, rows, note: t.message, confirm: t.send,
      execute: () => post({ kind: 'hail', target: 'announcement', id }),
    };
  }, [selection, draft, t, lang, date, exchangeText]);
  const contact = selection !== 'new' && !selection.own;
  return <ExchangeDialog close={() => close(contact && hail.awaits)} back={() => setDraft(undefined)}
    complete={complete}
    overlay={{ title: t.new, body: selection === 'new' && <AnnouncementForm review={setDraft} />, decision,
      hail: contact ? { ...hail, refused: (reason: unknown) => {
        if (!hail.refused(reason)) return false;
        requestUpdate();
        return true;
      } } : undefined }} />;
}
