/** @spec docs/BACKLOG.md#O1-115 | docs/MANUAL_PLAN.md §10.182 */
/** @spec docs/BACKLOG.md#O1-113 | docs/MANUAL_PLAN.md §10.178 | docs/DESIGN_GUIDE.md §11.4 | docs/DESIGN_SYSTEM_APP.md §14.200 */
/** The recruitment passage: what a pod is, how to read its price, why it may be closed. */
import { useEffect, useState } from 'react';
import { BASIC_RESOURCES, type ResourceId } from '@atg/shared';
import { api } from '../api';
import { localeFor, term } from '../i18n/catalogue';
import { routeValue } from '../i18n/issuedNames';
import { ofGood, tonnes } from '../recruit/figures';
import { CODEX_FACTS } from './facts';
import { useBook } from './language';

const f = CODEX_FACTS.exchange;
type Prices = Partial<Record<ResourceId, number>>;
type Priced = { good: ResourceId; price: number };

/** The dearest and the cheapest basic material. The example names no other good. */
export function podExample(prices: Prices): { dear: Priced; cheap: Priced } | null {
  const rows: Priced[] = BASIC_RESOURCES.flatMap((good) => {
    const price = prices[good];
    return price === undefined ? [] : [{ good, price }];
  }).sort((a, b) => b.price - a.price);
  return rows.length ? { dear: rows[0]!, cheap: rows.at(-1)! } : null;
}

/** The prices served now. Without them the rule is told with no figure. */
function Example() {
  const {
    c: { exchange: { recruit: text } },
    lang,
  } = useBook();
  const [prices, setPrices] = useState<Prices | null>(null);
  useEffect(() => {
    let cancelled = false;
    api
      .podPrices()
      .then((list) => !cancelled && setPrices(list.prices))
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, []);
  const found = prices && podExample(prices);
  if (!found) return null;
  const side = ({ good, price }: Priced) =>
    ({ price: tonnes(lang, price), name: term(lang, good), of: ofGood(lang, good) });
  return (
    <p className="ls-book-pod-example">
      {found.dear.price === found.cheap.price
        ? text.same(side(found.cheap))
        : text.example(side(found.dear), side(found.cheap))}
    </p>
  );
}

export function RecruitGuide() {
  const { c, lang, pct } = useBook();
  const { recruit: text, facts: labels, units: u } = c.exchange;
  const whole = f.podRarity.reduce((sum, row) => sum + row.weight, 0);
  const share = (weight: number) =>
    (weight / whole).toLocaleString(localeFor(lang), { style: 'percent', maximumFractionDigits: 1 });
  const rules: [string, string][] = [
    [labels.trim, pct(f.podTrim)],
    [labels.base, `${routeValue(f.podBaseT, lang)} / ${routeValue(f.podFloorT, lang)} ${u.tonnes}`],
    [labels.exponent, routeValue(f.podExponent, lang)],
  ];
  return (
    <>
      <p>{text.what}</p>
      <p>{text.chances(f.podRarity.map((row) => `${term(lang, row.rarity)} ${share(row.weight)}`).join(', '))}</p>
      <p>{text.bound(f.podBindDays)}</p>
      <p>{text.tiles}</p>
      <p>{text.why}</p>
      <Example />
      <p>{text.counts}</p>
      <p>{text.grace(f.podGraceMs / 60_000)}</p>
      <p>{text.cap(f.podDaily)}</p>
      <p>{text.closed}</p>
      <ul>
        <li>{text.short}</li>
        <li>{text.spent}</li>
        <li>{text.sealed}</li>
        <li>{text.young(f.podAgeDays)}</li>
      </ul>
      <details className="ls-codex-exact">
        <summary>{c.exactRuleToggle}</summary>
        <div className="ls-codex-exact__body">
          <p>{labels.podRule}</p>
          <ul className="ls-codex-facts">
            {rules.map(([label, value]) => (
              <li className="ls-codex-fact" key={label}>
                <span>{label}</span>
                <strong>{value}</strong>
              </li>
            ))}
          </ul>
        </div>
      </details>
    </>
  );
}
