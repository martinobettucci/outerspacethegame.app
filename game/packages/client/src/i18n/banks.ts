/** @spec docs/BACKLOG.md#O1-40 | docs/DESIGN_SYSTEM_APP.md §§14.47/14.54 | docs/BROADCAST.md §7.4 | docs/OVERHAUL.md §O1.40 | docs/MANUAL_PLAN.md §10.32 */
import type { Language } from './terms';
const en = {
  Flight: 'Flight instruments',
  Berth: 'Port & resupply',
  Hold: 'Cargo & equipment',
  Cabin: 'Passengers & settlement',
  Trade: 'Trade & standing orders',
  Systems: 'Machinery & field work',
};
const fr: typeof en = {
  Flight: 'Instruments de vol',
  Berth: 'Port et ravitaillement',
  Hold: 'Fret et équipement',
  Cabin: 'Passagers et colonisation',
  Trade: 'Commerce et ordres permanents',
  Systems: 'Machines et opérations sur site',
};
export type Bank = keyof typeof en;
export const bankHeadings = { en, fr };
export const bankKeys: Record<Language, Record<Bank, string>> = {
  en: {
    Flight: 'Flight',
    Berth: 'Berth',
    Hold: 'Hold',
    Cabin: 'Cabin',
    Trade: 'Trade',
    Systems: 'Systems',
  },
  fr: {
    Flight: 'Vol',
    Berth: 'Quai',
    Hold: 'Soute',
    Cabin: 'Cabine',
    Trade: 'Commerce',
    Systems: 'Systèmes',
  },
};
export const establishing = { en: 'Colony establishment', fr: 'Fondation de colonie' };
