/** @spec docs/BACKLOG.md#O6-91 | docs/DAT.md §14.174 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.175 */
/** @spec docs/BACKLOG.md#O1-74 | docs/DAT.md §14.110 | docs/DESIGN_SYSTEM_APP.md §14.128 */
/** @spec docs/BACKLOG.md#O3-8 | docs/EXCHANGE.md §§11.2, 11.7 | docs/DESIGN_SYSTEM_APP.md §14.124 | docs/MANUAL_PLAN.md §10.106 */
/** @spec docs/BACKLOG.md#O1-52 | docs/BACKLOG.md#O1-62 | docs/DESIGN_SYSTEM_APP.md §14.109 | docs/DAT.md §14.93 */
/** @spec docs/BACKLOG.md#O1-50 | docs/DESIGN_SYSTEM_APP.md §§5, 14.45, 14.55, 14.81 | docs/MANUAL_PLAN.md §5 */
/** @spec docs/BACKLOG.md#O6-34 | docs/DESIGN_GUIDE.md §1 | docs/OVERHAUL.md §O6.34 | docs/DESIGN_SYSTEM_APP.md §14.56 | docs/MANUAL_PLAN.md §10.34 | docs/DAT.md §2.7 */
/** @spec docs/BACKLOG.md#O1-41 | docs/OVERHAUL.md §O1.41 | docs/DAT.md §14.33 | docs/DESIGN_SYSTEM_APP.md §14.55 | docs/MANUAL_PLAN.md §10.33 */
/** @spec docs/BACKLOG.md#O1-40 | docs/DESIGN_SYSTEM_APP.md §§14.47/14.54 | docs/BROADCAST.md §7.4 | docs/OVERHAUL.md §O1.40 | docs/MANUAL_PLAN.md §10.32 */
import { wallDelay } from '../hooks/devClock';
import { localFleet, localHull } from '../i18n/issuedNames';
import { formatWatch } from '../i18n/displayUnits';
import { problemText } from '../i18n/problems';
import { titleTerm, levelMark } from '../i18n/catalogue';
import {
  GEAR,
  RESOURCES,
  exchangeDeadline,
  type ExchangeBoard,
  type ExchangeParcel,
  type ExchangeShip,
  type ResourceBundle,
  type ResourceId,
} from '@atg/shared';
import { useLanguage } from '../i18n/session';
import { resourceName as material, type Language } from '../i18n/terms';
import { exchangeText, type PortCopy } from './en';
import { marketFr } from './fr';
import { pauseWords } from '../i18n/devClock';
import { asReal, remainingPair, span } from '../hooks/durations';
import { packAfter } from './desk';
import { drawnFigure } from '../i18n/engravings';

/** The port assigns numbered sites. Never reinterpret a captain's own ship or world names. */
export function localSites(board: ExchangeBoard | undefined, t: PortCopy): ExchangeBoard | undefined {
  const local = board?.selected;
  if (!board || !local || t === exchangeText) return board;
  return {
    ...board,
    ports: board.ports.map((port) => ({ ...port, ships: localFleet(port.ships, 'fr') })),
    selected: {
      ...local,
      assets: local.assets.map((asset) => localHull(asset, 'fr')),
      markets: local.markets.map((site) =>
        site.tileIndex == null ? site : { ...site, name: `${t.market} ${site.tileIndex + 1}` },
      ),
      warehouses: local.warehouses.map((site) =>
        site.tileIndex == null
          ? site
          : {
              ...site,
              name:
                `${t.namedWarehouse} ${site.tileIndex + 1}` +
                (site.level == null ? '' : ' · ' + levelMark('fr', site.level)),
            },
      ),
    },
  };
}

function portText(lang: Language, t: PortCopy) {
  const locale = lang === 'fr' ? 'fr-FR' : 'en-US';
  const decimal = new Intl.NumberFormat(locale, { maximumFractionDigits: 6 });
  const number = (n: number) =>
    !Number.isFinite(n) ? '—' : n !== 0 && Math.abs(n) < 0.000001 ? drawnFigure(n.toExponential(3), lang) : decimal.format(n);
  const tonnes = (n: number) => `${number(n)} T`;
  const date = (value: string) => formatWatch(lang, Date.parse(value), false, false);
  const label = (key: string) => titleTerm(lang, key);
  const pretty = (key: string) => {
    const design = GEAR[key]?.design;
    return design ? t.planName(label(design)) : label(key);
  };
  const resourceName = (key: string) => (RESOURCES[key as ResourceId] ? material(lang, key) : pretty(key));
  function parcelName(parcel: ExchangeParcel) {
    if (parcel.kind === 'resource') return `${tonnes(parcel.tons)} ${resourceName(parcel.key)}`;
    // A unit has no proper name: the stored word is the English one.
    return (parcel.kind === 'ship' && parcel.name) || pretty(parcel.key);
  }
  const wallDuration = (hours: number, scale: number) => {
    const wait = wallDelay(exchangeDeadline(0, hours, scale > 0 ? scale : 1));
    return wait == null ? pauseWords[lang] : span(wait, lang);
  };
  const timeLeft = (end: string, nowMs: number, basis: number | null) => {
    const ms = Date.parse(end) - nowMs;
    if (ms <= 0) return t.ended;
    return basis == null ? asReal(ms, lang) : remainingPair(ms, basis, lang);
  };
  /** The server states one of these reasons in English beside the lot. */
  const lotBlock = (reason: string) => (t.lotBlocks as Record<string, string>)[reason] ?? reason;
  function cargoProblem(
    ship: ExchangeShip | undefined, give?: ExchangeParcel, get?: ExchangeParcel, alsoGiven?: ResourceBundle,
  ) {
    if (!ship?.capacity) return t.chooseShip;
    if (give?.kind === 'resource' && (ship.cargo[give.key as ResourceId] ?? 0) < give.tons) return t.poor;
    if (give?.kind === 'item' && !ship.items.includes(give.key)) return t.noGearHold;
    return packAfter(ship, give, get, alsoGiven) > ship.capacity ? t.noSpace : '';
  }
  function exchangeError(error: unknown) {
    if (error && typeof error === 'object' && 'status' in error) return problemText(error, lang, true);
    if (
      lang === 'en' &&
      error &&
      typeof error === 'object' &&
      'message' in error &&
      typeof error.message === 'string'
    ) {
      return error.message || t.unknown;
    }
    return t.unknown;
  }

  return {
    lang,
    exchangeText: t,
    number,
    tonnes,
    date,
    pretty,
    resourceName,
    parcelName,
    wallDuration,
    timeLeft,
    cargoProblem,
    lotBlock,
    exchangeError,
  };
}

export const portTexts = { en: portText('en', exchangeText), fr: portText('fr', marketFr) };
export function usePortText() {
  return portTexts[useLanguage()];
}
