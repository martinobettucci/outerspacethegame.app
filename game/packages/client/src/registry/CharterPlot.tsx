/** @spec docs/BACKLOG.md#O1-80 | docs/DESIGN_SYSTEM_APP.md §14.137 */
/** @spec docs/BACKLOG.md#O5-5 | docs/OPTIONAL_SERVICES.md §1–2/4–5 | docs/GAME_BOOK.md §3/10/19 | docs/DESIGN_GUIDE.md §2/16/19 | docs/DAT.md §14.13/14.19 | docs/SCHEMA.md §081 | docs/OBSERVATORY.md §2 | docs/DESIGN_SYSTEM_APP.md §14.32/14.38 | docs/MANUAL_PLAN.md §10.17 */
import { memo, useId, useMemo, useRef, useState } from 'react';
import { MotionHold } from '../access/MotionHold';
import { useReducedMotion } from '../access/useReducedMotion';
import type { KeyboardEvent, PointerEvent } from 'react';
import {
  MARK_SIZE,
  PLOT_RADIUS,
  TAG_HEIGHT,
  formatBearing,
  formatDistance,
  graticuleChords,
  isUsable,
  placeTags,
  project,
  scaleLadder,
  stepContact,
  surveyContacts,
  unproject,
} from './radialPlot';
import type {
  Box,
  Contact,
  ContactKind,
  Lang,
  Offset,
  PlotMark,
  Point,
  Scale,
  Step,
  Survey,
  Vec,
} from './radialPlot';
import './charter-plot.css';

export type { Point } from './radialPlot';

export interface CharterPlotProps {
  readonly lang: Lang;
  /** Centre of the survey. Null disables the instrument. */
  readonly origin: Vec | null;
  readonly existing: readonly Point[];
  readonly issued: readonly Point[];
  /** Called when a mark or a ledger row is activated. */
  readonly onOpen?: ((id: string) => void) | undefined;
  /** Contact currently open in the host. */
  readonly activeId?: string | undefined;
}

// ------------------------------------------------------------------- copy

interface Copy {
  readonly title: string;
  readonly plotLabel: string;
  readonly noOrigin: string;
  readonly noOriginFlag: string;
  readonly noOriginHelp: string;
  readonly pending: string;
  readonly pendingHelp: string;
  readonly unreadable: string;
  readonly issuedCount: (count: number) => string;
  readonly rejected: (count: number) => string;
  readonly prompt: string;
  readonly pointer: string;
  readonly east: string;
  readonly north: string;
  readonly bearing: string;
  readonly range: string;
  readonly parsecs: string;
  readonly reach: string;
  readonly widen: string;
  readonly tighten: string;
  readonly sweep: string;
  readonly kind: Readonly<Record<ContactKind, string>>;
  readonly group: Readonly<Record<ContactKind, string>>;
  readonly emptyGroup: Readonly<Record<ContactKind, string>>;
  readonly offScale: string;
  readonly keys: string;
  readonly openKey: string;
  /** Heading-indicator legends, every 30 degrees from north. */
  readonly compass: readonly string[];
}

