/** @spec docs/BACKLOG.md#O6-91 | docs/DAT.md §14.174 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.175 */
/** @spec docs/BACKLOG.md#O2-47 | docs/FLIGHT.md §29 | docs/DESIGN_SYSTEM.md §§6,9 | docs/DESIGN_SYSTEM_APP.md §14.165 | docs/MANUAL_PLAN.md §10.143 */
/** @spec docs/BACKLOG.md#O1-74 | docs/DAT.md §14.110 | docs/DESIGN_SYSTEM_APP.md §14.128 */
/** @spec docs/BACKLOG.md#O2-30 | docs/DESIGN_GUIDE.md §8.3 | docs/BALANCE_LOG.md Round 26 | docs/FLIGHT.md §8/20 | docs/MANUAL_PLAN.md §5 */
/** @spec docs/BACKLOG.md#O1-35 | docs/OVERHAUL.md §O1.35 | docs/GAME_BOOK.md §6/14/17 | docs/FLIGHT.md §11/12/19.2 | docs/ANIMATION.md §5.4 | docs/DESIGN_SYSTEM_APP.md §14.49 | docs/MANUAL_PLAN.md §10.27 */
import { humanTime, useClockSetting, wallDeadline, wallDelay } from '../hooks/devClock';
import type { CSSProperties, ReactElement } from "react";
import { legProgress, type LegBend } from "@atg/shared";
import "./FleetOrders.css";
import { routeValue } from '../i18n/issuedNames';

export type FleetOrdersLang = "en" | "fr";

export type OrderLeg = "outbound" | "return" | "evacuation";

/** Flight deadlines and nowMs are UTC instants already scaled by the server. */
export type Order = {
  title: string;
  leg?: OrderLeg;
  destination?: string;
  departMs?: number;
  arrivalMs: number;
  flightEndMs?: number;
  rangePc?: number;
  /** Changes of speed on the way, as recorded by the leg. */
  bends?: LegBend[];
};

export type FleetOrdersProps = {
  lang: FleetOrdersLang;
  focus: Order | null;
  /** Current UTC time, epoch milliseconds. */
  nowMs: number;
  /** Game milliseconds elapsed per real millisecond; 0 means paused. */
  speed: number;
};

export type VoyagePhase = "unknown" | "scheduled" | "underway" | "awaiting-report";

export type VoyageReading = {
  phase: VoyagePhase;
  /** 0 to 1, or null when the supplied times cannot establish it. */
  progress: number | null;
  /** Game time since departure, negative before it; null without a usable departure. */
  elapsedMs: number | null;
  /** Game time to arrival; null once it has passed or when unknown. */
  gameMsLeft: number | null;
  /** Real time to arrival; also null when paused or when the speed is unusable. */
  realMsLeft: number | null;
  paused: boolean;
};

const MINUTE_MS = 60_000;
const HOUR_MS = 3_600_000;
const TENTH_HOUR_MS = 360_000;
const DAY_MS = 86_400_000;
/** From this distance on, a day and month alone could be mistaken for another year. */
const SHOW_YEAR_AFTER_MS = 300 * DAY_MS;
/** Limit of the ECMAScript Date range; anything beyond makes toISOString throw. */
const MAX_DATE_MS = 8.64e15;
/** Absorbs floating-point residue before rounding up or down. */
const EPSILON = 1e-9;
const NBSP = "\u00a0";
const MINUS = "\u2212";

const LAMPS = [0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9] as const;

const MONTHS: Readonly<Record<FleetOrdersLang, readonly string[]>> = {
  en: ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"],
  fr: [
    "janv.",
    "févr.",
    "mars",
    "avr.",
    "mai",
    "juin",
    "juil.",
    "août",
    "sept.",
    "oct.",
    "nov.",
    "déc.",
  ],
};

type Copy = {
  region: string;
  idle: string;
  legs: Readonly<Record<OrderLeg, string>>;
  to: string;
  range: string;
  missionClock: string;
  progress: string;
  progressUnknown: string;
  notDeparted: string;
  arrival: string;
  game: string;
  real: string;
  paused: string;
  unavailable: string;
  awaiting: string;
};

