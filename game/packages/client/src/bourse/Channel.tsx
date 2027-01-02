/** @spec docs/BACKLOG.md#O1-121 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.199, 14.217 | docs/MANUAL_PLAN.md §10.195 */
/** @spec docs/BACKLOG.md#O1-112 | docs/DESIGN_SYSTEM_APP.md §14.199 */
/** @spec docs/BACKLOG.md#O1-52 | docs/BACKLOG.md#O1-62 | docs/DESIGN_SYSTEM_APP.md §14.109 | docs/DAT.md §14.93 */
/** @spec docs/BACKLOG.md#O1-55 | docs/AUDIO_PLAN.md §11 | docs/BOURSE.md §9 | docs/BROADCAST.md §§7.2/7.4 | docs/DESIGN_SYSTEM_APP.md §14.21 | docs/MANUAL_PLAN.md §10.32 */
/** @spec docs/BACKLOG.md#O6-34 | docs/DESIGN_GUIDE.md §1 | docs/OVERHAUL.md §O6.34 | docs/DESIGN_SYSTEM_APP.md §14.56 | docs/MANUAL_PLAN.md §10.34 | docs/DAT.md §2.7 */
/** @spec docs/BACKLOG.md#O1-40 | docs/DESIGN_SYSTEM_APP.md §§14.47/14.54 | docs/BROADCAST.md §7.4 | docs/OVERHAUL.md §O1.40 | docs/MANUAL_PLAN.md §10.32 */
/** @spec docs/BACKLOG.md#O3-2e | docs/BOURSE.md §§1–13 | docs/SCHEMA.md §088 | docs/DAT.md §14.32 | docs/DESIGN_SYSTEM_APP.md §14.53 | docs/MANUAL_PLAN.md §10.31 */
/** @spec docs/BACKLOG.md#O3-2 | O3.2d | docs/BOURSE.md §§1–6, 9 | docs/BROADCAST.md §7 | docs/DESIGN_SYSTEM_APP.md §§8, 14.21 | docs/MANUAL_PLAN.md §§2, 5 */
import { localFleet } from '../i18n/issuedNames';
import { useEffect, useMemo, useRef, useState } from 'react';
import { BookOpen, FileSignature, Boxes, ChartNoAxesCombined, ClipboardList, Landmark, NotebookTabs,
  RefreshCw, Truck, Warehouse } from 'lucide-react';
import { BOURSE_ORDER_HOURS, type BourseDesk, type BoursePlaceRow, type BoursePosition, type ResourceId } from '@atg/shared';
import { ChoiceBar } from '../exchange/controls';
import { bourseApi, type BourseApi, Refusal } from './api';
import { copy } from './copy';
import { useReading, useReception } from './feed';
import { useAudio } from '../audio/useAudio';
import { DeskContext, Signal, StationClock, type Review } from './instruments';
import { decimal, formats, pair, tradable, unpledged, type Language } from './market';
import { Approval } from './Approval';
import { Book, PairStrip, selectPlace, type Selection } from './Book';
import { Comparison } from './Comparison';
import { Depots, Orders, Positions } from './Ledger';
import { Options } from './Options';
import { Manifest } from './Manifest';

type Page = 'book' | 'compare' | 'orders' | 'positions' | 'trips' | 'carriers' | 'depots' | 'options';
const pages = { book: NotebookTabs, compare: ChartNoAxesCombined, orders: ClipboardList,
  positions: Landmark, options: FileSignature, trips: Boxes, carriers: Truck, depots: Warehouse };

interface Props {
  lang: Language;
  viewer: string;
  guide: () => void;
  /** The good and the port a stock led here for. */
  give?: ResourceId;
  get?: ResourceId;
  world?: string;
}

/** The Exchange station of the bridge, mounted in the main view. */
export function BourseStation({ lang, viewer, guide, give, get, world }: Props) {
  const api = useMemo(() => bourseApi(viewer), [viewer]);
  const { awake, revision, refresh } = useReception();
  const reading = useReading(awake ? api.desk : null, revision);
  const { manager } = useAudio();
  useEffect(() => {
    manager.openExchange();
    return () => manager.closeExchange();
  }, [manager]);
  const t = copy[lang];
  return <section className="b4 b4-station" lang={lang} aria-label={t.title} data-testid="bourse-station">
    <header className="b4-case">
      <div className="b4-ident">
        <b aria-hidden><ChartNoAxesCombined size={26} /></b>
        <h1>{t.title}</h1>
      </div>
      {reading.state === 'ready' && <div className="b4-sync" title={t.asOf}>
        <strong><i aria-hidden />{reading.refreshing ? t.update : t.live}</strong>
        <time dateTime={reading.data.serverNow}>{formats(lang).date(reading.data.serverNow)}</time>
      </div>}
      <div className="b4-vents" aria-hidden />
      <div className="b4-service">
        <button type="button" className="b4-icon" aria-label={t.refresh} title={t.refresh} onClick={refresh}>
          <RefreshCw aria-hidden />
        </button>
        <button type="button" className="b4-icon" aria-label={t.guide} title={t.guide} onClick={guide}>
          <BookOpen aria-hidden />
        </button>
      </div>
    </header>
    {!awake || reading.state === 'error' ?
      <Signal error={reading.state === 'error' ? reading.error : new Refusal('unavailable')} lang={lang} retry={refresh} /> :
      reading.state === 'loading' ? <Signal lang={lang} text={t.loading} /> :
        <Desk key={viewer} lang={lang} api={api} desk={reading.data} received={reading.received}
          revision={revision} refresh={refresh} give={give} get={get} world={world} />}
  </section>;
}

