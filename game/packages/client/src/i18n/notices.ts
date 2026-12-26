/** @spec docs/BACKLOG.md#O1-49 | docs/DESIGN_SYSTEM_APP.md §14.85 | docs/DAT.md §14.65 | docs/MANUAL_PLAN.md §10.32 */
import type { Language } from './terms';

/** One sentence: fixed text, or text built from the raw arguments of the command. */
type Sentence = string | ((...args: never[]) => string);
type Arguments<S> = S extends (...args: infer A) => string ? A : [];
type Sentences<K extends PropertyKey> = Record<K, Sentence>;
/** The second dictionary has the same keys and the same arguments. */
type Counterpart<B> = { [K in keyof B]: B[K] extends string ? string : B[K] };

/** A notice in memory: its key and raw arguments, never the finished sentence. */
export type Told<B> = { [K in keyof B]: { key: K; args: Arguments<B[K]> } }[keyof B];

/** Build the sentence of a notice from the dictionary of the active language. */
export function sentence<B>(dictionary: B, notice: Told<B>): string {
  const entry: unknown = dictionary[notice.key];
  return typeof entry === 'function' ? entry(...notice.args) : (entry as string);
}

/** Join two dictionaries. `tell` stores a notice and `read` builds its sentence for one language. */
export function noticeBook<B extends Sentences<keyof B>>(en: B, fr: Counterpart<B>) {
  const editions = { en, fr } as unknown as Record<Language, B>;
  return {
    en,
    fr,
    tell: <K extends keyof B>(key: K, ...args: Arguments<B[K]>) => ({ key, args }) as Told<B>,
    read: (lang: Language, notice: Told<B>) => sentence(editions[lang], notice),
  };
}