const COPY: Readonly<Record<FleetOrdersLang, Copy>> = {
  en: {
    region: "Fleet orders",
    idle: "No fleet orders under way",
    legs: { outbound: "Outbound", return: "Return", evacuation: "Evacuation" },
    to: "to",
    range: "Range",
    missionClock: "Mission clock",
    progress: "Voyage progress",
    progressUnknown: "Progress unknown",
    notDeparted: "Not yet departed",
    arrival: "Arr",
    game: "Game",
    real: "Real",
    paused: "paused",
    unavailable: "n/a",
    awaiting: "Awaiting report",
  },
  fr: {
    region: "Ordres de la flotte",
    idle: "Aucun ordre de flotte en cours",
    legs: { outbound: "Aller", return: "Retour", evacuation: "Évacuation" },
    to: "vers",
    range: "Portée",
    missionClock: "Horloge de mission",
    progress: "Progression du trajet",
    progressUnknown: "Progression inconnue",
    notDeparted: "Pas encore parti",
    arrival: "Arr",
    game: "Jeu",
    real: "Réel",
    paused: "en pause",
    unavailable: `n.${NBSP}d.`,
    awaiting: "Rapport attendu",
  },
};

const LEG_GLYPHS: Readonly<Record<OrderLeg, string>> = {
  outbound: "»",
  return: "«",
  evacuation: "!",
};

function isTimestamp(value: number | undefined): value is number {
  return value !== undefined && Number.isFinite(value) && Math.abs(value) <= MAX_DATE_MS;
}

function pad2(value: number): string {
  return String(value).padStart(2, "0");
}

function localiseDecimal(value: string, lang: FleetOrdersLang): string {
  return lang === "fr" ? value.replace(".", ",") : value;
}

/** Derives everything the instrument shows. Missing inputs yield null, never a guess. */
export function readVoyage(
  order: Pick<Order, "departMs" | "arrivalMs" | "flightEndMs" | "bends">,
  nowMs: number,
  speed: number,
): VoyageReading {
  const paused = speed === 0;
  const { arrivalMs } = order;

  if (!isTimestamp(arrivalMs) || !isTimestamp(nowMs)) {
    return {
      phase: "unknown",
      progress: null,
      elapsedMs: null,
      gameMsLeft: null,
      realMsLeft: null,
      paused,
    };
  }

  // A departure at or after the arrival is contradictory, so it is treated as absent.
  const departMs =
    isTimestamp(order.departMs) && order.departMs < arrivalMs ? order.departMs : null;
  // Scale elapsed durations once. Never move an arrival date on the UTC dial.
  const valid = Number.isFinite(speed) && speed > 0;
  const scale = valid ? speed : 1;
  const elapsedMs = departMs === null ? null : (Math.min(nowMs,arrivalMs) - departMs)*scale;

  if (nowMs >= arrivalMs) {
    return {
      phase: "awaiting-report",
      progress: 1,
      elapsedMs,
      gameMsLeft: null,
      realMsLeft: null,
      paused,
    };
  }

  const gameMsLeft = (arrivalMs - nowMs)*scale;
  return {
    phase: elapsedMs !== null && elapsedMs < 0 ? "scheduled" : "underway",
    progress:
      departMs === null ? null : legProgress(departMs, order.flightEndMs ?? arrivalMs, nowMs, order.bends),
    elapsedMs,
    gameMsLeft,
    realMsLeft: valid ? arrivalMs-nowMs : null,
    paused,
  };
}

/** `T+HH:MM` after departure and `T−HH:MM` before it. Hours are not capped at 24. */
export function formatMissionClock(elapsedMs: number): string {
  const beforeDeparture = elapsedMs < 0;
  // Counting down rounds up, so T−00:00 never appears before departure.
  const minutes = beforeDeparture
    ? Math.ceil(-elapsedMs / MINUTE_MS)
    : Math.floor(elapsedMs / MINUTE_MS);
  const sign = beforeDeparture ? MINUS : "+";
  return `T${sign}${pad2(Math.floor(minutes / 60))}:${pad2(minutes % 60)}`;
}

/** UTC date and time parts. The year is included only when asked for. */
export function formatUtc(
  timestampMs: number,
  lang: FleetOrdersLang,
  withYear: boolean,
): { date: string; time: string } {
  const instant = new Date(timestampMs);
  const dayNumber = instant.getUTCDate();
  const day = lang === "fr" && dayNumber === 1 ? "1er" : String(dayNumber);
  const month = MONTHS[lang][instant.getUTCMonth()] ?? "";
  const year = withYear ? `${NBSP}${instant.getUTCFullYear()}` : "";
  return {
    date: `${day}${NBSP}${month}${year}`,
    time: `${pad2(instant.getUTCHours())}:${pad2(instant.getUTCMinutes())}`,
  };
}

/** Remaining hours rounded up to a tenth (at least 0.1), or to a whole hour from 100 h. */
export function formatGameHours(gameMs: number, lang: FleetOrdersLang): string {
  const tenths = Math.max(1, Math.ceil(gameMs / TENTH_HOUR_MS - EPSILON));
  const hours =
    tenths < 1000
      ? routeValue(tenths / 10, lang, 1)
      : String(Math.ceil(gameMs / HOUR_MS - EPSILON));
  return `${hours}${NBSP}h`;
}

