/** @spec docs/BACKLOG.md#O5-29 | docs/DESIGN_GUIDE.md §6.0 | docs/DAT.md §14.164 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.166 | docs/MANUAL_PLAN.md §10.144 */
/** @spec docs/BACKLOG.md#O3-13 | docs/EXCHANGE.md §§11.5, 12 | docs/DAT.md §14.158 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.162 | docs/MANUAL_PLAN.md §10.139 */
/** @spec docs/BACKLOG.md#O3-10 | docs/EXCHANGE.md §§11–12 | docs/DAT.md §14.152 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.124, 14.142, 14.156 | docs/MANUAL_PLAN.md §10.133 */
import { OrderAccount } from '../components/OrderAccount';
import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Anchor, ReceiptText, RotateCw, X } from 'lucide-react';
import { PORT_RECEIPTS_PER_PAGE, type PortBoard, type PortOrder, type PortReceipt, type PortSetting } from '@atg/shared';
import { api, type ApiError, type ShipView } from '../api';
import { HelpMark } from '../codex/help';
import { useDialogFocus } from '../components/useDialogFocus';
import { localFleet } from '../i18n/issuedNames';
import { problemText } from '../i18n/problems';
import { asks, onSite, shipName, useCounter, type Choice, type Visit } from './counter';
import { PortReview } from './PortReview';
import { PortOwner, PortVisitor } from './Tariff';
import '../styles/station-windows.css';
import './port.css';

function Receipts({ rows, fleet, refresh }: {
  rows: PortReceipt[]; fleet: ShipView[]; refresh: () => Promise<void>;
}) {
  const { t, date, serviceName, quantity, parcel, price, each, material } = useCounter();
  const identity = (id: string) => {
    const ship = fleet.find(other => other.id === id);
    return ship ? shipName(ship) : '#' + id.slice(0, 6);
  };
  return <section className="port-receipts" role="status">
    {!rows.length && <p>{t.past}</p>}
    {rows.map(r => {
      const work = r.workId && fleet.find(s => s.id === r.shipId)?.aboard?.works.find(w => w.id === r.workId);
      const fuel = r.line.fuel?.resource;
      const hold = { ...r.paid };
      if (fuel) hold[fuel] = (hold[fuel] ?? 0) - r.fromTankT;
      return <div key={r.id} className="hw-block">
        <h3 className="hw-block__title"><ReceiptText size={17} aria-hidden />{t.receipt} · {serviceName(r.line.service)}</h3>
        <p>{r.port} · {date(r.at)} · {t.state[r.state]}</p>
        <dl>
          <div><dt>{t.receivedBy}</dt><dd>{identity(r.shipId)}</dd></div>
          {r.payerId !== r.shipId && <div><dt>{t.payer}</dt><dd>{identity(r.payerId)}</dd></div>}
          <div><dt>{t.cost}</dt><dd>{price(r.line.service, r.line.price)} · {each(r.line.service)}</dd></div>
          <div><dt>{t.line}</dt><dd>{quantity(r.line.service, r.line.quantity)}</dd></div>
          <div><dt>{t.complete}</dt><dd>{quantity(r.line.service, r.delivered)}</dd></div>
          <div><dt>{t.paid}</dt><dd>{parcel(r.paid, t.free)}</dd></div>
          {fuel && r.fromTankT > 0 && <>
            <div><dt>{t.fromHold}</dt><dd>{parcel(hold, t.empty)}</dd></div>
            <div><dt>{t.fromTank}</dt><dd>{material(fuel, r.fromTankT)}</dd></div>
          </>}
          {r.state === 'open' && r.until && <div><dt>{t.until}</dt><dd>{date(r.until)}</dd></div>}
          {Object.keys(r.returned).length > 0 && <div><dt>{t.returned}</dt><dd>{parcel(r.returned)}</dd></div>}
        </dl>
        {work && <OrderAccount work={work} owner={{ id: r.shipId, name: identity(r.shipId) }} refresh={refresh} />}
      </div>;
    })}
  </section>;
}

