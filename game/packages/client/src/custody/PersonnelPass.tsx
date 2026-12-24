/** @spec docs/BACKLOG.md#O5-6d | docs/OPTIONAL_SERVICES.md §3/4/7.4 | docs/GAME_BOOK.md §9/14/16 | docs/DESIGN_GUIDE.md §6/14 | docs/SCHEMA.md §082 | docs/DAT.md §14.23 | docs/EXCHANGE.md §3–5 | docs/DESIGN_SYSTEM_APP.md §14.43 | docs/MANUAL_PLAN.md §10.22 */
import { useId, useMemo, useState, type ReactElement } from 'react';
import './personnelPass.css';

export type PersonnelPassLang = 'en' | 'fr';
export type PersonnelSpecies = 'human' | 'forged' | 'vess';
export type PersonnelCondition = 'free' | 'posted' | 'training' | 'listed' | 'packing' | 'sealed' | 'lost';

export interface PersonnelPassSubject {
  readonly id: string;
  /** Shown in full and never truncated. */
  readonly displayName: string;
  readonly species: PersonnelSpecies;
  readonly level: number;
  /** Already localised by the caller. */
  readonly role: string;
  readonly portrait?: ReactElement;
  readonly grade?: string;
  /** True when the person viewing the pass holds the contract. */
  readonly owner: boolean;
  /** Physical location, already localised by the caller. */
  readonly location?: string | undefined;
  /** Root-relative raster image path. Anything else falls back to the blank bust. */
  readonly portraitUrl?: string | undefined;
  /** End of the binding, as UTC epoch milliseconds. */
  readonly bindingExpiresAt?: number | undefined;
  /** Already localised by the caller, shown verbatim. */
  readonly availabilityReason?: string | undefined;
  readonly condition: PersonnelCondition;
}

export interface PersonnelPassProps {
  readonly lang: PersonnelPassLang;
  readonly subject: PersonnelPassSubject;
  /** End of validity of the pass itself, as UTC epoch milliseconds. */
  readonly validUntil?: number | undefined;
  /** Reference clock, as UTC epoch milliseconds. The pass owns no timer. */
  readonly nowMs: number;
  /** Lets the pass fit the heading outline of its host. */
  readonly headingLevel?: 2 | 3 | 4 | 5 | undefined;
}

interface Copy {
  readonly title: string;
  readonly serial: string;
  readonly status: string;
  readonly species: string;
  readonly role: string;
  readonly level: string;
  readonly location: string;
  readonly holder: string;
  readonly holderSelf: string;
  readonly holderOther: string;
  readonly validUntil: string;
  readonly binding: string;
  readonly identifier: string;
  readonly readAt: string;
  readonly meaning: string;
  readonly terms: string;
  readonly unnamed: string;
  readonly notRecorded: string;
  readonly noPhoto: string;
  readonly remaining: string;
  readonly expired: string;
  readonly undetermined: string;
  readonly unreadable: string;
  readonly finePrint: string;
  readonly photoOf: (name: string) => string;
  readonly bindingHint: Readonly<Record<DeadlineReading['state'], string>>;
  readonly speciesNames: Readonly<Record<PersonnelSpecies, string>>;
  readonly conditions: Readonly<
    Record<PersonnelCondition, { readonly label: string; readonly note: string }>
  >;
  readonly months: readonly string[];
  readonly day: string;
}

