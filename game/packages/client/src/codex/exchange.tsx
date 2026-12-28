/** @spec docs/BACKLOG.md#O3-14 | docs/EXCHANGE.md §13 | docs/DAT.md §14.179 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.179 | docs/MANUAL_PLAN.md §10.156 */
/** @spec docs/BACKLOG.md#O3-9 | docs/EXCHANGE.md §§11.4, 11.7, 12 | docs/DESIGN_GUIDE.md §3.5 | docs/DAT.md §14.162 | docs/MANUAL_PLAN.md §10.142 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.164 */
/** @spec docs/BACKLOG.md#O2-47 | docs/FLIGHT.md §29 | docs/DESIGN_SYSTEM.md §§6,9 | docs/DESIGN_SYSTEM_APP.md §14.165 | docs/MANUAL_PLAN.md §10.143 */
/** @spec docs/BACKLOG.md#O3-12 | docs/EXCHANGE.md §11.7 | docs/DESIGN_SYSTEM.md §§6, 8, 9 | docs/DESIGN_SYSTEM_APP.md §14.132 | docs/MANUAL_PLAN.md §10.115 */
/** @spec docs/BACKLOG.md#O1-85 | docs/DESIGN_SYSTEM_APP.md §14.139 | docs/MANUAL_PLAN.md §10.122 */
/** @spec docs/BACKLOG.md#O3-8 | docs/EXCHANGE.md §11.7 | docs/MANUAL_PLAN.md §10.115 */
/** @spec docs/BACKLOG.md#O1-74 | docs/DAT.md §14.110 | docs/DESIGN_SYSTEM_APP.md §14.128 | docs/MANUAL_PLAN.md §10.110 */
/** @spec docs/BACKLOG.md#O3-8 | docs/EXCHANGE.md §11 | docs/MANUAL_PLAN.md §10.106 */
/** @spec docs/BACKLOG.md#O1-68 | docs/MANUAL_PLAN.md §10.101 | docs/GAME_BOOK.md §12 */
/** @spec docs/BACKLOG.md#O2-40 | docs/DESIGN_GUIDE.md §§4.2, 6, 11.4 | docs/MANUAL_PLAN.md §§5, 10.97 */
/** @spec docs/BACKLOG.md#O1-52 | docs/BACKLOG.md#O1-62 | docs/DESIGN_SYSTEM_APP.md §14.109 | docs/DAT.md §14.93 | docs/MANUAL_PLAN.md §10.93 */
/** @spec docs/BACKLOG.md#O6-54 | docs/DESIGN_GUIDE.md §1 | docs/MANUAL_PLAN.md §10.100 */
/** @spec docs/BACKLOG.md#O1-53 | docs/MANUAL_PLAN.md §3/§5/§10.75 | docs/DESIGN_SYSTEM_APP.md §14.93 | docs/DAT.md §14.78 */
/** @spec docs/BACKLOG.md#O3-3 | docs/EXCHANGE.md §2/3/7/8 | docs/DESIGN_GUIDE.md §3.5/6 | docs/MANUAL_PLAN.md §5 */
/** @spec docs/BACKLOG.md#O1-40 | docs/DESIGN_SYSTEM_APP.md §§14.47/14.54 | docs/BROADCAST.md §7.4 | docs/OVERHAUL.md §O1.40 | docs/MANUAL_PLAN.md §10.32 */
/** @spec docs/BACKLOG.md#O3 | docs/EXCHANGE.md §1–§6 | docs/DESIGN_GUIDE.md §3.5, §6, §11, §18 | docs/MANUAL_PLAN.md §1–§6 | docs/DESIGN_SYSTEM.md §6–§9 | docs/DESIGN_SYSTEM_APP.md §5/§5.1/§7/§9 */
import { lineGuide } from '../i18n/lineStops';
import { useState } from 'react';
import { Scale } from 'lucide-react';
import { ANNOUNCEMENT_DAYS, ANNOUNCEMENT_LIMIT, ANNOUNCEMENT_PAGE, KG_PER_TONNE, clearSealedSale, validExchangeQuantity } from '@atg/shared';
import { levelMark, term, titleTerm } from '../i18n/catalogue';
import { useBook } from './language';
import { fuelGuide } from '../i18n/fuelLimitLabels';
import { Passage } from './help';
import { CODEX_FACTS } from './facts';
import { codexEn as c } from './strings';
import './exchange.css';
import { routeValue } from '../i18n/issuedNames';

