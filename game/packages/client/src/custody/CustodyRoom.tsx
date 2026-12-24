/** @spec docs/BACKLOG.md#O5-6c | docs/OPTIONAL_SERVICES.md §3/4/6/7 | docs/GAME_BOOK.md §9/16 | docs/DESIGN_GUIDE.md §6/14 | docs/SCHEMA.md §082/083 | docs/DAT.md §14.21/14.22 | docs/EXCHANGE.md §3–5 | docs/DESIGN_SYSTEM_APP.md §14.42 | docs/MANUAL_PLAN.md §10.21 */
import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, Archive, BookOpen, Boxes, RefreshCw } from 'lucide-react';
import { useAppState } from '../state';
import { CustodyCounter, type Lang } from './CustodyCounter';
import { CustodyArchive } from './CustodyArchive';
import { useCustody } from './useCustody';
import { MagazineStage } from './MagazineStage';
import './custody.css';
type Props = { world?: string; subject?: string; lang: Lang; openHelp: () => void };
export default function CustodyRoom({ world, subject, lang, openHelp }: Props) {
  const { me, setView } = useAppState();
  const worlds = me!.planets;
  const [requested, choose] = useState(world);
  const [initial, show] = useState(subject);
  const host = worlds.find((x) => x.id === requested)?.id ?? worlds[0]!.id;
  const [page, archivePage] = useState<number | null>(null);
  const { stock, archive, busy, fault, now, error, read, order, records } = useCustody(
    me!,
    host,
    page,
    lang,
  );
  const fr = lang === 'fr';
  const title = useRef<HTMLHeadingElement>(null);
  const body = useRef<HTMLDivElement>(null);
  const close = () => setView({ kind: 'registry' });
  useEffect(() => {
    title.current?.focus({ preventScroll: true });
    body.current?.scrollTo(0, 0);
  }, [page]);
  return (
    <section
      className="magazine-room"
      lang={lang}
      onKeyDown={(e) => {
        if (
          e.key === 'Escape' &&
          !e.defaultPrevented &&
          !(e.target instanceof HTMLSelectElement) &&
          !document.querySelector('[aria-modal=true]')
        ) {
          e.preventDefault();
          if (page !== null) archivePage(null);
          else close();
        }
      }}
    >
      <header>
        <button
          type="button"
          className="ls-button"
          onClick={close}
          aria-label={fr ? 'Retour au registre' : 'Back to registry'}
        >
          <ArrowLeft />
        </button>
        <h1 tabIndex={-1} ref={title}>
          {fr ? 'Scellés' : 'Custody'}
        </h1>
        {page === null && (
          <select
            disabled={busy}
            aria-label={fr ? 'Monde de dépôt' : 'Storage world'}
            value={host}
            onChange={(e) => {
              show(undefined);
              choose(e.target.value);
            }}
          >
            {worlds.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        )}
        {page === null && stock && (
          <span className="magazine-load">
            {fr ? 'Places' : 'Slots'}{' '}
            <b>
              {stock.used}/{stock.capacity}
            </b>
          </span>
        )}
        <button
          type="button"
          className="ls-button"
          onClick={() => archivePage(page === null ? 0 : null)}
          disabled={busy}
        >
          {page === null ? (
            <>
              <Archive />
              {fr ? 'Reçus' : 'Receipts'}
            </>
          ) : (
            <>
              <Boxes />
              {fr ? 'Réserve' : 'Magazine'}
            </>
          )}
        </button>
        <button
          className="ls-button"
          type="button"
          aria-label={fr ? 'Relire' : 'Refresh'}
          disabled={busy}
          onClick={() => void read(true)}
        >
          <RefreshCw />
        </button>
        <button
          className="ls-button"
          type="button"
          aria-label={fr ? 'Manuel' : 'Codex'}
          onClick={openHelp}
        >
          <BookOpen />
        </button>
      </header>
      {error && (
        <p role="alert" className="magazine-warning">
          {error}
        </p>
      )}
      {stock && page === null && now < stock.eligibleMs && (
        <p className="magazine-warning">
          {fr ? 'Dépôt ouvert à partir du ' : 'Packing opens on '}
          {new Date(stock.eligibleMs).toLocaleString(fr ? 'fr-FR' : 'en-GB', {
            dateStyle: 'long',
            timeStyle: 'short',
          })}{' '}
          · {fr ? 'temps réel' : 'real time'}
        </p>
      )}
      <div className="magazine-body" ref={body}>
        {page === null && stock ? (
          <CustodyCounter
            key={host}
            initial={initial}
            lang={lang}
            records={records}
            now={now}
            busy={busy || fault}
            onConfirm={order}
            renderStage={(item) => (
              <MagazineStage
                copy={stock.goods.find((g) => g.id === item.id)!}
                lang={lang}
                now={now}
                scale={me!.timeScale}
              />
            )}
          />
        ) : archive ? (
          <CustodyArchive
            language={lang}
            history={archive}
            limit={24}
            busy={busy || fault}
            nowMs={now}
            onPage={archivePage}
            onRelease={(id) => {
              const entry = archive.entries.find((r) => r.id === id);
              if (entry) {
                choose(entry.hostId);
                show(entry.subjectId);
                archivePage(null);
              }
            }}
          />
        ) : (
          !error && <p role="status">{fr ? 'Lecture du registre…' : 'Reading registry…'}</p>
        )}
      </div>
    </section>
  );
}
