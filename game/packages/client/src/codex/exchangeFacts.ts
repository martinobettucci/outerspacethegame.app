/** @spec docs/BACKLOG.md#O3-8 | docs/EXCHANGE.md §11 | docs/MANUAL_PLAN.md §10.106 */
/** @spec docs/BACKLOG.md#O2-40 | docs/DESIGN_GUIDE.md §§4.2, 6, 11.4 | docs/MANUAL_PLAN.md §§5, 10.97 */
/** @spec docs/BACKLOG.md#O3-3 | docs/EXCHANGE.md §2/3/7/8 | docs/DESIGN_GUIDE.md §3.5/6 | docs/MANUAL_PLAN.md §5 */
/** @spec docs/BACKLOG.md#O3 | docs/EXCHANGE.md §1–§6 | docs/DESIGN_GUIDE.md §3.5, §6, §11, §18 | docs/MANUAL_PLAN.md §1–§6 | docs/DESIGN_SYSTEM.md §6–§9 | docs/DESIGN_SYSTEM_APP.md §5/§5.1/§7/§9 */
import {
  AMM_FEE_HOUSE_BP, AMM_FEE_LP_BP, AMM_FEE_LP_BP_L3, AMM_MIN_RESERVE_T, AUCTION_BOND_RATE,
  AUCTION_HOURS, AUCTION_MARKET_LEVEL, AUCTION_RELIST_HOURS, AUCTION_SECOND_PRICE_BUMP,
  AUTO_TRADE_MAX_COST_PER_T, FUEL_RATE_MAX, FUEL_RATE_MIN, CASINO_HOUSE_BONUS, COMBAT, COMMERCE_DAILY_BONUS,
  FREE_GROUND_BUFFER, WAREHOUSE_L1_CAPACITY, EXCHANGE_MAX_T, EXCHANGE_MIN_T, MANUAL_OFFER_DAILY_MAX, MANUAL_OFFER_PER_ITEM_MAX,
  MANUAL_OFFER_TTL_HOURS, MARKET_SLOTS_BY_LEVEL, MAX_AUTO_TRADE_RULES,
  POD_DAILY_CAP, POD_MIN_ACCOUNT_AGE_DAYS, POD_NPC_ACCOUNT_BIND_DAYS, POD_PRICE_BASE_T,
  POD_PRICE_EXPONENT, POD_PRICE_FLOOR_T, POD_TRIM_FRACTION, REPRICE_MIN_INTERVAL_MS,
  RARITY_BASELINE_BONUS, RARITY_TIER_INDEX, SPECIALITY_HAILS_PER_ROLL, STAT_ROLL_RANGE, type Rarity,
} from '@atg/shared';

export const EXCHANGE_FACTS = {
  houseBp: AMM_FEE_HOUSE_BP,
  providerBp: AMM_FEE_LP_BP,
  upgradedProviderBp: AMM_FEE_LP_BP_L3,
  seedMinimumT: AMM_MIN_RESERVE_T,
  bondRate: AUCTION_BOND_RATE,
  biddingHours: AUCTION_HOURS,
  biddingLevel: AUCTION_MARKET_LEVEL,
  relistHours: AUCTION_RELIST_HOURS,
  secondBump: AUCTION_SECOND_PRICE_BUMP,
  hoverMultiplier: AUTO_TRADE_MAX_COST_PER_T,
  fuelRateMin: FUEL_RATE_MIN,
  fuelRateMax: FUEL_RATE_MAX,
  buffer: FREE_GROUND_BUFFER,
  room: WAREHOUSE_L1_CAPACITY,
  casinoBonus: CASINO_HOUSE_BONUS,
  protectionDays: COMBAT.shieldDays,
  receiptLimitT: COMBAT.receiptLimitT,
  starterBindDays: COMBAT.starterBindDays,
  commerceBonus: COMMERCE_DAILY_BONUS,
  minOrderT: EXCHANGE_MIN_T,
  maxOrderT: EXCHANGE_MAX_T,
  proposalDaily: MANUAL_OFFER_DAILY_MAX,
  proposalPerItem: MANUAL_OFFER_PER_ITEM_MAX,
  proposalHours: MANUAL_OFFER_TTL_HOURS,
  slots: MARKET_SLOTS_BY_LEVEL,
  hoverRules: MAX_AUTO_TRADE_RULES,
  podDaily: POD_DAILY_CAP,
  podAgeDays: POD_MIN_ACCOUNT_AGE_DAYS,
  podBindDays: POD_NPC_ACCOUNT_BIND_DAYS,
  podBaseT: POD_PRICE_BASE_T,
  podExponent: POD_PRICE_EXPONENT,
  podFloorT: POD_PRICE_FLOOR_T,
  podTrim: POD_TRIM_FRACTION,
  priceIntervalMs: REPRICE_MIN_INTERVAL_MS,
  /** Worst and best figure that a pod can draw, by rarity. */
  draws: (Object.entries(RARITY_TIER_INDEX) as [Rarity, number][]).map(([rarity, tier]) => ({
    rarity,
    range: STAT_ROLL_RANGE.map((luck) => RARITY_BASELINE_BONUS * tier * luck),
  })),
  pointsPerHail: 100 / SPECIALITY_HAILS_PER_ROLL,
} as const;