const COPY: Readonly<Record<PersonnelPassLang, Copy>> = {
  en: {
    title: 'Personnel pass',
    serial: 'Short serial',
    status: 'Status',
    species: 'Species',
    role: 'Role',
    level: 'Level',
    location: 'Location',
    holder: 'Contract holder',
    holderSelf: 'You',
    holderOther: 'Another holder',
    validUntil: 'Pass valid until',
    binding: 'Bound until',
    identifier: 'Full identifier',
    readAt: 'Read at',
    meaning: 'Status meaning',
    terms: 'Terms and dates',
    unnamed: 'Name not recorded',
    notRecorded: 'Not recorded',
    noPhoto: 'No photograph on file',
    remaining: 'Remaining:',
    expired: 'Expired',
    undetermined: 'Reference clock unreadable',
    unreadable: 'Unreadable date',
    finePrint: 'All times are UTC. A term ends at the exact instant shown. This pass is for reading only.',
    photoOf: (name) => `Identity photograph of ${name}`,
    bindingHint: {
      none: 'No binding date',
      active: 'Binding active',
      expired: 'Binding ended',
      undetermined: 'Binding unverified',
      unreadable: 'Binding unreadable',
    },
    speciesNames: { human: 'Human', forged: 'Forged', vess: 'Vess' },
    conditions: {
      free: { label: 'Available', note: 'No current engagement is recorded.' },
      posted: { label: 'On post', note: 'Currently assigned to a post.' },
      training: { label: 'In training', note: 'Currently following a training course.' },
      listed: { label: 'On the market', note: 'The contract is currently on offer.' },
      packing: { label: 'Being sealed', note: 'The pass is being prepared for sealing.' },
      sealed: { label: 'Sealed', note: 'The pass is closed under seal.' },
      lost: { label: 'Reported lost', note: 'A loss is recorded against this pass.' },
    },
    months: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'],
    day: 'd',
  },
  fr: {
    title: 'Livret de personnel',
    serial: 'Matricule court',
    status: 'État',
    species: 'Espèce',
    role: 'Fonction',
    level: 'Niveau',
    location: 'Localisation',
    holder: 'Détenteur du contrat',
    holderSelf: 'Vous',
    holderOther: 'Un tiers',
    validUntil: 'Livret valable jusqu’au',
    binding: 'Engagement jusqu’au',
    identifier: 'Identifiant complet',
    readAt: 'Lecture du',
    meaning: 'Sens de l’état',
    terms: 'Conditions et dates',
    unnamed: 'Nom non renseigné',
    notRecorded: 'Non renseigné',
    noPhoto: 'Aucune photographie au dossier',
    remaining: 'Reste\u00a0:',
    expired: 'Expiré',
    undetermined: 'Horloge de référence illisible',
    unreadable: 'Date illisible',
    finePrint:
      'Heures en UTC. Une échéance est atteinte à l’instant exact affiché. Ce livret est en lecture seule.',
    photoOf: (name) => `Photographie d’identité\u00a0: ${name}`,
    bindingHint: {
      none: 'Sans échéance',
      active: 'Engagement en cours',
      expired: 'Engagement échu',
      undetermined: 'Engagement non vérifié',
      unreadable: 'Engagement illisible',
    },
    speciesNames: { human: 'Humaine', forged: 'Forgée', vess: 'Vess' },
    conditions: {
      free: { label: 'Disponible', note: 'Aucune occupation en cours n’est enregistrée.' },
      posted: { label: 'En poste', note: 'Une affectation est en cours.' },
      training: { label: 'En formation', note: 'Une formation est en cours.' },
      listed: { label: 'Sur le marché', note: 'Le contrat fait l’objet d’une offre.' },
      packing: { label: 'Mise sous scellés', note: 'Le livret est en préparation avant scellement.' },
      sealed: { label: 'Sous scellés', note: 'Le livret est fermé sous scellés.' },
      lost: { label: 'Perte déclarée', note: 'Une perte est enregistrée pour ce livret.' },
    },
    months: [
      'janv.',
      'févr.',
      'mars',
      'avr.',
      'mai',
      'juin',
      'juil.',
      'août',
      'sept.',
      'oct.',
      'nov.',
      'déc.',
    ],
    day: 'j',
  },
};

/* ------------------------------------------------------------------ Time -- */

/** Largest offset from the epoch that an ECMAScript Date can represent. */
const MAX_EPOCH_MS = 8.64e15;

export type DeadlineReading =
  | { readonly state: 'none' }
  | { readonly state: 'unreadable' }
  | { readonly state: 'undetermined'; readonly at: number }
  | { readonly state: 'expired'; readonly at: number }
  | { readonly state: 'active'; readonly at: number; readonly remainingMs: number };

