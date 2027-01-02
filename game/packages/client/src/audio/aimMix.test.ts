/** @verifies docs/BACKLOG.md#O1 | docs/AUDIO_PLAN.md §8–10 | docs/DESIGN_SYSTEM_APP.md §14.19–14.20 | docs/ASSET_PIPELINE.md §10.7–10.8 | docs/DAT.md §14.3–14.4 | docs/MANUAL_PLAN.md §10 | docs/OVERHAUL.md §O6.11–O6.12 */
// aimMix.test.ts
import { describe, expect, it } from 'vitest';
import { aimMix, type LocalSound, type Voice } from './aimMix';

const NONE: ReadonlySet<string> = new Set<string>();

function sound(id: string, overrides: Partial<Omit<LocalSound, 'id'>> = {}): LocalSound {
  return { id, x: 0, y: 0, power: 1, selected: false, ...overrides };
}

function voiceOf(voices: readonly Voice[], id: string): Voice {
  const voice = voices.find((candidate) => candidate.id === id);
  if (voice === undefined) throw new Error(`voice ${id} is not active`);
  return voice;
}

function solo(source: LocalSound, zoom: number): Voice {
  return voiceOf(aimMix([source], zoom, NONE, 8), source.id);
}

const ids = (voices: readonly Voice[]): string[] => voices.map((voice) => voice.id);
const decibels = (ratio: number): number => 20 * Math.log10(ratio);
const energy = (voices: readonly Voice[]): number =>
  voices.reduce((sum, voice) => sum + voice.gain ** 2, 0);

/** Equal-power pan law, as used by StereoPannerNode for mono input. */
function ears(voice: Voice): { left: number; right: number } {
  const angle = ((voice.pan + 1) * Math.PI) / 4;
  return { left: voice.gain * Math.cos(angle), right: voice.gain * Math.sin(angle) };
}

describe('zoom and distance', () => {
  it.each([
    { name: 'focus', x: 0, y: 0, delta: 10.881 },
    { name: 'mid right', x: 0.5, y: 0, delta: 2.612 },
    { name: 'mid left', x: -0.5, y: 0, delta: 2.612 },
    { name: 'outer', x: 0.48, y: 0.64, delta: -1.807 },
  ])('changes $name by $delta dB at both ears from zoom 0.5 to 4', ({ x, y, delta }) => {
    const wide = ears(solo(sound('a', { x, y }), 0.5));
    const close = ears(solo(sound('a', { x, y }), 4));
    expect(decibels(close.left / wide.left)).toBeCloseTo(delta, 2);
    expect(decibels(close.right / wide.right)).toBeCloseTo(delta, 2);
  });

  it.each([
    { zoom: 0.5, contrast: 3.194 },
    { zoom: 4, contrast: 15.882 },
  ])('separates focus from outer sources by $contrast dB at zoom $zoom', ({ zoom, contrast }) => {
    const mix = aimMix([sound('focus'), sound('outer', { y: 0.8 })], zoom, NONE, 8);
    const ratio = voiceOf(mix, 'focus').gain / voiceOf(mix, 'outer').gain;
    expect(decibels(ratio)).toBeCloseTo(contrast, 2);
  });

  it.each([0.5, 1, 2, 4])('lowers gain and cutoff with radius at zoom %d', (zoom) => {
    let previous = solo(sound('a'), zoom);
    for (let step = 1; step <= 19; step += 1) {
      const current = solo(sound('a', { x: step * 0.05 }), zoom);
      expect(current.gain).toBeLessThan(previous.gain);
      expect(current.cutoff).toBeLessThan(previous.cutoff);
      previous = current;
    }
  });

  it('opens the filter in close view and dulls it in wide view', () => {
    expect(solo(sound('a'), 4).cutoff).toBeCloseTo(20_000, 6);
    expect(solo(sound('a'), 0.5).cutoff).toBeCloseTo(7341, -1);
  });
});