const COPY: Readonly<Record<Lang, Copy>> = {
  en: {
    title: 'Local survey',
    plotLabel: 'Survey plot, north up',
    noOrigin: 'No origin set, plot disabled',
    noOriginFlag: 'NO ORIGIN',
    noOriginHelp: 'An origin is required to take bearings.',
    pending: 'No coordinates promised yet',
    pendingHelp: 'Positions are plotted once issued.',
    unreadable: 'Issued coordinates are unreadable',
    issuedCount: (count) => `${count} ${count === 1 ? 'position' : 'positions'} issued`,
    rejected: (count) =>
      count === 1
        ? '1 entry has no usable coordinates and is not plotted.'
        : `${count} entries have no usable coordinates and are not plotted.`,
    prompt: 'Point at a mark to read it.',
    pointer: 'Pointer',
    east: 'East',
    north: 'North',
    bearing: 'Bearing',
    range: 'Range',
    parsecs: 'parsecs',
    reach: 'Scale',
    widen: 'Widen the scale',
    tighten: 'Tighten the scale',
    sweep: 'Sweep',
    kind: { issued: 'Issued', existing: 'Existing' },
    group: { issued: 'Issued positions (C)', existing: 'Existing worlds (H)' },
    emptyGroup: {
      issued: 'None issued. No coordinates have been promised.',
      existing: 'No existing world in this survey.',
    },
    offScale: 'beyond the current scale',
    keys: 'Plot keys: ← → by bearing, ↑ ↓ by range.',
    openKey: 'Enter: open.',
    compass: ['N', '3', '6', 'E', '12', '15', 'S', '21', '24', 'W', '30', '33'],
  },
  fr: {
    title: 'Relevé local',
    plotLabel: 'Tracé du relevé, nord en haut',
    noOrigin: 'Aucune origine, relevé désactivé',
    noOriginFlag: 'SANS ORIGINE',
    noOriginHelp: 'Une origine est requise pour le relevé.',
    pending: 'Aucune coordonnée promise à ce stade',
    pendingHelp: 'Positions tracées dès leur attribution.',
    unreadable: 'Coordonnées attribuées illisibles',
    issuedCount: (count) => `${count} ${count === 1 ? 'position attribuée' : 'positions attribuées'}`,
    rejected: (count) =>
      count === 1
        ? '1 entrée sans coordonnées exploitables n’est pas tracée.'
        : `${count} entrées sans coordonnées exploitables ne sont pas tracées.`,
    prompt: 'Pointez un repère pour le lire.',
    pointer: 'Pointeur',
    east: 'Est',
    north: 'Nord',
    bearing: 'Relèvement',
    range: 'Distance',
    parsecs: 'parsecs',
    reach: 'Échelle',
    widen: 'Élargir l’échelle',
    tighten: 'Resserrer l’échelle',
    sweep: 'Balayage',
    kind: { issued: 'Attribuée', existing: 'Existant' },
    group: { issued: 'Positions attribuées (C)', existing: 'Mondes existants (H)' },
    emptyGroup: {
      issued: 'Aucune attribution. Aucune coordonnée n’a été promise.',
      existing: 'Aucun monde existant dans ce relevé.',
    },
    offScale: 'hors de l’échelle actuelle',
    keys: 'Touches du tracé\u00a0: ← → par relèvement, ↑ ↓ par distance.',
    openKey: 'Entrée\u00a0: ouvrir.',
    compass: ['N', '3', '6', 'E', '12', '15', 'S', '21', '24', 'O', '30', '33'],
  },
};

/** Full spoken description of a mark, whose visible text is only a call sign. */
function describeContact(contact: Contact, offScale: boolean, copy: Copy, lang: Lang): string {
  const parsecs = (value: number) => `${formatDistance(value, lang)} ${copy.parsecs}`;
  return [
    contact.sign,
    contact.name,
    copy.kind[contact.kind],
    contact.grade,
    `${copy.east} ${parsecs(contact.east)}`,
    `${copy.north} ${parsecs(contact.north)}`,
    `${copy.bearing} ${formatBearing(contact.bearing, lang)}`,
    `${copy.range} ${parsecs(contact.range)}`,
    offScale ? copy.offScale : null,
  ]
    .filter((part) => part !== null)
    .join(', ');
}

// ------------------------------------------------------- dial layout data

const VIEW_SIZE = 200;
const VIEW_BOX = `${-VIEW_SIZE / 2} ${-VIEW_SIZE / 2} ${VIEW_SIZE} ${VIEW_SIZE}`;
const BEZEL_RADIUS = 98;
const LEGEND_RADIUS = 91.5;
const EMPTY_SURVEY: Survey = { contacts: [], rejected: 0 };

