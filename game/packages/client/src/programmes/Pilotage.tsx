/** @spec docs/BACKLOG.md#O1-74 | docs/DAT.md §14.110 | docs/DESIGN_SYSTEM_APP.md §14.128 */
/** @spec docs/BACKLOG.md#O2-17 | docs/FLEET_INSTRUCTIONS.md §1–8.1 | docs/GAME_BOOK.md §15 | docs/DESIGN_GUIDE.md §17 | docs/DAT.md §14.14 | docs/DESIGN_SYSTEM.md §6–9 | docs/DESIGN_SYSTEM_APP.md §14.30/14.33 | docs/MANUAL_PLAN.md §10.11 */
import { STARGATE_EXIT_SCATTER_MAX_PC as maxPc } from '@atg/shared';
import { useId } from 'react';
import type { ReactNode } from 'react';
import { ArrowRight, Ban, Info } from 'lucide-react';
import './pilotage.css';
import { routeValue } from '../i18n/issuedNames';

export type Anchorage = { id: string; name: string; x: number; y: number; own: boolean };
export type Passage = { id: string; a: string; b: string; resource: string | null; toll: number };
export type Via = {
  key: string;
  gate: Passage;
  entry: Anchorage;
  exit: Anchorage;
  distance: number;
  fee: number;
  exempt: boolean;
};

type Point = { x: number; y: number };

const isAmount = (value: number | undefined): value is number =>
  typeof value === 'number' && Number.isFinite(value) && value >= 0;
const isLocated = (p: Point) => Number.isFinite(p.x) && Number.isFinite(p.y);
const span = (from: Point, to: Point) => Math.hypot(to.x - from.x, to.y - from.y);

/** Toll for one passage, or null when the data cannot support a price. */
function priceOf(gate: Passage, exempt: boolean, discount: number): number | null {
  if (!isAmount(gate.toll)) return null;
  if (exempt || gate.toll === 0) return 0;
  if (gate.resource === null || !isAmount(discount) || discount > 1) return null;
  return gate.toll * discount;
}

/**
 * Every usable way through one gate, nearest first. `gates` must hold active gates only.
 * Gates with an unknown dock, an unusable position or an unusable price are left out.
 */
export function passages(
  home: Anchorage,
  away: Anchorage,
  points: readonly Anchorage[],
  gates: readonly Passage[],
  discount: number,
): Via[] {
  if (home.id === away.id) return [];
  const known = new Map(points.map((point) => [point.id, point]));
  known.set(home.id, home).set(away.id, away);
  const found = new Map<string, Via>();
  for (const gate of gates) {
    const a = known.get(gate.a);
    const b = known.get(gate.b);
    if (!a || !b || a.id === b.id) continue;
    const exempt = a.own || b.own;
    const fee = priceOf(gate, exempt, discount);
    if (fee === null) continue;
    for (const [entry, exit] of [
      [a, b],
      [b, a],
    ] as const) {
      if (entry.id === away.id || exit.id === home.id) continue;
      const key = `${gate.id}:${entry.id}`;
      const distance = span(home, entry) + span(exit, away);
      if (!Number.isFinite(distance) || found.has(key)) continue;
      found.set(key, { key, gate, entry, exit, distance, fee, exempt });
    }
  }
  return [...found.values()].sort(
    (l, r) => l.distance - r.distance || (l.key < r.key ? -1 : l.key > r.key ? 1 : 0),
  );
}