describe('panning', () => {
  it('produces a 5.857 dB ear difference halfway to the edge, mirrored by side', () => {
    const right = ears(solo(sound('a', { x: 0.5 }), 1));
    const left = ears(solo(sound('a', { x: -0.5 }), 1));
    expect(decibels(right.right / right.left)).toBeCloseTo(5.857, 2);
    expect(decibels(left.left / left.right)).toBeCloseTo(5.857, 2);
  });

  it('conserves voice energy across the ears', () => {
    const voice = solo(sound('a', { x: 0.7 }), 2);
    const { left, right } = ears(voice);
    expect(left ** 2 + right ** 2).toBeCloseTo(voice.gain ** 2, 12);
  });
});

describe('voice selection', () => {
  const row = Array.from({ length: 12 }, (_, i) => sound(`n${i}`, { x: i * 0.07 }));

  it('keeps the eight sources nearest the focus when power is equal', () => {
    expect(ids(aimMix(row, 1, NONE, 8))).toEqual(['n0', 'n1', 'n2', 'n3', 'n4', 'n5', 'n6', 'n7']);
  });

  it('prefers a loud nearby source to a quiet central one', () => {
    const mix = aimMix([sound('quiet', { power: 0.5 }), sound('loud', { x: 0.4 })], 1, NONE, 1);
    expect(ids(mix)).toEqual(['loud']);
  });

  it.each([
    [3, 3],
    [2.9, 2],
    [99, 8],
    [Number.POSITIVE_INFINITY, 8],
    [0, 0],
    [-1, 0],
    [Number.NaN, 0],
  ])('treats cap %d as %d voices', (cap, expected) => {
    expect(aimMix(row, 1, NONE, cap)).toHaveLength(expected);
  });

  it.each([0.5, 4])('boosts a selected source by 2.5 dB at zoom %d', (zoom) => {
    const plain = solo(sound('a'), zoom).gain;
    const selected = solo(sound('a', { selected: true }), zoom).gain;
    expect(decibels(selected / plain)).toBeCloseTo(2.5, 6);
  });

  it('does not let selection dominate a much stronger source', () => {
    const picked = sound('picked', { x: 0.5, power: 0.5, selected: true });
    expect(ids(aimMix([picked, sound('strong')], 1, NONE, 8))).toEqual(['strong', 'picked']);
  });
});

describe('hysteresis', () => {
  it('holds an incumbent against a slightly louder rival only', () => {
    const held = sound('held', { power: 0.5 });
    const slight = sound('rival', { power: 0.55 });
    const clear = sound('rival', { power: 0.65 });
    const incumbents = new Set(['held']);
    expect(ids(aimMix([held, slight], 1, NONE, 1))).toEqual(['rival']);
    expect(ids(aimMix([held, slight], 1, incumbents, 1))).toEqual(['held']);
    expect(ids(aimMix([held, clear], 1, incumbents, 1))).toEqual(['rival']);
  });

  it('does not chatter when two sources jitter around equal power', () => {
    let active: ReadonlySet<string> = new Set(['a']);
    for (let frame = 0; frame < 20; frame += 1) {
      const rivalPower = frame % 2 === 0 ? 0.52 : 0.48;
      const mix = aimMix([sound('a', { power: 0.5 }), sound('b', { power: rivalPower })], 1, active, 1);
      expect(ids(mix)).toEqual(['a']);
      active = new Set(ids(mix));
    }
  });

  it('never changes the gain of an incumbent', () => {
    const source = sound('a', { x: 0.3 });
    expect(aimMix([source], 1, new Set(['a']), 8)).toEqual(aimMix([source], 1, NONE, 8));
  });
});

describe('energy budget and clusters', () => {
  it('limits a saturated close view to unity squared gain', () => {
    const crowd = Array.from({ length: 20 }, (_, i) => sound(`c${i}`, { selected: i === 0 }));
    const mix = aimMix(crowd, 4, NONE, 8);
    expect(mix).toHaveLength(8);
    expect(energy(mix)).toBeCloseTo(1, 12);
  });

  it('does not raise a quiet scene to fill the budget', () => {
    expect(solo(sound('a', { power: 0.1 }), 0.5).gain).toBeCloseTo(0.02, 12);
  });

  it('keeps co-located emitters, so four are 6.02 dB above one', () => {
    const cluster = ['a', 'b', 'c', 'd'].map((id) => sound(id));
    const mix = aimMix(cluster, 0.5, NONE, 8);
    expect(mix).toHaveLength(4);
    expect(10 * Math.log10(energy(mix) / solo(sound('a'), 0.5).gain ** 2)).toBeCloseTo(6.021, 3);
  });

  it('keeps entries that share an id as separate voices', () => {
    expect(ids(aimMix([sound('shot'), sound('shot')], 1, NONE, 8))).toEqual(['shot', 'shot']);
  });
});