/** Dial position at a compass bearing. */
function atBearing(degrees: number, radius: number): Vec {
  const angle = (degrees * Math.PI) / 180;
  return { x: Math.sin(angle) * radius, y: -Math.cos(angle) * radius };
}

const BEZEL_TICKS = Array.from({ length: 72 }, (_, index) => {
  const degrees = index * 5;
  const length = degrees % 30 === 0 ? 5 : degrees % 10 === 0 ? 3.5 : 2;
  return {
    degrees,
    from: atBearing(degrees, PLOT_RADIUS + 0.5),
    to: atBearing(degrees, PLOT_RADIUS + 0.5 + length),
  };
});

const SWEEP_SECTORS = Array.from({ length: 6 }, (_, index) => {
  const lead = atBearing(-index * 8, PLOT_RADIUS);
  const trail = atBearing(-(index + 1) * 8, PLOT_RADIUS);
  return {
    path: `M0 0L${lead.x} ${lead.y}A${PLOT_RADIUS} ${PLOT_RADIUS} 0 0 0 ${trail.x} ${trail.y}Z`,
    opacity: 0.2 * (1 - index / 6),
  };
});

/** Slots stop at different angles, as on hand-tightened hardware. */
const SCREWS = [
  { x: -91, y: -91, slot: 24 },
  { x: 91, y: -91, slot: -52 },
  { x: -91, y: 91, slot: 71 },
  { x: 91, y: 91, slot: 8 },
] as const;

interface RingLabel extends Box {
  readonly radius: number;
  readonly text: string;
}

function labelRings(scale: Scale, lang: Lang): readonly RingLabel[] {
  return scale.rings.map((value, index) => {
    const radius = ((index + 1) / scale.rings.length) * PLOT_RADIUS;
    const text = `${formatDistance(value, lang)} pc`;
    return { radius, text, x: 0, y: radius - 7, width: text.length * 5.6 + 3, height: 10 };
  });
}

interface PlottedContact {
  readonly contact: Contact;
  readonly mark: PlotMark;
  readonly tagWidth: number;
  readonly tag: Vec | null;
}

function plotContacts(
  contacts: readonly Contact[],
  scale: Scale,
  ringLabels: readonly RingLabel[],
): readonly PlottedContact[] {
  const marks = contacts.map((contact) => ({
    contact,
    mark: project(contact, scale),
    tagWidth: contact.sign.length * 6 + 5,
  }));
  const originBox: Box = { x: 0, y: 0, width: MARK_SIZE, height: MARK_SIZE };
  const tags = placeTags(
    marks.map(({ contact, mark, tagWidth }) => ({
      id: contact.id,
      x: mark.x,
      y: mark.y,
      width: tagWidth,
      required: contact.kind === 'issued',
    })),
    [originBox, ...ringLabels],
  );
  return marks.map((entry) => ({ ...entry, tag: tags.get(entry.contact.id) ?? null }));
}

// ------------------------------------------------------------ interaction

type KeyMap = Readonly<Record<string, Step>>;

const PLOT_KEYS: KeyMap = {
  ArrowRight: 'clockwise',
  ArrowLeft: 'counterclockwise',
  ArrowUp: 'farther',
  ArrowDown: 'nearer',
  Home: 'first',
  End: 'last',
};

const LEDGER_KEYS: KeyMap = {
  ArrowDown: 'next',
  ArrowUp: 'previous',
  Home: 'first',
  End: 'last',
};

interface ContactHandlers {
  readonly activate: (id: string) => void;
  readonly focus: (id: string) => void;
  readonly preview: (id: string | null) => void;
  readonly move: (event: KeyboardEvent<Element>, id: string, keys: KeyMap) => void;
}

/** Focuses a contact within the same roving group (plot or ledger). */
function focusSibling(from: Element, id: string): void {
  const nodes = from
    .closest('[data-roving]')
    ?.querySelectorAll<HTMLElement | SVGElement>('[data-contact]');
  Array.from(nodes ?? [])
    .find((node) => node.getAttribute('data-contact') === id)
    ?.focus();
}