const en = {
  title: 'Port pilotage',
  to: 'to',
  out: 'Outward',
  back: 'Return',
  unknown: 'unknown',
  bearing: 'bearing',
  docked: 'Already at the gate dock, no flight',
  nominal: 'nominal, dispersion unknown',
  transit: 'Gate transit, arrival dispersion unknown',
  toll: (v: string) => `toll ${v}`,
  exempt: 'toll exempt',
  chart: (d: string) =>
    d +
    ' pc flown each way, plus unknown dispersion at each exit. Flight segments share a scale. Bearings run clockwise from the top.',
  noChart: 'Positions unreadable: no chart.',
  ledger: 'Tolls and spare cargo',
  paidIn: 'Paid in',
  noUnit: 'no resource declared',
  one: 'Toll today, one passage',
  both: 'Toll today, both passages',
  limit: 'Signed limit, one passage',
  most: 'Most payable, both passages',
  aboard: 'Spare cargo already aboard',
  missing: 'Shortfall at today’s toll',
  listed: (v: string) => `listed ${v}`,
  noQuote: 'No usable toll for this gate. Coverage cannot be checked.',
  noLimit: 'The signed limit is unreadable. Coverage cannot be checked.',
  noHold: 'Spare cargo is unreadable. Coverage cannot be checked.',
  over: 'Today’s toll is above the signed limit: the order does not authorise this payment.',
  waived: (who: string) => `No toll today: you own a gate dock${who && ` (${who})`}.`,
  free: 'No toll is posted today.',
  none: (v: string) => `Spare cargo does not cover one passage. Missing for both: ${v}.`,
  half: (v: string) => `Spare cargo covers one passage, not both. Missing: ${v}.`,
  tight: (v: string) => `Covers both tolls at today’s price. At the signed limit, ${v} would be missing.`,
  full: 'Covers both tolls, up to the signed limit.',
  caveat:
    'Cargo carried for sale and expected return receipts are not counted. Tolls and dock ownership can change before either passage.',
};
type Copy = typeof en;

const fr: Copy = {
  title: 'Pilotage portuaire',
  to: 'vers',
  out: 'Aller',
  back: 'Retour',
  unknown: 'inconnu',
  bearing: 'cap',
  docked: 'Déjà au quai de la porte, aucun vol',
  nominal: 'nominal, dispersion inconnue',
  transit: 'Passage de porte, dispersion à l’arrivée inconnue',
  toll: (v) => `péage ${v}`,
  exempt: 'exempté de péage',
  chart: (d) =>
    d +
    ' pc de vol par trajet, plus une dispersion à chaque sortie de porte. Chaque segment de vol utilise la même échelle. Les caps se lisent dans le sens horaire depuis le haut.',
  noChart: 'Positions illisibles\u00a0: aucun tracé.',
  ledger: 'Péages et fret disponible',
  paidIn: 'Payé en',
  noUnit: 'aucune ressource déclarée',
  one: 'Péage actuel, un passage',
  both: 'Péage actuel, deux passages',
  limit: 'Limite signée, un passage',
  most: 'Maximum payable, deux passages',
  aboard: 'Fret disponible déjà à bord',
  missing: 'Manque au péage actuel',
  listed: (v) => `affiché ${v}`,
  noQuote: 'Aucun péage exploitable pour cette porte. Couverture invérifiable.',
  noLimit: 'La limite signée est illisible. Couverture invérifiable.',
  noHold: 'Le fret disponible est illisible. Couverture invérifiable.',
  over: 'Le péage actuel dépasse la limite signée\u00a0: l’ordre n’autorise pas ce paiement.',
  waived: (who) =>
    `Aucun péage actuellement\u00a0: un quai de la porte vous appartient${who && ` (${who})`}.`,
  free: 'Aucun péage n’est affiché actuellement.',
  none: (v) => `Le fret disponible ne couvre pas un passage. Manque pour les deux\u00a0: ${v}.`,
  half: (v) => `Le fret disponible couvre un passage, pas les deux. Manque\u00a0: ${v}.`,
  tight: (v) => `Couvre les deux péages au prix actuel. À la limite signée, il manquerait ${v}.`,
  full: 'Couvre les deux péages, jusqu’à la limite signée.',
  caveat:
    'Le fret destiné à la vente et les recettes attendues au retour ne sont pas comptés. Les péages et la propriété des quais peuvent changer avant chaque passage.',
};

const VOICES = {
  en: {
    t: en,
    distance: new Intl.NumberFormat('en-GB', { maximumFractionDigits: 2 }),
    amount: new Intl.NumberFormat('en-GB', { maximumFractionDigits: 6 }),
  },
  fr: {
    t: fr,
    distance: new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 2 }),
    amount: new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 6 }),
  },
};
type Voice = (typeof VOICES)['en'];

/** Missing quantity; ignores binary rounding noise left by the discount multiplier. */
const gap = (need: number, have: number) => (need - have > 1e-9 ? need - have : 0);

/** Degrees clockwise from the top of a chart whose x grows right and y grows down. */
function bearing(from: Point, to: Point): string {
  const degrees = (Math.atan2(to.x - from.x, from.y - to.y) * 180) / Math.PI;
  return `${String(Math.round(degrees + 360) % 360).padStart(3, '0')}°`;
}