const f = CODEX_FACTS.exchange;
function marketRules({ c, pct, lang }: ReturnType<typeof useBook>) {
  const text = c.exchange;
  const u = text.units;
  const labels = text.facts;
  const time = (n: number) => `${n} ${u.days}`;

  const sizes = (stock: Record<'s' | 'm' | 'l' | 'items', number>) =>
    `${stock.s} S · ${stock.m} M · ${stock.l} L · ${stock.items} ${u.items}`;
  const rules: [string, string | number][] = [
    [labels.shield, `${routeValue(f.receiptLimitT, lang)} ${u.tonnes}`],
    [labels.age, time(f.protectionDays)],
    [labels.starter, time(f.starterBindDays)],
    [labels.slots, Object.values(f.slots).join(' / ')],
    [labels.reprice, `${routeValue(f.priceIntervalMs / 1000, lang)} ${u.seconds}`],
    [labels.proposal, f.proposalPerItem],
    [labels.daily, f.proposalDaily],
    [labels.expiry, `${f.proposalHours} ${u.hours}`],
    [labels.minimum, `${routeValue(f.seedMinimumT, lang)} ${u.tonnes}`],
    [labels.provider, `${f.providerBp} / ${f.upgradedProviderBp} ${u.bp}`],
    [labels.house, `${f.houseBp} ${u.bp}`],
    [labels.casino, pct(f.casinoBonus)],
    [labels.district, pct(f.commerceBonus)],
    [labels.hover, f.hoverRules],
    [labels.ceiling, `×${routeValue(f.hoverMultiplier, lang)}`],
    [labels.buffer, sizes(f.buffer)],
    [labels.room, sizes(f.room)],
    [labels.bond, pct(f.bondRate)],
    [labels.upgrade, levelMark(lang, f.biddingLevel)],
    [labels.duration, `${f.biddingHours.join(' / ')} ${u.duration}`],
    [labels.bump, pct(f.secondBump)],
    [labels.relist, `${f.relistHours} ${u.duration}`],
    [labels.pod, `${f.podAgeDays} ${u.gameDays}`],
    [labels.opens, f.podDaily],
    [labels.lock, time(f.podBindDays)],
    [labels.trim, pct(f.podTrim)],
    [labels.base, `${routeValue(f.podBaseT, lang)} / ${routeValue(f.podFloorT, lang)} ${u.tonnes}`],
    [labels.exponent, routeValue(f.podExponent, lang)],
  ];

  return { text, u, rules, labels };
}
const formats = {
  en: new Intl.NumberFormat('en-US', { maximumFractionDigits: 8 }),
  fr: new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 8 }),
};
export function exampleSale(reserveT: number, early: number, late: number, lang: 'en' | 'fr' = 'en') {
  const fmt = formats[lang];
  if (![reserveT, early, late].every(validExchangeQuantity) || Math.min(early, late) < reserveT)
    return null;
  const result = clearSealedSale(reserveT, [
    { playerId: 'earlier', maxT: early, placedAtMs: 0 },
    { playerId: 'later', maxT: late, placedAtMs: 1 },
  ]);
  const unused = result.refunds.find((r) => r.playerId === result.winnerId)?.tons ?? 0;
  return {
    earlier: result.winnerId === 'earlier',
    price: fmt.format(result.priceT),
    unused: fmt.format(unused),
  };
}

/** A local calculation only. No account data or privileged market book is read. */
function SealedCalculator() {
  const {
      c: { exchange: text },
      lang,
    } = useBook(),
    u = text.units;
  const [values, setValues] = useState(['', '', '']);
  const result = exampleSale(Number(values[0]), Number(values[1]), Number(values[2]), lang);
  return (
    <fieldset className="ls-book-sale">
      <legend>{text.exampleTitle}</legend>
      <p>{text.exampleLead}</p>
      <div>
        {[text.reserve, text.earlier, text.later].map((label, index) => (
          <label key={label}>
            <span>{label}</span>
            <input
              type="number"
              step="any"
              min={f.minOrderT}
              max={f.maxOrderT}
              inputMode="decimal"
              autoComplete="off"
              value={values[index]}
              onChange={(e) => {
                const value = e.target.value;
                setValues((prior) => prior.map((v, i) => (i === index ? value : v)));
              }}
            />
          </label>
        ))}
      </div>
      <output aria-live="polite">
        {result ? (
          <>
            <strong>{result.earlier ? text.first : text.second}</strong>
            <span>
              {text.price} · {result.price} {u.tonnes}
            </span>
            <span>
              {text.unused} · {result.unused} {u.tonnes}
            </span>
          </>
        ) : (
          values.every(Boolean) && text.invalid
        )}
      </output>
    </fieldset>
  );
}

