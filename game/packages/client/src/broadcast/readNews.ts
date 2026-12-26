/** @spec docs/BACKLOG.md#O1 | docs/BACKLOG.md#O3 | docs/BROADCAST.md §1–§6 | docs/DESIGN_SYSTEM_APP.md §14.15 | docs/MANUAL_PLAN.md §5/§10 | docs/OVERHAUL.md §O6.9 */
// readNews.ts: cel timeline for the CRT newsreader. Pure and deterministic.
// Cels: 0 closed, 1 ajar, 2 rounded O, 3 open A, 4 narrow E, 5 blink (lips closed).
export type NewsPose = { frame: number; lift: number; tilt: number; attention: number; level: number };
export type NewsReading = { duration: number; at(seconds: number, still: boolean): NewsPose };

const CEL = 0.07; // seconds per cel: 7 centiseconds, a legal GIF frame delay
const MIN_CELS = 86; // 6.02 s
const MAX_CELS = 357; // 24.99 s
const LEAD = 12; // silent look-up before the first word
const TAIL = 14; // closed-lips settle after the last word
const MAX_SPEECH = MAX_CELS - LEAD - TAIL;
const REST = 0.2; // idle LED attention
const LOUDNESS: readonly number[] = [0, 0.4, 0.75, 1, 0.65, 0];
const SHAPES: readonly string[] = ['mbpfvμβπφмбпфв', '', 'ouwøœοωоую', 'aæαаяә', 'eiyıεηιυеиыэіє'];
// Numbers are read digit by digit, radio style.
const SPOKEN: Readonly<Record<string, string>> = {
  '0': 'zero',
  '1': 'one',
  '2': 'two',
  '3': 'three',
  '4': 'four',
  '5': 'five',
  '6': 'six',
  '7': 'seven',
  '8': 'eight',
  '9': 'nine',
  '.': 'point',
  '%': 'percent',
  '&': 'and',
  '+': 'plus',
};
const TOKEN =
  /\d+(?:[.,:]\d+)*|[\p{L}\p{N}][\p{L}\p{M}'’]*|[%&+]|[!?。]+|\.+(?!\p{L})|\s-+\s|[,;:()—–、]|\n+/gu;

function randomFrom(key: string): () => number {
  let state = 2166136261;
  for (let i = 0; i < key.length; i++) state = Math.imul(state ^ key.charCodeAt(i), 16777619);
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let z = Math.imul(state ^ (state >>> 15), state | 1);
    z ^= z + Math.imul(z ^ (z >>> 7), z | 61);
    return ((z ^ (z >>> 14)) >>> 0) / 4294967296;
  };
}

function mouth(ch: string): number {
  const shape = SHAPES.findIndex((letters) => letters.includes(ch));
  // Scripts beyond Latin, Greek and Cyrillic get a stable open cel per character.
  return shape >= 0 ? shape : ch > '\u052f' ? 2 + ((ch.codePointAt(0) ?? 0) % 3) : 1;
}

