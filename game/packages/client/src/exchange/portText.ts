/** @spec docs/BACKLOG.md#O6-34 | docs/DESIGN_GUIDE.md §1 | docs/OVERHAUL.md §O6.34 | docs/DESIGN_SYSTEM_APP.md §14.56 | docs/MANUAL_PLAN.md §10.34 | docs/DAT.md §2.7 */
/** @spec docs/BACKLOG.md#O1-41 | docs/OVERHAUL.md §O1.41 | docs/DAT.md §14.33 | docs/DESIGN_SYSTEM_APP.md §14.55 | docs/MANUAL_PLAN.md §10.33 */
/** @spec docs/BACKLOG.md#O1-40 | docs/DESIGN_SYSTEM_APP.md §§14.47/14.54 | docs/BROADCAST.md §7.4 | docs/OVERHAUL.md §O1.40 | docs/MANUAL_PLAN.md §10.32 */
import { problemText } from '../i18n/problems';
import { titleTerm } from '../i18n/catalogue';
import {
  GEAR,
  RESOURCES,
  exchangeDeadline,
  type ExchangeBoard,
  type ExchangeParcel,
  type ExchangeShip,
  type ResourceId,
} from '@atg/shared';
import { useLanguage } from '../i18n/session';
import { resourceName as material, type Language } from '../i18n/terms';
import { exchangeText, type PortCopy } from './en';
import { marketFr } from './fr';
import { asReal, remainingPair, span } from '../hooks/durations';
import { packAfter } from './desk';

/** The port assigns numbered sites. Never reinterpret a captain's own ship or world names. */
export function localSites(board: ExchangeBoard | undefined, t: PortCopy): ExchangeBoard | undefined {
  const local = board?.selected;
  if (!board || !local || t === exchangeText) return board;
  return {
    ...board,
    selected: {
      ...local,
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
                (site.level == null ? '' : ` · N${site.level}`),
            },
      ),
    },
  };
}

function portText(lang: Language, t: PortCopy) {
  const locale = lang === 'fr' ? 'fr-FR' : 'en-US';
  const decimal = new Intl.NumberFormat(locale, { maximumFractionDigits: 6 });
  const instant = new Intl.DateTimeFormat(locale, {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
    timeZoneName: 'short',
  });
  const number = (n: number) =>
    !Number.isFinite(n) ? '—' : n !== 0 && Math.abs(n) < 0.000001 ? n.toExponential(3) : decimal.format(n);
  const tonnes = (n: number) => `${number(n)} T`;
  const date = (value: string) => instant.format(new Date(value));
  const label = (key: string) => titleTerm(lang, key);
  const pretty = (key: string) => {
    const design = GEAR[key]?.design;
    return design ? t.planName(label(design)) : label(key);
  };
  const resourceName = (key: string) => (RESOURCES[key as ResourceId] ? material(lang, key) : pretty(key));
  function parcelName(parcel: ExchangeParcel) {
    if (parcel.kind === 'resource') return `${tonnes(parcel.tons)} ${resourceName(parcel.key)}`;
    return ('name' in parcel && parcel.name) || pretty(parcel.key);
  }
  const wallDuration = (hours: number, scale: number) =>
    span(exchangeDeadline(0, hours, scale > 0 ? scale : 1), lang);
  const timeLeft = (end: string, nowMs: number, basis: number | null) => {
    const ms = Date.parse(end) - nowMs;
    if (ms <= 0) return t.ended;
    return basis == null ? asReal(ms, lang) : remainingPair(ms, basis, lang);
  };
  function cargoProblem(ship: ExchangeShip | undefined, give?: ExchangeParcel, get?: ExchangeParcel) {
    if (!ship?.capacity) return t.chooseShip;
    if (give?.kind === 'resource' && (ship.cargo[give.key as ResourceId] ?? 0) < give.tons) return t.poor;
    if (give?.kind === 'item' && !ship.items.includes(give.key)) return t.noGearHold;
    return packAfter(ship, give, get) > ship.capacity ? t.noSpace : '';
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
    exchangeError,
  };
}

const texts = { en: portText('en', exchangeText), fr: portText('fr', marketFr) };
export function usePortText() {
  return texts[useLanguage()];
}
