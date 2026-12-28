/** @spec docs/BACKLOG.md#O3-17 | docs/EXCHANGE.md §13.3 | docs/COMBAT.md §31 | docs/DAT.md §14.189 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.189 | docs/MANUAL_PLAN.md §10.167 */
/** @spec docs/BACKLOG.md#O3-16 | docs/EXCHANGE.md §13.2 | docs/DAT.md §14.186 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.186 | docs/MANUAL_PLAN.md §10.165 */
/** @spec docs/BACKLOG.md#O3-15 | docs/EXCHANGE.md §13.1 | docs/GAME_BOOK.md §§4–5, 13, 21 | docs/DAT.md §14.182 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.182 | docs/MANUAL_PLAN.md §10.159 */
/** @spec docs/BACKLOG.md#O3-14 | docs/EXCHANGE.md §13 | docs/DAT.md §14.179 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.179 | docs/MANUAL_PLAN.md §10.156 */
/** @spec docs/BACKLOG.md#O1-66 | docs/DESIGN_SYSTEM.md §§5–8 | docs/DESIGN_SYSTEM_APP.md §§14.91, 14.114 */
/** @spec docs/BACKLOG.md#O1-52 | docs/BACKLOG.md#O1-62 | docs/DESIGN_SYSTEM_APP.md §14.109 | docs/DAT.md §14.93 | docs/MANUAL_PLAN.md §10.93 */
/** @spec docs/BACKLOG.md#O1-50 | docs/DESIGN_SYSTEM_APP.md §§5, 14.45, 14.55, 14.81 | docs/MANUAL_PLAN.md §5 */
/** @spec docs/BACKLOG.md#O1-49 | docs/DESIGN_SYSTEM_APP.md §14.85 | docs/DAT.md §14.65 */
/** @spec docs/BACKLOG.md#O1-40 | docs/DESIGN_SYSTEM_APP.md §§14.47/14.54 | docs/BROADCAST.md §7.4 | docs/OVERHAUL.md §O1.40 | docs/MANUAL_PLAN.md §10.32 */
/** @spec docs/BACKLOG.md#O3 | docs/DIPLOMACY.md §1–§6 | docs/DESIGN_GUIDE.md §4/§6/§15 | docs/DESIGN_SYSTEM.md §6/§9 | docs/DESIGN_SYSTEM_APP.md §5/§6 | docs/MANUAL_PLAN.md §5. */
import { AttackSlip } from './MeetingAttack';
import { MeetingDesk } from './MeetingDesk';
import { TableReceipt } from './TableGoods';
import { AnnouncementCopy } from '../components/AnnouncementGoods';
import { useLanguage as usePanelLanguage } from '../i18n/session';
import { diplomacyLabels } from '../i18n/diplomacyLabels';
import { useLayoutEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { ArrowDown, MessagesSquare, Radio, Send } from 'lucide-react';
import { MESSAGE_HISTORY, MESSAGE_MAX_CHARS, type Transmission } from '@atg/shared';
import { api } from '../api.js';
import { useText } from '../i18n/language';
import { date, useCouncil, useFeed } from './orders.js';
import { Delayed, Waiting } from './Pieces.js';

interface Props {
  id: string;
  type: 'channel' | 'table';
  title: string;
  subtitle: string;
  controls?: ReactNode;
  meetingRequested?: boolean;
}

/** One transcript at a time. Never reuse the previous room's messages
 * while loading. Drafts are keyed by destination and disappear on exit. */
export function Conversation({ id, type, title, subtitle, controls, meetingRequested }: Props) {
  const lang = usePanelLanguage();
  const legends = diplomacyLabels[lang];
  const t = useText();
  const { issue, run, busy, drafts } = useCouncil();
  const path = type === 'channel' ? `/channels/${id}/messages` : `/diplomacy/history/${id}`;
  const { data, error, retry } = useFeed<{ messages: Transmission[] }>(path, 3_000);
  const [draft, setDraft] = useState(() => drafts.get(path) ?? '');
  const [unread, setUnread] = useState(false);
  const history = useRef<HTMLDivElement>(null);
  const follow = useRef(true);
  const input = useRef<HTMLTextAreaElement>(null);
  const bottomId = data?.messages.at(-1)?.id;

  function jumpToLatest() {
    const list = history.current;
    if (list) list.scrollTop = list.scrollHeight;
    follow.current = true;
    setUnread(false);
  }

  useLayoutEffect(() => {
    if (follow.current) jumpToLatest();
    else if (bottomId) setUnread(true);
  }, [bottomId]);

  function update(value: string) {
    if (value) drafts.set(path, value);
    else drafts.delete(path);
    setDraft(value);
  }

  async function send(event: FormEvent) {
    event.preventDefault();
    if (busy || !draft.trim() || !data) return;
    const result = type === 'channel'
      ? await run(() => api.postMessage(id, draft), null)
      : await issue({ kind: 'speak', id, body: draft }, null);
    if (result) {
      // A late response must not erase text typed after clicking Send.
      if (drafts.get(path) === draft) update('');
      jumpToLatest();
      input.current?.focus();
    }
  }

  return (
    <section className="comms-workspace dip-conversation" aria-label={title}>
      <div className="dip-chat-head">
        <header className="conversation-header">
          <div className="conversation-header__identity">
            <span className="ops-section-icon"><MessagesSquare size={18} aria-hidden /></span>
            <div>
              <span>{subtitle}</span>
              <strong title={title}>{title}</strong>
            </div>
          </div>
          <div className="conversation-header__signal" aria-hidden>
            <span /><span /><span /><Radio size={16} />
          </div>
        </header>
        {controls}
        {type === 'channel' && <MeetingDesk channel={id} partner={title} requested={meetingRequested} />}
        {data && <Delayed error={error} retry={retry} />}
      </div>
      <div className="message-stage">
        {!data ? <Waiting error={error} retry={retry} label={legends.receivingMessages} /> :
          <div className="message-list" role="log" tabIndex={0} aria-label={legends.messageHistory}
            aria-live="polite" aria-relevant="additions" ref={history}
            onScroll={(event) => {
              const list = event.currentTarget;
              follow.current = list.scrollHeight - list.scrollTop - list.clientHeight < 36;
              if (follow.current) setUnread(false);
            }}>
            {data.messages.length === 0 && (
              <div className="dip-transmit-first">
                <Radio size={24} aria-hidden />
                <p>{type === 'channel' ? legends.contactEstablishedSendTheFirst :
                  legends.theRoomIsOpenOnly}</p>
              </div>
            )}
            {data.messages.length >= MESSAGE_HISTORY &&
              <p className="dip-note">{legends.latest} {MESSAGE_HISTORY} messages</p>}
            {data.messages.map((m) => (
              <article key={m.id}
                className={`message-bubble ${m.mine ? 'message-bubble--mine' : 'message-bubble--theirs'}`}>
                <header className="dip-bubble-head">
                  <strong>{m.mine ? legends.you : m.authorName}</strong>
                  <time dateTime={m.createdAt}>{date(m.createdAt, lang)}</time>
                </header>
                {m.attack ? <AttackSlip attack={m.attack} mine={m.mine} author={m.authorName} /> : m.exchange ? <TableReceipt exchange={m.exchange} /> : m.announcement ? <AnnouncementCopy quote={m.announcement} /> : <span dir="auto">{m.body}</span>}
              </article>
            ))}
          </div>}
        {unread && (
          <button type="button" className="dip-button dip-jump" data-tone="primary" onClick={jumpToLatest}>
            <ArrowDown size={16} aria-hidden /> {legends.newMessages}
          </button>
        )}
      </div>
      <form className="message-composer" onSubmit={(event) => void send(event)}>
        <textarea name="message" rows={2} ref={input}
          placeholder={t.comms.messagePlaceholder} aria-label={t.comms.messagePlaceholder}
          autoComplete="off" maxLength={MESSAGE_MAX_CHARS} value={draft}
          aria-describedby="dip-compose-keys"
          onChange={(e) => update(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
              e.preventDefault();
              e.currentTarget.form?.requestSubmit();
            }
          }} />
        <button type="submit" className="dip-button message-composer__send" data-tone="primary"
          disabled={!data || !draft.trim() || busy}>
          <Send size={16} aria-hidden /> {t.comms.send}
        </button>
        <div className="dip-compose-tip" id="dip-compose-keys">
          <span>{legends.enterToSendShiftEnter}</span>
          <span>{draft.length}/{MESSAGE_MAX_CHARS}</span>
        </div>
      </form>
    </section>
  );
}
