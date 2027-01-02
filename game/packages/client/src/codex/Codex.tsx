/** @spec docs/BACKLOG.md#O5-51 | docs/DAT.md §14.229 | docs/DESIGN_SYSTEM_APP.md §14.240 | docs/MANUAL_PLAN.md §10.215 */
/** @spec docs/BACKLOG.md#O1-114 | docs/DESIGN_SYSTEM_APP.md §14.202 | docs/MANUAL_PLAN.md §10.180 */
/** @spec docs/BACKLOG.md#O1-53 | docs/MANUAL_PLAN.md §3/§5/§10.75 | docs/DESIGN_SYSTEM_APP.md §14.93 | docs/DAT.md §14.78 */
/** @spec docs/BACKLOG.md#O1-40 | docs/DESIGN_SYSTEM_APP.md §§14.47/14.54 | docs/BROADCAST.md §7.4 | docs/OVERHAUL.md §O1.40 | docs/MANUAL_PLAN.md §10.32 */
/** @spec docs/BACKLOG.md#O3-2 | O3.2d | docs/BOURSE.md §§1–6, 9 | docs/BROADCAST.md §7 | docs/DESIGN_SYSTEM_APP.md §§8, 14.21 | docs/MANUAL_PLAN.md §§2, 5 */
/** @spec docs/BACKLOG.md#O1-36 | docs/OVERHAUL.md §O1.36 | docs/DESIGN_SYSTEM_APP.md §14.50 | docs/MANUAL_PLAN.md §1/6/10.28 */
/** @spec docs/BACKLOG.md#O5-5 | docs/OPTIONAL_SERVICES.md §1–2/4–5 | docs/GAME_BOOK.md §3/10/19 | docs/DESIGN_GUIDE.md §2/16/19 | docs/DAT.md §14.13/14.19 | docs/SCHEMA.md §081 | docs/OBSERVATORY.md §2 | docs/DESIGN_SYSTEM_APP.md §14.32/14.38 | docs/MANUAL_PLAN.md §10.17 */
/** @spec docs/BACKLOG.md#O1-30 | docs/FIRST_HOUR.md §1–2 | docs/GAME_BOOK.md §0/4/19 | docs/DESIGN_GUIDE.md §17/19 | docs/DESIGN_SYSTEM_APP.md §14.30 | docs/MANUAL_PLAN.md §10.8 | docs/DAT.md §14.12 */
/** @spec All declarations and algorithms in this file implement: docs/BACKLOG.md §P2.codex; docs/MANUAL_PLAN.md §2–§7. */
/**
 * The Player Codex overlay (docs/MANUAL_PLAN.md §3). Reachable from every
 * screen via the command rail; opens deep-linked to the chapter matching the
 * current view. Two-pane: chapter nav + scrolling content. Uses the shared
 * `useDialogFocus` (focus trap, Escape, focus return) for accessibility.
 */
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ChevronLeft, ChevronRight, X } from 'lucide-react';
import { useDialogFocus } from '../components/useDialogFocus.ts';
import { api } from '../api.js';
import { CODEX_SECTIONS, type CodexSectionId } from './sections.tsx';
import { BookLanguage, bookFor } from './language';
import '../styles/codex.css';
import { ChapterTuner } from './ChapterTuner';
import { HandbookMatches } from './HandbookMatches';
import { createReading, stepReading, type ReadingEvent } from './readingHistory';
import { readerPages, searchTopics } from './topics';
import { localizedPlate } from './handbookPlates';
import { ChapterWheel } from './ChapterWheel';
import { HELP_TOPICS, PassageJump, type HelpTopic } from './help';
import './reader.css';