function isReadableEpoch(value: number): boolean {
  return Number.isFinite(value) && Math.abs(value) <= MAX_EPOCH_MS;
}

/** Compares raw milliseconds. A deadline equal to the clock has been reached. */
export function readDeadline(at: number | undefined, nowMs: number): DeadlineReading {
  if (at === undefined) return { state: 'none' };
  if (!isReadableEpoch(at)) return { state: 'unreadable' };
  if (!isReadableEpoch(nowMs)) return { state: 'undetermined', at };
  return nowMs >= at ? { state: 'expired', at } : { state: 'active', at, remainingMs: at - nowMs };
}

function pad(value: number, width = 2): string {
  return String(value).padStart(width, '0');
}

/**
 * Formats without Intl so that server and browser output cannot diverge through
 * their locale data. Milliseconds appear only when they carry information.
 */
export function formatUtc(epochMs: number, lang: PersonnelPassLang): string | undefined {
  if (!isReadableEpoch(epochMs)) return undefined;
  const date = new Date(epochMs);
  const month = COPY[lang].months[date.getUTCMonth()] ?? '';
  const millis = date.getUTCMilliseconds();
  const clock = [date.getUTCHours(), date.getUTCMinutes(), date.getUTCSeconds()]
    .map((part) => pad(part))
    .join(':');
  const fraction = millis === 0 ? '' : `${lang === 'fr' ? ',' : '.'}${pad(millis, 3)}`;
  return `${date.getUTCDate()}\u00a0${month}\u00a0${date.getUTCFullYear()}, ${clock}${fraction}\u00a0UTC`;
}

/** Rounds up to the second, so a term that is still running never reads as zero. */
export function formatRemaining(remainingMs: number, lang: PersonnelPassLang): string {
  const total = Math.max(1, Math.ceil(remainingMs / 1000));
  const parts: readonly (readonly [number, string])[] = [
    [Math.floor(total / 86_400), COPY[lang].day],
    [Math.floor(total / 3_600) % 24, 'h'],
    [Math.floor(total / 60) % 60, 'min'],
    [total % 60, 's'],
  ];
  const first = parts.findIndex(([value]) => value > 0);
  return parts
    .slice(first)
    .map(([value, unit], index) => `${index === 0 ? value : pad(value)}\u00a0${unit}`)
    .join(' ');
}

/* -------------------------------------------------------------- Identity -- */

const LOCAL_PORTRAIT = /^\/(?:[\w@~.-]+\/)*[\w@~.-]+\.(?:avif|webp|png|jpe?g)(?:\?v=[\w.-]{1,64})?$/i;

/**
 * Accepts root-relative raster files only. Schemes, protocol-relative URLs,
 * backslashes, percent-encoding and dot segments are all refused.
 */
export function safeLocalPortrait(url: string | undefined): string | undefined {
  if (url === undefined || url.length > 512 || !LOCAL_PORTRAIT.test(url)) return undefined;
  const hasDotSegment = url.split('/').some((segment) => segment === '.' || segment === '..');
  return hasDotSegment ? undefined : url;
}

/** Last eight letters or digits of the identifier. The foldout has the full value. */
export function shortSerial(id: string): string {
  const tail = Array.from(id)
    .filter((character) => /[\p{L}\p{N}]/u.test(character))
    .slice(-8);
  if (tail.length === 0) return '—';
  const head = tail.slice(0, -4).join('');
  const end = tail.slice(-4).join('');
  return (head === '' ? end : `${head}-${end}`).toUpperCase();
}

const STRIP_COLUMNS = 30;
const STRIP_ROWS = 5;

/** FNV-1a. Decorative only: it must be stable, not secret. */
function hash(text: string): number {
  let value = 0x811c9dc5;
  for (let index = 0; index < text.length; index += 1) {
    value = Math.imul(value ^ text.charCodeAt(index), 0x01000193);
  }
  return (value ^ (value >>> 15)) >>> 0;
}