function Desk({ desk: stated, api, lang, refresh, revision, received, give, get, world }: {
  give?: ResourceId; get?: ResourceId; world?: string;
  desk: BourseDesk; api: BourseApi; lang: Language; refresh: () => void; revision: number; received: number;
}) {
  const t = copy[lang];
  const desk = useMemo(() => ({ ...stated, ships: localFleet(stated.ships, lang) }), [stated, lang]);
  const f = useMemo(() => formats(lang), [lang]);
  const [page, turn] = useState<Page>('book');
  const [item, review] = useState<Review | null>(null);
  const [selection, set] = useState<Selection>(() => ({
    bodyId: (desk.places.find(p => p.bodyId === world) ?? desk.places.find(tradable) ?? desk.places[0])?.bodyId ?? '',
    // Whichever side the stock chose, start with a different good opposite.
    query: '', give: give ?? (get === 'water' ? 'ore' : 'water'), get: get ?? (give === 'ore' ? 'water' : 'ore'),
    quantity: '1', limit: '', hours: BOURSE_ORDER_HOURS[0],
    depot: '', shipId: desk.ships[0]?.id ?? '',
  }));
  const counts = {
    book: 0, compare: 0, orders: desk.orders.length, positions: desk.positions.length, options:desk.options.length,trips: desk.trips.length,
    carriers: desk.carrierOffers.filter(trip => !trip.mine && trip.status === 'offered').length, depots: desk.depots.length,
  };
  const editor = { selection: desk.ships.some(s => s.id === selection.shipId) ? selection : { ...selection, shipId: '' }, set };
  const holder = useRef<HTMLDivElement>(null);
  const jump = (next: Page) => {
    turn(next);
    requestAnimationFrame(() => holder.current?.querySelector<HTMLElement>('[role=tab][aria-selected=true]')?.focus());
  };
  const open = (p: BoursePlaceRow) => {
    set(selectPlace(p, selection));
    jump('book');
  };
  const resell = (position: BoursePosition) => {
    const give = position.resource;
    const get = selection.get === give ? selection.give : selection.get;
    set({ ...selection, bodyId: position.bodyId, query: '', give, get, limit: '', depot: 'title',
      termDays: position.termDays, selectedMaturity: position.maturityAt ?? undefined,
      quantity: pair(give, get).base === give ? decimal(unpledged(position), 3, lang) : '' });
    jump('book');
  };
  return <DeskContext.Provider value={{ desk, api, lang, f, t, revision, refresh, review }}>
    <StationClock received={received}>
      <div className="b4-desk" ref={holder} data-page={page} data-use-target="bourse">
        <ChoiceBar<Page> label={t.sections} value={page} onChange={turn}
          options={(Object.keys(pages) as Page[]).map(id => ({ id, icon: pages[id], title: t[id], count: counts[id] }))}>
          {(page === 'book' || page === 'compare') &&
            <PairStrip {...editor} receiving={!!get} comparing={page === 'compare'} compare={() => jump('compare')} />}
          {page === 'book' && <Book {...editor} />}
          {page === 'compare' && <Comparison {...editor} open={open} />}
          {page === 'orders' && <Orders />}
          {page === 'options' && <Options {...editor} />}
          {page === 'positions' && <Positions resell={resell} />}
          {page === 'trips' && <Manifest />}
          {page === 'carriers' && <Manifest offers />}
          {page === 'depots' && <Depots />}
        </ChoiceBar>
      </div>
      {item && <Approval item={item} close={() => {
        review(null);
        requestAnimationFrame(() => {
          if (document.activeElement === document.body) holder.current?.querySelector<HTMLElement>('[role=tab][aria-selected=true]')?.focus();
        });
      }} />}
    </StationClock>
  </DeskContext.Provider>;
}
