/** @spec docs/BACKLOG.md#O1-79 | docs/AUDIO_PLAN.md §12 */
/** @verifies docs/BACKLOG.md#O1-79 | docs/AUDIO_PLAN.md §12 | docs/DAT.md §14.130 | docs/GAME_BIBLE.md §3 | docs/GAME_BOOK.md §12, §21 */
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import {
  ALL_SELECTABLE_KEYS, AUDIO_TAKE_COUNT, GENDERS, NPC_ROLES, PEOPLES, RADIO_ACTORS, RADIO_KINDS, RELAY_IDENTS,
} from '@atg/shared';

interface Line {
  id: string; speaker: string; people: string; gender: string; language: 'en' | 'fr';
  occasion: string; take: number; text: string; voice: string; instructions: string;
}
const file = (path: string) => fileURLToPath(new URL('../../../../' + path, import.meta.url));
const source = readFileSync(file('content/voices/lines.jsonl'), 'utf8');
const lines = source.trimEnd().split('\n').map((row) => JSON.parse(row) as Line);

const LANGUAGES = ['en', 'fr'] as const;
const LINKS = ['probe', 'personal'] as const;
const PRESENTERS = [['elias', 'human', 'he'], ['sable', 'forged', 'androgynous'], ['iri', 'vess', 'she']] as const;
const key = (l: Pick<Line, 'speaker' | 'people' | 'gender' | 'language' | 'occasion' | 'take'>) =>
  [l.speaker, l.people, l.gender, l.language, l.occasion, l.take].join('-').replaceAll('_', '-');

/** The specified table, built from the keys of the game and not from the source of the lines. */
function specified() {
  const ids: string[] = [];
  const add = (speaker: string, people: string, gender: string, occasions: readonly string[]) => {
    for (const language of LANGUAGES) for (const occasion of occasions) {
      for (let take = 1; take <= AUDIO_TAKE_COUNT; take++) ids.push(key({ speaker, people, gender, language, occasion, take }));
    }
  };
  for (const people of PEOPLES) for (const gender of GENDERS) {
    for (const post of ALL_SELECTABLE_KEYS) add(post, people, gender, RADIO_KINDS);
    for (const role of NPC_ROLES) add(role, people, gender, ['select']);
  }
  for (const link of LINKS) add(link, 'human', 'androgynous', RADIO_KINDS);
  for (const [name, people, gender] of PRESENTERS) add(name, people, gender, ['ident']);
  return ids;
}

const groups = (by: (l: Line) => string) => {
  const map = new Map<string, Line[]>();
  for (const l of lines) map.set(by(l), [...(map.get(by(l)) ?? []), l]);
  return [...map];
};
/** Lines that break a rule, so that a failure names them. */
const broken = (rule: (l: Line) => boolean) => lines.filter((l) => !rule(l)).map((l) => l.id + ' : ' + l.text);
const isLink = (l: Line) => (LINKS as readonly string[]).includes(l.speaker);