function punchStrip(id: string): { readonly holes: string; readonly wires: string } {
  let holes = '';
  let wires = '';
  for (let column = 0; column < STRIP_COLUMNS; column += 1) {
    const code = hash(`${id}:${column}`);
    const x = 11.25 + column * 7.5;
    for (let row = 0; row < STRIP_ROWS; row += 1) {
      if (((code >>> row) & 1) === 0) continue;
      const y = 5 + row * 5;
      holes += `M${x - 1.6} ${y}a1.6 1.6 0 1 0 3.2 0a1.6 1.6 0 1 0-3.2 0`;
      wires += `M${x - 1.4} ${y}h2.8`;
    }
  }
  return { holes, wires };
}

function textOr(value: string | undefined, fallback: string): string {
  return value === undefined || value.trim() === '' ? fallback : value;
}

/* ----------------------------------------------------------------- Parts -- */

const LEDS: Readonly<Record<PersonnelCondition, { readonly teal: boolean; readonly amber: boolean }>> = {
  free: { teal: true, amber: false },
  posted: { teal: true, amber: false },
  training: { teal: true, amber: false },
  listed: { teal: true, amber: true },
  packing: { teal: true, amber: true },
  sealed: { teal: true, amber: false },
  lost: { teal: false, amber: true },
};

/** One distinct outline per condition, so status never depends on colour. */
const GLYPHS: Readonly<Record<PersonnelCondition, string>> = {
  free: 'M8 3a5 5 0 1 0 0 10a5 5 0 1 0 0-10',
  posted: 'M4 14V2M4 3h8l-2 2.5L12 8H4',
  training: 'M3 8l5-4 5 4M3 12l5-4 5 4',
  listed: 'M2 8l6-6h6v6l-6 6zM11 5h.01',
  packing: 'M1.5 8H6M14.5 8H10M4 5.5L6.5 8 4 10.5M12 5.5L9.500 8l2.5 2.5',
  sealed: 'M4 7h8v6H4zM6 7V5a2 2 0 0 1 4 0v2',
  lost: 'M4 4l8 8M12 4l-8 8',
};

function Instant({ at, lang }: { readonly at: number; readonly lang: PersonnelPassLang }): ReactElement {
  const text = formatUtc(at, lang);
  if (text === undefined) return <span>{COPY[lang].unreadable}</span>;
  return <time dateTime={new Date(at).toISOString()}>{text}</time>;
}

function Deadline({
  reading,
  lang,
}: {
  readonly reading: DeadlineReading;
  readonly lang: PersonnelPassLang;
}): ReactElement {
  const copy = COPY[lang];
  if (reading.state === 'none') return <>{copy.notRecorded}</>;
  if (reading.state === 'unreadable') return <>{copy.unreadable}</>;
  return (
    <>
      <Instant at={reading.at} lang={lang} />{' '}
      {reading.state === 'active' && (
        <span className="ppass-remaining">
          {copy.remaining} {formatRemaining(reading.remainingMs, lang)}
        </span>
      )}
      {reading.state === 'expired' && <strong className="ppass-expired">{copy.expired}</strong>}
      {reading.state === 'undetermined' && <span className="ppass-remaining">{copy.undetermined}</span>}
    </>
  );
}

function Photograph({
  url,
  name,
  copy,
}: {
  readonly url: string | undefined;
  readonly name: string;
  readonly copy: Copy;
}): ReactElement {
  const [failedUrl, setFailedUrl] = useState<string>();
  return (
    <div className="ppass-photo">
      {url !== undefined && url !== failedUrl ? (
        <img
          src={url}
          alt={copy.photoOf(name)}
          width={160}
          height={200}
          decoding="async"
          draggable={false}
          onError={() => setFailedUrl(url)}
        />
      ) : (
        <svg viewBox="0 0 80 100" role="img" aria-label={copy.noPhoto} focusable="false">
          <path className="ppass-bust-ground" d="M0 0h80v100H0z" />
          <path
            className="ppass-bust-scale"
            d="M0 20h6M0 35h4M0 50h6M0 65h4M80 20h-6M80 35h-4M80 50h-6M80 65h-4"
          />
          <path
            className="ppass-bust"
            d="M40 22c-10 0-16 8-16 19 0 9 4 16 9 20v6C20 70 10 78 8 100h64c-2-22-12-30-25-33v-6c5-4 9-11 9-20 0-11-6-19-16-19z"
          />
        </svg>
      )}
    </div>
  );
}

