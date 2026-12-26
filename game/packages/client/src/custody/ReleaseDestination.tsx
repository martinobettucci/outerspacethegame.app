/** @spec docs/BACKLOG.md#O5-6c | docs/OPTIONAL_SERVICES.md §3/4/6/7 | docs/GAME_BOOK.md §9/16 | docs/DESIGN_GUIDE.md §6/14 | docs/SCHEMA.md §082/083 | docs/DAT.md §14.21/14.22 | docs/EXCHANGE.md §3–5 | docs/DESIGN_SYSTEM_APP.md §14.42 | docs/MANUAL_PLAN.md §10.21 */
import { useId, useState } from 'react';
import './releaseDestination.css';

/* ------------------------------------------------------------------ types */

export type DestinationLang = 'en' | 'fr';

export interface DestinationAccount {
  readonly id: string;
  readonly name: string;
}

export interface DestinationRecipient extends DestinationAccount {
  readonly available: boolean;
  /** Already localised by the caller; shown as plain text. */
  readonly reason?: string;
}

export interface DestinationInput {
  readonly owner: DestinationAccount;
  readonly recipients: readonly DestinationRecipient[];
  /** Real (wall-clock) time, never simulated game time. */
  readonly nowMs: number;
  readonly unlockMs: number;
  /** Selected account id, or '' when nothing is selected. */
  readonly value: string;
}

export interface ReleaseDestinationProps extends DestinationInput {
  readonly lang: DestinationLang;
  readonly busy: boolean;
  /** Reports an explicit player selection. It is never called by an effect. */
  readonly onChange: (id: string) => void;
}

export type LapseCause = 'locked' | 'unavailable' | 'missing';

export type DestinationVerdict =
  | { readonly kind: 'none' }
  | { readonly kind: 'owner' }
  | { readonly kind: 'recipient' }
  | { readonly kind: 'lapsed'; readonly cause: LapseCause };

export interface DestinationOption {
  readonly id: string;
  readonly name: string;
  readonly role: 'owner' | 'recipient';
  readonly block: 'locked' | 'unavailable' | null;
  readonly reason: string | null;
}

export interface ChoiceTrack {
  readonly id: string;
  /** Last known name, kept so that a vanished account can still be named. */
  readonly name: string | null;
  /** Once set, only an explicit new choice clears it. */
  readonly lapse: LapseCause | null;
}

/* ------------------------------------------------------- decision helpers */

export const EMPTY_TRACK: ChoiceTrack = { id: '', name: null, lapse: null };

/** Fails closed: an unusable clock keeps the lock shut. */
export function isUnlocked(nowMs: number, unlockMs: number): boolean {
  return Number.isFinite(nowMs) && Number.isFinite(unlockMs) && nowMs >= unlockMs;
}

/**
 * Drops blank ids and the owner's own id, and merges repeated ids. If repeated
 * entries disagree, the unavailable one wins.
 */
function listRecipients(
  owner: DestinationAccount,
  recipients: readonly DestinationRecipient[],
): readonly DestinationRecipient[] {
  const merged = new Map<string, DestinationRecipient>();
  for (const recipient of recipients) {
    if (recipient.id === '' || recipient.id === owner.id) continue;
    const prior = merged.get(recipient.id);
    if (prior === undefined || (prior.available && !recipient.available)) {
      merged.set(recipient.id, recipient);
    }
  }
  return [...merged.values()];
}

/** The owner always comes first and is never blocked. */
export function buildOptions(input: DestinationInput): readonly DestinationOption[] {
  const { owner, recipients, nowMs, unlockMs } = input;
  const unlocked = isUnlocked(nowMs, unlockMs);
  return [
    { id: owner.id, name: owner.name, role: 'owner', block: null, reason: null },
    ...listRecipients(owner, recipients).map((recipient): DestinationOption => {
      const block = !unlocked ? 'locked' : recipient.available ? null : 'unavailable';
      return {
        id: recipient.id,
        name: recipient.name,
        role: 'recipient',
        block,
        reason: block === 'unavailable' ? recipient.reason?.trim() || null : null,
      };
    }),
  ];
}

/** Judges `value` against the current clock and list, without any history. */
export function judgeDestination(input: DestinationInput): DestinationVerdict {
  if (input.value === '') return { kind: 'none' };
  const option = buildOptions(input).find(({ id }) => id === input.value);
  if (option === undefined) return { kind: 'lapsed', cause: 'missing' };
  if (option.block !== null) return { kind: 'lapsed', cause: option.block };
  return { kind: option.role };
}