function Heading({ from, to, t }: { from: string; to: string; t: Copy }) {
  return (
    <p className="pilotage-names">
      <span>{from}</span>
      <ArrowRight aria-hidden="true" size={12} />
      <span className="pilotage-sr">{t.to}</span>
      <span>{to}</span>
    </p>
  );
}

type StepProps = { marks: string; from: Anchorage; to: Anchorage; t: Copy; children: ReactNode };
function Step({ marks, from, to, t, children }: StepProps) {
  return (
    <li className="pilotage-step">
      <span className="pilotage-mark" aria-hidden="true">
        {marks}
      </span>
      <div>
        <Heading from={from.name} to={to.name} t={t} />
        <p className="pilotage-reading">{children}</p>
      </div>
    </li>
  );
}

function flightReading(from: Point, to: Point, afterGate: boolean, { t, distance }: Voice): string {
  const length = span(from, to);
  if (!Number.isFinite(length)) return t.unknown;
  if (length === 0 && !afterGate) return t.docked;
  const parts = [`${distance.format(length)} pc`];
  if (length > 0) parts.push(`${t.bearing} ${bearing(from, to)}`);
  if (afterGate) parts.push(t.nominal);
  return parts.join(' · ');
}

type JourneyProps = {
  title: string;
  kind: 'out' | 'back';
  toll: string;
  voice: Voice;
  stops: readonly [Anchorage, Anchorage, Anchorage, Anchorage];
  marks: readonly [string, string, string];
};
function Journey({ title, kind, toll, voice, stops, marks }: JourneyProps) {
  const [start, gateIn, gateOut, end] = stops;
  const { t } = voice;
  return (
    <div className={`pilotage-journey pilotage-${kind}`}>
      <h4>{title}</h4>
      <ol role="list">
        <Step marks={marks[0]} from={start} to={gateIn} t={t}>
          {flightReading(start, gateIn, false, voice)}
        </Step>
        <Step marks={marks[1]} from={gateIn} to={gateOut} t={t}>
          {t.transit} · {toll}
        </Step>
        <Step marks={marks[2]} from={gateOut} to={end} t={t}>
          {flightReading(gateOut, end, true, voice)}
        </Step>
      </ol>
    </div>
  );
}

/** One direction of a flight, offset to the right of travel so both directions stay legible. */
function Lane({ from, to, kind }: { from: Point; to: Point; kind: 'out' | 'back' }) {
  const length = span(from, to);
  if (length < 18) return null;
  const ux = (to.x - from.x) / length;
  const uy = (to.y - from.y) / length;
  const at = (along: number): Point => ({
    x: from.x + ux * along - uy * 3.5,
    y: from.y + uy * along + ux * 3.5,
  });
  const start = at(6);
  const end = at(length - 6);
  const middle = at(length / 2);
  const ends = { x1: start.x, y1: start.y, x2: end.x, y2: end.y };
  const turn = (Math.atan2(uy, ux) * 180) / Math.PI;
  return (
    <g className={`pilotage-lane pilotage-${kind}`}>
      <line className="pilotage-trace" {...ends} />
      <line className="pilotage-flow" {...ends} />
      <path d="M-4-3 4 0-4 3Z" transform={`translate(${middle.x} ${middle.y}) rotate(${turn})`} />
    </g>
  );
}

function Flight({
  from,
  to,
  centre,
  scale,
  marks,
  gateEnd,
}: {
  from: Point;
  to: Point;
  centre: number;
  scale: number;
  marks: readonly [string, string];
  gateEnd: 'from' | 'to';
}) {
  const half = { x: ((to.x - from.x) * scale) / 2, y: ((to.y - from.y) * scale) / 2 };
  const a = { x: centre - half.x, y: 66 - half.y };
  const b = { x: centre + half.x, y: 66 + half.y };
  const mouth = gateEnd === 'from' ? a : b;
  return (
    <g>
      <circle className="pilotage-scatter" cx={mouth.x} cy={mouth.y} r="13" />
      <Lane from={a} to={b} kind="out" />
      <Lane from={b} to={a} kind="back" />
      <circle className="pilotage-node" cx={a.x} cy={a.y} r="3" />
      <circle className="pilotage-node" cx={b.x} cy={b.y} r="3" />
      <text x={a.x - 10} y={a.y - 7}>
        {marks[0]}
      </text>
      <text x={b.x + 10} y={b.y + 16}>
        {marks[1]}
      </text>
    </g>
  );
}