function transcribe(clean: string, random: () => number): { poses: number[]; gains: number[] } {
  const poses: number[] = [];
  const gains: number[] = [];
  let [rest, words] = [0, 0];
  const say = (pose: number, gain: number): void => {
    const n = poses.length;
    const stuck = n > 1 && poses[n - 1] === pose && poses[n - 2] === pose;
    poses.push(stuck ? (pose === 1 ? 4 : 1) : pose); // never a third identical spoken cel
    gains.push(gain);
  };
  const speak = (word: string): void => {
    const intro = words++ < 4; // the opening words are read more deliberately
    for (; rest > 0; rest--) {
      poses.push(0);
      gains.push(0);
    }
    const letters = Array.from(word);
    const spelled = !letters.some((ch) => mouth(ch) > 1); // "HQ" is read as letter names
    let vowels = 0;
    for (let i = 0; i < letters.length && poses.length < MAX_SPEECH; i++) {
      const ch = letters[i] ?? '';
      if (/[\p{M}'’]/u.test(ch)) continue;
      const pose = mouth(ch);
      if (spelled) {
        say(1, 0.5);
        say(4, 0.8);
      } else if (pose > 1) {
        const last = i === letters.length - 1;
        if (ch === 'e' && last && vowels > 0 && mouth(letters[i - 1] ?? 'a') < 2) continue; // silent e
        const accented = /\p{M}/u.test(letters[i + 1] ?? '');
        const stressed = accented || (vowels === 0 && letters.length > 3);
        if (ch >= '\u2e80') say(1, 0.5); // ideographs and kana need a syllable onset
        say(pose, stressed ? 1 : 0.7);
        if (accented || (stressed && (intro || random() < 0.45))) say(pose, 1);
        vowels++;
      } else if (poses[poses.length - 1] !== pose) say(pose, pose === 0 ? 0.3 : 0.5);
    }
    rest = intro ? 2 : 1;
  };
  for (const token of clean.match(TOKEN) ?? []) {
    if (poses.length >= MAX_SPEECH) break;
    if (/^[\d%&+]/.test(token)) {
      for (const symbol of token) if (symbol in SPOKEN) speak(SPOKEN[symbol] ?? '');
    } else if (/^[\p{L}\p{N}]/u.test(token)) speak(token);
    else if (words > 0) {
      const full = /^[.!?。\n]/.test(token);
      rest = Math.max(rest, full ? 7 + Math.floor(random() * 3) : 4 + Math.floor(random() * 2));
    }
  }
  return { poses: poses.slice(0, MAX_SPEECH), gains: gains.slice(0, MAX_SPEECH) };
}

function blend(track: Float32Array, i: number, mix: number): number {
  const from = track[i] ?? 0;
  return from + ((track[i + 1] ?? from) - from) * mix;
}

export function readNews(text: string, seed: number): NewsReading {
  const clean = text.slice(0, 4000).toLowerCase().normalize('NFKD');
  const random = randomFrom(`${seed}|${clean}`);
  const { poses, gains } = transcribe(clean, random);
  const total = Math.max(MIN_CELS, LEAD + poses.length + TAIL);
  const lead = LEAD + Math.min(8, (total - LEAD - TAIL - poses.length) >> 2);
  const end = lead + poses.length;
  const frames = new Uint8Array(total);
  frames.set(poses, lead);
  // Two-cel blinks prefer pauses, then word gaps; they are forced only when long overdue.
  for (let due = 10 + Math.floor(random() * 24), i = due; i < total - 6; i++) {
    const shut = frames[i] === 0;
    const next = frames[i + 1] ?? 0;
    const late = i - due;
    if (!((shut && next === 0) || (late > 10 && shut && next === 1) || late > 36)) continue;
    frames.fill(5, i, i + 2);
    due = i + 32 + Math.floor(random() * 36);
    i = due - 1;
  }
  const [lifts, tilts] = [new Float32Array(total), new Float32Array(total)];
  const [attentions, levels] = [new Float32Array(total), new Float32Array(total)];
  let [lift, tilt, attention, level, quiet, restLift, restTilt] = [0, 0, REST, 0, 3, 0, 0];
  for (let i = 0; i < total; i++) {
    const gain = gains[i - lead] ?? 0;
    if (gain > 0 && quiet >= 3) [restLift, restTilt] = [random() * 0.8 - 0.4, random() * 0.6 - 0.3];
    if (i >= end) [restLift, restTilt] = [0, 0];
    quiet = gain > 0 ? 0 : quiet + 1;
    lift += (restLift - (gain === 1 ? 0.5 : 0) - lift) * 0.25; // small dip on stressed vowels
    tilt += (restTilt - tilt) * 0.15;
    const focus = i < lead ? 0.7 : i >= end ? REST : gain === 1 ? 1 : gain > 0 ? 0.8 : 0.55;
    attention += (focus - attention) * 0.15;
    level = Math.max((LOUDNESS[frames[i] ?? 0] ?? 0) * gain, level * 0.6);
    const fade = Math.min(1, (total - 1 - i) / 8);
    lifts[i] = lift * fade;
    tilts[i] = tilt * fade;
    attentions[i] = REST + (attention - REST) * fade;
    levels[i] = level * fade;
  }
  const duration = total * CEL;
  return {
    duration,
    at(seconds: number, still: boolean): NewsPose {
      if (still || !(seconds < duration)) return { frame: 0, lift: 0, tilt: 0, attention: REST, level: 0 };
      const cel = Math.max(0, seconds) / CEL;
      const i = Math.min(total - 1, Math.floor(cel + 1e-6));
      const mix = Math.max(0, cel - i);
      return {
        frame: frames[i] ?? 0,
        lift: blend(lifts, i, mix),
        tilt: blend(tilts, i, mix),
        attention: blend(attentions, i, mix),
        level: blend(levels, i, mix),
      };
    },
  };
}