/**
 * Value a parent may keep: unchanged while valid, '' once it has lapsed.
 * It never substitutes another account, not even the owner.
 */
export function settleDestination(input: DestinationInput): string {
  const { kind } = judgeDestination(input);
  return kind === 'owner' || kind === 'recipient' ? input.value : '';
}

/**
 * Remembers that a choice lapsed, so that an unlock or a list refresh cannot
 * silently make it valid again. Applying it twice to the same input returns the
 * same reference, which makes it safe to call while rendering.
 */
export function trackChoice(previous: ChoiceTrack, input: DestinationInput): ChoiceTrack {
  // A parent may clear a lapsed value to ''; the explanation must survive that.
  const id = input.value === '' ? previous.id : input.value;
  if (id === '') return previous;

  const same = previous.id === id;
  const verdict = judgeDestination({ ...input, value: id });
  const lapse = verdict.kind === 'lapsed' ? verdict.cause : same ? previous.lapse : null;
  if (input.value === '' && lapse === null) return EMPTY_TRACK;

  const listed = buildOptions(input).find((option) => option.id === id);
  const name = listed?.name ?? (same ? previous.name : null);
  if (same && name === previous.name && lapse === previous.lapse) return previous;
  return { id, name, lapse };
}

/** An explicit choice of the lapsed account clears its lapse. */
export function confirmChoice(track: ChoiceTrack, id: string): ChoiceTrack {
  return track.lapse !== null && track.id === id ? { ...track, lapse: null } : track;
}

/* --------------------------------------------------- presentation helpers */

const CODE_ALPHABET = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
const SHORT_LENGTH = 4;
const LONG_LENGTH = 7;

/** Non-cryptographic 32-bit hash (FNV-1a with a final mix). Display only. */
function hashId(id: string): number {
  let hash = 0x811c9dc5;
  for (let index = 0; index < id.length; index += 1) {
    hash = Math.imul(hash ^ id.charCodeAt(index), 0x01000193);
  }
  hash = Math.imul(hash ^ (hash >>> 16), 0x85ebca6b);
  hash = Math.imul(hash ^ (hash >>> 13), 0xc2b2ae35);
  return (hash ^ (hash >>> 16)) >>> 0;
}

function encodeId(id: string, length: number): string {
  let rest = hashId(id);
  let code = '';
  for (let index = 0; index < length; index += 1) {
    code += CODE_ALPHABET.charAt(rest & 31);
    rest >>>= 5;
  }
  return code;
}

/**
 * Short codes that tell homonyms apart, unique within `ids`. A code depends only
 * on its id unless two codes collide, in which case both are lengthened.
 */
export function shortCodes(ids: readonly string[]): ReadonlyMap<string, string> {
  const groups = new Map<string, string[]>();
  for (const id of [...new Set(ids)].sort()) {
    const code = encodeId(id, SHORT_LENGTH);
    const group = groups.get(code);
    if (group === undefined) groups.set(code, [id]);
    else group.push(id);
  }

  const codes = new Map<string, string>();
  for (const [code, members] of groups) {
    const seen = new Map<string, number>();
    for (const id of members) {
      if (members.length === 1) {
        codes.set(id, code);
        continue;
      }
      const long = encodeId(id, LONG_LENGTH);
      const rank = (seen.get(long) ?? 0) + 1;
      seen.set(long, rank);
      codes.set(id, rank === 1 ? long : `${long}-${rank}`);
    }
  }
  return codes;
}

/** Strips control and bidi-control characters that could escape a `<bdi>`. */
export function cleanName(name: string): string {
  return name
    .replace(/[\u202A-\u202E\u2066-\u2069]/gu, '')
    .replace(/[\p{Cc}\s]+/gu, ' ')
    .trim();
}

/** UTC, rounded up to the second so that it never announces an early opening. */
export function formatUnlockTime(unlockMs: number): string | null {
  const date = new Date(Math.ceil(unlockMs / 1000) * 1000);
  if (Number.isNaN(date.getTime())) return null;
  return date
    .toISOString()
    .replace('T', ' ')
    .replace(/\.\d{3}Z$/, ' UTC');
}

