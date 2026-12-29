/** @spec docs/BACKLOG.md#O1-107 | docs/BACKLOG.md#O5-39 | docs/DAT.md §14.180 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.190 | docs/MANUAL_PLAN.md §10.168 */
/** One order at a time from a desk of a world, then a fresh reading of it. */
import { useState } from 'react';

export type SendOrder = (order: () => Promise<unknown>) => void;

export function useWorldOrder(onOrdered?: () => unknown): { busy: boolean; problem: unknown; send: SendOrder } {
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<unknown>(null);
  const send: SendOrder = async (order) => {
    if (busy) return;
    setBusy(true);
    setProblem(null);
    try {
      await order();
      await onOrdered?.();
    } catch (error) {
      setProblem(error);
    } finally {
      setBusy(false);
    }
  };
  return { busy, problem, send };
}
