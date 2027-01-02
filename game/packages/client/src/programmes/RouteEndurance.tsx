/** @spec docs/BACKLOG.md#O2-47 | docs/FLIGHT.md §29 | docs/DESIGN_SYSTEM.md §§6,9 | docs/DESIGN_SYSTEM_APP.md §14.165 | docs/MANUAL_PLAN.md §10.143 */
/** @spec docs/BACKLOG.md#O2-17 | docs/FLEET_INSTRUCTIONS.md §1–8.1 | docs/GAME_BOOK.md §15 | docs/DESIGN_GUIDE.md §17 | docs/DAT.md §14.14 | docs/DESIGN_SYSTEM.md §6–9 | docs/DESIGN_SYSTEM_APP.md §14.30/14.33 | docs/MANUAL_PLAN.md §10.11 */
import type { LineWorld, lineReserves } from '@atg/shared';
import { useId } from 'react';
import './endurance.css';

export interface RangeLeg {
  name: string;
  /** Distance in parsecs; 0 for a stop. */
  pc: number;
  /** Flight time charged to the crew. */
  days: number;
  /** Drive burn in fuel units. Never charged on a gate passage. */
  burn: number;
  gate?: boolean;
  stops?: LineWorld[];
  reserve?: ReturnType<typeof lineReserves>;
}

type Lang = 'fr' | 'en';
type Scope = 'patrol' | 'trade' | 'shuttle' | 'intercept';

export interface RouteEnduranceProps {
  lang: Lang;
  legs: readonly RangeLeg[];
  fuel: number;
  /** null means nobody aboard. An unreadable clock is NaN, never null. */
  crewDays: number | null;
  scope: Scope;
  launchRefill: number;
  /** null means no alarm set. */
  alarmDays: number | null;
}

/* ------------------------------------------------------------------ */
/* Projection                                                          */
/* ------------------------------------------------------------------ */

export type FuelState = 'idle' | 'ok' | 'dry' | 'short' | 'unknown';
export type CrewState = 'idle' | 'ok' | 'alarm' | 'fatal' | 'none' | 'unknown';

/** Readings on arrival at the end of one leg. null means unreadable or not applicable. */
export interface LegReading {
  burn: number | null;
  days: number | null;
  burnedSoFar: number | null;
  flownSoFar: number | null;
  fuelLeft: number | null;
  crewLeft: number | null;
  fuel: FuelState;
  crew: CrewState;
  /** The preview announced a burn on a gate passage; it was not charged. */
  gateBurnIgnored: boolean;
}

export interface EnduranceProjection {
  legs: LegReading[];
  pc: number | null;
  burned: number | null;
  flown: number | null;
  fuelStart: number | null;
  crewStart: number | null;
  fuelLeft: number | null;
  crewLeft: number | null;
  fuel: FuelState;
  crew: CrewState;
  /** Index of the first leg in each condition, -1 if none. */
  shortFrom: number;
  fatalFrom: number;
  alarmFrom: number;
  alarmUnreadable: boolean;
}

const readable = (n: number | null): n is number =>
  typeof n === 'number' && Number.isFinite(n) && n >= 0 && n <= Number.MAX_SAFE_INTEGER;

/** The decimal a number prints as, held exactly: units / 10^scale. */
function exact(n: number): { units: bigint; scale: number } {
  const [mantissa = '0', exponent = '0'] = String(n).split('e');
  const [whole = '0', fraction = ''] = mantissa.split('.');
  const units = BigInt(whole + fraction);
  const scale = fraction.length - Number(exponent);
  return scale >= 0 ? { units, scale } : { units: units * 10n ** BigInt(-scale), scale: 0 };
}

/**
 * Pure projection of the whole route.
 *
 * Verdicts are taken on exact decimals, not doubles: 0.1 + 0.2 consumes 0.3
 * and no more, while a shortage of a billionth stays a shortage. Use never
 * decreases, so a shortage proven early survives an unreadable later leg.
 */
