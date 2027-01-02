/** @spec docs/BACKLOG.md#O3-15 | docs/EXCHANGE.md §13.1 | docs/GAME_BOOK.md §§4–5, 13, 21 | docs/DAT.md §14.182 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.182 | docs/MANUAL_PLAN.md §10.159 */
import type { Appointment } from '@atg/shared';
import { useAppState } from '../state';
import { meetingWords } from '../i18n/meetings';
import { DateReading, meetingStatus } from '../diplomacy/MeetingReadings';
import { useFeed } from '../diplomacy/orders';
import { useCalendarClock } from '../hooks/useGameClock';
import '../diplomacy/meetings.css';

export function Appointments({ lang, viewer, close }: { lang: 'en' | 'fr'; viewer: string; close: () => void }) {
  const { me, setView } = useAppState();
  const t = meetingWords[lang];
  const feed = useFeed<{ appointments: Appointment[] }>('/meetings', 5000, viewer);
  const now = useCalendarClock();
  const rows = feed.data?.appointments.filter(item => item.closes > now);
  if (!me) return null;
  return <section className="hw-block meet-stack" aria-label={t.appointments}>
    <h3>{t.appointments}</h3>
    {feed.error ? <p role="alert">{feed.error} <button type="button" className="hw-key" onClick={feed.retry}>{t.retry}</button></p> :
      !rows ? <p role="status">{t.loading}</p> : !rows.length && <p>{t.none}</p>}
    {rows?.map(item => <article className="meet-stack" key={item.id}>
      <button type="button" className="hw-key" onClick={() => {
        close();
        setView({ kind: 'comms', tab: 'signals', meetingChannel: item.channel });
      }}>{item.partner} · {meetingStatus(item, lang)}</button>
      <DateReading at={item.terms.date} scale={me.timeScale} />
    </article>)}
  </section>;
}
