/** @verifies docs/BACKLOG.md#O1-33 | docs/OVERHAUL.md §O1.33 | docs/DESIGN_SYSTEM_APP.md §8/14.47 | docs/MANUAL_PLAN.md §10.25 | CLAUDE.md §22/23 */
/** @verifies docs/BACKLOG.md#O1-80 | docs/DESIGN_SYSTEM_APP.md §14.137 */
import { describe, expect, it } from 'vitest';

import {
  ACCESS_STORAGE_KEY,
  DEFAULT_ACCESS_PROFILE,
  accessAttributes,
  decodeProfile,
  effectiveMotion,
  encodeProfile,
  loadAccess,
  saveAccess,
} from './accessProfile.js';
import type { AccessProfile } from './accessProfile.js';

const DEFAULTS: AccessProfile = {
  contrast: 'standard',
  motion: 'system',
  hotkeys: true,
  focus: 'normal',
  text: 100,
};

/** Every field differs from its default, so any unwanted reset is visible. */
const CUSTOM: AccessProfile = {
  contrast: 'high',
  motion: 'reduce',
  hotkeys: false,
  focus: 'strong',
  text: 120,
};

/** Literal payload: guards the stored format against accidental changes. */
const CUSTOM_RAW =
  '{"v":1,"profile":{"contrast":"high","motion":"reduce","hotkeys":false,"focus":"strong","text":120}}';

const FIELDS = ['contrast', 'motion', 'hotkeys', 'focus', 'text'] as const;

const INVALID: { [K in keyof AccessProfile]: readonly unknown[] } = {
  contrast: ['HIGH', ' high', 'low', '', null, true, 1, ['high'], {}],
  motion: ['Full', 'Reduce', 'none', '', null, false, 0, ['reduce'], {}],
  hotkeys: ['true', 'false', '', null, 0, 1, [true], {}],
  focus: ['STRONG', 'none', '', null, true, 1, ['strong'], {}],
  text: ['110', '120%', 0, -100, 99, 110.5, 130, 1e308, null, true, [110], {}],
};

function allProfiles(): AccessProfile[] {
  const profiles: AccessProfile[] = [];
  for (const contrast of ['standard', 'high'] as const) {
    for (const motion of ['system', 'full', 'reduce'] as const) {
      for (const hotkeys of [true, false]) {
        for (const focus of ['normal', 'strong'] as const) {
          for (const text of [100, 110, 120] as const) {
            profiles.push({ contrast, motion, hotkeys, focus, text });
          }
        }
      }
    }
  }
  return profiles;
}

/** Independent of the module's own validation. */
function isValidProfile(profile: AccessProfile): boolean {
  return (
    Object.keys(profile).sort().join() === 'contrast,focus,hotkeys,motion,text' &&
    /^(standard|high)$/.test(profile.contrast) &&
    /^(system|full|reduce)$/.test(profile.motion) &&
    typeof profile.hotkeys === 'boolean' &&
    /^(normal|strong)$/.test(profile.focus) &&
    typeof profile.text === 'number' &&
    /^1[012]0$/.test(String(profile.text))
  );
}

/** Uses `this`, as real Storage does, so detached method calls would fail. */
class MemoryStorage {
  readonly entries = new Map<string, string>();

  getItem(key: string): string | null {
    return this.entries.get(key) ?? null;
  }

  setItem(key: string, value: string): void {
    this.entries.set(key, value);
  }
}

/** Runs `action` while Object.prototype carries the given properties. */
function withPollutedPrototype<T>(properties: Record<string, unknown>, action: () => T): T {
  const names = Object.keys(properties);
  try {
    for (const name of names) {
      Object.defineProperty(Object.prototype, name, {
        value: properties[name],
        configurable: true,
        enumerable: false,
        writable: true,
      });
    }
    return action();
  } finally {
    for (const name of names) {
      Reflect.deleteProperty(Object.prototype, name);
    }
  }
}

/** Small seeded generator, so a fuzz failure can be reproduced. */
function seededRandom(seed: number): (limit: number) => number {
  let state = seed >>> 0;
  return (limit) => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return Math.floor((state / 2 ** 32) * limit);
  };
}

describe('defaults', () => {
  it('match the specified values', () => {
    expect(DEFAULT_ACCESS_PROFILE).toStrictEqual(DEFAULTS);
  });

  it('cannot be changed', () => {
    expect(Object.isFrozen(DEFAULT_ACCESS_PROFILE)).toBe(true);
    expect(() => {
      (DEFAULT_ACCESS_PROFILE as AccessProfile).contrast = 'high';
    }).toThrow(TypeError);
    expect(DEFAULT_ACCESS_PROFILE).toStrictEqual(DEFAULTS);
  });

  it('are returned as independent copies', () => {
    const first = decodeProfile(null);
    first.contrast = 'high';
    first.text = 120;
    expect(decodeProfile(null)).toStrictEqual(DEFAULTS);
    expect(loadAccess(null)).toStrictEqual(DEFAULTS);
  });
});