export function projectEndurance({
  legs,
  fuel,
  crewDays,
  launchRefill,
  alarmDays,
}: Pick<
  RouteEnduranceProps,
  'legs' | 'fuel' | 'crewDays' | 'launchRefill' | 'alarmDays'
>): EnduranceProjection {
  const inputs = [fuel, crewDays, launchRefill, alarmDays, ...legs.flatMap((l) => [l.pc, l.days, l.burn])];
  // At least one decimal, so that a tenth is always expressible.
  const scale = inputs.reduce<number>((max, n) => (readable(n) ? Math.max(max, exact(n).scale) : max), 1);

  const read = (n: number | null): bigint | null => {
    if (!readable(n)) return null;
    const e = exact(n);
    return e.units * 10n ** BigInt(scale - e.scale);
  };
  const add = (a: bigint | null, b: bigint | null): bigint | null =>
    a === null || b === null ? null : a + b;
  const minus = (a: bigint | null, b: bigint | null): bigint | null =>
    a === null || b === null ? null : a - b;
  const plain = (u: bigint | null): number | null => (u === null ? null : Number(`${u}e-${scale}`));

  const tank = add(read(fuel), read(launchRefill));
  const clock = read(crewDays);
  const alarm = read(alarmDays);
  const alarmUnreadable = crewDays !== null && alarmDays !== null && alarm === null;
  // Alarm one displayed tenth early: "5.0 left" never reads as clear of a 5.0 threshold.
  const alarmBelow = alarm === null ? null : alarm + 10n ** BigInt(scale - 1);

  let pc: bigint | null = 0n;
  let burned: bigint | null = 0n;
  let flown: bigint | null = 0n;
  let fuelState: FuelState = 'idle';
  let crewState: CrewState = crewDays === null ? 'none' : 'idle';
  const readings: LegReading[] = [];

  for (const leg of legs) {
    const burn = leg.gate === true ? 0n : read(leg.burn);
    const days = read(leg.days);
    pc = add(pc, read(leg.pc));
    burned = add(burned, burn);
    flown = add(flown, days);
    const fuelLeft = minus(tank, burned);
    const crewLeft = minus(clock, flown);

    if (fuelState !== 'short') {
      if (fuelLeft === null) fuelState = 'unknown';
      else if (fuelLeft < 0n) fuelState = 'short';
      else fuelState = fuelLeft === 0n ? 'dry' : 'ok';
    }
    if (crewDays !== null && crewState !== 'fatal') {
      if (crewLeft === null) crewState = 'unknown';
      else if (crewLeft <= 0n) crewState = 'fatal';
      else if (alarmUnreadable) crewState = 'unknown';
      else crewState = alarmBelow !== null && crewLeft < alarmBelow ? 'alarm' : 'ok';
    }

    readings.push({
      burn: plain(burn),
      days: plain(days),
      burnedSoFar: plain(burned),
      flownSoFar: plain(flown),
      fuelLeft: plain(fuelLeft),
      crewLeft: plain(crewLeft),
      fuel: fuelState,
      crew: crewState,
      gateBurnIgnored: leg.gate === true && leg.burn !== 0,
    });
  }

  return {
    legs: readings,
    pc: plain(pc),
    burned: plain(burned),
    flown: plain(flown),
    fuelStart: plain(tank),
    crewStart: plain(clock),
    fuelLeft: plain(minus(tank, burned)),
    crewLeft: plain(minus(clock, flown)),
    fuel: fuelState,
    crew: crewState,
    shortFrom: readings.findIndex((r) => r.fuel === 'short'),
    fatalFrom: readings.findIndex((r) => r.crew === 'fatal'),
    alarmFrom: readings.findIndex((r) => r.crew === 'alarm'),
    alarmUnreadable,
  };
}

/* ------------------------------------------------------------------ */
/* Figures: use rounds up, reserves round down                         */
/* ------------------------------------------------------------------ */

function toTenth(n: number, up: boolean): number {
  const { units, scale } = exact(n);
  const divisor = 10n ** BigInt(scale);
  let tenths = (units * 10n) / divisor;
  const rest = (units * 10n) % divisor;
  if (up && rest > 0n) tenths += 1n;
  if (!up && rest < 0n) tenths -= 1n;
  return Number(tenths) / 10;
}

function figures(lang: Lang) {
  const nf = new Intl.NumberFormat(lang === 'fr' ? 'fr-FR' : 'en-GB', {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  });
  const used = (n: number | null): string => (n === null ? '—' : nf.format(toTenth(n, true)));
  const held = (n: number | null): string => {
    if (n === null) return '—';
    if (n > 0 && n < 0.1) return `< ${nf.format(0.1)}`;
    return nf.format(Math.abs(toTenth(n, false)));
  };
  const margin = (n: number | null): string => {
    if (n === null || n === 0 || (n > 0 && n < 0.1)) return held(n);
    return (n < 0 ? '−' : '+') + held(n);
  };
  return { used, held, margin };
}

