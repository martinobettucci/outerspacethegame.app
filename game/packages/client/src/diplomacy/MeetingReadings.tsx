/** @spec docs/BACKLOG.md#O1-116 | docs/BACKLOG.md#O3-17 | docs/EXCHANGE.md §13.3 | docs/COMBAT.md §31 | docs/DAT.md §14.189 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.189 | docs/MANUAL_PLAN.md §10.167 */
/** @spec docs/BACKLOG.md#O3-15 | docs/EXCHANGE.md §13.1 | docs/GAME_BOOK.md §§4–5, 13, 21 | docs/DAT.md §14.182 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.182 | docs/MANUAL_PLAN.md §10.159 */
import {
  formatWatch, meetingWindow,
  type Appointment, type MeetingCard, type MeetingReview, type MeetingRoster, type MeetingTerms,
} from '@atg/shared';
import { useCalendarClock } from '../hooks/useGameClock';
import { useClockSetting } from '../hooks/devClock';
import { remainingPair } from '../hooks/durations';
import { formatDeadline } from '../i18n/devClock';
import { localHull, routeValue } from '../i18n/issuedNames';
import { meetingWords } from '../i18n/meetings';
import { useLanguage } from '../i18n/session';
import { ShieldStrip } from './MeetingAttack';

export function meetingStatus(card: Appointment & Partial<Pick<MeetingCard, 'presence'>>, lang: 'en' | 'fr') {
  const t = meetingWords[lang];
  if (card.passage === 'returning' || card.passage === 'home') return t[card.passage];
  if (card.phase === 'ended') return t.ended;
  if (card.phase === 'offered') return card.mine ? t.offered : t.reply;
  if (card.presence?.length === 2) return t.together;
  if (card.presence?.some(p => p.mine)) return t.docked;
  return card.passage === 'ready' ? t.agreed : t[card.passage];
}

export function Fix({ terms }: { terms: MeetingTerms }) {
  const lang = useLanguage();
  return <span className="meet-value">X {routeValue(terms.x, lang)} · Y {routeValue(terms.y, lang)} pc</span>;
}

export function Instant({ at }: { at: number }) {
  useClockSetting();
  const lang = useLanguage(), t = meetingWords[lang];
  const watch = formatWatch(lang, at, true);
  const deadline = formatDeadline(lang, at, true);
  return watch === deadline ? (
    <span className="meet-times">
      <span>{watch}</span>
    </span>
  ) : (
    <span className="meet-times">
      <span>{t.game} · {watch}</span>
      <span>{t.real} · {deadline}</span>
    </span>
  );
}

export function DateReading({ at, scale }: { at: number; scale: number }) {
  const lang = useLanguage(), t = meetingWords[lang], now = useCalendarClock();
  return <div className="meet-stack">
    <strong>{t.date}</strong><Instant at={at} />
    {now < at && <span>{t.left} · {remainingPair(at - now, scale, lang)}</span>}
  </div>;
}

export function Terms({ terms, scale, window }: {
  terms: MeetingTerms; scale: number; window?: { opens: number; closes: number };
}) {
  const lang = useLanguage(), t = meetingWords[lang];
  const { opens, closes } = window ?? meetingWindow(terms.date, scale);
  return <section className="hw-block meet-terms">
    <div className="meet-stack">
      <strong>{t.point}</strong><Fix terms={terms} />
      <span>{t.limit} · {terms.limit}</span>
    </div>
    <DateReading at={terms.date} scale={scale} />
    <div className="meet-stack"><strong>{t.opens}</strong><Instant at={opens} /></div>
    <div className="meet-stack"><strong>{t.closes}</strong><Instant at={closes} /></div>
  </section>;
}

export function Presence({ card }: { card: MeetingCard }) {
  const lang = useLanguage(), t = meetingWords[lang];
  return <>{card.presence.map(side =>
    <article key={String(side.mine)} className="hw-block">
      <h3>{side.mine ? t.you : card.partner} · {t.present} {side.count} / {card.terms.limit}</h3>
      <strong>{t.commander} · {localHull(side.commander, lang).name}</strong>
    </article>)}</>;
}

export function PassageReview({ review, roster, scale, limit }: {
  review: MeetingReview; roster: MeetingRoster; scale: number; limit: number;
}) {
  const lang = useLanguage(), t = meetingWords[lang];
  const num = (x: number) => routeValue(x, lang, 2);
  const ships = new Map(roster.ships.map(s => [s.id, localHull(s, lang).name]));
  return <>
    <div className="hw-block">
      <strong>{t.from} · {review.home.name}</strong>
      <span>{t.voyage} · {remainingPair(review.arrival - review.now, scale, lang)}</span>
      <span>{t.stops} · {review.stops}</span>
      <span>{t.eta}</span><Instant at={review.arrival} />
    </div>
    <section className="meet-stack">
      <h3>{t.cost}</h3>
      {review.bills.map((bill, i) => <article className="hw-block" key={bill.id}>
        <strong>{i + 1} · {ships.get(bill.id)}</strong>
        <span>{t.fuel} · {num(bill.fuel)} u · {num(bill.aboard)} u {t.aboard}</span>
        {bill.crewDays !== null && <span>{t.stock} · {num(bill.days)} · {num(bill.crewDays)} {t.aboard}</span>}
        {bill.fuelShort && <p className="meet-warning">{t.fuelShort}</p>}
        {bill.storesShort && <p className="meet-warning">{t.storesShort}</p>}
      </article>)}
      {review.bills.length > limit && <p className="meet-warning">{t.extra}</p>}
      {review.bills.some(b => b.waiting) && <p className="meet-warning">{t.needs}</p>}
    </section>
    {review.unshielded && <ShieldStrip />}
    <div className="hw-block meet-warning">
      <strong>{t.blind}</strong>
      {review.home.helped && <p>{review.home.name} · {t.help}</p>}
      <p>{t.charged}</p>
    </div>
  </>;
}