export function Codex({
  initialSection,
  topic,
  lang = 'en',
  registry = false,
  planetId = null,
  onWatch,
  onClose,
}: {
  initialSection: CodexSectionId;
  /** The part to show first, for a `?` button or the tab in use. */
  topic?: HelpTopic;
  lang?: 'en' | 'fr';
  registry?: boolean;
  /** Planète actuellement ouverte (chapitres contextuels — bâtiments). */
  planetId?: string | null;
  onWatch?: () => void;
  onClose: () => void;
}) {
  const [query, setQuery] = useState('');
  const fr = lang === 'fr';
  const { c } = bookFor(lang);
  const searching = query.trim().length > 0;
  const article = useRef<HTMLElement>(null);
  const dialogRef = useDialogFocus(onClose);
  const search = () => dialogRef.current?.querySelector<HTMLInputElement>('input[type=search]')?.focus();
  const [hasCrusader, setHasCrusader] = useState(initialSection === 'crusader');
  useEffect(() => {
    let cancelled = false;
    api
      .fleet()
      .then((f) => !cancelled && setHasCrusader(f.ships.some((s) => s.crusader !== null)))
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, []);
  const sections = useMemo(
    () => readerPages(CODEX_SECTIONS, registry, hasCrusader),
    [registry, hasCrusader],
  );
  const available = useMemo(() => sections.map((s) => s.id), [sections]);
  const [trail, remember] = useState(() => createReading(initialSection, available));
  const visible = stepReading(trail, { type: 'reconcile' }, available);
  const section = sections.find((s) => s.id === visible.current?.id) ?? sections[0]!;
  const matches = useMemo(
    () => (searching ? searchTopics(sections, query, lang) : []),
    [sections, query, searching, lang],
  );
  const show = useRef(false);
  const visit = (event: ReadingEvent) => {
    const at = stepReading(
      visible,
      { type: 'scroll', id: section.id, top: article.current?.scrollTop ?? 0 },
      available,
    );
    const next = stepReading(at, event, available);
    setQuery('');
    if (next === trail) {
      if (article.current) {
        article.current.scrollTop = next.current?.top ?? 0;
        article.current.focus({ preventScroll: true });
      }
    } else {
      show.current = true;
      remember(next);
    }
  };
  const open = (id: string) => visit({ type: 'open', id });
  // @spec docs/BACKLOG.md#O1-114 | docs/DESIGN_SYSTEM_APP.md §14.202
  const [asked, ask] = useState<{ topic: HelpTopic } | null>(null);
  const jump = (next: HelpTopic) => {
    open(HELP_TOPICS[next].section);
    ask({ topic: next });
  };
  useLayoutEffect(() => {
    if (visible !== trail) remember(visible);
    if (!show.current || !article.current) return;
    show.current = false;
    article.current.scrollTop = visible.current?.top ?? 0;
    article.current.focus({ preventScroll: true });
  }, [visible, trail]);
  // The planet reading can reveal a passage after the chapter opened. Never
  // steal focus if the reader has since moved to another control or chapter.
  const pending = useRef<(() => void) | null>(null);
  useEffect(() => {
    const page = article.current;
    const aim = asked?.topic ?? topic;
    if (!page || !aim) return;
    const initial = document.activeElement;
    const showPart = () => {
      if (article.current !== page || document.activeElement !== initial) return;
      const part = page.querySelector<HTMLElement>(`[data-passage="${aim}"]`);
      if (!part) return;
      pending.current = null;
      page.scrollTop += part.getBoundingClientRect().top - page.getBoundingClientRect().top - 12;
      part.focus({ preventScroll: true });
    };
    pending.current = showPart;
    showPart();
    return () => { pending.current = null; };
  }, [topic, asked]);
  const name = fr ? localizedPlate(section.id, lang).title : section.title;
  const plate = localizedPlate(section.id, lang);
  return createPortal(
    <div
      ref={dialogRef}
      onKeyDownCapture={(e) => {
        if (e.key === 'Escape' && (query || e.repeat || e.nativeEvent.isComposing)) {
          e.stopPropagation();
          if (!e.nativeEvent.isComposing && !e.repeat) {
            e.preventDefault();
            setQuery('');
            search();
          }
        }
        if (
          e.key === '/' &&
          !e.ctrlKey &&
          !e.metaKey &&
          !e.altKey &&
          !e.nativeEvent.isComposing &&
          (!(e.target instanceof HTMLInputElement) || (e.target.type === 'search' && !query))
        ) {
          e.preventDefault();
          e.stopPropagation();
          search();
        }
      }}
      role="dialog"
      aria-modal="true"
      aria-labelledby="ls-codex-title"
      tabIndex={-1}
      className="ls-codex-layer"
    >
      <section className="ls-codex-shell">
        <header className="ls-codex-header">
          <ChapterWheel index={sections.indexOf(section)} count={sections.length} />
          <div className="ls-codex-heading">
            <span className="ls-codex-eyebrow">
              {fr ? 'Manuel de bord' : 'Flight manual'} ·{' '}
              {String(sections.indexOf(section) + 1).padStart(2, '0')} / {sections.length}
            </span>
            <h2 lang={lang} id="ls-codex-title">
              {c.title}
            </h2>
          </div>
          <ChapterTuner
            value={query}
            onValue={setQuery}
            lang={lang}
            total={searching ? matches.length : sections.length}
            resultsId="handbook-topics"
            onBrowse={() =>
              dialogRef.current
                ?.querySelector<HTMLElement>(
                  '#handbook-topics [role=listbox], #handbook-topics [aria-current=true]',
                )
                ?.focus()
            }
            onFirst={() => {
              if (matches[0]) open(matches[0].id);
            }}
          />
          <div className="hb-trail">
            <button
              type="button"
              disabled={!visible.past.length}
              aria-label={fr ? 'Page précédente' : 'Previous page'}
              onClick={() => visit({ type: 'back' })}
            >
              <ChevronLeft size={17} />
            </button>
            <button
              type="button"
              disabled={!visible.future.length}
              aria-label={fr ? 'Page suivante' : 'Next page'}
              onClick={() => visit({ type: 'forward' })}
            >
              <ChevronRight size={17} />
            </button>
          </div>
          <button
            type="button"
            className="ls-codex-close"
            onClick={onClose}
            aria-label={fr ? 'Fermer le Codex' : c.close}
          >
            <X size={18} aria-hidden="true" />
          </button>
        </header>

        <div className="ls-codex-body">
          <nav
            id="handbook-topics"
            className={'ls-codex-nav' + (searching ? ' hb-matches' : '')}
            aria-label={fr ? 'Chapitres' : c.navHeading}
          >
            {searching ? (
              <HandbookMatches lang={lang} rows={matches} onOpen={open} />
            ) : (
              <>
                <span className="ls-codex-nav__heading">{fr ? 'Chapitres' : c.navHeading}</span>
                {sections.map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    className={`ls-codex-nav__item${s.id === section.id ? ' is-active' : ''}`}
                    aria-current={s.id === section.id ? 'true' : undefined}
                    onClick={() => open(s.id)}
                  >
                    <span className="ls-codex-nav__icon" aria-hidden="true">
                      {s.icon}
                    </span>
                    {fr ? localizedPlate(s.id, lang).title : s.title}
                  </button>
                ))}
                {onWatch && (
                  <>
                    <button
                      type="button"
                      className="ls-codex-nav__item"
                      aria-describedby="watch-instructions"
                      onClick={onWatch}
                    >
                      <span className="ls-codex-nav__icon" aria-hidden="true">
                        H
                      </span>
                      {c.watch}
                    </button>
                    <p
                      id="watch-instructions"
                      style={{
                        fontSize: 12,
                        lineHeight: 1.55,
                        padding: '0 10px 12px',
                        color: 'var(--text-secondary)',
                      }}
                    >
                      {c.watchHelp}
                    </p>
                  </>
                )}
              </>
            )}
          </nav>

          <article
            ref={article}
            className="ls-codex-content"
            key={section.id}
            tabIndex={-1}
            aria-label={name}
          >
            <div className="hb-inscription" lang={lang}>
              <b>{fr ? 'FRANÇAIS' : 'ENGLISH'}</b>
              <p>{plate.body}</p>
            </div>
            <h3 className="ls-codex-content__title">{name}</h3>
            <BookLanguage lang={lang}>
              <PassageJump.Provider value={jump}>
                <section.Body planetId={planetId} lang={lang} onPassageReady={() => pending.current?.()} />
              </PassageJump.Provider>
            </BookLanguage>
          </article>
        </div>
        <footer className="hb-guide">
          {fr
            ? '/ Rechercher · ↓ Parcourir · Entrée Ouvrir · Échap Effacer ou fermer · ‹ › Historique'
            : '/ Find · ↓ Browse · Enter Open · Esc Clear or close · ‹ › History'}
        </footer>
      </section>
    </div>,
    document.body,
  );
}