/** The six specialities. The words follow the table that the server applies. */
function Specialities() {
  const { c, lang, pct } = useBook();
  const text = c.exchange.specialities;
  const { diplomat, pilot, ...others } = text.roles;
  const roles = { ...others, pilot: pilot(f.pilotDivisor, pct(f.crossingRisk)), diplomat: diplomat(f.pointsPerHail) };
  return (
    <>
      <Passage topic="specialities" />
      <p>{text.look}</p>
      <p>{text.lead}</p>
      <p>{text.post}</p>
      <dl className="ls-book-roles">
        {(Object.keys(text.roles) as (keyof typeof roles)[]).map((role) => (
          <div key={role}>
            <dt>{titleTerm(lang, role)}</dt>
            <dd>{roles[role]}</dd>
          </div>
        ))}
      </dl>
      <p>{text.best}</p>
      <ul className="ls-codex-facts" aria-label={text.draw}>
        <li className="ls-codex-fact"><span>{text.draw}</span></li>
        {f.draws.map(({ rarity, range }) => (
          <li className="ls-codex-fact" key={rarity}>
            <span>{term(lang, rarity)}</span>
            <strong>{range.map(pct).join(' – ')}</strong>
          </li>
        ))}
      </ul>
    </>
  );
}

function ExchangeBody() {
  const book = useBook(),
    { c } = book;
  const { text, rules, labels } = marketRules(book);
  return (
    <div className="ls-book-exchange">
      <p>{text.lead}</p>
      <p>{c.purpose}</p>
      <p className="ls-codex-warn">{text.protection}</p>
      <Passage topic="census" />
      <p>{text.census}</p>
      <Passage topic="recruit" />
      <p>{text.recruit}</p>
      <Specialities />
      <Passage topic="pairs" />
      <p>{text.pairs}</p>
      <p>{text.terms}</p>
      <p>{text.pools}</p>
      <Passage topic="warehouse" />
      <p>{text.warehouse}</p>
      <p>{text.automatic}</p>
      <Passage topic="proposals" />
      <p>{text.barter}</p>
      <Passage topic="hospitality" />
      <p>{text.hospitality}</p>
      <Passage topic="fuelRates" />
      <p>{text.fuel}</p>
      <p>{text.fuelWhere}</p>
      <p>{fuelGuide[book.lang].now}</p>
      <p>{text.fuelOffer}</p>
      <p>{text.fuelSale}</p>
      <p>{text.fuelSealed}</p>
      <p>{text.fuelStock}</p>
      <p>{lineGuide[book.lang].fuel}</p>
      <p>{text.fuelRates(f.fuelRateMin, f.fuelRateMax)}</p>
      <Passage topic="orders" />
      <p>{text.hover}</p>
      <p>{fuelGuide[book.lang].set}</p>
      <p>{fuelGuide[book.lang].keep}</p>
      <p>{fuelGuide[book.lang].order}</p>
      <p>{text.guard(f.hoverMultiplier)}</p>
      <p>{text.orderFuel}</p>
      <Passage topic="sales" />
      <p>{text.listing}</p>
      <p>{text.world}</p>
      <p>{text.auction}</p>
      <p>{text.pricing}</p>
      <SealedCalculator />
      <p>{text.history}</p>
      <Passage topic="collect" />
      <p>{text.claims}</p>
      <p>{text.vehicles}</p>
      <Passage topic="positions" />
      <p>{text.shares}</p>
      <Passage topic="announcements" />
      <p>{text.announcements.post(ANNOUNCEMENT_DAYS.map(n => book.count(n)).join(' · '), book.count(ANNOUNCEMENT_LIMIT))}</p>
      <p>{text.announcements.mass(book.count(KG_PER_TONNE))}</p>
      <p>{text.announcements.find(book.count(ANNOUNCEMENT_PAGE))}</p>
      <p>{text.announcements.reach}</p>
      <p>{text.announcements.hail}</p>
      <details className="ls-codex-exact">
        <summary>{c.exactRuleToggle}</summary>
        <div className="ls-codex-exact__body">
          <p>{labels.poolRule}</p>
          <p>{labels.appraisal}</p>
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
    </div>
  );
}

export const ExchangeCodexSection = {
  id: 'exchange',
  translated: true,
  title: c.exchange.title,
  icon: <Scale size={16} aria-hidden />,
  Body: ExchangeBody,
} as const;
