/** @spec docs/BACKLOG.md#O1-53 | docs/MANUAL_PLAN.md §§5/6/10.89 | docs/DESIGN_SYSTEM_APP.md §14.105 */
/** @spec docs/BACKLOG.md#O2-40 | docs/DESIGN_GUIDE.md §§4.2, 6, 11.4 | docs/MANUAL_PLAN.md §§5, 10.97 */
/** @spec docs/BACKLOG.md#O3 | docs/DIPLOMACY.md §1–§6 | docs/DESIGN_GUIDE.md §4/§6/§15 | docs/DESIGN_SYSTEM.md §6/§9 | docs/DESIGN_SYSTEM_APP.md §5/§6 | docs/MANUAL_PLAN.md §5. */
import {
  GOVERNANCE_PRIVILEGE_CAP, HAIL_WINDOW_REAL_HOURS, PINGS_PER_DAY, BASE_SHARE_SLOTS,
  DIPLOMATIC_BONUS_PINGS, DIPLOMATIC_BONUS_SHARES, BANNER_GRACE_HOURS, TABLE_NAME_MAX,
  MESSAGE_HISTORY, MESSAGE_MAX_CHARS, CHARTER_CELLS, CHARTER_FOUNDERS, CHARTER_NAME_MIN,
  CHARTER_NAME_MAX, CHARTER_TAG_MIN, CHARTER_TAG_MAX, INTEL_TIER_STRATEGIC,
  INTEL_TIER_DEEP_SIGHT, DOCK_RESERVED_SELF_MAX,
  DOCK_DWELL_HOURS_DEFAULT, DOCK_DWELL_HOURS_MIN, DOCK_DWELL_HOURS_MAX,
  LANDING_WEAR_FRACTION, NEIGHBOUR_PC, MIN_CREW, SHIP_RETRIEVE_HOURS, COMBAT,
  EXCHANGE_MIN_T, EXCHANGE_MAX_T,
  RESEARCH_CENTER_DISCOUNT, SPECIALITY_MAX_ROLL, specialityHails, MAX_RESEARCH_DISCOUNT,
  INSTANT_RETOOL_WINDOW_HOURS, governancePrivileges, diplomaticAllowance, BUILD_HOURS_BY_LEVEL,
  type Archetype,
} from '@atg/shared';

function stack(archetype: Archetype, n: number) {
  return governancePrivileges(Array.from({ length: n }, () => archetype));
}

export const diplomacyFacts = {
  windowHours: HAIL_WINDOW_REAL_HOURS,
  hails: PINGS_PER_DAY,
  slots: BASE_SHARE_SLOTS,
  addHails: DIPLOMATIC_BONUS_PINGS,
  addSlots: DIPLOMATIC_BONUS_SHARES,
  allowance: diplomaticAllowance,
  levels: BUILD_HOURS_BY_LEVEL.length,
  messageLength: MESSAGE_MAX_CHARS,
  messages: MESSAGE_HISTORY,
  tableLength: TABLE_NAME_MAX,
  founders: CHARTER_FOUNDERS,
  cells: CHARTER_CELLS,
  titleLength: [CHARTER_NAME_MIN, CHARTER_NAME_MAX],
  tagLength: [CHARTER_TAG_MIN, CHARTER_TAG_MAX],
  bannerHours: BANNER_GRACE_HOURS,
  strategic: INTEL_TIER_STRATEGIC,
  deep: INTEL_TIER_DEEP_SIGHT,
  receiptT: COMBAT.receiptLimitT,
  reportPrice: [EXCHANGE_MIN_T, EXCHANGE_MAX_T],
  earlyDays: COMBAT.shieldDays,
  impoundHours: COMBAT.impoundHours,
  reserveLimit: DOCK_RESERVED_SELF_MAX,
  stayDefault: DOCK_DWELL_HOURS_DEFAULT,
  stayLimits: [DOCK_DWELL_HOURS_MIN, DOCK_DWELL_HOURS_MAX],
  distance: NEIGHBOUR_PC,
  wear: LANDING_WEAR_FRACTION,
  crew: MIN_CREW,
  retrieveHours: SHIP_RETRIEVE_HOURS,
  scienceCentreRate: RESEARCH_CENTER_DISCOUNT,
  scientistLimit: SPECIALITY_MAX_ROLL,
  diplomatHails: specialityHails(SPECIALITY_MAX_ROLL),
  scienceLimit: MAX_RESEARCH_DISCOUNT,
  retoolWindowHours: INSTANT_RETOOL_WINDOW_HOURS,
  maxVoices: GOVERNANCE_PRIVILEGE_CAP,
  branches: Array.from({ length: GOVERNANCE_PRIVILEGE_CAP }, (_v, i) => ({
    voices: i + 1,
    buildTime: stack('industrialist', i + 1).industrialDuration,
    armyInterval: stack('militarist', i + 1).militaryInterval,
    riskDivisor: 1 / stack('civic', i + 1).settlerRisk,
    illnessRate: stack('civic', i + 1).illnessDecay,
    tradeLimit: stack('mercantile', i + 1).mercantileLimit,
    research: stack('scientific', i + 1).scientificDiscount,
    extraHails: stack('diplomatic', i + 1).extraPings,
    extraSlots: stack('diplomatic', i + 1).extraShares,
  })),
} as const;