describe('storage key', () => {
  it('is stable and scoped to the game and version', () => {
    expect(ACCESS_STORAGE_KEY).toBe('outerspacethegame.access.v1');
  });
});

describe('encodeProfile', () => {
  it('writes the documented format', () => {
    expect(encodeProfile(CUSTOM)).toBe(CUSTOM_RAW);
  });

  it('round-trips each of the 72 profiles', () => {
    const profiles = allProfiles();
    expect(profiles).toHaveLength(72);
    for (const profile of profiles) {
      expect(decodeProfile(encodeProfile(profile))).toStrictEqual(profile);
    }
  });

  it('is independent of key order and drops extra properties', () => {
    const shuffled = {
      text: 120,
      playerName: 'Iris',
      focus: 'strong',
      hotkeys: false,
      motion: 'reduce',
      contrast: 'high',
    } as const;
    expect(encodeProfile(shuffled)).toBe(CUSTOM_RAW);
  });

  it('accepts a frozen profile and does not modify its input', () => {
    const input = Object.freeze({ ...CUSTOM });
    expect(encodeProfile(input)).toBe(CUSTOM_RAW);
    expect(input).toStrictEqual(CUSTOM);
  });

  it('names an invalid field instead of replacing it', () => {
    for (const field of FIELDS) {
      for (const bad of INVALID[field]) {
        const value = { ...CUSTOM, [field]: bad } as unknown as AccessProfile;
        expect(() => encodeProfile(value)).toThrow(TypeError);
        expect(() => encodeProfile(value)).toThrow(field);
      }
    }
  });

  it('rejects values that are not profiles', () => {
    for (const value of [null, undefined, 'high', 1, [], {}, Object.create(CUSTOM)]) {
      expect(() => encodeProfile(value as AccessProfile)).toThrow(TypeError);
    }
  });
});