describe('invariance', () => {
  const scene: readonly LocalSound[] = Object.freeze(
    Array.from({ length: 14 }, (_, i) =>
      Object.freeze(
        sound(`s${i}`, {
          x: ((i * 5) % 14) / 10 - 0.65,
          y: ((i * 3) % 14) / 10 - 0.65,
          power: 0.4 + (i % 4) * 0.2,
          selected: i === 3,
        }),
      ),
    ),
  );
  const incumbents: ReadonlySet<string> = new Set(['s2', 's9']);

  it.each([0.5, 1, 4])('ignores input order and leaves inputs untouched at zoom %d', (zoom) => {
    const expected = aimMix(scene, zoom, incumbents, 8);
    expect(aimMix([...scene].reverse(), zoom, incumbents, 8)).toEqual(expected);
    expect(aimMix([...scene.slice(5), ...scene.slice(0, 5)], zoom, incumbents, 8)).toEqual(expected);
    expect(aimMix(scene, zoom, incumbents, 8)).toEqual(expected);
  });

  it('mirrors pan and nothing else when the scene is mirrored', () => {
    const mirrored = scene.map((source) => ({ ...source, x: -source.x }));
    const original = aimMix(scene, 2, incumbents, 8);
    const reflected = aimMix(mirrored, 2, incumbents, 8);
    expect(reflected).toHaveLength(original.length);
    for (const voice of original) {
      const twin = voiceOf(reflected, voice.id);
      expect(twin.gain).toBeCloseTo(voice.gain, 12);
      expect(twin.cutoff).toBeCloseTo(voice.cutoff, 8);
      expect(twin.pan).toBeCloseTo(-voice.pan, 12);
    }
  });
});

describe('silence and invalid data', () => {
  it('is silent for no sources or zero power, even when selected and active', () => {
    expect(aimMix([], 1, NONE, 8)).toEqual([]);
    const muted = sound('a', { power: 0, selected: true });
    expect(aimMix([muted], 4, new Set(['a']), 8)).toEqual([]);
  });

  it.each([
    [1, 0],
    [-1.01, 0],
    [0, -1.2],
    [1e308, 1e308],
  ])('is silent at or beyond the visible edge (%d, %d)', (x, y) => {
    expect(aimMix([sound('a', { x, y })], 1, NONE, 8)).toEqual([]);
  });

  it('fades between the inner band and the edge', () => {
    const inner = solo(sound('a', { x: 0.9 }), 1).gain;
    const band = solo(sound('a', { x: 0.95 }), 1).gain;
    expect(band).toBeGreaterThan(0);
    expect(band).toBeLessThan(inner * 0.55);
  });

  it.each([Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY])(
    'drops sources containing %d without disturbing valid ones',
    (bad) => {
      const good = sound('good', { x: 0.2 });
      const mix = aimMix(
        [sound('x', { x: bad }), good, sound('y', { y: bad }), sound('p', { power: bad })],
        1,
        NONE,
        8,
      );
      expect(mix).toEqual(aimMix([good], 1, NONE, 8));
    },
  );

  it('clamps finite power to 0..1', () => {
    expect(solo(sound('a', { power: 7 }), 1)).toEqual(solo(sound('a'), 1));
    expect(aimMix([sound('a', { power: -1 })], 1, NONE, 8)).toEqual([]);
  });

  it.each([
    [Number.NaN, 1],
    [-3, 0.5],
    [0, 0.5],
    [100, 4],
    [Number.POSITIVE_INFINITY, 4],
  ])('treats zoom %d as %d', (given, effective) => {
    const source = sound('a', { x: 0.3 });
    expect(solo(source, given)).toEqual(solo(source, effective));
  });
});
