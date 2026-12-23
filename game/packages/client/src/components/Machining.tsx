/** @spec docs/BACKLOG.md#O1 | docs/DESIGN_SYSTEM_APP.md §14.6–§14.7 | docs/OVERHAUL.md §O6.7 | docs/MANUAL_PLAN.md §6 */
/** @spec docs/BACKLOG.md#O6 | docs/OVERHAUL.md §O6.7 | docs/MASTER_PLAN.md §W7 | docs/COMBAT.md §6 | docs/DESIGN_GUIDE.md §5 */
import { BUILDINGS, MACHINING_STEPS, type MachiningOrder, type ProductionTicket } from '@atg/shared';
import type { PlanetDetail } from '../api';
import { ResourceCost } from './InventoryVisuals';
import { OperationTimer } from './OperationTimer';

export function enablesMachining(planet: Pick<PlanetDetail, 'buildings'>) {
  return planet.buildings.some(
    (b) => b.status === 'active' && b.level >= 3 && !!BUILDINGS[b.key].batchesPerDayByLevel,
  );
}
export function Installments() {
  return <p className="work-rate">No deposit · {MACHINING_STEPS} payments</p>;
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
  const progress = order.stepsDone / order.stepsTotal;
  const waiting = order.status === 'no_line' || order.status === 'starved';
  const state =
    order.status === 'no_line'
      ? 'L3 line needed'
      : order.status === 'starved'
        ? 'Awaiting stock'
        : order.status === 'queued'
          ? 'Queue · ' + order.position
          : 'Machining';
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
        aria-label="Payments made"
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
                ? 'Restore an active L3 industry to resume.'
                : 'Supply every listed material to restart this line.'}
            </small>
          )}
          <small>Next payment</small>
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
  return ticket.order ? (
    <ProgressLine order={ticket.order} label={label} details={details} />
  ) : (
    <OperationTimer completesAt={ticket.completesAt} label={label} tone="violet" compact />
  );
}

export function TicketFooter({ ticket }: { ticket: ProductionTicket }) {
  return ticket.order ? (
    <ProgressLine order={ticket.order} />
  ) : (
    <small className="cmd-item-eta">ETA {new Date(ticket.completesAt).toLocaleTimeString('en-US')}</small>
  );
}