describe('decodeProfile', () => {
  it('reads a stored payload', () => {
    expect(decodeProfile(CUSTOM_RAW)).toStrictEqual(CUSTOM);
  });

  it('reads valid JSON written with other spacing and key order', () => {
    const raw = `
      {
        "profile": { "text": 1.1e2, "hotkeys": false },
        "v": 1.0
      }
    `;
    expect(decodeProfile(raw)).toStrictEqual({
      ...DEFAULTS,
      text: 110,
      hotkeys: false,
    });
  });

  it.each([
    ['nothing stored', null],
    ['an empty string', ''],
    ['whitespace', ' \n\t '],
    ['plain text', 'high'],
    ['JSON null', 'null'],
    ['a number', '1'],
    ['a string', '"high"'],
    ['an array', '[1,{"contrast":"high"}]'],
    ['an empty object', '{}'],
    ['single quotes', "{'v':1,'profile':{'contrast':'high'}}"],
    ['a trailing comma', '{"v":1,"profile":{"contrast":"high"},}'],
    ['a comment', '{"v":1,/* note */"profile":{"contrast":"high"}}'],
    ['trailing content', `${CUSTOM_RAW} x`],
    ['two documents', CUSTOM_RAW + CUSTOM_RAW],
    ['a byte order mark', `\uFEFF${CUSTOM_RAW}`],
    ['a profile without an envelope', JSON.stringify(CUSTOM)],
    ['a doubly encoded payload', JSON.stringify(CUSTOM_RAW)],
  ])('returns the defaults for %s', (_label, raw) => {
    expect(decodeProfile(raw)).toStrictEqual(DEFAULTS);
  });

  it('returns the defaults for any other version', () => {
    for (const v of [0, 2, -1, 1.5, '1', '', true, null, [1], { v: 1 }]) {
      const raw = JSON.stringify({ v, profile: CUSTOM });
      expect(decodeProfile(raw), raw).toStrictEqual(DEFAULTS);
    }
    expect(decodeProfile(JSON.stringify({ profile: CUSTOM }))).toStrictEqual(DEFAULTS);
  });

  it('returns the defaults when the profile is not an object', () => {
    for (const profile of [null, true, 1, 'high', [], [CUSTOM]]) {
      const raw = JSON.stringify({ v: 1, profile });
      expect(decodeProfile(raw), raw).toStrictEqual(DEFAULTS);
    }
    expect(decodeProfile('{"v":1}')).toStrictEqual(DEFAULTS);
  });

  it('resets only the invalid field', () => {
    for (const field of FIELDS) {
      for (const bad of INVALID[field]) {
        const raw = JSON.stringify({ v: 1, profile: { ...CUSTOM, [field]: bad } });
        expect(decodeProfile(raw), raw).toStrictEqual({
          ...CUSTOM,
          [field]: DEFAULTS[field],
        });
      }
    }
  });

  it('keeps a single stored field and defaults the rest', () => {
    for (const field of FIELDS) {
      const raw = JSON.stringify({ v: 1, profile: { [field]: CUSTOM[field] } });
      expect(decodeProfile(raw), raw).toStrictEqual({
        ...DEFAULTS,
        [field]: CUSTOM[field],
      });
    }
  });

  it('ignores unknown keys at both levels', () => {
    const raw = JSON.stringify({
      v: 1,
      savedBy: 'someone',
      contrast: 'standard',
      profile: { ...CUSTOM, Contrast: 'standard', theme: 'neon', constructor: 1 },
    });
    expect(decodeProfile(raw)).toStrictEqual(CUSTOM);
  });

  it('ignores __proto__ keys in the payload', () => {
    const nested = '{"v":1,"profile":{"__proto__":{"contrast":"high","text":120}}}';
    const outer = '{"__proto__":{"v":1,"profile":{"contrast":"high"}}}';
    const profile = decodeProfile(nested);
    expect(profile).toStrictEqual(DEFAULTS);
    expect(Object.getPrototypeOf(profile)).toBe(Object.prototype);
    expect(decodeProfile(outer)).toStrictEqual(DEFAULTS);
    expect(Object.hasOwn(Object.prototype, 'contrast')).toBe(false);
  });

  it('ignores inherited profile fields', () => {
    const decoded = withPollutedPrototype({ ...CUSTOM }, () => decodeProfile('{"v":1,"profile":{}}'));
    expect(decoded).toStrictEqual(DEFAULTS);
  });

  it('ignores an inherited envelope', () => {
    const decoded = withPollutedPrototype({ v: 1, profile: CUSTOM }, () => [
      decodeProfile('{}'),
      decodeProfile('{"v":1}'),
      decodeProfile(JSON.stringify({ profile: CUSTOM })),
    ]);
    expect(decoded).toStrictEqual([DEFAULTS, DEFAULTS, DEFAULTS]);
  });

  it('returns the defaults for every truncated payload', () => {
    for (let length = 0; length < CUSTOM_RAW.length; length += 1) {
      expect(decodeProfile(CUSTOM_RAW.slice(0, length))).toStrictEqual(DEFAULTS);
    }
  });

  it('always returns a valid profile for corrupted payloads', () => {
    const random = seededRandom(20261224);
    const alphabet = '{}[]",:0123456789.-+eE \\/\u0000\u2028\uD800abhigtruefalsn';
    for (let round = 0; round < 2000; round += 1) {
      const characters = CUSTOM_RAW.split('');
      const edits = 1 + random(4);
      for (let edit = 0; edit < edits; edit += 1) {
        const replacement = alphabet.charAt(random(alphabet.length));
        characters.splice(random(characters.length), random(3), replacement);
      }
      const raw = characters.join('');
      expect(isValidProfile(decodeProfile(raw)), JSON.stringify(raw)).toBe(true);
    }
  });

  it('survives very deep nesting', () => {
    const depth = 200_000;
    const nested = '['.repeat(depth) + ']'.repeat(depth);
    const raw = `{"v":1,"profile":{"contrast":${nested}}}`;
    expect(decodeProfile(raw)).toStrictEqual(DEFAULTS);
  });

  it('returns the defaults for non-string runtime values', () => {
    for (const raw of [undefined, 1, true, {}, { v: 1, profile: CUSTOM }]) {
      expect(decodeProfile(raw as unknown as string)).toStrictEqual(DEFAULTS);
    }
  });
});

describe('effectiveMotion', () => {
  it.each([
    ['system', false, false],
    ['system', true, true],
    ['full', false, false],
    ['full', true, false],
    ['reduce', false, true],
    ['reduce', true, true],
  ] as const)('%s with system reduction %s gives %s', (motion, prefers, expected) => {
    expect(effectiveMotion({ ...DEFAULTS, motion }, prefers)).toBe(expected);
  });

  it('follows the device only when the player has not chosen', () => {
    for (const profile of allProfiles()) {
      expect(effectiveMotion(profile, true)).toBe(profile.motion !== 'full');
      expect(effectiveMotion(profile, false)).toBe(profile.motion === 'reduce');
    }
  });

  it('keeps a profile written before the third choice', () => {
    expect(decodeProfile('{"v":1,"profile":{"motion":"system"}}').motion).toBe('system');
    expect(decodeProfile('{"v":1,"profile":{"motion":"reduce"}}').motion).toBe('reduce');
    expect(decodeProfile('{"v":1,"profile":{"motion":"full"}}').motion).toBe('full');
  });
});

