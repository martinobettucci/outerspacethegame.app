/** @spec docs/BACKLOG.md#O3-15 | docs/EXCHANGE.md §13.1 | docs/GAME_BOOK.md §§4–5, 13, 21 | docs/DAT.md §14.182 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.182 | docs/MANUAL_PLAN.md §10.159 */
import { useState } from 'react';
import { formatWatch, type MeetingPage } from '@atg/shared';
import { useLanguage } from '../i18n/session';
import { meetingWords } from '../i18n/meetings';
import { Fix } from './MeetingReadings';
import { useFeed } from './orders';

export function MeetingHistory({ page, path, partner, viewer }: {
  page: MeetingPage; path: string; partner: string; viewer: string;
}) {
  const lang = useLanguage(), t = meetingWords[lang];
  const [before, setBefore] = useState<string>();
  const older = useFeed<MeetingPage>(before ? path + '?before=' + before : null, 0, viewer);
  const reading = before ? older.data : page;
  if (!page.history.length) return null;
  return <details className="meet-history">
    <summary>{t.history}</summary>
    {older.error && <p role="alert">{older.error} <button type="button" className="hw-key" onClick={older.retry}>{t.retry}</button></p>}
    {!reading && !older.error && <p role="status">{t.loading}</p>}
    <div className="meet-actions">
      {reading?.before && <button className="hw-key" onClick={() => setBefore(reading.before!)}>{t.older}</button>}
      {before && <button className="hw-key" onClick={() => setBefore(undefined)}>{t.newest}</button>}
    </div>
    <ol className="meet-stack">
      {reading?.history.map(({ kind, at, terms, mine }, i) => <li className="hw-block" key={i}>
        <strong>{mine !== null && <>{mine ? t.you : partner} · </>}{t.records[kind]}</strong>
        <span>{formatWatch(lang, at, true)}</span>
        <Fix terms={terms} />
        <span>{t.date} · {formatWatch(lang, terms.date, true)}</span>
        <span>{t.limit} · {terms.limit}</span>
      </li>)}
    </ol>
  </details>;
}
