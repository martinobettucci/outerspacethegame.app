/** @spec docs/BACKLOG.md#O1-50 | docs/DESIGN_SYSTEM_APP.md §§5, 14.45, 14.55, 14.81 | docs/MANUAL_PLAN.md §5 */
/** @spec docs/BACKLOG.md#O5-6f | docs/OPTIONAL_SERVICES.md §3/4/7.5/7.6 | docs/GAME_BOOK.md §7/10/16/19 | docs/DESIGN_GUIDE.md §3/8/14 | docs/SCHEMA.md §084 | docs/DAT.md §14.24/14.25 | docs/DESIGN_SYSTEM_APP.md §14.46 | docs/MANUAL_PLAN.md §10.24 */
import { formatWatch } from '../i18n/displayUnits';
import { WorldDrawer } from './WorldDrawer';
/** @spec docs/BACKLOG.md#O1-32 | docs/GAME_BOOK.md §17 | docs/DESIGN_SYSTEM_APP.md §14.44 | docs/MANUAL_PLAN.md §10.23 | docs/OPTIONAL_SERVICES.md §7.4 | docs/ASSET_PIPELINE.md §10 */
/** @spec docs/BACKLOG.md#O5-6d | docs/OPTIONAL_SERVICES.md §3/4/7.4 | docs/GAME_BOOK.md §9/14/16 | docs/DESIGN_GUIDE.md §6/14 | docs/SCHEMA.md §082 | docs/DAT.md §14.23 | docs/EXCHANGE.md §3–5 | docs/DESIGN_SYSTEM_APP.md §14.43 | docs/MANUAL_PLAN.md §10.22 */
/** @spec docs/BACKLOG.md#O5-6c | docs/OPTIONAL_SERVICES.md §3/4/6/7 | docs/GAME_BOOK.md §9/16 | docs/DESIGN_GUIDE.md §6/14 | docs/SCHEMA.md §082/083 | docs/DAT.md §14.21/14.22 | docs/EXCHANGE.md §3–5 | docs/DESIGN_SYSTEM_APP.md §14.42 | docs/MANUAL_PLAN.md §10.21 */
import { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  Archive,
  BookOpen,
  Boxes,
  RefreshCw,
  Shield,
  Contact,
  Orbit,
  Rocket,
  LockKeyhole,
} from 'lucide-react';
import { useAppState } from '../state';
import { CustodyCounter, type Lang } from './CustodyCounter';
import { CustodyArchive } from './CustodyArchive';
import { ReserveStage } from './ReserveStage';
import './drawers.css';
import { useCustody, type Drawer, drawerOf, drawerRows } from './useCustody';
import { MagazineStage } from './MagazineStage';
import './custody.css';
type Props = { drawerKey?: Drawer; world?: string; subject?: string; lang: Lang; openHelp: () => void };
export default function CustodyRoom({ world, subject, drawerKey, lang, openHelp }: Props) {
  const { me, setView } = useAppState();
  const worlds = me!.planets;
  const [requested, choose] = useState(world ?? worlds[0]?.id);
  const [drawer, selectDrawer] = useState<Drawer>(drawerKey ?? 'goods');
  const [initial, show] = useState(subject);
  // A lost title must never substitute another world under the confirmation cover.
  const host = worlds.find((x) => x.id === requested)?.id ?? '';
  const [page, archivePage] = useState<number | null>(null);
  const { stock, archive, busy, fault, now, error, read, order, records } = useCustody(
    me!,
    host,
    page,
    lang,
    drawer,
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
            {!host && (
              <option value="" disabled>
                {fr ? 'Choisir un monde' : 'Choose a world'}
              </option>
            )}
            {worlds.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        )}
        {page === null && drawer === 'goods' && stock && (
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
      {page === null && stock && (
        <div
          className="cr-rack"
          role="group"
          aria-label={fr ? 'Catégories de réserves' : 'Reserve categories'}
        >
          {(
            [
              ['goods', Boxes, fr ? 'Articles et plans' : 'Goods & plans'],
              ['ship', Rocket, fr ? 'Vaisseaux' : 'Ships'],
              ['unit', Shield, fr ? 'Unités au sol' : 'Ground units'],
              ['npc', Contact, fr ? 'Personnel' : 'Personnel'],
              ['world', Orbit, fr ? 'Planète' : 'Planet'],
            ] as const
          ).map(([d, Icon, title]) => {
            const rows = d === 'world' ? [stock.planet] : drawerRows(stock, d),
              held = rows.filter((r) => !!r.receipt).length;
            return (
              <button
                type="button"
                className="ls-button"
                key={d}
                disabled={busy}
                aria-label={title}
                aria-pressed={drawer === d}
                onClick={() => {
                  if (d !== drawer) {
                    show(undefined);
                    selectDrawer(d);
                    body.current?.scrollTo(0, 0);
                  }
                }}
              >
                <Icon aria-hidden="true" />
                {title}
                <b>{rows.length}</b>
                {held > 0 && (
                  <em>
                    <LockKeyhole aria-label={fr ? 'Sous scellés' : 'Under seal'} />
                    {held}
                  </em>
                )}
              </button>
            );
          })}
        </div>
      )}
      {stock &&
        page === null &&
        !drawerRows(stock, drawer).length &&
        drawer !== 'goods' &&
        drawer !== 'world' && (
          <div className="cr-empty">
            {drawer === 'npc'
              ? fr
                ? 'Seuls les membres du personnel sans poste apparaissent.'
                : 'Only unassigned personnel appear in this reserve.'
              : drawer === 'unit'
                ? fr
                  ? 'Remisez une unité au sol dans un entrepôt privé sur ce monde.'
                  : 'Store a ground unit in a private warehouse on this world.'
                : fr
                  ? 'Remisez un cargo, un transport civil ou un vaisseau de combat vide dans un entrepôt privé.'
                  : 'Store an empty cargo, civilian or combat ship in a private warehouse here.'}
          </div>
        )}
      {error && (
        <p role="alert" className="magazine-warning">
          {error}
        </p>
      )}
      {stock && page === null && now < stock.eligibleMs && (
        <p className="magazine-warning">
          {fr ? 'Dépôt ouvert à partir du ' : 'Packing opens on '}
          {formatWatch(lang, stock.eligibleMs, false)}{' '}
          · {fr ? 'temps réel' : 'real time'}
        </p>
      )}
      <div className="magazine-body" ref={body}>
        {page === null && stock && drawer === 'world' ? (
          <WorldDrawer
            key={me!.player.id + stock.id}
            stock={stock}
            now={now}
            scale={me!.timeScale}
            lang={lang}
            disabled={fault}
            pending={busy}
            owner={me!.player.id}
            order={order}
            visit={() => setView({ kind: 'planet', planetId: stock.id })}
          />
        ) : page === null && stock ? (
          <CustodyCounter
            key={host + drawer}
            initial={initial}
            lang={lang}
            records={records}
            now={now}
            busy={busy || fault}
            onConfirm={order}
            renderStage={(item) =>
              drawer !== 'goods' ? (
                <ReserveStage
                  serialCode={item.serial ?? item.id.replaceAll('-', '').slice(0, 8).toUpperCase()}
                  unit={stock.reserves.find((g) => g.id === item.id && g.kind === drawer)!}
                  now={now}
                  scale={me!.timeScale}
                  lang={lang}
                />
              ) : (
                <MagazineStage
                  copy={stock.goods.find((g) => g.id === item.id)!}
                  lang={lang}
                  now={now}
                  scale={me!.timeScale}
                />
              )
            }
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
                if (entry.kind !== 'npc') choose(entry.hostId);
                selectDrawer(drawerOf(entry.kind));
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
