/** @spec docs/BACKLOG.md#O6-91 | docs/DAT.md §14.174 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.175 */
/** @spec docs/BACKLOG.md#O5-29 | docs/DESIGN_GUIDE.md §6.0 | docs/DAT.md §14.164 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.166 | docs/MANUAL_PLAN.md §10.144 */
/** @spec docs/BACKLOG.md#O1-52 | docs/BACKLOG.md#O1-62 | docs/DESIGN_SYSTEM_APP.md §14.109 | docs/DAT.md §14.93 */
/** @spec docs/BACKLOG.md#O2-37 | docs/FLIGHT.md §5 | docs/GAME_BOOK.md §9/14/19 | docs/DESIGN_SYSTEM_APP.md §14.104 | docs/MANUAL_PLAN.md §10.87 */
/** @spec docs/BACKLOG.md#O1-50 | docs/DESIGN_SYSTEM_APP.md §§5, 14.45, 14.55, 14.81 | docs/MANUAL_PLAN.md §5 */
/** @spec docs/BACKLOG.md#O3-3 | docs/EXCHANGE.md §2/3/7/8 | docs/DESIGN_GUIDE.md §3.5/6 | docs/MANUAL_PLAN.md §5 */
/** @spec docs/BACKLOG.md#O1-40 | docs/DESIGN_SYSTEM_APP.md §§14.47/14.54 | docs/BROADCAST.md §7.4 | docs/OVERHAUL.md §O1.40 | docs/MANUAL_PLAN.md §10.32 */
/** @spec docs/BACKLOG.md#O1 | docs/DESIGN_SYSTEM_APP.md §14.6–§14.7 | docs/OVERHAUL.md §O6.7 | docs/MANUAL_PLAN.md §6 */
/** @spec docs/BACKLOG.md#O6 | docs/OVERHAUL.md §O6.7 | docs/MASTER_PLAN.md §W7 | docs/COMBAT.md §6 | docs/DESIGN_GUIDE.md §5 */
import { formatDeadline } from '../i18n/devClock';
import { orderWords } from '../i18n/orderWorks';
import { crewWords } from '../i18n/construction';
import { berthLabels } from '../i18n/berthLabels';
import { useLanguage as usePanelLanguage } from '../i18n/session';
import { colonyLabels } from '../i18n/colonyLabels';
import { type MachiningOrder, type ProductionTicket } from '@atg/shared';
import { ResourceCost } from './InventoryVisuals';
import { textFor } from '../i18n/language';
import { OperationTimer } from './OperationTimer';

export function Installments() {
  return <p className="work-rate">{orderWords[usePanelLanguage()].rule}</p>;
}
export function ProgressLine({
  order,
  label,
  details = false,
}: {
  order: MachiningOrder;
  label?: string;
  details?: boolean;
}) {
  const lang = usePanelLanguage(), legends = colonyLabels[lang];
  const progress = Math.floor(order.stepsDone / order.stepsTotal * 100);
  const waiting = order.status === 'no_line' || order.status === 'starved';
  const state = order.status === 'suspended' ? crewWords[lang].suspended :
    order.status === 'no_line'
      ? legends.lineNeeded
      : order.status === 'starved'
        ? legends.awaitingStock
        : order.status === 'queued'
          ? legends.queuePlace + ' · ' + order.position
          : legends.machining;
  return (
    <span className="work-meter" data-state={order.status} data-details={details || undefined}>
      {label && <strong>{label}</strong>}
      <span className="work-meter__panel">
        <span>{state}</span>
        <b>
          {progress}{lang === 'fr' ? '\u00a0%' : '%'}
        </b>
      </span>
      <span
        role="progressbar"
        aria-label={orderWords[lang].progress}
        aria-valuenow={progress}
        aria-valuemin={0}
        aria-valuemax={100}
        className="work-meter__strip"
      >
        <span style={{ width: progress + '%' }} />
      </span>
      {details && (
        <>
          {waiting && (
            <small>
              {order.status === 'no_line'
                ? legends.restoreAnActiveL3Industry
                : orderWords[lang].rule}
            </small>
          )}
          <small>{orderWords[lang].left}</small>
          <ResourceCost cost={order.nextCost} size={19} />
        </>
      )}
    </span>
  );
}
export function ProductionRow({
  ticket,
  label,
  details = false,
}: {
  ticket: ProductionTicket;
  label: string;
  details?: boolean;
}) {
  const lang = usePanelLanguage();
  const words = textFor(lang).planet;
  if (ticket.waitingForExit) return <p className="ls-limiting-line" data-tone="warning">
    {!details && label + ' · '}{berthLabels[lang].hullWaiting}
  </p>;
  if (ticket.waitingForStorage) return <p className="ls-limiting-line" data-tone="warning">
    {label} · {words.heldItem}. {words.itemWait}
  </p>;
  return ticket.order ? (
    <ProgressLine order={ticket.order} label={label} details={details} />
  ) : (
    <OperationTimer completesAt={ticket.completesAt} label={label} tone="violet" compact />
  );
}

export function TicketFooter({ ticket }: { ticket: ProductionTicket }) {
  const lang = usePanelLanguage(), legends = colonyLabels[lang], words = textFor(lang).planet;
  if (ticket.waitingForExit) return <small className="ls-muted-copy">{berthLabels[lang].hullWaiting}</small>;
  if (ticket.waitingForStorage) return <small className="ls-muted-copy" title={words.itemWait}>
    {words.heldItem}
  </small>;
  return ticket.order ? (
    <ProgressLine order={ticket.order} />
  ) : (
    <small className="cmd-item-eta">{legends.eta} {formatDeadline(lang, Date.parse(ticket.completesAt), true, false)}</small>
  );
}