describe('accessAttributes', () => {
  it('describes the defaults', () => {
    expect(accessAttributes(DEFAULT_ACCESS_PROFILE)).toStrictEqual({
      'data-contrast': 'standard',
      'data-access-hotkeys': 'on',
      'data-focus': 'normal',
      'data-access-text': '100',
    });
  });

  it('describes a customized profile', () => {
    expect(accessAttributes(CUSTOM)).toStrictEqual({
      'data-contrast': 'high',
      'data-access-hotkeys': 'off',
      'data-focus': 'strong',
      'data-access-text': '120',
    });
  });

  it('gives every profile the same names and a distinct set of values', () => {
    const names = Object.keys(accessAttributes(DEFAULTS));
    const seen = new Set<string>();
    for (const profile of allProfiles()) {
      const attributes = accessAttributes(profile);
      expect(Object.keys(attributes)).toStrictEqual(names);
      seen.add(JSON.stringify(attributes));
    }
    // Motion is written by the motion signal, which knows the device.
    expect(seen.size).toBe(24);
  });

  it('leaves no stale value when profiles are applied in turn', () => {
    const element = new Map<string, string>();
    for (const profile of [CUSTOM, DEFAULTS]) {
      for (const [name, value] of Object.entries(accessAttributes(profile))) {
        element.set(name, value);
      }
    }
    expect(Object.fromEntries(element)).toStrictEqual(accessAttributes(DEFAULTS));
  });

  it('never passes an invalid runtime value through', () => {
    const expected = accessAttributes(DEFAULTS);
    for (const hostile of ['"><script>alert(1)</script>', 'high strong', {}, null]) {
      const profile = {
        contrast: hostile,
        motion: hostile,
        hotkeys: hostile,
        focus: hostile,
        text: hostile,
        onclick: 'alert(1)',
      } as unknown as AccessProfile;
      expect(accessAttributes(profile)).toStrictEqual(expected);
    }
  });
});

describe('loadAccess', () => {
  it('returns the defaults without storage or without an entry', () => {
    expect(loadAccess(null)).toStrictEqual(DEFAULTS);
    expect(loadAccess(new MemoryStorage())).toStrictEqual(DEFAULTS);
  });

  it('reads only its own key', () => {
    const requested: string[] = [];
    const source = {
      getItem(key: string): string | null {
        requested.push(key);
        return CUSTOM_RAW;
      },
    };
    expect(loadAccess(source)).toStrictEqual(CUSTOM);
    expect(requested).toStrictEqual([ACCESS_STORAGE_KEY]);
  });

  it('does not repair or erase a damaged entry', () => {
    const storage = new MemoryStorage();
    storage.entries.set(ACCESS_STORAGE_KEY, '{"v":1,"profile":');
    expect(loadAccess(storage)).toStrictEqual(DEFAULTS);
    expect([...storage.entries]).toStrictEqual([[ACCESS_STORAGE_KEY, '{"v":1,"profile":']]);
  });

  it('returns the defaults when reading throws', () => {
    const source = {
      getItem(): string | null {
        throw new Error('SecurityError');
      },
    };
    expect(loadAccess(source)).toStrictEqual(DEFAULTS);
  });
});

describe('saveAccess', () => {
  it('saves and reloads each profile under a single key', () => {
    const storage = new MemoryStorage();
    storage.entries.set('unrelated', 'kept');
    for (const profile of allProfiles()) {
      expect(saveAccess(storage, profile)).toBe(true);
      expect(loadAccess(storage)).toStrictEqual(profile);
    }
    expect([...storage.entries.keys()]).toStrictEqual(['unrelated', ACCESS_STORAGE_KEY]);
    expect(storage.entries.get('unrelated')).toBe('kept');
  });

  it('returns false without storage', () => {
    expect(saveAccess(null, CUSTOM)).toBe(false);
  });

  it('returns false when the write is refused', () => {
    const target = {
      setItem(): void {
        throw new Error('QuotaExceededError');
      },
    };
    expect(saveAccess(target, CUSTOM)).toBe(false);
  });

  it('keeps the stored preferences when given an invalid profile', () => {
    const storage = new MemoryStorage();
    expect(saveAccess(storage, CUSTOM)).toBe(true);

    const throwing = Object.defineProperty({ ...DEFAULTS }, 'text', {
      get() {
        throw new Error('hostile getter');
      },
    });
    const invalid: unknown[] = [
      null,
      undefined,
      {},
      [],
      { ...DEFAULTS, text: 130 },
      { ...DEFAULTS, hotkeys: 'false' },
      throwing,
    ];
    for (const profile of invalid) {
      expect(saveAccess(storage, profile as AccessProfile)).toBe(false);
      expect(storage.entries.get(ACCESS_STORAGE_KEY)).toBe(CUSTOM_RAW);
    }
  });
});