/* ------------------------------------------------------------------ */
/* Copy                                                                */
/* ------------------------------------------------------------------ */

interface Copy {
  title: string;
  fuel: string;
  crew: string;
  day: string;
  left: string;
  stop: string;
  gate: string;
  leg: string;
  log: string;
  caption: string;
  count: (n: number) => string;
  place: (n: number, name: string) => string;
  scope: Record<Scope, string>;
  scopeNote: Record<Scope, string>;
  fuelState: Record<FuelState, string>;
  crewState: Record<CrewState, string>;
  noRoute: string;
  short: (place: string, missing: string | null) => string;
  dry: string;
  fuelUnknown: string;
  fatal: (place: string) => string;
  alarm: (place: string, threshold: string) => string;
  survives: (margin: string) => string;
  crewUnknown: string;
  alarmUnknown: string;
  gateBurn: (place: string) => string;
  tanks: (fuel: string, refill: string) => string;
  noResupply: string;
  waiting: string;
  fittings: string;
  strict: string;
  threshold: (days: string) => string;
  noThreshold: string;
  legend: string;
  rounding: string;
}

const COPY: Record<Lang, Copy> = {
  en: {
    title: 'Route endurance',
    fuel: 'Fuel',
    crew: 'Crew',
    day: 'd',
    left: 'left',
    stop: 'stop',
    gate: 'gate',
    leg: 'Leg',
    log: 'Leg log and assumptions',
    caption: 'Use per leg and what is left on arrival',
    count: (n) => `${n} ${n === 1 ? 'leg' : 'legs'}`,
    place: (n, name) => (name ? `leg ${n} (${name})` : `leg ${n}`),
    scope: { patrol: 'Patrol', trade: 'Trade run', shuttle: 'Shuttle', intercept: 'Intercept' },
    scopeNote: {
      patrol: 'Patrol: one pass over the legs listed. Further laps are not counted.',
      trade: 'Trade run: one pass over the legs listed. Purchases on the way are not counted.',
      shuttle: 'Shuttle: one rotation as listed. Further rotations are not counted.',
      intercept: 'Intercept: the legs as plotted now. If the target moves, read the route again.',
    },
    fuelState: { idle: 'Standby', ok: 'Reserve', dry: 'Dry', short: 'Short', unknown: 'No reading' },
    crewState: {
      idle: 'Standby',
      ok: 'Reserve',
      alarm: 'Alarm',
      fatal: 'Fatal',
      none: 'No crew',
      unknown: 'No reading',
    },
    noRoute: 'No leg plotted.',
    short: (place, missing) =>
      `Not enough fuel from ${place}${missing ? `: ${missing} u missing over the route` : ''}.`,
    dry: 'Tanks empty on final arrival: no fuel in reserve.',
    fuelUnknown: 'Fuel telemetry unreadable: the route cannot be cleared.',
    fatal: (place) => `Fatal for the crew: their time runs out before or on arrival at ${place}.`,
    alarm: (place, threshold) => `Crew alarm from ${place}: threshold ${threshold} d reached.`,
    survives: (margin) => ` They survive the route with ${margin} d left.`,
    crewUnknown: 'Crew telemetry unreadable: survival cannot be confirmed.',
    alarmUnknown: 'Crew alarm threshold unreadable: the margin cannot be cleared.',
    gateBurn: (place) => `The preview reports a drive burn on the gate at ${place}. It is not counted.`,
    tanks: (fuel, refill) => `Fuel counted: ${fuel} u aboard, plus ${refill} u added at launch.`,
    noResupply: 'Resupply along the route is unconfirmed and not counted.',
    waiting: 'Time at stops and waiting is excluded, unless the preview lists it as days on a leg.',
    fittings: 'Figures assume the current fittings.',
    strict: 'The crew must outlast arrival: a margin of zero is fatal.',
    threshold: (days) => `Crew alarm set at ${days} d left.`,
    noThreshold: 'No crew alarm set.',
    legend:
      'On the tapes, each block is a leg. Red line: everything aboard is used. Amber line: crew alarm.',
    rounding: 'Use is rounded up and what is left is rounded down, to 0.1.',
  },
  fr: {
    title: 'Autonomie de route',
    fuel: 'Carburant',
    crew: 'Équipage',
    day: 'j',
    left: 'reste',
    stop: 'escale',
    gate: 'portail',
    leg: 'Étape',
    log: 'Relevé par étape et hypothèses',
    caption: 'Consommation par étape et reste à l’arrivée',
    count: (n) => `${n} ${n < 2 ? 'étape' : 'étapes'}`,
    place: (n, name) => (name ? `l’étape ${n} (${name})` : `l’étape ${n}`),
    scope: { patrol: 'Patrouille', trade: 'Commerce', shuttle: 'Navette', intercept: 'Interception' },
    scopeNote: {
      patrol:
        'Patrouille\u00a0: un seul passage sur les étapes listées. Les tours suivants ne sont pas comptés.',
      trade:
        'Commerce\u00a0: un seul passage sur les étapes listées. Les achats en route ne sont pas comptés.',
      shuttle: 'Navette\u00a0: une seule rotation. Les suivantes ne sont pas comptées.',
      intercept: 'Interception\u00a0: étapes tracées à cet instant. Si la cible bouge, relire la route.',
    },
    fuelState: { idle: 'En attente', ok: 'Réserve', dry: 'À sec', short: 'Manque', unknown: 'Illisible' },
    crewState: {
      idle: 'En attente',
      ok: 'Réserve',
      alarm: 'Alerte',
      fatal: 'Fatal',
      none: 'Sans équipage',
      unknown: 'Illisible',
    },
    noRoute: 'Aucune étape tracée.',
    short: (place, missing) =>
      `Carburant insuffisant dès ${place}${missing ? `\u00a0: il manque ${missing} u sur la route` : ''}.`,
    dry: 'Réservoirs vides à l’arrivée finale\u00a0: aucune réserve de carburant.',
    fuelUnknown: 'Télémesure de carburant illisible\u00a0: la route ne peut pas être validée.',
    fatal: (place) =>
      `Fatal pour l’équipage\u00a0: son temps s’épuise au plus tard à l’arrivée de ${place}.`,
    alarm: (place, threshold) => `Alerte équipage dès ${place}\u00a0: seuil de ${threshold} j atteint.`,
    survives: (margin) => ` Il survit au trajet avec ${margin} j restants.`,
    crewUnknown: 'Télémesure d’équipage illisible\u00a0: sa survie ne peut pas être confirmée.',
    alarmUnknown: 'Seuil d’alerte d’équipage illisible\u00a0: la marge ne peut pas être validée.',
    gateBurn: (place) => `L’aperçu annonce une poussée au portail de ${place}. Elle n’est pas comptée.`,
    tanks: (fuel, refill) =>
      `Carburant compté\u00a0: ${fuel} u à bord, plus ${refill} u ajoutées au départ.`,
    noResupply: 'Le ravitaillement en route n’est pas confirmé et n’est pas compté.',
    waiting:
      'Le temps d’escale et d’attente est exclu, sauf si l’aperçu l’inscrit en jours sur une étape.',
    fittings: 'Les chiffres supposent les équipements actuels.',
    strict: 'L’équipage doit survivre au-delà de l’arrivée\u00a0: une marge nulle est fatale.',
    threshold: (days) => `Alerte équipage réglée à ${days} j restants.`,
    noThreshold: 'Aucune alerte équipage réglée.',
    legend:
      'Sur les bandes, chaque bloc est une étape. Trait rouge\u00a0: tout est consommé. Trait ambre\u00a0: alerte équipage.',
    rounding: 'La consommation est arrondie au-dessus et le reste au-dessous, à 0,1 près.',
  },
};