interface ContactViewProps {
  readonly copy: Copy;
  readonly lang: Lang;
  readonly shownId: string | null;
  readonly activeId: string | undefined;
  readonly tabStopId: string | null;
  readonly handlers: ContactHandlers;
}

// ------------------------------------------------------------- dial parts

const Faceplate = memo(function Faceplate({
  uid,
  compass,
}: {
  readonly uid: string;
  readonly compass: readonly string[];
}) {
  return (
    <g aria-hidden="true">
      <defs>
        <linearGradient id={`${uid}-metal`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#c9c5b4" />
          <stop offset="0.35" stopColor="#77796f" />
          <stop offset="0.55" stopColor="#a9a696" />
          <stop offset="1" stopColor="#3f4643" />
        </linearGradient>
        <radialGradient id={`${uid}-glass`} cx="0.42" cy="0.36" r="0.75">
          <stop offset="0" stopColor="#0e3f45" />
          <stop offset="0.6" stopColor="#07272d" />
          <stop offset="1" stopColor="#03151a" />
        </radialGradient>
      </defs>
      {SCREWS.map(({ x, y, slot }) => (
        <g key={`${x}/${y}`} transform={`translate(${x} ${y}) rotate(${slot})`}>
          <circle r="7.5" fill={`url(#${uid}-metal)`} className="cht-collar" />
          <path d="M-5.8 -2.6A6.4 6.4 0 0 1 -1 -6.3M2 6A6.4 6.4 0 0 0 5.9 2.4" className="cht-wear" />
          <circle r="4.6" className="cht-screw" />
          <path d="M-3.8 0H3.8" className="cht-slot" />
        </g>
      ))}
      <circle r={BEZEL_RADIUS} fill={`url(#${uid}-metal)`} className="cht-collar" />
      <circle r={BEZEL_RADIUS - 2} className="cht-bezel" />
      {BEZEL_TICKS.map(({ degrees, from, to }) => (
        <line
          key={degrees}
          x1={from.x}
          y1={from.y}
          x2={to.x}
          y2={to.y}
          className={degrees % 30 === 0 ? 'cht-tick cht-tick-major' : 'cht-tick'}
        />
      ))}
      {compass.map((legend, index) => {
        const { x, y } = atBearing(index * 30, LEGEND_RADIUS);
        return (
          <text
            key={legend}
            x={x}
            y={y}
            dy="0.35em"
            className={index % 3 === 0 ? 'cht-legend cht-legend-cardinal' : 'cht-legend'}
          >
            {legend}
          </text>
        );
      })}
      <circle r={PLOT_RADIUS} fill={`url(#${uid}-glass)`} />
    </g>
  );
});

const Graticule = memo(function Graticule({ labels }: { readonly labels: readonly RingLabel[] }) {
  const divisions = labels.length * 5;
  return (
    <g aria-hidden="true">
      {graticuleChords(labels.length * 2).map(({ at, half }) => (
        <path
          key={at}
          d={`M${at} ${-half}V${half}M${-half} ${at}H${half}`}
          className={at === 0 ? 'cht-axis' : 'cht-grid'}
        />
      ))}
      {Array.from({ length: divisions - 1 }, (_, index) => {
        const at = ((index + 1) / divisions) * PLOT_RADIUS;
        return <path key={at} d={`M${at} -1.8V1.8M${-at} -1.8V1.8`} className="cht-etch" />;
      })}
      {labels.map(({ radius }) => (
        <circle key={radius} r={radius} className="cht-ring" />
      ))}
      {labels.map(({ radius, text, x, y, width, height }) => (
        <g key={radius}>
          <rect
            x={x - width / 2}
            y={y - height / 2}
            width={width}
            height={height}
            className="cht-ring-plate"
          />
          <text x={x} y={y} dy="0.35em" className="cht-ring-label">
            {text}
          </text>
        </g>
      ))}
      <path d="M-4 0H4M0 -4V4" className="cht-origin" />
    </g>
  );
});

const Sweep = memo(function Sweep() {
  return (
    <g aria-hidden="true" className="cht-sweep">
      {/* The full circle centres the rotation box on the origin. */}
      <circle r={PLOT_RADIUS} fill="none" />
      {SWEEP_SECTORS.map(({ path, opacity }) => (
        <path key={path} d={path} opacity={opacity} />
      ))}
      <path d={`M0 0V${-PLOT_RADIUS}`} className="cht-sweep-edge" />
    </g>
  );
});

/** Shape carries the meaning: diamond, circle, or arrow for off-scale. */
function Glyph({
  kind,
  offScaleBearing = null,
}: {
  readonly kind: ContactKind;
  readonly offScaleBearing?: number | null;
}) {
  const className = `cht-glyph cht-glyph-${kind}`;
  if (offScaleBearing !== null) {
    return <path d="M0 -5L4.5 3H-4.5Z" transform={`rotate(${offScaleBearing})`} className={className} />;
  }
  return kind === 'issued' ? (
    <path d="M0 -4.5L4.5 0L0 4.5L-4.5 0Z" className={className} />
  ) : (
    <circle r="3.4" className={className} />
  );
}

function Mark({
  entry,
  copy,
  lang,
  activeId,
  shownId,
  tabStopId,
  handlers,
}: ContactViewProps & { readonly entry: PlottedContact }) {
  const { contact, mark, tag, tagWidth } = entry;
  const { id } = contact;
  return (
    <g
      role="button"
      tabIndex={id === tabStopId ? 0 : -1}
      aria-label={describeContact(contact, mark.offScale, copy, lang)}
      aria-current={id === activeId ? 'true' : undefined}
      data-contact={id}
      data-shown={id === shownId ? 'true' : undefined}
      className={`cht-mark cht-mark-${contact.kind}`}
      onClick={() => handlers.activate(id)}
      onFocus={() => handlers.focus(id)}
      onPointerMove={() => handlers.preview(id)}
      onPointerLeave={() => handlers.preview(null)}
      onKeyDown={(event) => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          if (!event.repeat) handlers.activate(id);
        } else {
          handlers.move(event, id, PLOT_KEYS);
        }
      }}
    >
      {tag && <line x1={mark.x} y1={mark.y} x2={tag.x} y2={tag.y} className="cht-leader" />}
      <circle cx={mark.x} cy={mark.y} r="10" className="cht-hit" />
      <g transform={`translate(${mark.x} ${mark.y})`}>
        <Glyph kind={contact.kind} offScaleBearing={mark.offScale ? contact.bearing : null} />
      </g>
      {tag && (
        <>
          <rect
            x={tag.x - tagWidth / 2}
            y={tag.y - TAG_HEIGHT / 2}
            width={tagWidth}
            height={TAG_HEIGHT}
            rx="1.5"
            className="cht-tag-plate"
          />
          <text x={tag.x} y={tag.y} dy="0.35em" className="cht-tag">
            {contact.sign}
          </text>
        </>
      )}
    </g>
  );
}

