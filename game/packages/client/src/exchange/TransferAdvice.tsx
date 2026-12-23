/** @spec docs/BACKLOG.md#O3 | docs/EXCHANGE.md §9 | docs/DESIGN_GUIDE.md §18 | docs/MANUAL_PLAN.md §6 */
import { useEffect, useState } from 'react';
import { type TradeAllowance } from '@atg/shared';
import { call } from '../api';
import { exchangeText as t } from './en';

export function projectedBalance(amount: number, fuel: boolean) {
  if (!fuel || Math.abs(amount) < 0.01) return String(Number(amount.toFixed(6)));
  return amount.toFixed(2);
}

export function TransferAdvice() {
  const [record, update] = useState<TradeAllowance>();
  useEffect(() => {
    let stale = false;
    void call<TradeAllowance>('GET', '/exchange/allowance').then(
      (receipt) => {
        if (!stale) update(receipt);
      },
      () => {
        /* A conditional warning remains in place. */
      },
    );
    return () => {
      stale = true;
    };
  }, []);
  return (
    <span aria-live="polite">
      {!record
        ? t.unconfirmed
        : record.protected
          ? t.warning
          : record.remainingT == null
            ? t.unrestricted
            : null}
      {record?.remainingT != null && (
        <>
          {' '}
          {t.receivePrefix} {Number((Math.floor(record.remainingT * 1e6 + 1e-8) / 1e6).toFixed(6))} T{' '}
          {t.receiveSuffix}
        </>
      )}
    </span>
  );
}