/* ------------------------------------------------------------------ */
/* Instrument                                                          */
/* ------------------------------------------------------------------ */

type State = FuelState | CrewState;

interface TapeMark {
  /** Cumulative use at the end of the leg. */
  at: number | null;
  state: State;
  gate: boolean;
}

const TAPE = 1000;
const TENTHS = [1, 2, 3, 4, 5, 6, 7, 8, 9];

/** Linear scale of use, from nothing on the left to past the red limit. Decorative: figures carry the reading. */
function Tape({
  start,
  alarmAt,
  marks,
}: {
  start: number | null;
  alarmAt: number | null;
  marks: readonly TapeMark[];
}) {
  const drawn: { from: number; to: number; mark: TapeMark }[] = [];
  let reach = 0;
  if (start !== null) {
    for (const mark of marks) {
      if (mark.at === null) break;
      drawn.push({ from: reach, to: mark.at, mark });
      reach = mark.at;
    }
  }
  const lost = start === null || drawn.length < marks.length;
  const span = Math.max(start ?? 0, reach) * 1.04 || 1;
  const x = (value: number): number => Math.round((value / span) * TAPE * 100) / 100;

  return (
    <svg
      className="endurance-tape"
      viewBox={`0 0 ${TAPE} 20`}
      preserveAspectRatio="none"
      aria-hidden="true"
      focusable="false"
    >
      {start !== null && (
        <rect className="endurance-void" x={x(start)} y={0} width={TAPE - x(start)} height={20} />
      )}
      {start !== null &&
        start > 0 &&
        TENTHS.map((n) => (
          <line
            key={n}
            className="endurance-graduation"
            x1={x((start * n) / 10)}
            x2={x((start * n) / 10)}
            y1={17}
            y2={20}
          />
        ))}
      {drawn.map(({ from, to, mark }, i) =>
        to > from ? (
          <rect
            key={i}
            className={`endurance-block endurance-block-${i % 2 === 0 ? 'even' : 'odd'} endurance-is-${mark.state}`}
            x={x(from)}
            y={5}
            width={Math.max(2, x(to) - x(from))}
            height={10}
          />
        ) : (
          <line
            key={i}
            className={mark.gate ? 'endurance-pip endurance-pip-gate' : 'endurance-pip'}
            x1={x(to)}
            x2={x(to)}
            y1={1}
            y2={mark.gate ? 16 : 9}
          />
        ),
      )}
      {lost && <line className="endurance-lost" x1={x(reach)} x2={TAPE} y1={10} y2={10} />}
      {alarmAt !== null && (
        <line className="endurance-alarm-line" x1={x(alarmAt)} x2={x(alarmAt)} y1={0} y2={20} />
      )}
      {start !== null && <line className="endurance-limit" x1={x(start)} x2={x(start)} y1={0} y2={20} />}
    </svg>
  );
}