describe('Table of the voices', () => {
  it('holds every line of the specified table, none missing, none double', () => {
    const ids = lines.map((l) => l.id);
    expect(ids).toEqual([...new Set(ids)]);
    expect([...ids].sort()).toEqual(specified().sort());
    expect(broken((l) => l.id === key(l))).toEqual([]);
    expect(new Set([...ALL_SELECTABLE_KEYS, ...LINKS])).toEqual(new Set(RADIO_ACTORS));
    expect(PRESENTERS.map(([name]) => name)).toEqual(Object.values(RELAY_IDENTS));
  });

  it('is exactly what its readable source writes, for less than eight dollars with the remakes', () => {
    const report = JSON.parse(execFileSync(process.execPath, [file('scripts/voiceTable.mjs'), '--check'], { encoding: 'utf8' }));
    expect(report.same).toBe(true);
    expect(report.lines).toBe(lines.length);
    expect(report.withRemakes).toBeLessThan(8);
  });

  it('keeps every line speakable in the time of a radio reply', () => {
    const most: Record<string, number> = { human: 36, forged: 44, vess: 58, link: 44, ident: 50 };
    expect(broken((l) => l.text === l.text.trim() && /^\p{Lu}.*[.?]$/u.test(l.text) && !/\s{2}/.test(l.text))).toEqual([]);
    // A shorter line would fall under the floors of checkAudio.mjs: 0.5 s in radio, 2 s in relay.
    expect(broken((l) => l.text.length >= (l.occasion === 'ident' ? 26 : 10))).toEqual([]);
    expect(broken((l) => l.text.length <= most[l.occasion === 'ident' ? 'ident' : isLink(l) ? 'link' : l.people]!)).toEqual([]);
  });

  it('gives no figure and promises no result', () => {
    const promise = {
      en: /\b(done|complete[ds]?|success|destroyed|hit|target|guarantee[ds]?|promise[ds]?|will|shall|on (?:my|our|the) way|moving|departing|arriv\w+|consider it|right away|at once|armed|loaded|full tanks?)\b|'ll\b/i,
      fr: /(?<!\p{L})(c'est fait|terminée?|accomplie?|réussie?|succès|détruite?|touchée?|cible|garantie?|promis|promesse|en route|on y va|j'y vais|tout de suite|immédiatement|armée?|chargée?|plein)(?!\p{L})/iu,
    };
    expect(broken((l) => !/\d|%/.test(l.text))).toEqual([]);
    expect(broken((l) => !promise[l.language].test(l.text))).toEqual([]);
  });

  it('names no people, no place and no danger that the player may not have met', () => {
    const secret = /\b(human|humaine?s?|forged|forgée?s?|vess|nox|stargate|gate|porte des étoiles|supernova|nova|black hole|trou noir|starfall|scattering|casino|crystal|cristal|pirate)\b/i;
    expect(broken((l) => !secret.test(l.text))).toEqual([]);
  });

  it('never says the same words twice for one people, gender and language', () => {
    for (const [group, rows] of groups((l) => [l.people, l.gender, l.language].join('/'))) {
      const texts = rows.map((l) => l.text);
      expect(texts.filter((t, i) => texts.indexOf(t) !== i), group).toEqual([]);
    }
  });

  it('gives each people a grammar of its own', () => {
    const forged = (l: Line) => l.people !== 'forged' || !(l.language === 'en' ? /'(?!s\b)|\b(I|me|my|we|us|our)\b/ : /(?<!\p{L})(je|moi|mon|ma|mes|nous|notre)(?!\p{L})|(?<!\p{L})[jm]'/iu).test(l.text);
    const vess = (l: Line) => l.people !== 'vess' || l.language === 'fr' || !/'(?!s\b)/.test(l.text);
    expect(broken(forged)).toEqual([]);
    expect(broken(vess)).toEqual([]);
    const words = (people: string) => {
      const rows = lines.filter((l) => l.people === people && !isLink(l) && l.occasion !== 'ident');
      return rows.reduce((sum, l) => sum + l.text.length, 0) / rows.length;
    };
    expect(words('human')).toBeLessThan(words('forged'));
    expect(words('forged')).toBeLessThan(words('vess') - 5);
  });

  it('agrees in French with the gender, and leaves an androgynous speaker unmarked', () => {
    const marked = /(?<!\p{L})(prête?s?|liée?s?|seule?s?|patiente?|ravie?|sûre?|attentif|attentive|ingénieure?|marchande?|soldate?|honorée?|curieux|curieuse|certaine?|heureux)(?!\p{L})/iu;
    // Here the word is a verb, or it belongs to a gun, a watch, a pact, never to the speaker.
    const ofThings = ["La tourelle légère vous prête l'oreille.", 'Une grande pièce, une oreille patiente.',
      'Le guet du ciel en est honoré. Parlez.', 'Deux pièces, une seule écoute, pour vous.', 'Paquebot. Le pacte est attentif.'];
    expect(broken((l) => l.language !== 'fr' || l.gender !== 'androgynous' || ofThings.includes(l.text) || !marked.test(l.text))).toEqual([]);
    const she = lines.filter((l) => l.language === 'fr' && l.gender === 'she').map((l) => l.text).join(' ');
    const he = lines.filter((l) => l.language === 'fr' && l.gender === 'he').map((l) => l.text).join(' ');
    expect(she).toMatch(/Ingénieure/);
    expect(she).not.toMatch(/Ingénieur\b(?!e)|Marchand\b(?!e)|Soldat\b(?!e)|non lié\b(?!e)/);
    expect(he).not.toMatch(/Ingénieure|Marchande|Soldate|non liée/);
  });

  it('casts one voice for each people and gender, another for each presenter and for the links', () => {
    const cast = groups((l) => (l.occasion === 'ident' ? l.speaker : isLink(l) ? 'link' : l.people + '/' + l.gender));
    const voices = cast.map(([who, rows]) => {
      expect(new Set(rows.map((l) => l.voice)).size, who).toBe(1);
      return rows[0]!.voice;
    });
    expect([...voices].sort()).toEqual(['alloy', 'ash', 'ballad', 'cedar', 'coral', 'echo', 'fable', 'marin',
      'nova', 'onyx', 'sage', 'shimmer', 'verse']);
    expect(broken((l) => l.instructions.length > 60 && l.instructions.length < 420)).toEqual([]);
    expect(broken((l) => l.gender !== 'androgynous' || /androgyn/i.test(l.instructions))).toEqual([]);
    expect(broken((l) => l.language !== 'fr' || /français/i.test(l.instructions))).toEqual([]);
  });

  it('offers a trial of one line for each people, gender and language', () => {
    const trial = readFileSync(file('content/voices/trial.txt'), 'utf8').split('\n').filter((l) => l && !l.startsWith('#'));
    const chosen = trial.map((id) => lines.find((l) => l.id === id));
    expect(chosen).not.toContain(undefined);
    const wanted = PEOPLES.flatMap((p) => GENDERS.flatMap((g) => LANGUAGES.map((l) => [p, g, l].join('/'))));
    expect(chosen.map((l) => [l!.people, l!.gender, l!.language].join('/')).sort()).toEqual(wanted.sort());
  });
});