const Marks = memo(function Marks({
  plotted,
  ...view
}: ContactViewProps & { readonly plotted: readonly PlottedContact[] }) {
  // Issued positions are drawn last so that existing worlds never cover them.
  return (['existing', 'issued'] as const).map((kind) =>
    plotted
      .filter(({ contact }) => contact.kind === kind)
      .map((entry) => <Mark key={entry.contact.id} entry={entry} {...view} />),
  );
});

/** Bearing line and brackets around the contact being read. */
function Reticle({ mark }: { readonly mark: PlotMark }) {
  return (
    <g aria-hidden="true" className="cht-reticle">
      <line x1="0" y1="0" x2={mark.x} y2={mark.y} className="cht-bearing-line" />
      <path d="M-8 -4V-8H-4M4 -8H8V-4M8 4V8H4M-4 8H-8V4" transform={`translate(${mark.x} ${mark.y})`} />
    </g>
  );
}

// ---------------------------------------------------------------- panels

interface Reading {
  readonly sign: string | null;
  readonly name: string;
  readonly offset: Offset;
}

function Readout({
  reading,
  prompt,
  copy,
  lang,
}: {
  readonly reading: Reading | null;
  readonly prompt: string;
  readonly copy: Copy;
  readonly lang: Lang;
}) {
  const offset = reading?.offset ?? null;
  const figures = [
    [`${copy.east}, pc`, offset ? formatDistance(offset.east, lang, true) : '—'],
    [`${copy.north}, pc`, offset ? formatDistance(offset.north, lang, true) : '—'],
    [copy.bearing, formatBearing(offset?.bearing ?? null, lang)],
    [`${copy.range}, pc`, offset ? formatDistance(offset.range, lang) : '—'],
  ] as const;
  return (
    <div className="cht-readout">
      <p className="cht-readout-name">
        {reading?.sign && <span className="cht-readout-sign">{reading.sign} </span>}
        {reading ? reading.name : prompt}
      </p>
      <dl>
        {figures.map(([label, value]) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

function LedgerRow({
  contact,
  lang,
  activeId,
  shownId,
  tabStopId,
  handlers,
}: Omit<ContactViewProps, 'copy'> & { readonly contact: Contact }) {
  const { id } = contact;
  return (
    <li>
      <button
        type="button"
        tabIndex={id === tabStopId ? 0 : -1}
        aria-current={id === activeId ? 'true' : undefined}
        data-contact={id}
        data-shown={id === shownId ? 'true' : undefined}
        className={`cht-row cht-row-${contact.kind}`}
        onClick={() => handlers.activate(id)}
        onFocus={() => handlers.focus(id)}
        onPointerMove={() => handlers.preview(id)}
        onPointerLeave={() => handlers.preview(null)}
        onKeyDown={(event) => handlers.move(event, id, LEDGER_KEYS)}
      >
        <span className="cht-row-sign">{contact.sign}</span>{' '}
        <span className="cht-row-name">
          {contact.name}
          {contact.grade && <span className="cht-grade"> {contact.grade}</span>}
        </span>{' '}
        <span className="cht-row-figures">
          <span>E {formatDistance(contact.east, lang, true)}</span>{' '}
          <span>N {formatDistance(contact.north, lang, true)}</span>{' '}
          <span>{formatBearing(contact.bearing, lang)}</span>{' '}
          <span>{formatDistance(contact.range, lang)} pc</span>
        </span>
      </button>
    </li>
  );
}

const Ledger = memo(function Ledger({
  contacts,
  rejected,
  issuedUnreadable,
  uid,
  copy,
  ...view
}: ContactViewProps & {
  readonly contacts: readonly Contact[];
  readonly rejected: number;
  readonly issuedUnreadable: boolean;
  readonly uid: string;
}) {
  return (
    <div className="cht-ledger" data-roving="ledger">
      {(['issued', 'existing'] as const).map((kind) => {
        const rows = contacts.filter((contact) => contact.kind === kind);
        const titleId = `${uid}-${kind}`;
        const emptyText = kind === 'issued' && issuedUnreadable ? copy.unreadable : copy.emptyGroup[kind];
        return (
          <div key={kind}>
            <h4 id={titleId}>{copy.group[kind]}</h4>
            {rows.length === 0 ? (
              <p className="cht-note">{emptyText}</p>
            ) : (
              <ul aria-labelledby={titleId}>
                {rows.map((contact) => (
                  <LedgerRow key={contact.id} contact={contact} {...view} />
                ))}
              </ul>
            )}
          </div>
        );
      })}
      {rejected > 0 && <p className="cht-note">{copy.rejected(rejected)}</p>}
    </div>
  );
});

// ------------------------------------------------------------- instrument

export function CharterPlot({ lang, origin, existing, issued, onOpen, activeId }: CharterPlotProps) {
  const copy = COPY[lang];
  const uid = `cht${useId().replace(/[^a-zA-Z0-9]/g, '')}`;

  const [cursorId, setCursorId] = useState<string | null>(activeId ?? null);
  const [hoverId, setHoverId] = useState<string | null>(null);
  const [probe, setProbe] = useState<Offset | null>(null);
  const [zoom, setZoom] = useState(0);
  const [sweeping, setSweeping] = useState(true);
  const held = useReducedMotion();
  const sweepKey = useRef<HTMLButtonElement>(null);

  // The reading follows the host whenever it opens another contact.
  const [seenActiveId, setSeenActiveId] = useState(activeId);
  if (activeId !== seenActiveId) {
    setSeenActiveId(activeId);
    if (activeId !== undefined) setCursorId(activeId);
  }

  const centre = origin !== null && isUsable(origin) ? origin : null;
  const enabled = centre !== null;
  const { contacts, rejected } = useMemo(
    () => (centre ? surveyContacts(centre, existing, issued) : EMPTY_SURVEY),
    [centre, existing, issued],
  );
  const ladder = useMemo(() => scaleLadder(contacts.map(({ range }) => range)), [contacts]);
  const level = Math.min(zoom, ladder.length - 1);
  const scale = ladder[level] ?? ladder[0];
  const ringLabels = useMemo(() => labelRings(scale, lang), [scale, lang]);
  const plotted = useMemo(() => plotContacts(contacts, scale, ringLabels), [contacts, scale, ringLabels]);

  const handlers = useMemo<ContactHandlers>(
    () => ({
      activate: (id) => {
        setCursorId(id);
        onOpen?.(id);
      },
      focus: (id) => {
        // Focus takes over from a pointer resting on the instrument.
        setHoverId(null);
        setProbe(null);
        setCursorId(id);
      },
      preview: setHoverId,
      move: (event, id, keys) => {
        if (event.altKey || event.ctrlKey || event.metaKey) return;
        const step = keys[event.key];
        if (step === undefined) return;
        event.preventDefault();
        const target = stepContact(contacts, id, step);
        if (target !== null) focusSibling(event.currentTarget, target);
      },
    }),
    [contacts, onOpen],
  );

  const readPointer = (event: PointerEvent<SVGSVGElement>) => {
    if (event.pointerType === 'touch') return;
    const box = event.currentTarget.getBoundingClientRect();
    const size = Math.min(box.width, box.height);
    if (size === 0) return;
    const position = {
      x: ((event.clientX - box.left - box.width / 2) * VIEW_SIZE) / size,
      y: ((event.clientY - box.top - box.height / 2) * VIEW_SIZE) / size,
    };
    setProbe(unproject(position, scale));
  };

  const find = (id: string | null | undefined) => plotted.find((entry) => entry.contact.id === id) ?? null;
  const pointed = enabled ? probe : null;
  const selected = find(cursorId) ?? find(activeId);
  const shown = find(hoverId) ?? (pointed ? null : selected);
  const shownId = shown?.contact.id ?? null;
  const tabStopId = selected?.contact.id ?? contacts[0]?.id ?? null;

  let reading: Reading | null = null;
  if (shown) {
    reading = { sign: shown.contact.sign, name: shown.contact.name, offset: shown.contact };
  } else if (pointed) {
    reading = { sign: null, name: copy.pointer, offset: pointed };
  }

  const issuedCount = contacts.filter(({ kind }) => kind === 'issued').length;
  const issuedUnreadable = issued.length > 0 && issuedCount === 0;
  let state: 'off' | 'pending' | 'issued' = issuedCount > 0 ? 'issued' : 'pending';
  let status = issuedUnreadable ? copy.unreadable : copy.issuedCount(issuedCount);
  let prompt = copy.prompt;
  if (!enabled) {
    state = 'off';
    status = copy.noOrigin;
    prompt = copy.noOriginHelp;
  } else if (issued.length === 0) {
    status = copy.pending;
    prompt = copy.pendingHelp;
  }

  const atWidest = level === 0;
  const atTightest = level === ladder.length - 1;
  const view: ContactViewProps = { copy, lang, shownId, activeId, tabStopId, handlers };

  return (
    <section className="cht-sounding" lang={lang} data-state={state} aria-labelledby={`${uid}-title`}>
      <div className="cht-panel">
        <div className="cht-instrument">
          <header>
            <h3 id={`${uid}-title`}>{copy.title}</h3>
            <p role="status" className="cht-status">
              {status}
            </p>
          </header>

          <div className="cht-deck">
            <svg
              viewBox={VIEW_BOX}
              className="cht-dial"
              role={enabled ? 'group' : 'img'}
              aria-label={enabled ? copy.plotLabel : copy.noOrigin}
              aria-describedby={contacts.length > 0 ? `${uid}-keys` : undefined}
              data-roving="plot"
              data-sweeping={sweeping ? 'true' : 'false'}
              onPointerMove={enabled ? readPointer : undefined}
              onPointerLeave={() => setProbe(null)}
            >
              <Faceplate uid={uid} compass={copy.compass} />
              {enabled ? (
                <>
                  <Graticule labels={ringLabels} />
                  <Sweep />
                  <Marks plotted={plotted} {...view} />
                  {shown && <Reticle mark={shown.mark} />}
                </>
              ) : (
                <g aria-hidden="true">
                  <rect x="-46" y="-10" width="92" height="20" className="cht-flag" />
                  <text dy="0.35em" className="cht-flag-text">
                    {copy.noOriginFlag}
                  </text>
                </g>
              )}
            </svg>

            <div className="cht-side">
              <div role="group" aria-label={copy.reach} className="cht-reach">
                <span className="cht-side-label">{copy.reach}</span>
                <output>{enabled ? `${formatDistance(scale.reach, lang)} pc` : '—'}</output>
                {/* aria-disabled keeps focus in place when a limit is reached. */}
                <button
                  type="button"
                  disabled={!enabled}
                  aria-label={copy.widen}
                  aria-disabled={atWidest}
                  onClick={() => {
                    if (!atWidest) setZoom(level - 1);
                  }}
                >
                  −
                </button>
                <button
                  type="button"
                  disabled={!enabled}
                  aria-label={copy.tighten}
                  aria-disabled={atTightest}
                  onClick={() => {
                    if (!atTightest) setZoom(level + 1);
                  }}
                >
                  +
                </button>
              </div>
              <ul className="cht-key">
                {(['issued', 'existing'] as const).map((kind) => (
                  <li key={kind}>
                    <svg viewBox="-6 -6 12 12" aria-hidden="true">
                      <Glyph kind={kind} />
                    </svg>
                    {copy.kind[kind]}
                  </li>
                ))}
              </ul>
              {/* The sweep stands still with the pictures: its switch leaves with it. */}
              {!held && (
                <button
                  ref={sweepKey}
                  type="button"
                  className="cht-sweep-switch"
                  disabled={!enabled}
                  aria-pressed={sweeping}
                  onClick={() => setSweeping((value) => !value)}
                >
                  {copy.sweep}
                </button>
              )}
            </div>
            {enabled && <MotionHold lang={lang} className="cht-hold" focusTo={sweepKey} />}
          </div>

          <Readout reading={reading} prompt={prompt} copy={copy} lang={lang} />
        </div>

        {enabled && (
          <div className="cht-records">
            <Ledger
              contacts={contacts}
              rejected={rejected}
              issuedUnreadable={issuedUnreadable}
              uid={uid}
              {...view}
            />
            {contacts.length > 0 && (
              <p id={`${uid}-keys`} className="cht-note cht-keys">
                {copy.keys}
                {onOpen && ` ${copy.openKey}`}
              </p>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
