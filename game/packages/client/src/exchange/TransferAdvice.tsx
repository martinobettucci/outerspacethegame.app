/** @spec docs/BACKLOG.md#O1-74 | docs/DAT.md §14.110 | docs/DESIGN_SYSTEM_APP.md §14.128 */
/** @spec docs/BACKLOG.md#O1-40 | docs/DESIGN_SYSTEM_APP.md §§14.47/14.54 | docs/BROADCAST.md §7.4 | docs/OVERHAUL.md §O1.40 | docs/MANUAL_PLAN.md §10.32 */
/** @spec docs/BACKLOG.md#O3 | docs/EXCHANGE.md §9 | docs/DESIGN_GUIDE.md §18 | docs/MANUAL_PLAN.md §6 */
import { useEffect, useState } from 'react';
import { type TradeAllowance } from '@atg/shared';
import { call } from '../api';
import { usePortText } from './portText';
import { useLanguage } from '../i18n/session';
import { routeValue } from '../i18n/issuedNames';
import { drawnFigure } from '../i18n/engravings';


export function projectedBalance(amount: number, fuel: boolean, lang: 'en' | 'fr' = 'en') {
  if (!fuel || Math.abs(amount) < 0.01) return routeValue(Number(amount.toFixed(6)), lang);
  return drawnFigure(amount.toFixed(2), lang);
}

export function TransferAdvice() {
  const {exchangeText: t}=usePortText();
  const lang = useLanguage();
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
          {t.receivePrefix} {routeValue(Number((Math.floor(record.remainingT * 1e6 + 1e-8) / 1e6).toFixed(6)), lang)} T{' '}
          {t.receiveSuffix}
        </>
      )}
    </span>
  );
}