function Channel(props: {
  label: string;
  amounts: string;
  state: State;
  word: string;
  margin: string;
  start: number | null;
  alarmAt: number | null;
  marks: readonly TapeMark[];
}) {
  return (
    <div className="endurance-channel">
      <span className={`endurance-lamp endurance-is-${props.state}`} aria-hidden="true" />
      <p className="endurance-label">
        <strong>{props.label}</strong> <span>{props.amounts}</span>
      </p>
      <p className={`endurance-readout endurance-is-${props.state}`}>
        <strong>{props.margin}</strong> <span>{props.word}</span>
      </p>
      {props.state === 'none' ? (
        <span className="endurance-tape" aria-hidden="true" />
      ) : (
        <Tape start={props.start} alarmAt={props.alarmAt} marks={props.marks} />
      )}
    </div>
  );
}

export function RouteEndurance(props: RouteEnduranceProps) {
  const { lang, legs, fuel, crewDays, scope, launchRefill, alarmDays } = props;
  const titleId = useId();
  const t = COPY[lang];
  const f = figures(lang);
  const p = projectEndurance(props);
  const crewed = crewDays !== null;
  const placeOf = (index: number): string => t.place(index + 1, legs[index]?.name.trim() ?? '');

  const warnings: { grave: boolean; text: string }[] = [];
  if (legs.length === 0) warnings.push({ grave: false, text: t.noRoute });
  if (p.fuel === 'short') {
    warnings.push({
      grave: true,
      text: t.short(placeOf(p.shortFrom), p.fuelLeft === null ? null : f.held(p.fuelLeft)),
    });
  }
  if (p.crew === 'fatal') warnings.push({ grave: true, text: t.fatal(placeOf(p.fatalFrom)) });
  if (p.fuel === 'dry') warnings.push({ grave: false, text: t.dry });
  if (p.fuel === 'unknown') warnings.push({ grave: false, text: t.fuelUnknown });
  if (p.crew !== 'fatal' && p.alarmFrom >= 0) {
    const survives = p.crew === 'alarm' ? t.survives(f.held(p.crewLeft)) : '';
    warnings.push({ grave: false, text: t.alarm(placeOf(p.alarmFrom), f.used(alarmDays)) + survives });
  }
  if (p.crew === 'unknown') {
    warnings.push({ grave: false, text: p.crewLeft === null ? t.crewUnknown : t.alarmUnknown });
  }
  p.legs.forEach((reading, i) => {
    if (reading.gateBurnIgnored) warnings.push({ grave: false, text: t.gateBurn(placeOf(i)) });
  });

  const alarmAt =
    p.crewStart !== null && readable(alarmDays) ? Math.max(0, p.crewStart - alarmDays) : null;
  const assumptions = [
    t.scopeNote[scope],
    t.tanks(f.held(readable(fuel) ? fuel : null), f.held(readable(launchRefill) ? launchRefill : null)),
    t.noResupply,
    t.waiting,
    t.fittings,
    ...(crewed ? [t.strict] : []),
    ...(crewed && alarmDays === null ? [t.noThreshold] : []),
    ...(crewed && readable(alarmDays) ? [t.threshold(f.used(alarmDays))] : []),
    t.legend,
    t.rounding,
  ];

  return (
    <section className="endurance-root" lang={lang} aria-labelledby={titleId}>
      <div className="endurance-case">
        <div className="endurance-screen">
          <header className="endurance-plate">
            <h3 id={titleId} className="endurance-title">
              {t.title}
            </h3>
            <p className="endurance-route">{`${t.scope[scope]} · ${t.count(legs.length)} · ${f.used(p.pc)} pc`}</p>
          </header>

          <div className="endurance-channels">
            <Channel
              label={t.fuel}
              amounts={`${f.used(p.burned)} / ${f.held(p.fuelStart)} u`}
              state={p.fuel}
              word={t.fuelState[p.fuel]}
              margin={`${f.margin(p.fuelLeft)} u`}
              start={p.fuelStart}
              alarmAt={null}
              marks={p.legs.map((r, i) => ({
                at: r.burnedSoFar,
                state: r.fuel,
                gate: legs[i]?.gate === true,
              }))}
            />
            <Channel
              label={t.crew}
              amounts={
                crewed
                  ? `${f.used(p.flown)} / ${f.held(p.crewStart)} ${t.day}`
                  : `${f.used(p.flown)} ${t.day}`
              }
              state={p.crew}
              word={t.crewState[p.crew]}
              margin={crewed ? `${f.margin(p.crewLeft)} ${t.day}` : '—'}
              start={p.crewStart}
              alarmAt={alarmAt}
              marks={p.legs.map((r, i) => ({
                at: r.flownSoFar,
                state: r.crew,
                gate: legs[i]?.gate === true,
              }))}
            />
          </div>

          {/* Always mounted, so that a warning appearing in a live preview is announced. */}
          <div className="endurance-warnings" role="status">
            {warnings.length > 0 && (
              <ul>
                {warnings.map((w) => (
                  <li key={w.text} className={w.grave ? 'endurance-grave' : 'endurance-caution'}>
                    {w.text}
                  </li>
                ))}
              </ul>
            )}
          </div>

          <details className="endurance-details">
            <summary>{t.log}</summary>
            {legs.length > 0 && (
              <table className="endurance-table">
                <caption>{t.caption}</caption>
                <thead>
                  <tr>
                    <th scope="col">{t.leg}</th>
                    <th scope="col">{t.fuel}</th>
                    <th scope="col">{t.crew}</th>
                  </tr>
                </thead>
                <tbody>
                  {p.legs.map((r, i) => {
                    const leg = legs[i];
                    if (!leg) return null;
                    const kind = leg.gate === true ? ` · ${t.gate}` : leg.pc === 0 ? ` · ${t.stop}` : '';
                    return (
                      <tr key={i}>
                        <th scope="row">
                          <span className="endurance-name">{`${i + 1}. ${leg.name.trim() || t.leg}`}</span>{' '}
                          <span className="endurance-kind">{`${f.used(readable(leg.pc) ? leg.pc : null)} pc${kind}`}</span>
                        </th>
                        <td className={`endurance-is-${r.fuel}`}>
                          <span>{`${f.used(r.burn)} u`}</span>{' '}
                          <span>{`${t.left} ${f.margin(r.fuelLeft)} u`}</span>{' '}
                          {r.fuel !== 'ok' && <strong>{t.fuelState[r.fuel]}</strong>}
                        </td>
                        <td className={`endurance-is-${r.crew}`}>
                          <span>{`${f.used(r.days)} ${t.day}`}</span>{' '}
                          {crewed && <span>{`${t.left} ${f.margin(r.crewLeft)} ${t.day}`}</span>}{' '}
                          {r.crew !== 'ok' && <strong>{t.crewState[r.crew]}</strong>}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
            <ul className="endurance-notes">
              {assumptions.map((note) => (
                <li key={note}>{note}</li>
              ))}
            </ul>
          </details>
        </div>
      </div>
    </section>
  );
}