/** Flights keep their true bearing and a common scale; only the gate between them is schematic. */
function Chart({ home, away, via }: { home: Point; away: Point; via: Via }) {
  const { entry, exit } = via;
  const width = Math.max(Math.abs(entry.x - home.x), Math.abs(away.x - exit.x));
  const height = Math.max(Math.abs(entry.y - home.y), Math.abs(away.y - exit.y));
  const fit = Math.min(84 / width, 76 / height);
  const scale = Number.isFinite(fit) ? fit : 0;
  return (
    <svg className="pilotage-chart" viewBox="0 0 320 132" aria-hidden="true" focusable="false">
      <path className="pilotage-frame" d="M124 8V124M196 8V124" />
      <Flight from={home} to={entry} centre={66} scale={scale} marks={['1', '2']} gateEnd="to" />
      <path className="pilotage-jump" d="M136 66H184" />
      <ellipse className="pilotage-ring" cx="160" cy="66" rx="9" ry="28" />
      <ellipse className="pilotage-ring" cx="160" cy="66" rx="4" ry="19" />
      <text x="138" y="56">
        2
      </text>
      <text x="182" y="56">
        3
      </text>
      <Flight from={exit} to={away} centre={254} scale={scale} marks={['3', '4']} gateEnd="from" />
    </svg>
  );
}

export type PilotageProps = {
  home: Anchorage;
  away: Anchorage;
  via: Via;
  lang: 'en' | 'fr';
  /** Spare cargo already aboard, by resource id. Never goods for sale or return receipts. */
  hold: Readonly<Record<string, number>>;
  remaining?: number;
  protectedT?: number;
  /** Signed limit for one passage, in the gate's toll resource. */
  cap: number;
  resourceName: (id: string) => string;
};

