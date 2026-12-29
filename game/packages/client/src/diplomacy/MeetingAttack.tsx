/** @spec docs/BACKLOG.md#O3-17 | docs/EXCHANGE.md §13.3 | docs/COMBAT.md §31 | docs/DAT.md §14.189 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.189 | docs/MANUAL_PLAN.md §10.167 */
import { EyeOff, Home, PackageOpen, ShieldAlert, ShieldCheck, Swords, Unlink } from 'lucide-react';
import { useEffect, useRef, useState, type MutableRefObject } from 'react';
import type { AttackReading, MeetingAttack, MeetingCard, MeetingOrder } from '@atg/shared';
import { call } from '../api';
import { HelpMark } from '../codex/help';
import { remainingPair } from '../hooks/durations';
import { useCalendarClock } from '../hooks/useGameClock';
import { localHull } from '../i18n/issuedNames';
import { attackWords } from '../i18n/meetingAttack';
import { meetingWords } from '../i18n/meetings';
import { useLanguage } from '../i18n/session';
import { useAppState } from '../state';
import { Instant } from './MeetingReadings';
import { explain, requestUpdate, useFeed } from './orders';

type Battle = Pick<MeetingAttack, 'battle' | 'open'>;

/** The monitor while a ship of this captain is in it, the reports after. */
function BattleKey({ attack }: { attack: Battle }) {
  const { setView } = useAppState();
  const t = attackWords[useLanguage()];
  return <button type="button" className="hw-key meet-main" onClick={() => setView(attack.open
    ? { kind: 'combat', tab: 'battles', battleId: attack.battle } : { kind: 'combat', tab: 'reports' })}>
    {attack.open ? t.battle : t.reports}
  </button>;
}

export function AttackPlate({ attack, partner, scale }: { attack: MeetingAttack; partner: string; scale: number }) {
  const lang = useLanguage(), t = attackWords[lang], now = useCalendarClock();
  const flying = attack.home !== null;
  return <section className="hw-block meet-attack">
    <div role="alert" className="meet-stack">
      <strong className="meet-struck"><Swords size={20} aria-hidden /> <span dir="auto">{attack.mine ? t.struck : t.by(partner)}</span></strong>
      <span className="meet-line"><ShieldCheck size={20} aria-hidden /> {flying ? t.safe : t.landed}</span>
    </div>
    {flying && <div className="meet-stack"><strong>{t.landing}</strong><Instant at={attack.home!} />
      {now < attack.home! && <span>{meetingWords[lang].left} · {remainingPair(attack.home! - now, scale, lang)}</span>}</div>}
    <BattleKey attack={attack} />
  </section>;
}

export function AttackSlip({ attack, mine, author }: { attack: Battle; mine: boolean; author: string }) {
  const t = attackWords[useLanguage()];
  return <div className="meet-slip meet-stack">
    <strong className="meet-struck"><Swords size={18} aria-hidden /> <span dir="auto">{mine ? t.struck : t.by(author)}</span></strong>
    <BattleKey attack={attack} />
  </div>;
}

export function ShieldStrip() {
  const t = attackWords[useLanguage()];
  return <p className="meet-warning meet-line"><ShieldAlert size={20} aria-hidden /> <span>{t.shield}</span></p>;
}

/** Last in the window, away from every agreement. */
export function AttackStrip({ open }: { open: () => void }) {
  const t = attackWords[useLanguage()];
  return <section className="meet-attack meet-attack-strip">
    <p>{t.strip}</p>
    <HelpMark topic="attack" />
    <button type="button" className="hw-key meet-strike" onClick={open}>{t.key}</button>
  </section>;
}

const icons = [Unlink, Swords, Home, EyeOff, PackageOpen];

/** Confirms only what is on the screen. A refusal clears the reading, and
 * the key returns with the next one. */
export function AttackOrder({ path, viewer, card, back, done, busy, cancel }: {
  path: string; viewer: string; card: MeetingCard; back: () => void; done: () => void;
  busy: MutableRefObject<boolean>; cancel: MutableRefObject<(() => void) | null>;
}) {
  const lang = useLanguage(), t = attackWords[lang], w = meetingWords[lang];
  const feed = useFeed<AttackReading>(path + '/attack', 0, viewer);
  const [loading, pending] = useState(false);
  const [refused, refuse] = useState<{ reading: AttackReading; reason?: unknown }>();
  const first = useRef<HTMLButtonElement>(null), warning = useRef<HTMLParagraphElement>(null);
  const reading = (feed.error && !loading) || feed.data === refused?.reading ? undefined : feed.data;
  // The meeting ends with the attack: a reading asked meanwhile is refused, and that is no news.
  const fault = loading ? undefined : refused?.reason ? explain(refused.reason, lang, true) : feed.error;

  useEffect(() => {
    cancel.current = back;
    return () => { cancel.current = null; };
  });
  useEffect(() => { (fault ? warning : first).current?.focus(); }, [!fault]);

  async function strike(signed: AttackReading) {
    if (busy.current) return;
    busy.current = true;
    pending(true);
    try {
      const order: MeetingOrder = { kind: 'attack', id: card.id, revision: card.revision, review: signed.review };
      await call('POST', path, order, viewer);
      done();
      requestUpdate();
    } catch (reason) {
      refuse({ reading: signed, reason });
    } finally {
      busy.current = false;
      pending(false);
    }
  }
  const again = () => {
    refuse(last => last && { reading: last.reading });
    feed.retry();
  };
  return <>
    <button type="button" className="hw-key meet-cancel" ref={first} disabled={loading} onClick={back}>{w.cancel}</button>
    {fault ? <p className="meet-warning" role="alert" tabIndex={-1} ref={warning}>{fault}{' '}
      <button type="button" className="hw-key" onClick={again}>{w.retry}</button></p>
      : !reading ? <p role="status">{w.loading}</p> : <>
        <ul className="hw-block meet-facts">{t.lines.map((line, i) => {
          const Icon = icons[i]!;
          return <li key={i} className="meet-line"><Icon size={20} aria-hidden /> <span>{line}</span></li>;
        })}</ul>
        <section className="meet-stack">
          <h3>{t.ships}</h3>
          <ul className="meet-facts">{[...reading.ships].sort((a, b) => Number(b.armed) - Number(a.armed)).map(ship =>
            <li key={ship.id} className="hw-block">
              <strong dir="auto">{localHull(ship, lang).name}</strong>
              <span>{ship.armed ? t.fires : t.unarmed}</span>
              {!ship.docked && <span>{t.beyond}</span>}
            </li>)}</ul>
          <p>{t.opposite(reading.opposite)}</p>
        </section>
        {reading.voids && <p className="meet-warning meet-line"><ShieldAlert size={20} aria-hidden /> <span>{t.voids}</span></p>}
        {reading.ally && <p className="meet-warning meet-line"><Unlink size={20} aria-hidden /> <span>{t.ally}</span></p>}
        <button type="button" className="hw-key meet-fire" disabled={loading} onClick={() => void strike(reading)}>{t.confirm}</button>
      </>}
  </>;
}
