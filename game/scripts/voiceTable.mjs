/** @spec docs/BACKLOG.md#O1-79 | docs/AUDIO_PLAN.md §12 | docs/DAT.md §14.130 */
/** Writes content/voices/lines.jsonl from the readable texts and the cast. No request, no cost.
 * Run from game/ with node scripts/voiceTable.mjs, or with --check to compare without writing. */
import { readFileSync, writeFileSync } from 'node:fs';
import { voiceCost } from '../../scripts/media-gen.mjs';
import { CAST, LINKS, MANNER, MEDIUM, OCCASION, PRESENTERS, VESS_MANNER } from '../content/voices/cast.mjs';
import * as forged from '../content/voices/text/forged.mjs';
import * as human from '../content/voices/text/human.mjs';
import * as link from '../content/voices/text/link.mjs';
import * as vess from '../content/voices/text/vess.mjs';

const TABLE = new URL('../content/voices/lines.jsonl', import.meta.url);
const TEXTS = { human, forged, vess };
const GENDERS = ['she', 'he', 'androgynous'];
const LANGUAGES = ['en', 'fr'];
/** Share of the series kept to say a line again (AUDIO_PLAN §12). */
const REMAKES = 0.15;

const rows = [];
function add(speaker, { people, gender, voice, tone }, language, said) {
  for (const [occasion, takes] of Object.entries(said)) takes.forEach((take, index) => rows.push({
    id: [speaker, people, gender, language, occasion, index + 1].join('-').replaceAll('_', '-'),
    speaker, people, gender, language, occasion, take: index + 1,
    text: Array.isArray(take) ? take[GENDERS.indexOf(gender)] : take,
    voice,
    instructions: [MEDIUM[language], tone, OCCASION[occasion][language]].join(' '),
  }));
}

for (const [people, texts] of Object.entries(TEXTS)) for (const gender of GENDERS) for (const language of LANGUAGES) {
  const actor = CAST[people][gender];
  for (const [speaker, said] of Object.entries(texts[language])) {
    if (speaker in PRESENTERS) continue;
    const manner = ((people === 'vess' && VESS_MANNER[speaker]) || MANNER[speaker])[LANGUAGES.indexOf(language)];
    add(speaker, { people, gender, voice: actor.voice, tone: actor[language] + ' ' + manner }, language, said);
  }
}
for (const [speaker, one] of Object.entries(PRESENTERS)) for (const language of LANGUAGES) {
  add(speaker, { ...one, tone: one[language] }, language, TEXTS[one.people][language][speaker]);
}
for (const [speaker, one] of Object.entries(LINKS)) for (const language of LANGUAGES) {
  add(speaker, { ...one, tone: one[language] }, language, link[language][speaker]);
}

const table = rows.map((row) => JSON.stringify(row)).join('\n') + '\n';
const check = process.argv.includes('--check');
if (!check) writeFileSync(TABLE, table);
const usd = rows.reduce((sum, row) => sum + voiceCost(row.text, row.instructions), 0) / 1e6;
console.log(JSON.stringify({
  lines: rows.length,
  characters: rows.reduce((sum, row) => sum + row.text.length, 0),
  usd: Number(usd.toFixed(4)),
  withRemakes: Number((usd * (1 + REMAKES)).toFixed(4)),
  same: readFileSync(TABLE, 'utf8') === table,
}));