type Readout = { board?: PortBoard; fleet: ShipView[]; rows?: PortReceipt[] };
type Mode = 'prices' | 'receipts' | 'signed';
function PortWindow({ visit, close }: { visit: Visit; close: () => void }) {
  const { t, lang } = useCounter();
  const { bodyId, shipId } = visit;
  const [mode, show] = useState<Mode>(bodyId ? 'prices' : 'receipts');
  const [data, set] = useState<Readout>();
  const [action, review] = useState<Choice | null>(visit.shortcut ?? null);
  const [error, fail] = useState<unknown>();
  const [attempt, retry] = useState(0);
  const [saved, mark] = useState(false);
  const [changed, warn] = useState(false);
  const [busy, lock] = useState(false);
  const [more, hasMore] = useState(false);
  const sending = useRef(false);
  const moved = useRef(false);
  const glass = useRef<HTMLDivElement>(null);
  const cancel = () => {
    if (sending.current) return;
    if (action && !visit.shortcut && data?.board) { review(null); fail(undefined); warn(false); }
    else close();
  };
  const frame = useDialogFocus(cancel);
  function reload(tab: 'receipts' | 'prices') {
    fail(undefined); warn(false); mark(false); review(null); set(undefined); show(tab); retry(i => i + 1);
  }
  useEffect(() => {
    if (mode === 'signed') return;
    let live = true;
    const load = async () => {
      const reading = mode === 'receipts';
      const [board, ships, rows] = await Promise.all([
        bodyId && !reading ? api.portBoard(bodyId) : undefined,
        shipId || reading ? api.fleet() : undefined,
        reading ? api.portReceipts(shipId) : undefined,
      ]);
      if (!live) return;
      const fleet = ships?.ships ?? [];
      const ship = fleet.find(p => p.id === shipId);
      if (!attempt && board && ship && visit.shortcut && visit.free && onSite(ship, board.bodyId)
        && !asks(board, ship, visit.shortcut) && !moved.current) {
        moved.current = true;
        close();
        void visit.free();
        return;
      }
      hasMore(rows?.length === PORT_RECEIPTS_PER_PAGE);
      set({ board, fleet, rows });
    };
    void load().catch(e => { if (live) fail(e); });
    return () => { live = false; };
  }, [visit, mode, bodyId, shipId, close, attempt]);
  useEffect(() => {
    if (glass.current) glass.current.scrollTop = 0;
    if (mode === 'signed') frame.current?.querySelector('button')?.focus();
  }, [mode, action, saved, error, frame]);

  const board = data?.board;
  const fleet = localFleet(data?.fleet ?? [], lang);
  const ship = fleet.find(p => p.id === shipId);
  async function refreshRepairs() {
    const [ships, receipts] = await Promise.all([api.fleet(), api.portReceipts(shipId)]);
    set(old => old && ({ ...old, fleet: ships.ships,
      rows: old.rows?.map(r => receipts.find(item => item.id === r.id) ?? r) }));
    await visit.refresh?.();
  }
  async function earlier() {
    const before = data?.rows?.at(-1)?.id;
    if (!before || sending.current) return;
    sending.current = true;
    lock(true); fail(undefined);
    try {
      const rows = await api.portReceipts(shipId, before);
      hasMore(rows.length === PORT_RECEIPTS_PER_PAGE);
      set({ ...data, rows: [...data.rows!, ...rows] });
    } catch (e) { fail(e); }
    finally { lock(false); sending.current = false; }
  }
  async function send(input: PortOrder | PortSetting) {
    if (!board || sending.current) return;
    sending.current = true;
    lock(true); fail(undefined); mark(false); warn(false);
    try {
      if ('lines' in input && shipId) {
        const rows = await api.portOrder(shipId, input);
        set({ board, rows, fleet: data!.fleet });
        review(null); show('signed');
        if (rows.some(r => r.workId)) await refreshRepairs().catch(fail);
        else void visit.refresh?.().catch(() => undefined);
      } else if (!('lines' in input)) {
        const updated = await api.portSetting(board.bodyId, input);
        set({ board: updated, fleet: [] }); mark(true);
      }
    } catch (e) {
      const updated = (e as ApiError).current;
      if (updated && 'lines' in input) {
        warn(true);
        // Read a fresh host and the paying hold too. The refusal carries the
        // new public prices even if the second reading is interrupted.
        set({ board: { ...board, ...updated }, fleet: data!.fleet });
        const [fresh, ships] = await Promise.all([api.portBoard(board.bodyId), api.fleet()]);
        set({ board: fresh, fleet: ships.ships });
      } else fail(e);
    } finally { sending.current = false; lock(false); }
  }
  const title = mode === 'prices' ? t.title : mode === 'signed' ? t.receipt : t.receipts;
  return createPortal(<div className="hw-window-layer port-layer"
    onMouseDown={e => { if (e.target === e.currentTarget) cancel(); }}>
    <div role="dialog" aria-modal="true" tabIndex={-1} aria-label={title} className="hw-window port-window"
      ref={frame} onKeyDown={e => e.stopPropagation()}>
      <header className="hw-window__header">
        <Anchor size={21} aria-hidden />
        <div className="hw-window__name"><h2>{title}</h2>{board && <p>{board.name}</p>}</div>
        <button type="button" className="hw-key" disabled={busy} onClick={cancel} aria-label={action ? t.cancel : t.close}>
          <X size={18} aria-hidden />
        </button>
        <HelpMark topic="portServices" />
      </header>
      <div className="hw-window__glass port-stack" ref={glass}>
        {error != null && <p role="alert">{problemText(error, lang, !!data)}</p>}
        {!data && error != null && action && <button className="hw-key" type="button" onClick={() => {
          fail(undefined); retry(i => i + 1);
        }}>{t.refresh}</button>}
        {changed && <p role="alert">{t.changed}</p>}
        {saved && <p role="status">{t.saved}</p>}
        {!data && !error && <p role="status">{t.waiting}</p>}
        {data?.rows && <Receipts rows={data.rows} fleet={fleet} refresh={refreshRepairs} />}
        {mode === 'receipts' && data?.rows && more &&
          <button type="button" className="hw-key" disabled={busy} onClick={() => void earlier()}>{t.earlier}</button>}
        {mode === 'prices' && board && (board.management ?
          <PortOwner board={{ ...board, management: board.management }} busy={busy} save={input => void send(input)} />
          : shipId && (!ship || !onSite(ship, board.bodyId)) ? <p role="alert">{t.gone}</p>
          : action && ship ? <PortReview visit={visit} ship={ship} action={action} board={board} fleet={fleet}
            busy={busy} cancel={cancel} submit={bill => void send(bill).catch(fail)} />
          : <PortVisitor board={board} ship={ship} order={review} />)}
      </div>
      {!action && <footer className="hw-window__footer">
        {bodyId && mode !== 'prices' && !visit.freight &&
          <button type="button" className="hw-key" disabled={busy} onClick={() => reload('prices')}>{t.back}</button>}
        {shipId && mode !== 'receipts' &&
          <button type="button" className="hw-key" disabled={busy} onClick={() => reload('receipts')}>
            <ReceiptText size={16} aria-hidden />{t.receipts}
          </button>}
        {mode !== 'signed' && <button type="button" className="hw-key" disabled={busy}
          onClick={() => reload(mode)}>
          <RotateCw size={16} aria-hidden />{t.refresh}
        </button>}
      </footer>}
    </div>
  </div>, document.body);
}

export function usePortDesk() {
  const [visit, open] = useState<Visit | null>(null);
  const close = useRef(() => open(null)).current;
  return { open, panel: visit && <PortWindow visit={visit} close={close} /> };
}

export function PortKey(visit: Visit) {
  const { t } = useCounter();
  const desk = usePortDesk();
  return <>
    <button className="hw-key port-key" type="button" aria-haspopup="dialog" onClick={() => desk.open(visit)}>
      {visit.bodyId ? <><Anchor size={16} aria-hidden />{t.title}</> : <><ReceiptText size={16} aria-hidden />{t.receipts}</>}
    </button>
    {desk.panel}
  </>;
}