export function formatRemaining(ms: number, lang: DestinationLang): string {
  const total = Math.max(0, Math.ceil(ms / 1000));
  const days = Math.floor(total / 86_400);
  const clock = [Math.floor(total / 3600) % 24, Math.floor(total / 60) % 60, total % 60]
    .map((part) => String(part).padStart(2, '0'))
    .join(':');
  return days === 0 ? clock : `${days} ${lang === 'fr' ? 'j' : 'd'} ${clock}`;
}

const HOME_ANGLE = -135;
const SWEEP = 270;
const MAX_STEP = 45;
/** Rest position between the last and the first detent: nothing is selected. */
const REST_ANGLE = -180;
const MAX_NUMBERED_DETENTS = 10;

/** The owner's detent never moves, whatever the length of the list. */
export function detentAngle(index: number, count: number): number {
  if (index < 0) return REST_ANGLE;
  if (count <= 1) return HOME_ANGLE;
  return HOME_ANGLE + index * Math.min(MAX_STEP, SWEEP / (count - 1));
}

/* ------------------------------------------------------------------- copy */

interface Copy {
  readonly title: string;
  readonly intro: string;
  readonly lockClosed: string;
  readonly lockOpen: string;
  readonly opensAt: string;
  readonly openedAt: string;
  readonly unknownTime: string;
  readonly remaining: string;
  readonly ownerTag: string;
  readonly recipientTag: string;
  readonly lockedTag: string;
  readonly unavailableTag: string;
  readonly previousTag: string;
  readonly unnamed: string;
  readonly alone: string;
  readonly none: string;
  readonly toOwner: string;
  readonly toRecipient: string;
  readonly withdrawn: string;
  readonly causes: Readonly<Record<LapseCause, string>>;
  readonly revived: string;
  readonly chooseAgain: string;
  readonly server: string;
  readonly busy: string;
}

const COPY: Readonly<Record<DestinationLang, Copy>> = {
  en: {
    title: 'Release destination',
    intro: 'Choose who will recover this item, then confirm.',
    lockClosed: 'Owner only',
    lockOpen: 'Visitors eligible',
    opensAt: 'Opens at',
    openedAt: 'Open since',
    unknownTime: 'Unlock time unknown',
    remaining: 'Real time left',
    ownerTag: 'Original account · safe choice',
    recipientTag: 'Registered owner',
    lockedTag: 'Locked until the time lock opens',
    unavailableTag: 'Unavailable',
    previousTag: 'Previous choice',
    unnamed: 'Unnamed account',
    alone: 'No other eligible visitors at this port.',
    none: 'No destination selected.',
    toOwner: 'Return to the original account:',
    toRecipient: 'Requested recipient:',
    withdrawn: 'Choice withdrawn:',
    causes: {
      locked: 'The time lock is closed.',
      unavailable: 'This owner is unavailable.',
      missing: 'This owner is no longer listed.',
    },
    revived: 'This owner can be selected again, but only by a new explicit choice.',
    chooseAgain: 'Nothing is selected. The original account remains the safe choice.',
    server:
      'Choosing another owner is only a request. The server checks it again at release and may refuse it.',
    busy: 'Selector held while the request is processed.',
  },
  fr: {
    title: 'Destination de la libération',
    intro: 'Choisissez qui récupère cet exemplaire, puis confirmez.',
    lockClosed: 'Propriétaire uniquement',
    lockOpen: 'Visiteurs autorisés',
    opensAt: 'Ouverture le',
    openedAt: 'Ouvert depuis le',
    unknownTime: 'Heure d’ouverture inconnue',
    remaining: 'Temps réel restant',
    ownerTag: 'Compte d’origine · choix sûr',
    recipientTag: 'Propriétaire enregistré',
    lockedTag: 'Verrouillé jusqu’à l’ouverture du verrou horaire',
    unavailableTag: 'Indisponible',
    previousTag: 'Choix précédent',
    unnamed: 'Compte sans nom',
    alone: 'Aucun autre propriétaire enregistré dans la liste.',
    none: 'Aucune destination choisie.',
    toOwner: 'Retour au compte d’origine\u00a0:',
    toRecipient: 'Destinataire demandé\u00a0:',
    withdrawn: 'Choix retiré\u00a0:',
    causes: {
      locked: 'Le verrou horaire est fermé.',
      unavailable: 'Ce propriétaire est indisponible.',
      missing: 'Ce propriétaire ne figure plus dans la liste.',
    },
    revived: 'Ce propriétaire peut de nouveau être choisi, mais seulement par un nouveau choix explicite.',
    chooseAgain: 'Rien n’est sélectionné. Le compte d’origine reste le choix sûr.',
    server:
      'Choisir un autre propriétaire n’est qu’une demande. Le serveur la revérifie à la libération et peut la refuser.',
    busy: 'Sélecteur bloqué pendant le traitement de la demande.',
  },
};