function SealRelief({ className }: { readonly className: string }): ReactElement {
  return (
    <g className={className}>
      <circle cx="48" cy="48" r="44" />
      <circle cx="48" cy="48" r="39" strokeDasharray="1.5 4" strokeWidth="4" />
      <circle cx="48" cy="48" r="33" />
      <circle cx="48" cy="48" r="9" />
      <ellipse cx="48" cy="48" rx="28" ry="10" transform="rotate(-24 48 48)" />
      <path d="M48 20v7M48 69v7M66 28l1.600 4.400 4.400 1.600-4.400 1.600L66 40l-1.600-4.400L60 34l4.400-1.600z" />
    </g>
  );
}

function PressureSeal(): ReactElement {
  return (
    <svg className="ppass-seal" viewBox="0 0 98 98" aria-hidden="true" focusable="false">
      <g transform="translate(1.100 1.100)">
        <SealRelief className="ppass-seal-light" />
      </g>
      <SealRelief className="ppass-seal-dark" />
    </svg>
  );
}

function PunchedStrip({ id }: { readonly id: string }): ReactElement {
  const { holes, wires } = useMemo(() => punchStrip(id), [id]);
  return (
    <svg className="ppass-strip" viewBox="0 0 240 30" aria-hidden="true" focusable="false">
      <path className="ppass-strip-body" d="M4 .5h232l3.500 3.500v22l-3.500 3.500H4L.5 26V4z" />
      <path className="ppass-strip-holes" d={holes} />
      <path className="ppass-strip-wires" d={wires} />
    </svg>
  );
}

/* ------------------------------------------------------------------ Pass -- */

/**
 * Read-only personnel passport. It displays the state it is given and never
 * derives a new condition from a date: the caller remains authoritative.
 */
