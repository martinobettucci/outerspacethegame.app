/** @verifies docs/BACKLOG.md#O2-40 | docs/MANUAL_PLAN.md §10.97 */
/** @verifies docs/BACKLOG.md#O3-3 | docs/EXCHANGE.md §2/3/7/8 | docs/DESIGN_GUIDE.md §3.5/6 | docs/MANUAL_PLAN.md §5 */
/** @verifies docs/BACKLOG.md#O6-54 | docs/DESIGN_GUIDE.md §1 | docs/MANUAL_PLAN.md §10.100 */
/** @spec docs/BACKLOG.md#O3 | docs/EXCHANGE.md §1–§6 | docs/DESIGN_GUIDE.md §3.5, §6, §11, §18 | docs/MANUAL_PLAN.md §1–§6 | docs/DESIGN_SYSTEM.md §6–§9 | docs/DESIGN_SYSTEM_APP.md §5/§5.1/§7/§9 */
/** @verifies docs/BACKLOG.md#O3 | docs/EXCHANGE.md §3–§7 | docs/MANUAL_PLAN.md §2/§6 | docs/DESIGN_GUIDE.md §11.1–§11.5 */
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import * as shared from '@atg/shared';
import { ExchangeCodexSection, exampleSale } from './exchange';
import { codexEn as c } from './strings';

describe('Market Codex', () => {
  const section = renderToStaticMarkup(<ExchangeCodexSection.Body />);
  const label = c.exchange.facts;
  it('displays the live commerce, protection, production and auction constants', () => {
    const rows = new Map(Array.from(section.matchAll(
      /<li class="ls-codex-fact"><span>([^<]+)<\/span><strong>([^<]+)<\/strong><\/li>/g,
    ), (match) => [match[1], match[2]]));
    const sizes = (stock: Record<'s' | 'm' | 'l' | 'items', number>) =>
      `${stock.s} S · ${stock.m} M · ${stock.l} L · ${stock.items} items`;
    const pct = (n: number) => `${Math.round(100 * n)}%`;
    expect(Object.fromEntries(rows)).toEqual({
      [label.shield]: `${shared.COMBAT.receiptLimitT} T`,
      [label.age]: `${shared.COMBAT.shieldDays} real days`,
      [label.starter]: `${shared.COMBAT.starterBindDays} real days`,
      [label.slots]: Object.values(shared.MARKET_SLOTS_BY_LEVEL).join(' / '),
      [label.reprice]: `${shared.REPRICE_MIN_INTERVAL_MS / 1000} real seconds`,
      [label.proposal]: String(shared.MANUAL_OFFER_PER_ITEM_MAX),
      [label.daily]: String(shared.MANUAL_OFFER_DAILY_MAX),
      [label.expiry]: `${shared.MANUAL_OFFER_TTL_HOURS} real hours`,
      [label.minimum]: `${shared.AMM_MIN_RESERVE_T} T`,
      [label.provider]: `${shared.AMM_FEE_LP_BP} / ${shared.AMM_FEE_LP_BP_L3} bp`,
      [label.house]: `${shared.AMM_FEE_HOUSE_BP} bp`,
      [label.casino]: pct(shared.CASINO_HOUSE_BONUS),
      [label.district]: pct(shared.COMMERCE_DAILY_BONUS),
      [label.hover]: String(shared.MAX_AUTO_TRADE_RULES),
      [label.ceiling]: `×${shared.AUTO_TRADE_MAX_COST_PER_T}`,
      [label.buffer]: sizes(shared.FREE_GROUND_BUFFER),
      [label.room]: sizes(shared.WAREHOUSE_L1_CAPACITY),
      [label.bond]: pct(shared.AUCTION_BOND_RATE),
      [label.upgrade]: `L${shared.AUCTION_MARKET_LEVEL}`,
      [label.duration]: `${shared.AUCTION_HOURS.join(' / ')} game hours`,
      [label.bump]: pct(shared.AUCTION_SECOND_PRICE_BUMP),
      [label.relist]: `${shared.AUCTION_RELIST_HOURS} game hours`,
      [label.pod]: `${shared.POD_MIN_ACCOUNT_AGE_DAYS} game days`,
      [label.opens]: String(shared.POD_DAILY_CAP),
      [label.lock]: `${shared.POD_NPC_ACCOUNT_BIND_DAYS} real days`,
      [label.trim]: pct(shared.POD_TRIM_FRACTION),
      [label.base]: `${shared.POD_PRICE_BASE_T} / ${shared.POD_PRICE_FLOOR_T} T`,
      [label.exponent]: String(shared.POD_PRICE_EXPONENT),
      ...Object.fromEntries(Object.entries(shared.RARITY_TIER_INDEX).map(([rarity, tier]) =>
        [rarity, shared.STAT_ROLL_RANGE.map((luck) => pct(shared.RARITY_BASELINE_BONUS * tier * luck)).join(' – ')])),
    });
  });
  it('explains every speciality and where it works', () => {
    const { lead, post, best, roles } = c.exchange.specialities;
    for (const line of [lead, post, best, ...Object.values(roles).filter((x) => typeof x === 'string'),
      roles.diplomat(100 / shared.SPECIALITY_HAILS_PER_ROLL)]) expect(section).toContain(line);
    expect(section.match(/<dt>/g)).toHaveLength(Object.keys(shared.ROLE_STAT).length);
  });
  it('says what part of a pilot figure comes off the risk of a crossing', () => {
    expect(section).toContain(c.exchange.specialities.roles.pilot(shared.SETTLER_DRAW_DIVISOR,
      `${shared.SETTLER_TRIP_RISK_BASE * 100}%`));
  });
  it('keeps actionable prose visible and the exact values behind a native disclosure', () => {
    expect(ExchangeCodexSection.id).toBe('exchange');
    expect(section).toContain(c.exchange.claims);
    expect(section).toContain(c.exchange.barter);
    expect(section).toContain('class="ls-codex-exact"><summary>Exact rule &amp; formula</summary>');
    expect(section).toContain(`min="${shared.EXCHANGE_MIN_T}" max="${shared.EXCHANGE_MAX_T}"`);
  });
  it('prices a local example using the same settlement and capped refund as the market', () => {
    expect(exampleSale(1, 10, 4)).toMatchObject({ earlier: true, price: '4.2', unused: '5.8' });
    expect(exampleSale(1, 4, 4)).toMatchObject({ earlier: true, price: '4', unused: '0' });
    expect(exampleSale(1, 4, 4.1)).toMatchObject({ earlier: false, price: '4.1', unused: '0' });
    expect(exampleSale(5, 6, 4)).toBeNull();
    expect(exampleSale(NaN, 5, 4)).toBeNull();
  });
});