/** Whole minutes rounded up, with an explicit "<1" for the last one. */
export function formatRealMinutes(realMs: number): string {
  const minutes = realMs / MINUTE_MS;
  const text = minutes < 1 ? "<1" : String(Math.ceil(minutes - EPSILON));
  return `${text}${NBSP}min`;
}

/** Parsecs, or null when the value is missing or meaningless. */
export function formatRange(
  rangePc: number | undefined,
  lang: FleetOrdersLang,
): string | null {
  if (rangePc === undefined || !Number.isFinite(rangePc) || rangePc < 0) return null;
  if (rangePc > 0 && rangePc < 0.01) return `<${localiseDecimal("0.01", lang)}${NBSP}pc`;
  const digits = rangePc < 10 ? 2 : rangePc < 1000 ? 1 : 0;
  return `${routeValue(rangePc, lang, digits)}${NBSP}pc`;
}

/** Rounds down and holds at 99 % until the arrival time has actually been reached. */
export function formatProgress(progress: number, lang: FleetOrdersLang): string {
  return `${toPercent(progress)}${lang === "fr" ? NBSP : ""}%`;
}

function toPercent(progress: number): number {
  return progress >= 1 ? 100 : Math.min(99, Math.floor(progress * 100 + EPSILON));
}

function Ship(): ReactElement {
  return (
    <svg className="fleet-orders__ship" viewBox="0 0 22 12" aria-hidden="true" focusable="false">
      <path className="fleet-orders__ship-fin" d="M4 3.6 2 .6h4.5L11 3.4zM4 8.4l-2 3h4.5L11 8.6z" />
      <path
        className="fleet-orders__ship-hull"
        d="M1 6l3.5-2.9H13c4 0 7 1.6 8.5 2.9C20 7.3 17 8.9 13 8.9H4.5z"
      />
      <path className="fleet-orders__ship-shine" d="M5.5 4.5H13c1.6 0 3 .3 4.2.8" />
      <circle className="fleet-orders__ship-port" cx="14.5" cy="6.4" r="1.1" />
    </svg>
  );
}

function StopMarker(): ReactElement {
  return (
    <svg className="fleet-orders__stop" viewBox="0 0 14 16" aria-hidden="true" focusable="false">
      <path className="fleet-orders__stop-post" d="M7 0v16M3.5 15.5h7" />
      <rect className="fleet-orders__stop-plate" x="1.5" y="2" width="11" height="11" rx="2" />
      <rect className="fleet-orders__stop-sign" x="4.5" y="5" width="5" height="5" />
    </svg>
  );
}

function TrackArt({ progress }: { progress: number | null }): ReactElement {
  const style: CSSProperties & { "--fo-progress": number } = { "--fo-progress": progress ?? 0 };
  return (
    <span className="fleet-orders__run" style={style} aria-hidden="true">
      <span className="fleet-orders__rail" />
      {progress !== null && <span className="fleet-orders__wake" />}
      {LAMPS.map((threshold) => (
        <span
          key={threshold}
          className="fleet-orders__lamp"
          data-lit={progress !== null && progress >= threshold ? "true" : "false"}
          style={{ left: `${Math.round(threshold * 100)}%` }}
        />
      ))}
      {progress !== null && <Ship />}
      <StopMarker />
    </span>
  );
}

function progressText(reading: VoyageReading, copy: Copy, lang: FleetOrdersLang): string {
  if (reading.phase === "awaiting-report") return copy.awaiting;
  if (reading.progress === null) return copy.progressUnknown;
  if (reading.phase === "scheduled") return copy.notDeparted;
  return formatProgress(reading.progress, lang);
}

function Arrival({
  arrivalMs,
  nowMs,
  lang,
}: {
  arrivalMs: number;
  nowMs: number;
  lang: FleetOrdersLang;
}): ReactElement {
  if (!isTimestamp(arrivalMs)) return <>{COPY[lang].unavailable}</>;
  const due = wallDeadline(arrivalMs);
  if (due == null) return <>{COPY[lang].paused}</>;
  const farAway = !isTimestamp(nowMs) || Math.abs(due - humanTime(nowMs)) >= SHOW_YEAR_AFTER_MS;
  const { date, time } = formatUtc(due, lang, farAway);
  return (
    <time dateTime={new Date(due).toISOString()} title={`${date} ${time} UTC`}>
      {date}
      <span className={farAway ? "fleet-orders__hour fleet-orders__hour--far" : "fleet-orders__hour"}>
        {` ${time}`}
      </span>
      <span className="fleet-orders__zone"> UTC</span>
    </time>
  );
}