/* ------------------------------------------------------------------ views */

function joinClasses(...names: readonly (string | false)[]): string {
  return names.filter(Boolean).join(' ');
}

interface IdentityProps {
  readonly name: string;
  readonly code: string;
}

function Identity({ name, code }: IdentityProps) {
  return (
    <span className="desti-identity">
      <bdi className="desti-name">{name}</bdi>{' '}
      <bdi className="desti-code" dir="ltr">
        {`#${code}`}
      </bdi>
    </span>
  );
}

interface DialProps {
  readonly options: readonly DestinationOption[];
  readonly selectedId: string;
}

/** Decorative echo of the radio group, which remains the only control. */
function Dial({ options, selectedId }: DialProps) {
  const count = options.length;
  const selectedIndex = selectedId === '' ? -1 : options.findIndex((option) => option.id === selectedId);

  return (
    <svg className="desti-dial" viewBox="-80 -80 160 160" aria-hidden="true" focusable="false">
      <circle className="desti-bezel" r="77" />
      <circle className="desti-face" r="70" />
      <line className="desti-rest" x1="-5" x2="5" y1="60" y2="60" />
      {options.map((option, index) => {
        const angle = detentAngle(index, count);
        const radians = (angle * Math.PI) / 180;
        return (
          <g
            key={option.id}
            className={joinClasses(
              'desti-detent',
              option.block !== null && 'desti-detent--blocked',
              index === selectedIndex && 'desti-detent--selected',
            )}
          >
            <line y1="-70" y2="-61" transform={`rotate(${angle.toFixed(2)})`} />
            {count <= MAX_NUMBERED_DETENTS && (
              <text x={(Math.sin(radians) * 52).toFixed(2)} y={(-Math.cos(radians) * 52).toFixed(2)}>
                {index}
              </text>
            )}
          </g>
        );
      })}
      <g
        className="desti-knob"
        style={{ transform: `rotate(${detentAngle(selectedIndex, count).toFixed(2)}deg)` }}
      >
        <circle className="desti-knurl" r="38" />
        <circle className="desti-cap" r="34" />
        <line
          className={joinClasses('desti-pointer', selectedIndex >= 0 && 'desti-pointer--lit')}
          y1="-36"
          y2="-12"
        />
      </g>
    </svg>
  );
}

