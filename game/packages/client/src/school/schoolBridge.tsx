/** @spec docs/BACKLOG.md#O1-33 | docs/OVERHAUL.md §O1.33 | docs/DESIGN_SYSTEM_APP.md §8/14.47 | docs/MANUAL_PLAN.md §10.25 | CLAUDE.md §22/23 */
/** @spec docs/BACKLOG.md#O1-30 | docs/FIRST_HOUR.md §1–2 | docs/GAME_BOOK.md §0/4/19 | docs/DESIGN_GUIDE.md §17/19 | docs/DESIGN_SYSTEM_APP.md §14.30 | docs/MANUAL_PLAN.md §10.8 | docs/DAT.md §14.12 */
import {
  createContext,
  lazy,
  Suspense,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useMemo,
  useState,
} from 'react';
import type { Me } from '../api.js';
import type { View } from '../state.tsx';
import { emptyWatch, logEntry, type LogEntry } from './shipLog.ts';
import {
  createWatch,
  observe,
  completedSince,
  nextChapter,
  type Watch,
  type LessonAction,
} from './firstWatch.ts';
import {
  createWatchJournalFactory,
  type JournalPreferences,
  type JournalSnapshot,
} from './watchJournal.ts';

const Room = lazy(() => import('./LessonRoom.tsx'));
const records = createWatchJournalFactory(
  (() => {
    try {
      return window.localStorage;
    } catch {
      return null;
    }
  })(),
);
const Receiver = createContext<(event: LogEntry) => void>(() => {});
export const Reports = Receiver.Provider;
export const useRecord = () => useContext(Receiver);
export function usePendingOrder(mode: 'placement' | 'course' | null) {
  const record = useRecord();
  useLayoutEffect(() => {
    if (!mode) return;
    record({ type: 'order', mode });
    return () => record({ type: 'order', mode: null });
  }, [mode, record]);
}
function read(owner: string, snap: JournalSnapshot): Watch {
  const { earned, preferences } = snap.record;
  return {
    ...createWatch(owner),
    completed: earned,
    dismissed: preferences.hidden,
    replay: preferences.replay ? preferences.chapter : null,
  };
}

// The parent key changes when the active commander changes. Outstanding
// requests from the former bridge cannot write into this commander's log.
export function useFlightSchool(me: Me, setView: (v: View) => void) {
  const owner = me.player.id;
  const book = useMemo(() => records.open({ pilotId: owner, universeId: location.origin }), [owner]);
  const [snapshot, snapshotOf] = useState(() => book.refresh());
  const [state, recordState] = useState(emptyWatch);
  const record = useCallback(
    (entry: LogEntry) => recordState((prev) => logEntry(prev, owner, entry)),
    [owner],
  );
  const prefs = snapshot.record.preferences;
  const watch = read(owner, snapshot);
  useEffect(() => {
    function refresh() {
      snapshotOf(book.refresh());
    }
    window.addEventListener('storage', refresh);
    return () => window.removeEventListener('storage', refresh);
  }, [book]);
  useLayoutEffect(() => {
    const before = read(owner, book.snapshot());
    const changes = completedSince(before, observe(before, state.facts));
    for (const key of changes) book.observe(key);
    if (changes.length) snapshotOf(book.snapshot());
  }, [book, owner, state]);
  const preferences = useCallback(
    (value: Partial<JournalPreferences>) => snapshotOf(book.updatePreferences(value)),
    [book],
  );
  const open = useCallback(() => {
    const current = book.refresh();
    const progress = read(owner, current);
    const prev = current.record.preferences;
    const chapter =
      progress.completed.includes(prev.chapter) && !prev.replay
        ? (nextChapter(progress) ?? prev.chapter)
        : prev.chapter;
    book.updatePreferences({ hidden: false, chapter });
    snapshotOf(book.setExpanded(true));
  }, [book, owner]);
  const close = useCallback(() => {
    book.updatePreferences({ hidden: true, replay: false });
    snapshotOf(book.setExpanded(false));
  }, [book]);
  const expanded = snapshot.expanded && !prefs.hidden;
  function follow(action: LessonAction) {
    if (state.order) {
      close();
      return;
    }
    const home = me.planets.find((p) => p.id === state.origin)?.id ?? me.planets[0]?.id;
    close();
    if (action.kind === 'chart' || !home) {
      const bodyId =
        action.chapter === 'signal'
          ? state.contact
          : action.chapter === 'probe'
            ? (state.survey ?? state.readyAt ?? home)
            : home;
      setView({ kind: 'galaxy', bodyId });
      return;
    }
    const key =
      action.kind === 'lens'
        ? 'telescope'
        : action.kind === 'curve'
          ? 'curve'
          : action.kind === 'crew'
            ? action.chapter === 'farm'
              ? 'farm'
              : action.chapter === 'mine'
                ? 'mine'
                : 'crew'
            : action.focus === 'probe'
              ? 'probe_pad'
              : action.focus;
    if (key === 'probe_pad' && state.pad) {
      setView({ kind: 'galaxy', bodyId: home });
      return;
    }
    setView({ kind: 'planet', planetId: home, guide: key });
  }
  return {
    record,
    expanded,
    locale: prefs.locale,
    preferences,
    open,
    toggle: expanded ? close : open,
    room: expanded ? (
      <Suspense
        fallback={
          <div className="flight-school-warmup" role="status">
            {prefs.locale === 'fr' ? 'Synchronisation…' : 'Tuning…'}
          </div>
        }
      >
        <Room
          watch={watch}
          state={state}
          preferences={prefs}
          update={preferences}
          onClose={close}
          onAction={follow}
          localOnly={snapshot.pending || snapshot.source === 'unavailable'}
        />
      </Suspense>
    ) : null,
  };
}
