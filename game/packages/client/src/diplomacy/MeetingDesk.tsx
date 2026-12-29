/** @spec docs/BACKLOG.md#O1-115 | docs/DESIGN_SYSTEM_APP.md §14.204 | docs/MANUAL_PLAN.md §10.182 */
/** @spec docs/BACKLOG.md#O3-17 | docs/EXCHANGE.md §13.3 | docs/COMBAT.md §31 | docs/DAT.md §14.189 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.189 | docs/MANUAL_PLAN.md §10.167 */
/** @spec docs/BACKLOG.md#O3-16 | docs/EXCHANGE.md §13.2 | docs/DAT.md §14.186 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.186 | docs/MANUAL_PLAN.md §10.165 */
/** @spec docs/BACKLOG.md#O3-15 | docs/EXCHANGE.md §13.1 | docs/GAME_BOOK.md §§4–5, 13, 21 | docs/DAT.md §14.182 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.182 | docs/MANUAL_PLAN.md §10.159 */
import { CalendarDays, ChevronRight, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { formatWatch, type MeetingCard, type MeetingPage } from '@atg/shared';
import { HelpMark } from '../codex/help';
import { useDialogFocus } from '../components/useDialogFocus';
import { gameNow, scheduleCalendar } from '../hooks/devClock';
import { tableWords } from '../i18n/exchangeTable';
import { attackWords } from '../i18n/meetingAttack';
import { meetingWords } from '../i18n/meetings';
import { useLanguage } from '../i18n/session';
import { useAppState } from '../state';
import { AttackOrder, AttackPlate, AttackStrip, ShieldStrip } from './MeetingAttack';
import { MeetingHistory } from './MeetingHistory';
import { MeetingOrderForm, type Action } from './MeetingOrderForm';
import { Fix, Presence, Terms, meetingStatus } from './MeetingReadings';
import { useFeed } from './orders';
import { TableWindow } from './ExchangeTable';
import { TableHistory } from './TableGoods';
import './meetings.css';

interface Desk {
  channel: string;
  partner: string;
  requested?: boolean;
}

/** Never synthesize a docking on the client. A calendar edge asks for
 * a fresh reading even when the ordinary poll has not come round. */
function useEdges(card: MeetingCard | null | undefined, retry: () => void) {
  const opens = card?.opens, closes = card?.closes;
  useEffect(() => {
    const now = gameNow();
    const stops = [opens, closes].flatMap(at => at && at > now ? [scheduleCalendar(at, retry)] : []);
    return () => stops.forEach(stop => stop());
  }, [opens, closes, retry]);
}

export function MeetingDesk({ channel, partner, requested }: Desk) {
  const { me } = useAppState();
  const lang = useLanguage(), t = meetingWords[lang];
  const path = '/channels/' + channel + '/meetings';
  const [open, setOpen] = useState(!!requested);
  const [seated, sit] = useState(false);
  useEffect(() => { if (requested) setOpen(true); }, [requested]);
  const feed = useFeed<MeetingPage>(path, open ? 2500 : 5000, me?.player.id);
  const card = feed.data?.current;
  useEdges(card, feed.retry);
  // An attack closes the table: its captain reads the plate at once.
  const struck = card?.attack?.battle;
  useEffect(() => { if (struck) sit(false); }, [struck]);
  return <>
    <div className="meet-plate">
    <button className="hw-key meet-card" aria-expanded={open} aria-haspopup="dialog"
      type="button" onClick={() => setOpen(true)}>
      <CalendarDays size={18} aria-hidden />
      <span>{t.meeting}{card && <> · <strong>{meetingStatus(card, lang)}</strong></>}</span>
      {card && card.phase !== 'ended' && <span><Fix terms={card.terms} /> · {formatWatch(lang, card.terms.date, true)} · {t.limit} {card.terms.limit}</span>}
      {card?.tableCall && <span className="meet-call">{tableWords[lang].call}</span>}
      {card?.attack && <span className="meet-call">{attackWords[lang].status}</span>}
      <ChevronRight size={18} aria-hidden />
    </button>
    <HelpMark topic="meetings" />
    </div>
    {open && me && createPortal(seated
      ? <TableWindow channel={channel} partner={partner} viewer={me.player.id} scale={me.timeScale}
        close={() => { sit(false); feed.retry(); }} />
      : <MeetingWindow channel={channel} partner={partner} path={path} viewer={me.player.id} scale={me.timeScale}
        {...feed} sit={() => sit(true)} close={() => setOpen(false)} />, document.body)}
  </>;
}

type Read = ReturnType<typeof useFeed<MeetingPage>>;
interface Context { channel: string; sit: () => void; path: string; partner: string; viewer: string; scale: number; close: () => void }

type Step = Action | 'attack';

function version(card?: MeetingCard | null) {
  return [card?.id, card?.revision, card?.phase, card?.passage].join('/');
}

function MeetingWindow({ data, error, retry, close, sit, channel, path, partner, viewer, scale }: Context & Read) {
  const lang = useLanguage(), t = meetingWords[lang];
  const [chosen, set] = useState<{ action: Step; card?: MeetingCard }>();
  const [sent, setSent] = useState<string>();
  const card = data?.current;
  // An attack takes the place of any order begun before it.
  const struck = card?.attack?.battle;
  const step = struck && chosen?.card?.id === card?.id && chosen?.card?.phase !== 'ended' ? undefined : chosen;
  const heading = (action: Step) => action === 'attack' ? attackWords[lang].title : t[action];
  const waiting = sent === version(card);
  const together = card?.phase === 'agreed' && card.presence.length === 2;
  const glass = useRef<HTMLDivElement>(null);
  const exit = useRef<HTMLButtonElement>(null);
  const cancel = useRef<(() => void) | null>(null);
  const busy = useRef(false);
  const leave = () => {
    if (busy.current) return;
    if (step) cancel.current ? cancel.current() : set(undefined);
    else close();
  };
  const panel = useDialogFocus(leave);
  const stale = !!step && (!data || version(step.card) !== version(card));
  useEffect(() => {
    if (sent && !waiting) setSent(undefined);
  }, [sent, waiting]);
  useEffect(() => { if (struck) set(undefined); }, [struck]);
  useEffect(() => {
    if (glass.current) glass.current.scrollTop = 0;
    if (!step || stale) exit.current?.focus();
  }, [step, stale]);
  const key = (action: Action, main = false) =>
    <button className={'hw-key' + (main ? ' meet-main' : '')} type="button"
      onClick={() => set({ action, card: card ?? undefined })}>{t[action]}</button>;
  return <div className="hw-window-layer meet-layer" onClick={e => { if (e.target === e.currentTarget) leave(); }}>
    <div className="hw-window meet-window" role="dialog" aria-modal="true" tabIndex={-1}
      aria-labelledby="meet-title" ref={panel}>
      <header className="hw-window__header">
        <CalendarDays size={22} aria-hidden />
        <div className="hw-window__name">
          <h2 id="meet-title">{step ? heading(step.action) : t.meeting}</h2>
          <p dir="auto">{partner}</p>
        </div>
        <button ref={exit} type="button" className="hw-key" aria-label={step ? t.back : t.close} onClick={leave}>
          {step ? t.back : <X size={18} aria-hidden />}
        </button>
      </header>
      <div className="hw-window__glass meet-stack" ref={glass}>
        {error && <p role="alert">{error} <button className="hw-key" type="button" onClick={retry}>{t.retry}</button></p>}
        {stale ? <p role="alert">{t.newTerms}</p> : (!data || waiting) ? (!error && <p role="status">{t.loading}</p>) :
          step?.action === 'attack' && step.card ? <AttackOrder card={step.card} viewer={viewer} path={path} cancel={cancel} busy={busy}
            back={() => set(undefined)} done={() => { setSent(version(card)); set(undefined); retry(); }} /> :
          step && step.action !== 'attack' ? <MeetingOrderForm {...step} action={step.action} scale={scale} viewer={viewer} path={path} cancel={cancel} busy={busy}
            back={() => set(undefined)} done={() => { setSent(version(card)); set(undefined); retry(); }} /> : <>
            <h3 role="status">{card ? meetingStatus(card, lang) : t.propose}</h3>
            {!card && <p>{t.intro}</p>}
            {card?.attack && <AttackPlate attack={card.attack} partner={partner} scale={scale} />}
            {card && <>
              {card.phase !== 'ended' && <Terms terms={card.terms} window={card} scale={scale} />}
              <Presence card={card} />
              {card.unshielded && !card.presence.some(p => p.mine) && <ShieldStrip />}
              {card.tableCall && <p className="meet-warning" role="status">{tableWords[lang].call}</p>}
              {card.home && <p>{t.returnTo} · {card.home}</p>}
              {card.passage === 'away' && <p>{t.atHome}</p>}
              {card.reviewAgain && <p className="meet-warning" role="alert">{t.reviewAgain}</p>}
              {card.passage === 'waiting' && <p className="meet-warning">{t.startsAlone}</p>}
            </>}
            <div className="meet-actions">
              {together && <button className="hw-key meet-main" type="button" onClick={sit}>{tableWords[lang].open}</button>}
              {(!card || card.phase === 'ended') ? card?.passage !== 'returning' && key('propose', true) :
                card.phase === 'offered' ? card.mine ? key('withdraw') :
                  <>{key('accept', true)}{key('counter')}{key('decline')}</> :
                card.passage === 'away' ? key('return', !together) :
                  <>{card.passage === 'ready' && key('depart', true)}{key('withdraw')}</>}
            </div>
            {card && <TableHistory channel={channel} viewer={viewer} />}
            <MeetingHistory page={data} path={path} partner={partner} viewer={viewer} />
            {together && <AttackStrip open={() => set({ action: 'attack', card })} />}
          </>}
      </div>
    </div>
  </div>;
}