export function Pilotage({
  home,
  away,
  via,
  lang,
  hold,
  cap,
  remaining = 2,
  protectedT = 0,
  resourceName,
}: PilotageProps) {
  const titleId = useId();
  const voice = VOICES[lang];
  const { t } = voice;
  const { gate, entry, exit } = via;
  const { resource } = gate;
  const unit = resource === null ? null : resourceName(resource) || resource;
  const quantity = (value: number | null) =>
    value === null ? t.unknown : `${voice.amount.format(value)}${unit === null ? '' : ` ${unit}`}`;

  const fee = isAmount(via.fee) && (via.fee === 0 || resource !== null) ? via.fee : null;
  const limit = isAmount(cap) ? cap : null;
  // A manifest lists what is aboard, so an absent resource means none; a bad figure stays unknown.
  const stock = resource !== null && Object.hasOwn(hold, resource) ? hold[resource] : 0;
  const held = resource !== null && isAmount(stock) ? stock : null;
  const fr = lang === 'fr';
  const missing =
    !remaining || fee === 0 ? 0 : fee === null || held === null ? null : gap(fee * remaining, held);

  const verdict = (): string => {
    if (!remaining)
      return fr
        ? 'Tous les passages de cette rotation sont réglés.'
        : 'All crossings on this circuit have cleared.';
    if (fee === null) return t.noQuote;
    if (limit === null) return t.noLimit;
    if (gap(fee, limit) > 0) return t.over;
    if (fee === 0) {
      const owned = [entry, exit].filter((dock) => dock.own).map((dock) => dock.name);
      return via.exempt ? t.waived(owned.join(', ')) : t.free;
    }
    if (held === null || missing === null) return t.noHold;
    if (remaining === 1) {
      if (missing > 0)
        return fr
          ? 'Manque pour le retour · ' + quantity(missing)
          : 'Missing for the return · ' + quantity(missing);
      if (gap(limit, held) > 0)
        return fr
          ? 'Retour couvert au prix actuel. Au plafond, il manque ' + quantity(gap(limit, held))
          : 'Return covered today. Short at the limit by ' + quantity(gap(limit, held));
      return fr ? 'Retour couvert jusqu’au plafond signé.' : 'Return toll covered up to the signed limit.';
    }
    if (missing > 0) return (gap(fee, held) > 0 ? t.none : t.half)(quantity(missing));
    const atLimit = gap(limit * remaining, held);
    return atLimit > 0 ? t.tight(quantity(atLimit)) : t.full;
  };
  const refused = fee !== null && limit !== null && gap(fee, limit) > 0;
  const alert = remaining > 0 && (refused || missing === null || missing > 0 || limit === null);
  const StatusIcon = refused ? Ban : Info;

  const listed = isAmount(gate.toll) && gate.toll !== fee ? ` (${t.listed(quantity(gate.toll))})` : '';
  const toll = via.exempt ? t.exempt : t.toll(quantity(fee));
  const rows: readonly (readonly [string, string])[] = [
    [t.paidIn, unit ?? t.noUnit],
    [t.one, `${quantity(fee)}${listed}`],
    [fr ? 'Passages restants' : 'Crossings left', String(remaining)],
    [
      remaining === 2 ? t.both : fr ? 'Péages restants' : 'Tolls left',
      quantity(fee === null ? null : fee * remaining),
    ],
    [t.limit, quantity(limit)],
    [
      remaining === 2 ? t.most : fr ? 'Plafond restant' : 'Remaining limit',
      quantity(limit === null ? null : limit * remaining),
    ],
    [fr ? 'Fret protégé' : 'Protected cargo', resource === null ? t.noUnit : quantity(protectedT)],
    [t.aboard, resource === null ? t.noUnit : quantity(held)],
    [t.missing, quantity(missing)],
  ];
  const charted = [home, entry, exit, away].every(isLocated) && Number.isFinite(via.distance);

  const direct = charted && entry.id === home.id && exit.id === away.id;
  return (
    <section className="pilotage-panel" lang={lang} aria-labelledby={titleId}>
      <header className="pilotage-header">
        <h3 id={titleId}>{t.title}</h3>
        <Heading from={home.name} to={away.name} t={t} />
      </header>
      {direct ? (
        <div className="pilotage-short">
          <svg viewBox="0 0 96 53" aria-hidden="true">
            <path d="M3 15H93L86 9M93 38H3L10 44" />
            <ellipse cx="48" cy="26.5" rx="14" ry="25" strokeWidth="2" />
            <ellipse cx="48" cy="26.5" rx="8" ry="20" />
            <circle cx="7" cy="15" r="4" fill="currentColor" />
            <circle cx="89" cy="38" r="4" fill="currentColor" />
          </svg>
          <div>
            <b>{t.docked}</b>
            <p>
              {lang === 'fr'
                ? 'Après chaque passage, prévoir jusqu’à ' + routeValue(maxPc, 'fr') + ' pc pour rejoindre le quai.'
                : 'After each crossing, allow up to ' + routeValue(maxPc, 'en') + ' pc to reach the dock.'}
            </p>
          </div>
        </div>
      ) : (
        <>
          <figure className="pilotage-figure">
            {charted && <Chart home={home} away={away} via={via} />}
            <figcaption>{charted ? t.chart(voice.distance.format(via.distance)) : t.noChart}</figcaption>
          </figure>
          <div className="pilotage-journeys">
            <Journey
              title={t.out}
              kind="out"
              toll={toll}
              voice={voice}
              stops={[home, entry, exit, away]}
              marks={['1→2', '2→3', '3→4']}
            />
            <Journey
              title={t.back}
              kind="back"
              toll={toll}
              voice={voice}
              stops={[away, exit, entry, home]}
              marks={['4→3', '3→2', '2→1']}
            />
          </div>
        </>
      )}
      {!(fee === 0 && limit === 0 && resource === null) && (
        <>
          <h4>{t.ledger}</h4>
          <dl className="pilotage-ledger">
            {rows.map(([label, value]) => (
              <div key={label}>
                <dt>{label}</dt>
                <dd>{value}</dd>
              </div>
            ))}
          </dl>
        </>
      )}
      <p className={alert ? 'pilotage-status pilotage-alert' : 'pilotage-status'} role="status">
        <StatusIcon aria-hidden="true" size={16} />
        <span>{verdict()}</span>
      </p>
      <p className="pilotage-caveat">{t.caveat}</p>
    </section>
  );
}