export function ReleaseDestination({
  lang,
  owner,
  recipients,
  nowMs,
  unlockMs,
  busy,
  onChange,
  value,
}: ReleaseDestinationProps) {
  const uid = useId();
  const copy = COPY[lang];
  const input: DestinationInput = { owner, recipients, nowMs, unlockMs, value };

  // Derived during render, not in an effect, so that a lapsed choice is never
  // painted as selected, even for a single frame.
  const [storedTrack, setTrack] = useState<ChoiceTrack>(() => trackChoice(EMPTY_TRACK, input));
  const track = trackChoice(storedTrack, input);
  if (track !== storedTrack) setTrack(track);

  const options = buildOptions(input);
  const codes = shortCodes([...options.map(({ id }) => id), ...(track.id === '' ? [] : [track.id])]);
  const identityOf = (id: string, name: string | null): IdentityProps => ({
    name: cleanName(name ?? '') || copy.unnamed,
    code: codes.get(id) ?? '',
  });

  const lapsed = track.lapse !== null;
  const selectedId = lapsed ? '' : value;
  const selected = selectedId === '' ? undefined : options.find((option) => option.id === selectedId);

  const unlocked = isUnlocked(nowMs, unlockMs);
  const unlockTime = formatUnlockTime(unlockMs);
  const showRemaining = !unlocked && Number.isFinite(nowMs) && unlockTime !== null;

  const pick = (id: string) => {
    if (busy || settleDestination({ ...input, value: id }) === '') return;
    setTrack(confirmChoice(track, id));
    onChange(id);
  };

  const describeLapse = (cause: LapseCause): string => {
    const stillInvalid = judgeDestination({ ...input, value: track.id }).kind === 'lapsed';
    return stillInvalid ? copy.causes[cause] : copy.revived;
  };

  const titleId = `${uid}title`;
  const introId = `${uid}intro`;
  const serverId = `${uid}server`;

  return (
    <section className="desti-root" lang={lang} aria-labelledby={titleId}>
      <header className="desti-header">
        <p className="desti-title" id={titleId}>
          {copy.title}
        </p>
        <p className="desti-intro" id={introId}>
          {copy.intro}
        </p>
      </header>

      <div className="desti-body">
        <Dial options={options} selectedId={selectedId} />

        <div className="desti-screen">
          <p className={joinClasses('desti-lock', unlocked && 'desti-lock--open')} role="status">
            {unlocked ? copy.lockOpen : copy.lockClosed}
          </p>
          {unlockTime === null ? (
            <p className="desti-clock">{copy.unknownTime}</p>
          ) : (
            <p className="desti-clock">
              <span className="desti-caption">{unlocked ? copy.openedAt : copy.opensAt}</span>{' '}
              <time dateTime={new Date(unlockMs).toISOString()}>{unlockTime}</time>
            </p>
          )}
          {showRemaining && (
            <p className="desti-clock">
              <span className="desti-caption">{copy.remaining}</span>{' '}
              <span role="timer">{formatRemaining(unlockMs - nowMs, lang)}</span>
            </p>
          )}

          <div
            className={joinClasses('desti-readout', lapsed && 'desti-readout--lapsed')}
            role="status"
            aria-atomic="true"
          >
            {track.lapse !== null ? (
              <>
                <p>{copy.withdrawn}</p>
                <Identity {...identityOf(track.id, track.name)} />
                <p>{describeLapse(track.lapse)}</p>
                <p>{copy.chooseAgain}</p>
              </>
            ) : selected === undefined ? (
              <p>{copy.none}</p>
            ) : (
              <>
                <p>{selected.role === 'owner' ? copy.toOwner : copy.toRecipient}</p>
                <Identity {...identityOf(selected.id, selected.name)} />
              </>
            )}
          </div>
        </div>

        <div className="desti-controls">
          <div
            className="desti-options"
            role="radiogroup"
            aria-labelledby={titleId}
            aria-describedby={`${introId} ${serverId}`}
            aria-busy={busy}
            aria-invalid={lapsed ? true : undefined}
          >
            {options.map((option, index) => {
              const isSelected = option.id === selectedId;
              const isPrevious = lapsed && option.id === track.id;
              const disabled = busy || option.block !== null;
              return (
                <label
                  key={option.id}
                  className={joinClasses(
                    'desti-option',
                    isSelected && 'desti-option--selected',
                    isPrevious && 'desti-option--previous',
                    disabled && 'desti-option--disabled',
                  )}
                >
                  <input
                    className="desti-input"
                    type="radio"
                    name={`${uid}destination`}
                    value={option.id}
                    checked={isSelected}
                    disabled={disabled}
                    onChange={() => pick(option.id)}
                  />
                  <span className="desti-plate">
                    <span className="desti-stop" aria-hidden="true">
                      {index}
                    </span>
                    <span className="desti-label">
                      <Identity {...identityOf(option.id, option.name)} />{' '}
                      <span className="desti-tag">
                        {option.role === 'owner'
                          ? copy.ownerTag
                          : option.block === 'locked'
                            ? copy.lockedTag
                            : option.block === 'unavailable'
                              ? copy.unavailableTag
                              : copy.recipientTag}
                      </span>
                      {option.reason !== null && (
                        <>
                          {' '}
                          <bdi className="desti-reason">{option.reason}</bdi>
                        </>
                      )}
                      {isPrevious && (
                        <>
                          {' '}
                          <span className="desti-previous">{copy.previousTag}</span>
                        </>
                      )}
                    </span>
                    <span className="desti-lamp" aria-hidden="true" />
                  </span>
                </label>
              );
            })}
          </div>

          {options.length === 1 && <p className="desti-note">{copy.alone}</p>}
          <p className="desti-note" id={serverId}>
            {copy.server}
          </p>
          <p className="desti-note desti-note--busy" role="status">
            {busy ? copy.busy : ''}
          </p>
        </div>
      </div>
    </section>
  );
}
