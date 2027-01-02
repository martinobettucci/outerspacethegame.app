/** @spec docs/BACKLOG.md#O1-40 | docs/DESIGN_SYSTEM_APP.md §§14.47/14.54 | docs/BROADCAST.md §7.4 | docs/OVERHAUL.md §O1.40 | docs/MANUAL_PLAN.md §10.32 */
/** @spec docs/BACKLOG.md#O3 | docs/EXCHANGE.md §1–§6 | docs/DESIGN_GUIDE.md §6, §11, §18 | docs/DESIGN_SYSTEM.md §6–§9 | docs/DESIGN_SYSTEM_APP.md §5, §5.1, §7–§9, §14 | docs/MANUAL_PLAN.md §5–§6 */
import { useLanguage } from '../i18n/session';
import { useId } from 'react';
import { poolDepth, percentSign, type ExchangeLeg } from '@atg/shared';
import { usePortText } from './portText';



/** The dotted guide is the fee-adjusted marginal return. Every solid point
 * passes its own quantity through the same pools as the live quotation. */
export function PoolDepth({ legs, multiplier }: { legs: ExchangeLeg[]; multiplier: number }) {
  const {exchangeText: t, number, tonnes, resourceName}=usePortText();
  const lang = useLanguage();
  const name = useId();
  const depth = poolDepth(legs, multiplier);
  const first = legs[0], last = legs.at(-1);
  if (!depth || !first || !last) return null;
  const { samples, impact, estimateT } = depth;
  const y = (t: number) => 112 - (100 * t / estimateT);
  const points = samples.map(({ paidT, receivedT }) =>
    `${(10 + paidT / first.gaveT * 500).toFixed(2)},${y(receivedT).toFixed(2)}`).join(' ');
  return <figure className="ex-depth">
    <figcaption className="ex-between">
      <strong>{t.impact}</strong>
      <span>{number(impact * 100)}{percentSign(lang)}</span>
    </figcaption>
    <div className="ex-depth__scale">
      <svg viewBox="0 0 520 124" aria-hidden="true" focusable="false">
        <defs>
          <linearGradient id={name} x2="0" y2="100%">
            <stop stopColor="currentColor" stopOpacity=".4" />
            <stop offset="1" stopColor="currentColor" stopOpacity=".03" />
          </linearGradient>
        </defs>
        <g stroke="currentColor" strokeWidth="1" opacity=".16" fill="none">
          {[12, 37, 62, 87, 112].map((row) => <path key={row} d={`M10 ${row}H510`} />)}
          {[10, 135, 260, 385, 510].map((col) => <path key={col} d={`M${col} 12V112`} />)}
        </g>
        <polygon points={points + ' 510,112'} fill={`url(#${name})`} />
        <path d="M10 112L510 12" stroke="var(--ex-gold)" strokeWidth="2" strokeDasharray="5 6" />
        <polyline fill="none" stroke="currentColor" strokeWidth="2.5" points={points} />
        <g fill="#071624" strokeWidth="2">
          <circle cx="510" cy="12" r="4" stroke="var(--ex-gold)" />
          <circle cx="510" cy={y(last.gotT)} r="5" stroke="currentColor" />
        </g>
      </svg>
      <div className="ex-between"><span>0</span><span>{tonnes(first.gaveT)} {resourceName(first.give)}</span></div>
    </div>
    <div className="ex-depth__legend">
      <div><i aria-hidden />{t.marginal} <strong>{tonnes(estimateT)} {resourceName(last.get)}</strong></div>
      <div><i aria-hidden />{t.actual} <strong>{tonnes(last.gotT)} {resourceName(last.get)}</strong></div>
    </div>
    <small>{t.impactHelp}</small>
  </figure>;
}
