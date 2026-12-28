/** @spec docs/BACKLOG.md#O3-15 | docs/EXCHANGE.md §13.1 | docs/GAME_BOOK.md §§4–5, 13, 21 | docs/DAT.md §14.182 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.182 | docs/MANUAL_PLAN.md §10.159 */
import { CalendarDays, ChevronRight, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { formatWatch, type MeetingCard, type MeetingPage } from '@atg/shared';
import { HelpMark } from '../codex/help';
import { useDialogFocus } from '../components/useDialogFocus';
import { gameNow, scheduleCalendar } from '../hooks/devClock';
import { meetingWords } from '../i18n/meetings';
import { useLanguage } from '../i18n/session';
import { useAppState } from '../state';
import { MeetingHistory } from './MeetingHistory';
import { MeetingOrderForm, type Action } from './MeetingOrderForm';
import { Fix, Presence, Terms, meetingStatus } from './MeetingReadings';
import { useFeed } from './orders';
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
  useEffect(() => { if (requested) setOpen(true); }, [requested]);
  const feed = useFeed<MeetingPage>(path, open ? 2500 : 5000, me?.player.id);
  const card = feed.data?.current;
  useEdges(card, feed.retry);
  return <>
    <div className="meet-plate">
    <button className="hw-key meet-card" aria-expanded={open} aria-haspopup="dialog"
      type="button" onClick={() => setOpen(true)}>
      <CalendarDays size={18} aria-hidden />
      <span>{t.meeting}{card && <> · <strong>{meetingStatus(card, lang)}</strong></>}</span>
      {card && card.phase !== 'ended' && <span><Fix terms={card.terms} /> · {formatWatch(lang, card.terms.date, true)} · {t.limit} {card.terms.limit}</span>}
      <ChevronRight size={18} aria-hidden />
    </button>
    <HelpMark topic="meetings" />
    </div>
    {open && me && createPortal(<MeetingWindow partner={partner} path={path} viewer={me.player.id} scale={me.timeScale}
      {...feed} close={() => setOpen(false)} />, document.body)}
  </>;
}

type Read = ReturnType<typeof useFeed<MeetingPage>>;
interface Context { path: string; partner: string; viewer: string; scale: number; close: () => void }

function version(card?: MeetingCard | null) {
  return [card?.id, card?.revision, card?.phase, card?.passage].join('/');
}

function MeetingWindow({ data, error, retry, close, path, partner, viewer, scale }: Context & Read) {
  const lang = useLanguage(), t = meetingWords[lang];
  const [step, set] = useState<{ action: Action; card?: MeetingCard }>();
  const [sent, setSent] = useState<string>();
  const card = data?.current;
  const waiting = sent === version(card);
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
          <h2 id="meet-title">{step ? t[step.action] : t.meeting}</h2>
          <p dir="auto">{partner}</p>
        </div>
        <button ref={exit} type="button" className="hw-key" aria-label={step ? t.back : t.close} onClick={leave}>
          {step ? t.back : <X size={18} aria-hidden />}
        </button>
      </header>
      <div className="hw-window__glass meet-stack" ref={glass}>
        {error && <p role="alert">{error} <button className="hw-key" type="button" onClick={retry}>{t.retry}</button></p>}
        {stale ? <p role="alert">{t.newTerms}</p> : (!data || waiting) ? (!error && <p role="status">{t.loading}</p>) :
          step ? <MeetingOrderForm {...step} scale={scale} viewer={viewer} path={path} cancel={cancel} busy={busy}
            back={() => set(undefined)} done={() => { setSent(version(card)); set(undefined); retry(); }} /> : <>
            <h3 role="status">{card ? meetingStatus(card, lang) : t.propose}</h3>
            {(!card || card.phase === 'ended') && <p>{t.intro}</p>}
            {card && <>
              <Terms terms={card.terms} window={card} scale={scale} />
              <Presence card={card} />
              {card.home && <p>{t.returnTo} · {card.home}</p>}
              {card.passage === 'away' && <p>{t.atHome}</p>}
              {card.reviewAgain && <p className="meet-warning" role="alert">{t.reviewAgain}</p>}
              {card.passage === 'waiting' && <p className="meet-warning">{t.needs}</p>}
            </>}
            <div className="meet-actions">
              {(!card || card.phase === 'ended') ? card?.passage !== 'returning' && key('propose', true) :
                card.phase === 'offered' ? card.mine ? key('withdraw') :
                  <>{key('accept', true)}{key('counter')}{key('decline')}</> :
                card.passage === 'away' ? key('return', true) :
                  <>{card.passage === 'ready' && key('depart', true)}{key('withdraw')}</>}
            </div>
            <MeetingHistory page={data} path={path} partner={partner} viewer={viewer} />
          </>}
      </div>
    </div>
  </div>;
}
