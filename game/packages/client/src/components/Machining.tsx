/** @spec docs/BACKLOG.md#O1-52 | docs/BACKLOG.md#O1-62 | docs/DESIGN_SYSTEM_APP.md §14.109 | docs/DAT.md §14.93 */
/** @spec docs/BACKLOG.md#O2-37 | docs/FLIGHT.md §5 | docs/GAME_BOOK.md §9/14/19 | docs/DESIGN_SYSTEM_APP.md §14.104 | docs/MANUAL_PLAN.md §10.87 */
/** @spec docs/BACKLOG.md#O1-50 | docs/DESIGN_SYSTEM_APP.md §§5, 14.45, 14.55, 14.81 | docs/MANUAL_PLAN.md §5 */
/** @spec docs/BACKLOG.md#O3-3 | docs/EXCHANGE.md §2/3/7/8 | docs/DESIGN_GUIDE.md §3.5/6 | docs/MANUAL_PLAN.md §5 */
/** @spec docs/BACKLOG.md#O1-40 | docs/DESIGN_SYSTEM_APP.md §§14.47/14.54 | docs/BROADCAST.md §7.4 | docs/OVERHAUL.md §O1.40 | docs/MANUAL_PLAN.md §10.32 */
/** @spec docs/BACKLOG.md#O1 | docs/DESIGN_SYSTEM_APP.md §14.6–§14.7 | docs/OVERHAUL.md §O6.7 | docs/MANUAL_PLAN.md §6 */
/** @spec docs/BACKLOG.md#O6 | docs/OVERHAUL.md §O6.7 | docs/MASTER_PLAN.md §W7 | docs/COMBAT.md §6 | docs/DESIGN_GUIDE.md §5 */
import { formatWatch } from '../i18n/displayUnits';
import { berthLabels } from '../i18n/berthLabels';
import { useLanguage as usePanelLanguage } from '../i18n/session';
import { colonyLabels } from '../i18n/colonyLabels';
import { BUILDINGS, MACHINING_STEPS, type MachiningOrder, type ProductionTicket } from '@atg/shared';
import type { PlanetDetail } from '../api';
import { ResourceCost } from './InventoryVisuals';
import { textFor } from '../i18n/language';
import { OperationTimer } from './OperationTimer';

export function enablesMachining(planet: Pick<PlanetDetail, 'buildings'>) {
  return planet.buildings.some(
    (b) => b.status === 'active' && b.level >= 3 && !!BUILDINGS[b.key].batchesPerDayByLevel,
  );
}
export function Installments() {
  const legends = colonyLabels[usePanelLanguage()];
  return <p className="work-rate">{legends.noDeposit} {MACHINING_STEPS} {legends.payments}</p>;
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
  const legends = colonyLabels[usePanelLanguage()];
  const progress = order.stepsDone / order.stepsTotal;
  const waiting = order.status === 'no_line' || order.status === 'starved';
  const state =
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
          {order.stepsDone}/{order.stepsTotal}
        </b>
      </span>
      <span
        role="progressbar"
        aria-label={legends.paymentsMade}
        aria-valuenow={order.stepsDone}
        aria-valuemin={0}
        aria-valuemax={order.stepsTotal}
        className="work-meter__strip"
      >
        <span style={{ width: 100 * progress + '%' }} />
      </span>
      {details && (
        <>
          {waiting && (
            <small>
              {order.status === 'no_line'
                ? legends.restoreAnActiveL3Industry
                : legends.supplyEveryListedMaterialTo}
            </small>
          )}
          <small>{legends.nextPayment}</small>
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
    <small className="cmd-item-eta">{legends.eta} {formatWatch(lang, Date.parse(ticket.completesAt), true, false)}</small>
  );
}
