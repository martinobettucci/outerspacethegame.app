/** @spec docs/BACKLOG.md#O1-33 | docs/OVERHAUL.md §O1.33 | docs/DESIGN_SYSTEM_APP.md §8/14.47 | docs/MANUAL_PLAN.md §10.25 | CLAUDE.md §22/23 */
/** @spec docs/BACKLOG.md#O1-80 | docs/DESIGN_SYSTEM_APP.md §14.137 */
/**
 * Display and input preferences, kept on the player's device.
 *
 * This module is pure: it never touches `window`, `document` or `matchMedia`.
 * Callers pass in the storage and the system motion preference, and apply the
 * returned attributes themselves. The fields and storage version below are the device contract.
 */
import type { MotionPreference } from './motionSignal';

export type AccessProfile = {
  contrast: 'standard' | 'high';
  motion: MotionPreference;
  hotkeys: boolean;
  focus: 'normal' | 'strong';
  text: 100 | 110 | 120;
};

/** Version written in the payload. Bump it together with the storage key. */
const ACCESS_VERSION = 1;

/** Storage key, scoped to the game and to the payload version. */
export const ACCESS_STORAGE_KEY = 'outerspacethegame.access.v1';

export const DEFAULT_ACCESS_PROFILE: Readonly<AccessProfile> = Object.freeze({
  contrast: 'standard',
  motion: 'system',
  hotkeys: true,
  focus: 'normal',
  text: 100,
});

const CONTRASTS = ['standard', 'high'] as const;
const MOTIONS = ['system', 'full', 'reduce'] as const;
const HOTKEYS = [true, false] as const;
const FOCUSES = ['normal', 'strong'] as const;
const TEXTS = [100, 110, 120] as const;

/** One entry per field; `undefined` marks a missing or invalid value. */
type Reading = { [K in keyof AccessProfile]: AccessProfile[K] | undefined };

function isRecord(value: unknown): value is object {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** Reads an own property only, so a polluted prototype cannot set a preference. */
function ownValue(record: object, key: string): unknown {
  return Object.hasOwn(record, key) ? (record as Record<string, unknown>)[key] : undefined;
}

/** Matches without coercion: `"110"` is not `110`, and `1` is not `true`. */
function pick<T>(allowed: readonly T[], candidate: unknown): T | undefined {
  return allowed.find((option) => option === candidate);
}

/** Field order here is also the serialized order. */
function readFields(source: unknown): Reading {
  const record = isRecord(source) ? source : {};
  return {
    contrast: pick(CONTRASTS, ownValue(record, 'contrast')),
    motion: pick(MOTIONS, ownValue(record, 'motion')),
    hotkeys: pick(HOTKEYS, ownValue(record, 'hotkeys')),
    focus: pick(FOCUSES, ownValue(record, 'focus')),
    text: pick(TEXTS, ownValue(record, 'text')),
  };
}

/** Always returns a new object, so callers never share the frozen defaults. */
function withDefaults(source: unknown): AccessProfile {
  const fields = readFields(source);
  return {
    contrast: fields.contrast ?? DEFAULT_ACCESS_PROFILE.contrast,
    motion: fields.motion ?? DEFAULT_ACCESS_PROFILE.motion,
    hotkeys: fields.hotkeys ?? DEFAULT_ACCESS_PROFILE.hotkeys,
    focus: fields.focus ?? DEFAULT_ACCESS_PROFILE.focus,
    text: fields.text ?? DEFAULT_ACCESS_PROFILE.text,
  };
}

/**
 * Decodes a stored payload. Never throws.
 *
 * Malformed JSON, or an envelope that is not version 1, gives the defaults.
 * Within a valid envelope, each missing or invalid field falls back on its own
 * and the other fields are kept. Unknown keys are ignored.
 */
export function decodeProfile(raw: string | null): AccessProfile {
  if (typeof raw !== 'string') return withDefaults(undefined);

  let envelope: unknown;
  try {
    envelope = JSON.parse(raw);
  } catch {
    return withDefaults(undefined);
  }

  if (!isRecord(envelope) || ownValue(envelope, 'v') !== ACCESS_VERSION) {
    return withDefaults(undefined);
  }
  return withDefaults(ownValue(envelope, 'profile'));
}

/**
 * Encodes a profile as canonical JSON, without any extra property.
 *
 * @throws {TypeError} if a field is missing or invalid. Substituting a default
 * here would let a caller's bug overwrite a preference the player chose.
 */
export function encodeProfile(value: AccessProfile): string {
  const profile = readFields(value);
  const invalid = Object.entries(profile)
    .filter(([, field]) => field === undefined)
    .map(([name]) => name);
  if (invalid.length > 0) {
    throw new TypeError(`Invalid access profile fields: ${invalid.join(', ')}`);
  }
  return JSON.stringify({ v: ACCESS_VERSION, profile });
}

/**
 * Whether motion should be reduced. The device decides only while the player
 * has not chosen.
 */
export function effectiveMotion(profile: AccessProfile, prefersReduced: boolean): boolean {
  return profile.motion === 'reduce' || (profile.motion === 'system' && prefersReduced);
}

/**
 * Attributes to set on the document element. All four are always present, so
 * applying a new profile replaces every value from the previous one. Values
 * come from a closed set, even if the input is invalid at runtime.
 *
 * `data-motion` is not one of them: it holds the effective result, which needs
 * the device too. `motionChoice` writes it.
 */
export function accessAttributes(profile: AccessProfile): Record<string, string> {
  const safe = withDefaults(profile);
  return {
    'data-contrast': safe.contrast,
    'data-access-hotkeys': safe.hotkeys ? 'on' : 'off',
    'data-focus': safe.focus,
    'data-access-text': String(safe.text),
  };
}

/** Loads the profile, or the defaults if storage is absent or unreadable. */
export function loadAccess(source: Pick<Storage, 'getItem'> | null): AccessProfile {
  if (source === null) return withDefaults(undefined);
  try {
    return decodeProfile(source.getItem(ACCESS_STORAGE_KEY));
  } catch {
    return withDefaults(undefined);
  }
}

/**
 * Saves the profile. Never throws. Returns `false` if storage is absent or
 * refuses the write, or if the profile is invalid, in which case nothing is
 * written.
 */
export function saveAccess(target: Pick<Storage, 'setItem'> | null, profile: AccessProfile): boolean {
  if (target === null) return false;
  try {
    target.setItem(ACCESS_STORAGE_KEY, encodeProfile(profile));
    return true;
  } catch {
    return false;
  }
}