function ActiveOrder({
  lang,
  order,
  reading,
  nowMs,
}: {
  lang: FleetOrdersLang;
  order: Order;
  reading: VoyageReading;
  nowMs: number;
}): ReactElement {
  const copy = COPY[lang];
  const range = formatRange(order.rangePc, lang);
  const delay = reading.realMsLeft == null ? null : wallDelay(reading.realMsLeft);
  const realTime =
    delay !== null
      ? formatRealMinutes(delay)
      : reading.paused || reading.realMsLeft != null
        ? copy.paused
        : copy.unavailable;

  return (
    <>
      <div className="fleet-orders__heading">
        {order.leg !== undefined && (
          <span className="fleet-orders__leg">
            <span aria-hidden="true">{LEG_GLYPHS[order.leg]}</span>
            <span className="fleet-orders__leg-name">{copy.legs[order.leg]}</span>
          </span>
        )}
        <span className="fleet-orders__title" title={order.title}>
          {order.title}
        </span>
        {order.destination !== undefined && order.destination !== "" && (
          <span className="fleet-orders__destination" title={order.destination}>
            <span aria-hidden="true">→ </span>
            <span className="fleet-orders__sr">{`${copy.to} `}</span>
            {order.destination}
          </span>
        )}
        <span className="fleet-orders__gauges">
          {range !== null && (
            <span className="fleet-orders__range">
              <span className="fleet-orders__sr">{`${copy.range} `}</span>
              {range}
            </span>
          )}
          {reading.phase === "underway" && reading.progress !== null && (
            <span className="fleet-orders__percent" aria-hidden="true">
              {formatProgress(reading.progress, lang)}
            </span>
          )}
          {reading.elapsedMs !== null && (
            <span className="fleet-orders__clock">
              <span className="fleet-orders__sr">{`${copy.missionClock} `}</span>
              {formatMissionClock(reading.elapsedMs)}
            </span>
          )}
        </span>
      </div>

      <div
        className="fleet-orders__track"
        role="progressbar"
        aria-label={copy.progress}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={reading.progress === null ? undefined : toPercent(reading.progress)}
        aria-valuetext={progressText(reading, copy, lang)}
      >
        <TrackArt progress={reading.progress} />
      </div>

      <div className="fleet-orders__footer">
        <dl className="fleet-orders__readouts">
          <div className="fleet-orders__readout">
            <dt className="fleet-orders__label fleet-orders__label--arrival">{copy.arrival}</dt>
            <dd className="fleet-orders__value">
              <Arrival arrivalMs={order.arrivalMs} nowMs={nowMs} lang={lang} />
            </dd>
          </div>
          {reading.gameMsLeft !== null && (
            <>
              <div className="fleet-orders__readout">
                <dt className="fleet-orders__label">{copy.game}</dt>
                <dd className="fleet-orders__value">{formatGameHours(reading.gameMsLeft, lang)}</dd>
              </div>
              <div className="fleet-orders__readout">
                <dt className="fleet-orders__label">{copy.real}</dt>
                <dd className="fleet-orders__value">{realTime}</dd>
              </div>
            </>
          )}
        </dl>
        {reading.phase === "awaiting-report" && (
          // The live region at the end of the component carries this for screen readers.
          <span className="fleet-orders__awaiting" aria-hidden="true">
            {copy.awaiting}
          </span>
        )}
      </div>
    </>
  );
}

/** Compact, read-only voyage instrument. The host re-renders it as `nowMs` advances. */
export function FleetOrders({ lang, focus, nowMs, speed }: FleetOrdersProps): ReactElement {
  useClockSetting();
  const copy = COPY[lang];
  const reading = focus === null ? null : readVoyage(focus, nowMs, speed);
  const announcement =
    focus !== null && reading?.phase === "awaiting-report"
      ? `${focus.title} – ${copy.awaiting}`
      : "";

  return (
    <section className="fleet-orders" lang={lang} aria-label={copy.region}>
      <div
        className="fleet-orders__panel"
        data-phase={reading?.phase ?? "idle"}
        data-leg={focus?.leg}
      >
        {focus !== null && reading !== null ? (
          <ActiveOrder lang={lang} order={focus} reading={reading} nowMs={nowMs} />
        ) : (
          <>
            <p className="fleet-orders__idle">{copy.idle}</p>
            <div className="fleet-orders__track" aria-hidden="true">
              <TrackArt progress={null} />
            </div>
          </>
        )}
      </div>
      {/* Always mounted: a live region must exist before its text changes. */}
      <p className="fleet-orders__sr" role="status">
        {announcement}
      </p>
    </section>
  );
}