export function PersonnelPass({
  lang,
  subject,
  validUntil,
  nowMs,
  headingLevel = 3,
}: PersonnelPassProps): ReactElement {
  const nameId = useId();
  const copy = COPY[lang];
  const Heading = `h${headingLevel}` as const;
  const condition = copy.conditions[subject.condition];
  const name = textOr(subject.displayName, copy.unnamed);
  const reason = textOr(subject.availabilityReason, '');
  const validity = readDeadline(validUntil, nowMs);
  const binding = readDeadline(subject.bindingExpiresAt, nowMs);
  const leds = LEDS[subject.condition];
  const needsAttention =
    leds.amber || [validity, binding].some(({ state }) => state !== 'none' && state !== 'active');

  return (
    <article
      className="ppass"
      lang={lang}
      data-condition={subject.condition}
      data-validity={validity.state}
      aria-labelledby={nameId}
    >
      <div className="ppass-case">
        <div className="ppass-head">
          <p className="ppass-title">{copy.title}</p>
          <p className="ppass-serial">
            <span className="ppass-sr">{copy.serial} </span>
            <bdi>{shortSerial(subject.id)}</bdi>
          </p>
        </div>

        <div className="ppass-window">
          <div className="ppass-sheet">
            <PressureSeal />
            {/* Keyed by subject: a new person must not inherit the last photo. */}
            {subject.portrait ? (
              <div className="ppass-photo">{subject.portrait}</div>
            ) : (
              <Photograph
                key={subject.id}
                url={safeLocalPortrait(subject.portraitUrl)}
                name={name}
                copy={copy}
              />
            )}
            <div className="ppass-identity">
              <Heading className="ppass-name" id={nameId}>
                <bdi>{name}</bdi>
              </Heading>
              <dl className="ppass-facts">
                <div>
                  <dt>{copy.role}</dt>
                  <dd>
                    <bdi>{textOr(subject.role, copy.notRecorded)}</bdi>
                  </dd>
                </div>
                <div>
                  <dt>{subject.grade ? (lang === 'fr' ? 'Rareté' : 'Rarity') : copy.level}</dt>
                  <dd>
                    {subject.grade ?? (Number.isFinite(subject.level) ? subject.level : copy.notRecorded)}
                  </dd>
                </div>
                <div>
                  <dt>{copy.species}</dt>
                  <dd>{copy.speciesNames[subject.species]}</dd>
                </div>
                <div>
                  <dt>{copy.holder}</dt>
                  <dd>{subject.owner ? copy.holderSelf : copy.holderOther}</dd>
                </div>
                <div className="ppass-wide">
                  <dt>{copy.location}</dt>
                  <dd>
                    <bdi>{textOr(subject.location, copy.notRecorded)}</bdi>
                  </dd>
                </div>
                {validity.state !== 'none' && (
                  <div className="ppass-wide">
                    <dt>{copy.validUntil}</dt>
                    <dd>
                      <Deadline reading={validity} lang={lang} />
                    </dd>
                  </div>
                )}
              </dl>
            </div>
            <span className="ppass-glass" aria-hidden="true" />
            {/* Keyed by subject: browsing a roster must not replay a sealing. */}
            <span key={`carriage:${subject.id}`} className="ppass-carriage" aria-hidden="true" />
          </div>
          <span key={`left:${subject.id}`} className="ppass-latch ppass-latch--left" aria-hidden="true" />
          <span
            key={`right:${subject.id}`}
            className="ppass-latch ppass-latch--right"
            aria-hidden="true"
          />
        </div>

        <div className="ppass-console">
          <div className="ppass-status">
            <span className="ppass-leds" aria-hidden="true">
              <span className="ppass-led ppass-led--teal" data-lit={leds.teal} />
              <span className="ppass-led ppass-led--amber" data-lit={needsAttention} />
            </span>
            <div className="ppass-status-text">
              <p className="ppass-condition">
                <svg viewBox="0 0 16 16" aria-hidden="true" focusable="false">
                  <path d={GLYPHS[subject.condition]} />
                </svg>
                <span>
                  <span className="ppass-sr">{copy.status} </span>
                  {condition.label}
                </span>
              </p>
              {reason !== '' && (
                <p className="ppass-reason">
                  <bdi>{reason}</bdi>
                </p>
              )}
            </div>
          </div>
          <PunchedStrip id={subject.id} />
        </div>

        <details className="ppass-terms">
          <summary>
            <span className="ppass-terms-title">{copy.terms}</span>{' '}
            <span className="ppass-terms-hint">{copy.bindingHint[binding.state]}</span>
            <svg viewBox="0 0 16 16" aria-hidden="true" focusable="false">
              <path d="M4 6l4 4 4-4" />
            </svg>
          </summary>
          <div className="ppass-fold">
            <dl className="ppass-facts">
              <div className="ppass-wide">
                <dt>{copy.meaning}</dt>
                <dd>{condition.note}</dd>
              </div>
              <div className="ppass-wide">
                <dt>{copy.binding}</dt>
                <dd>
                  <Deadline reading={binding} lang={lang} />
                </dd>
              </div>
              <div className="ppass-wide">
                <dt>{copy.identifier}</dt>
                <dd className="ppass-code">
                  <bdi>{textOr(subject.id, copy.notRecorded)}</bdi>
                </dd>
              </div>
              <div className="ppass-wide">
                <dt>{copy.readAt}</dt>
                <dd>
                  <Instant at={nowMs} lang={lang} />
                </dd>
              </div>
            </dl>
            <p className="ppass-fine">{copy.finePrint}</p>
          </div>
        </details>
      </div>
    </article>
  );
}
