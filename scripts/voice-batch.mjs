#!/usr/bin/env node
// @spec docs/BACKLOG.md#O6-84 | docs/BACKLOG.md#O6-78 | docs/BACKLOG.md#O6-79 | docs/BACKLOG.md#O6-81 | docs/BACKLOG.md#O1-79 | docs/DAT.md §14.130, §14.105 | docs/AUDIO_PLAN.md §11 | CLAUDE_PROJECT.md
// Une série de voix d'après une table. Node et ffmpeg. Tout paiement passe par media-gen.mjs, son
// registre et son plafond. Les originaux, sous .tmp/voices/masters/, ne sont jamais changés ni effacés.
// Usage : node scripts/voice-batch.mjs check --table T [--effects E]
//         node scripts/voice-batch.mjs plan --table T [choix]
//         node scripts/voice-batch.mjs make --table T --max-usd N --mission M [--retry-uncertain] [choix]
//         node scripts/voice-batch.mjs finish --table T --effects E --out D [choix]
import { spawnSync } from 'node:child_process';
import { createHash, randomUUID } from 'node:crypto';
import { closeSync, existsSync, fsyncSync, linkSync, mkdirSync, mkdtempSync, openSync, readdirSync, readFileSync, realpathSync, renameSync, rmSync, truncateSync, unlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve, sep } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { setTimeout as delay } from 'node:timers/promises';
import { pathToFileURL } from 'node:url';
import { creditLeft, LIMIT, mediaHome, redact, run as mediaRun, VOICE_MODEL, voiceCost } from './media-gen.mjs';
import { readPurse, until } from './openai-purse.mjs';

const MASTERS = join(import.meta.dirname, '..', '.tmp/voices/masters');
const JOURNAL = join(MASTERS, 'journal.jsonl');
const RETRIES = 5, LONGEST_WAIT = 600, DOUBTS_IN_A_ROW = 3;

const PEOPLES = ['human', 'forged', 'vess'];
const GENDERS = ['she', 'he', 'androgynous'];
const SELECT = ['id', 'speaker', 'people', 'gender', 'language', 'occasion', 'take'];
const many = Object.fromEntries(SELECT.map((name) => [name, 'many']));
const OPTIONS = {
  check: { table: 'one', effects: 'one' },
  plan: { table: 'one', ...many },
  make: { table: 'one', 'max-usd': 'one', mission: 'one', 'retry-uncertain': 'flag', ...many },
  finish: { table: 'one', effects: 'one', out: 'one', ...many },
};
const REQUIRED = { check: ['table'], plan: ['table'], make: ['table', 'max-usd', 'mission'], finish: ['table', 'effects', 'out'] };
const USAGE = `Usage : node scripts/voice-batch.mjs check --table T [--effects E]
        node scripts/voice-batch.mjs plan --table T [choix]
        node scripts/voice-batch.mjs make --table T --max-usd N --mission M [--retry-uncertain] [choix]
        node scripts/voice-batch.mjs finish --table T --effects E --out D [choix]
Choix, répétables : ${SELECT.map((name) => `--${name}`).join(' ')}`;

const fail = (message) => { throw new Error(message); };
const dollars = (micro) => `${(micro / 1e6).toFixed(4)} $`;
const isObject = (value) => typeof value === 'object' && value !== null && !Array.isArray(value);
const readText = (path) => {
  try { return readFileSync(path, 'utf8'); } catch (error) { return fail(`Fichier illisible (${error.code}) : ${path}.`); }
};

function parseOptions(command, args) {
  const known = OPTIONS[command], given = {};
  for (let i = 0; i < args.length; i++) {
    const name = args[i].startsWith('--') ? args[i].slice(2) : null;
    if (name === null || !Object.hasOwn(known, name)) fail(`Option inconnue : ${args[i]}.\n${USAGE}`);
    if (known[name] === 'flag') { given[name] = true; continue; }
    const value = args[++i];
    if (!value || value.startsWith('--')) fail(`--${name} attend une valeur.`);
    if (known[name] === 'one' && given[name]) fail(`--${name} : une seule fois.`);
    (given[name] ??= []).push(value);
  }
  for (const name of REQUIRED[command]) if (!given[name]) fail(`--${name} manque.\n${USAGE}`);
  return given;
}

// ---- Table ----

const slug = [(v) => typeof v === 'string' && /^[a-z0-9_-]+$/.test(v), 'minuscules, chiffres, « - » et « _ »'];
const among = (list) => [(v) => list.includes(v), list.join(', ')];
const words = (least) => [(v) => typeof v === 'string' && v.trim().length >= least && v.trim().length <= 4096, `un texte de ${least} à 4096 caractères`];
const FIELDS = {
  id: [(v) => typeof v === 'string' && /^[a-z0-9-]{1,100}$/.test(v), 'minuscules, chiffres et « - », 100 au plus'],
  speaker: slug,
  people: among(PEOPLES),
  gender: among(GENDERS),
  language: among(['en', 'fr']),
  occasion: slug,
  take: [(v) => Number.isSafeInteger(v) && v >= 1, 'un entier à partir de 1'],
  text: words(1),
  voice: [(v) => typeof v === 'string' && /^[a-z]+$/.test(v), 'un nom de voix en minuscules'],
  instructions: words(0),
};

/** Lit et contrôle la table : un objet JSON par ligne. La première faute arrête tout. */
export function loadTable(path) {
  const rows = [], seen = new Map();
  readText(path).replace(/^\uFEFF/, '').split('\n').forEach((line, index) => {
    if (!line.trim()) return;
    const at = `Table, ligne ${index + 1}`;
    let row;
    try { row = JSON.parse(line); } catch { fail(`${at} : pas du JSON.`); }
    if (!isObject(row)) fail(`${at} : un objet JSON est attendu.`);
    for (const name of Object.keys(row)) if (!Object.hasOwn(FIELDS, name)) fail(`${at} : champ inconnu « ${name} ».`);
    for (const [name, [valid, expected]] of Object.entries(FIELDS)) {
      if (!Object.hasOwn(row, name)) fail(`${at} : champ « ${name} » manquant.`);
      if (!valid(row[name])) fail(`${at} : champ « ${name} » refusé. Attendu : ${expected}.`);
    }
    if (seen.has(row.id)) fail(`${at} : id « ${row.id} » déjà pris ligne ${seen.get(row.id)}.`);
    seen.set(row.id, index + 1);
    // Les mêmes textes que ceux que media-gen.mjs envoie et compte.
    rows.push({ ...row, text: row.text.trim(), instructions: row.instructions.trim() });
  });
  return rows.length ? rows : fail(`Table vide : ${path}.`);
}

function select(rows, given) {
  const chosen = rows.filter((row) => SELECT.every((name) => !given[name] || given[name].includes(String(row[name]))));
  return chosen.length ? chosen : fail('Aucune réplique ne correspond à ce choix.');
}

// ---- Effets ----

const SHAPE = ['f', 't', 'w'], MIXING = ['in_gain', 'out_gain'];
/** Filtres admis et leurs options. Aucune de ces options ne lit ni n'écrit un fichier. */
export const FILTERS = {
  anull: [],
  afftfilt: ['real', 'imag', 'win_size', 'overlap'],
  highpass: [...SHAPE, 'p'], lowpass: [...SHAPE, 'p'], bandpass: SHAPE, bandreject: SHAPE,
  equalizer: [...SHAPE, 'g'], bass: [...SHAPE, 'g'], treble: [...SHAPE, 'g'],
  aecho: [...MIXING, 'delays', 'decays'],
  chorus: [...MIXING, 'delays', 'decays', 'speeds', 'depths'],
  flanger: ['delay', 'depth', 'regen', 'width', 'speed', 'shape', 'phase', 'interp'],
  aphaser: [...MIXING, 'delay', 'decay', 'speed', 'type'],
  tremolo: ['f', 'd'], vibrato: ['f', 'd'],
  acompressor: ['level_in', 'threshold', 'ratio', 'attack', 'release', 'makeup', 'knee', 'mix'],
  volume: ['volume'],
  asoftclip: ['type', 'threshold', 'output', 'param', 'oversample'],
  acrusher: ['level_in', 'level_out', 'bits', 'mix', 'mode', 'aa', 'samples'],
  asubboost: ['dry', 'wet', 'boost', 'decay', 'feedback', 'cutoff', 'slope', 'delay'],
  aexciter: ['level_in', 'level_out', 'amount', 'drive', 'blend', 'freq', 'ceil'],
  crystalizer: ['i'],
  afreqshift: ['shift', 'level', 'order'], aphaseshift: ['shift', 'level', 'order'],
  rubberband: ['tempo', 'pitch', 'formant', 'pitchq', 'transients'],
  atempo: ['tempo'], asetrate: ['r'],
};
// Un mot, ou des nombres séparés par « | ». Ni « / », ni guillemet, ni « \ », « , », « ; » ou « [ ».
const VALUE = /^([a-z]+|-?\d+(\.\d+)?(dB)?(\|-?\d+(\.\d+)?(dB)?)*)$/;
// Seuls real et imag de afftfilt prennent une expression : ces mots entiers, des nombres et « + - * ( ) ».
// Elle est découpée aux signes, puis chaque morceau est comparé seul : « rebre » ne passe pas.
const TERM = /^(re|im|b|PI|cos|sqrt|\d+(\.\d+)?)?$/;
const LONGEST_EXPRESSION = 200;
const isExpression = (value) => value.length > 0 && value.length <= LONGEST_EXPRESSION && value.split(/[+*()-]/).every((term) => TERM.test(term));

function checkFilter(filter, where) {
  if (typeof filter !== 'string') fail(`${where} : un filtre s'écrit comme un texte.`);
  const cut = filter.indexOf('='), name = cut < 0 ? filter : filter.slice(0, cut);
  if (!Object.hasOwn(FILTERS, name)) fail(`${where} : filtre interdit « ${name} ». Admis : ${Object.keys(FILTERS).join(', ')}.`);
  if (cut < 0) return;
  for (const pair of filter.slice(cut + 1).split(':')) {
    const [key, value, ...rest] = pair.split('=');
    if (value === undefined || rest.length || !FILTERS[name].includes(key)) fail(`${where} : option refusée « ${pair} » pour ${name}. Écrire « nom=valeur » parmi : ${FILTERS[name].join(', ') || 'aucune'}.`);
    const valid = name === 'afftfilt' && (key === 'real' || key === 'imag') ? isExpression(value) : VALUE.test(value);
    if (!valid) fail(`${where} : valeur refusée « ${value} » pour ${name}, option ${key}.`);
  }
}

/** `{ peuple: { chain: [...], gender?: { she: [...] }, speaker?: { nom: [...] } } }` */
export function loadEffects(path) {
  let effects;
  try { effects = JSON.parse(readText(path)); } catch (error) {
    fail(error instanceof SyntaxError ? `Effets : pas du JSON (${path}).` : error.message);
  }
  if (!isObject(effects)) fail('Effets : un objet JSON est attendu, avec une entrée par peuple.');
  const chain = (list, where) => {
    if (!Array.isArray(list) || !list.length) fail(`${where} : une liste de filtres est attendue (« anull » pour aucun effet).`);
    list.forEach((filter) => checkFilter(filter, where));
  };
  for (const [people, entry] of Object.entries(effects)) {
    const where = `Effets, ${people}`;
    if (!PEOPLES.includes(people)) fail(`${where} : peuple inconnu. Attendu : ${PEOPLES.join(', ')}.`);
    if (!isObject(entry)) fail(`${where} : un objet avec « chain » est attendu.`);
    for (const key of Object.keys(entry)) if (!['chain', 'gender', 'speaker'].includes(key)) fail(`${where} : clé inconnue « ${key} ».`);
    chain(entry.chain, where);
    for (const kind of ['gender', 'speaker']) {
      if (entry[kind] === undefined) continue;
      if (!isObject(entry[kind])) fail(`${where}, ${kind} : un objet est attendu.`);
      for (const [name, list] of Object.entries(entry[kind])) {
        if (kind === 'gender' && !GENDERS.includes(name)) fail(`${where} : genre inconnu « ${name} ».`);
        chain(list, `${where}, ${kind} ${name}`);
      }
    }
  }
  return effects;
}

/** La chaîne d'une réplique : celle de son rôle, sinon de son genre, sinon de son peuple. */
export function chainFor(effects, row) {
  const entry = Object.hasOwn(effects, row.people) ? effects[row.people] : fail(`Aucune chaîne pour le peuple « ${row.people} » (réplique ${row.id}).`);
  const own = (map, name) => (map && Object.hasOwn(map, name) ? map[name] : null);
  return own(entry.speaker, row.speaker) ?? own(entry.gender, row.gender) ?? entry.chain;
}

// ---- Originaux et journal ----

/** Ce qui, en changeant, demande un nouvel original. */
export const fingerprint = (row) =>
  createHash('sha256').update(JSON.stringify([VOICE_MODEL, row.voice, row.instructions, row.text])).digest('hex').slice(0, 16);
const master = (row) => join(MASTERS, `${row.id}.${fingerprint(row)}.mp3`);

/** Dernier événement de chaque original. Une dernière ligne sans fin n'a rien engagé : elle est ignorée. */
function readJournal() {
  const last = new Map();
  if (!existsSync(JOURNAL)) return last;
  readText(JOURNAL).split('\n').slice(0, -1).forEach((line, index) => {
    let entry;
    try { entry = JSON.parse(line); } catch { fail(`Journal abîmé, ligne ${index + 1} : ${JOURNAL}. À réparer à la main avant tout paiement.`); }
    last.set(`${entry?.id}.${entry?.print}`, entry?.event);
  });
  return last;
}

/** Inscrit un événement : `sent` avant l'appel, puis `done`, `freed` (rien de compté) ou `doubt` (à demander). */
function note(row, event) {
  const fd = openSync(JOURNAL, 'a');
  try {
    writeFileSync(fd, `${JSON.stringify({ at: new Date().toISOString(), id: row.id, print: fingerprint(row), event })}\n`);
    fsyncSync(fd);
  } finally { closeSync(fd); }
}

/** `faite`, `à faire`, `modifiée` (un original d'un autre texte existe) ou `incertaine` (peut-être facturée). */
function states(rows) {
  const journal = readJournal();
  const made = new Set((existsSync(MASTERS) ? readdirSync(MASTERS) : []).map((name) => /^([a-z0-9-]+)\.[0-9a-f]{16}\.mp3$/.exec(name)?.[1]));
  return new Map(rows.map((row) => {
    // Un original n'est posé qu'entier. Présent, même abîmé à la main, il n'est jamais repayé ni remplacé.
    if (existsSync(master(row))) return [row, 'faite'];
    // `done` sans original : il a été payé puis retiré à la main. Le repayer se demande.
    if (['sent', 'doubt', 'done'].includes(journal.get(`${row.id}.${fingerprint(row)}`))) return [row, 'incertaine'];
    return [row, made.has(row.id) ? 'modifiée' : 'à faire'];
  }));
}

/** Nomme le son qu'un appel coupé avant `keep()` a pu laisser. Il n'est ni repris ni effacé. */
function leftover(row) {
  const prefix = `${row.id}.${fingerprint(row)}.`;
  return (existsSync(MASTERS) ? readdirSync(MASTERS) : [])
    .filter((name) => name.startsWith(prefix) && /^[0-9a-f]{8}\.part$/.test(name.slice(prefix.length)))
    .map((name) => ` · son peut-être déjà payé : ${join(MASTERS, name)}, à écouter avant de repayer`)
    .join('');
}

const costOf = (rows) => rows.reduce((total, row) => total + voiceCost(row.text, row.instructions), 0);

/** Le plus petit des deux plafonds, avec ce qui le borne. Une bourse illisible ne laisse rien. */
async function available(env, home) {
  const week = creditLeft(home), purse = await readPurse({ env });
  if (purse.closed) return { left: 0, where: `: bourse OpenAI fermée, ${purse.closed}` };
  const inPurse = Math.max(0, Math.round(purse.left * 1e6));
  return inPurse < week ? { left: inPurse, where: `dans la bourse OpenAI jusqu'au ${until(purse.to)}` }
    : { left: week, where: 'sur sept jours' };
}

async function plan(rows, { env, log }) {
  const state = states(rows), of = (...names) => rows.filter((row) => names.includes(state.get(row)));
  const todo = of('à faire', 'modifiée'), changed = of('modifiée'), doubts = of('incertaine');
  const home = mediaHome(env);
  mkdirSync(home, { recursive: true, mode: 0o700 });
  log(`Choix : ${rows.length} répliques`);
  log(`À faire : ${todo.length} (dont ${changed.length} modifiées) · déjà faites : ${of('faite').length} · incertaines : ${doubts.length}`);
  log(`Caractères : ${todo.reduce((total, row) => total + row.text.length, 0)} · coût le plus haut : ${dollars(costOf(todo))}`);
  const { left, where } = await available(env, home);
  log(where === 'sur sept jours' ? `Crédit restant : ${dollars(left)} sur ${dollars(LIMIT)} sur sept jours` : `Crédit restant : ${dollars(left)} ${where}`);
  for (const row of changed) log(`  modifiée   ${row.id}`);
  for (const row of doubts) log(`  incertaine ${row.id}${leftover(row)}`);
  if (doubts.length) log(`Avec --retry-uncertain : ${dollars(costOf(doubts))} de plus.`);
  return 0;
}

// ---- Fabrication (payante) ----

/** Un seul `make` à la fois : le verrou SQLite est rendu par le système à la mort de son porteur. */
function lockMake() {
  let db;
  try {
    db = new DatabaseSync(join(MASTERS, 'make.lock.db'));
    db.exec('PRAGMA busy_timeout = 0');
    db.exec('BEGIN IMMEDIATE');
  } catch (error) {
    db?.close();
    fail(`Un autre « make » est en cours (${error.message}). Attendre sa fin.`);
  }
  return () => db.close();
}

/** Retire la fin d'une ligne coupée par une mort du processus, avant d'écrire à la suite. */
function mendJournal() {
  if (!existsSync(JOURNAL)) return;
  const bytes = readFileSync(JOURNAL), end = bytes.lastIndexOf(0x0a) + 1;
  if (end < bytes.length) truncateSync(JOURNAL, end);
}

/** Pose l'original à son nom définitif, sans jamais en remplacer un. */
function keep(written, target) {
  const fd = openSync(written, 'r');
  try { fsyncSync(fd); } finally { closeSync(fd); }
  linkSync(written, target);
  unlinkSync(written);
}

/** Demande une réplique. `kind` : `made`, `refused` (gratuit), `doubt` (peut-être facturée) ou `stop`. */
async function produce(row, work, { env, mission, log, warn, sleep, doubtful }) {
  // Une reprise sans rien de compté laisse incertaine une ligne qui l'était.
  const free = doubtful ? 'doubt' : 'freed';
  const textFile = join(work, 'text.txt'), toneFile = join(work, 'instructions.txt');
  writeFileSync(textFile, row.text);
  writeFileSync(toneFile, row.instructions);
  for (let retry = 0; ; retry++) {
    const part = join(MASTERS, `${row.id}.${fingerprint(row)}.${randomUUID().slice(0, 8)}.part`);
    const args = ['voice', '--text-file', textFile, '--out', part, '--mission', mission, '--voice', row.voice];
    if (row.instructions) args.push('--instructions-file', toneFile);
    const result = {}, said = [];
    note(row, 'sent');
    const code = await mediaRun(args, { env, result, log: () => {}, warn: (text) => said.push(text) });
    const message = said.join(' ');
    if (code === 0) {
      keep(result.written, master(row));
      note(row, 'done');
      if (message) warn(message);
      return { kind: 'made', message };
    }
    const { status } = result;
    if (!result.id) { note(row, free); return { kind: 'stop', message }; } // rien n'est parti
    if (status >= 400 && status < 500) {
      note(row, free);
      // Clé, droit ou service fermé : toutes les répliques suivantes seraient refusées de même.
      if (status !== 429) return { kind: [401, 403, 404].includes(status) ? 'stop' : 'refused', message };
      const wait = result.retryAfter ?? 2 ** (retry + 1);
      if (retry === RETRIES || wait > LONGEST_WAIT) return { kind: 'stop', message: `Trop de requêtes, ${retry} nouveaux essais faits, ${wait} s demandées : relancer plus tard. ${message}` };
      log(`Trop de requêtes : attente de ${wait} s, puis nouvel essai de ${row.id}.`);
      await sleep(wait * 1000);
      continue;
    }
    note(row, 'doubt');
    return { kind: 'doubt', message };
  }
}

async function make(rows, given, context) {
  const { env, log, warn } = context;
  const amount = given['max-usd'][0];
  if (!/^\d+(\.\d+)?$/.test(amount)) fail('--max-usd attend un montant en dollars, par exemple 2.50.');
  const max = Math.floor(Number(amount) * 1e6 + 1e-3);
  const home = mediaHome(env);
  mkdirSync(home, { recursive: true, mode: 0o700 });
  mkdirSync(MASTERS, { recursive: true });
  const release = lockMake();
  const work = mkdtempSync(join(tmpdir(), 'voice-batch-'));
  try {
    mendJournal();
    const state = states(rows), retry = given['retry-uncertain'];
    const todo = rows.filter((row) => ['à faire', 'modifiée'].includes(state.get(row)) || (retry && state.get(row) === 'incertaine'));
    const aside = retry ? [] : rows.filter((row) => state.get(row) === 'incertaine');
    for (const row of aside) log(`Incertaine, laissée de côté : ${row.id}. Reprendre avec --retry-uncertain.${leftover(row)}`);
    for (const row of retry ? todo : []) {
      const found = state.get(row) === 'incertaine' && leftover(row);
      if (found) log(`Incertaine, reprise demandée : ${row.id}${found}`);
    }

    const total = costOf(todo), { left, where } = await available(env, home);
    if (total > max) fail(`Coût le plus haut ${dollars(total)} au-dessus de --max-usd ${dollars(max)}. Aucune requête : monter --max-usd ou réduire le choix.`);
    if (total > left) fail(`Coût le plus haut ${dollars(total)} au-dessus du crédit restant ${dollars(left)} ${where}. Aucune requête : réduire le choix ou attendre.`);

    const tally = { made: 0, refused: [], doubt: [] };
    let spent = 0, tried = 0, inARow = 0, stopped = null;
    for (const row of todo) {
      const cost = voiceCost(row.text, row.instructions), now = creditLeft(home);
      if (spent + cost > max) stopped = `--max-usd atteint : ${dollars(spent)} comptés.`;
      else if (cost > now) stopped = `Plafond atteint : crédit restant ${dollars(now)}, réplique suivante ${dollars(cost)}.`;
      if (stopped) break;
      const doubtful = state.get(row) === 'incertaine';
      const { kind, message } = await produce(row, work, { ...context, mission: given.mission[0], doubtful });
      if (kind === 'stop') { stopped = `${row.id} : ${message}`; break; }
      tried++;
      if (kind === 'made') { tally.made++; spent += cost; log(`Faite : ${row.id} (${dollars(cost)})`); }
      else if (kind === 'refused') { tally.refused.push(row.id); warn(`${row.id} : ${message}`); }
      else { tally.doubt.push(row.id); spent += cost; warn(`${row.id} : ${message}`); }
      inARow = kind === 'doubt' ? inARow + 1 : 0;
      if (inARow === DOUBTS_IN_A_ROW) { stopped = `${DOUBTS_IN_A_ROW} appels sans réponse sûre de suite : le service semble en panne.`; break; }
    }

    if (stopped) warn(`Arrêt de la série. ${stopped}`);
    log(`Faites : ${tally.made} · comptées : ${dollars(spent)} · non tentées : ${todo.length - tried}`);
    if (tally.refused.length) log(`Refusées par le service, rien de compté : ${tally.refused.join(', ')}`);
    if (tally.doubt.length) log(`Incertaines, peut-être facturées : ${tally.doubt.join(', ')}`);
    return tally.made === todo.length && !aside.length ? 0 : 1;
  } finally {
    rmSync(work, { recursive: true, force: true });
    release();
  }
}

// ---- Finition (gratuite, sans réseau) ----

const RATE = 48_000, SHORT = 0.4 * RATE, LOOPED = 3 * RATE;
const TARGET = -19, QUIETEST = -19.6, LOUDEST = -18.5, PEAK = -4.8, PASSES = 8;
const LOCAL = ['-protocol_whitelist', 'file,pipe'];
const PCM_IN = [...LOCAL, '-f', 'f32le', '-ar', `${RATE}`, '-ac', '1', '-i', 'pipe:0'];
const PCM_OUT = ['-ac', '1', '-ar', `${RATE}`, '-f', 'f32le', 'pipe:1'];
const BARE = ['-map_metadata', '-1', '-metadata:s:a:0', 'encoder=', '-fflags', '+bitexact', '-flags:a', '+bitexact', '-ac', '1', '-ar', `${RATE}`];
const FORMATS = [
  ['ogg', '-c:a', 'libvorbis', '-q:a', '6'],
  ['mp3', '-c:a', 'libmp3lame', '-q:a', '2', '-id3v2_version', '0'],
];

/** ffmpeg reçoit ses arguments en liste : aucun shell. */
function ffmpeg(args, input) {
  const done = spawnSync('ffmpeg', ['-nostdin', '-hide_banner', '-y', ...args], { input, maxBuffer: 256 * 1024 * 1024 });
  if (done.error) fail(`ffmpeg impossible à lancer (${done.error.code}).`);
  if (done.status !== 0) fail(`ffmpeg a échoué : ${String(done.stderr).trim().split('\n').slice(-3).join(' · ')}`);
  return done;
}

const samples = (bytes) => new Float32Array(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.length));
const bytesOf = (data) => Buffer.from(data.buffer, data.byteOffset, data.byteLength);
const decode = (path) => samples(ffmpeg(['-v', 'error', ...LOCAL, '-i', `file:${path}`, '-map', '0:a:0', ...PCM_OUT]).stdout);
const through = (data, filters) => samples(ffmpeg(['-v', 'error', ...PCM_IN, '-af', filters.join(','), ...PCM_OUT], bytesOf(data)).stdout);

/** Coupe le silence des deux bouts, avec une courte marge et des fondus. */
function trim(data) {
  let peak = 0;
  for (const value of data) peak = Math.max(peak, Math.abs(value));
  if (peak < 0.001) fail('original muet');
  const floor = Math.max(24 / 32768, 0.006 * peak);
  let first = 0, last = data.length - 1;
  while (Math.abs(data[first]) <= floor) first++;
  while (Math.abs(data[last]) <= floor) last--;
  const cut = data.slice(Math.max(0, first - RATE / 100), Math.min(data.length, last + RATE / 25));
  const fade = (length, at) => {
    const n = Math.min(length, cut.length);
    for (let i = 0; i < n; i++) cut[at(i)] *= i / n;
  };
  fade(0.003 * RATE, (i) => i);
  fade(0.045 * RATE, (i) => cut.length - 1 - i);
  return cut;
}

/**
 * Niveau (LUFS) et crête vraie (dBTP) par le filtre ebur128. Sous 0,4 s, la norme n'a aucun bloc
 * à mesurer : le niveau se lit sur la réplique répétée jusqu'à 3 s, la crête aussi.
 */
export function measure(data) {
  let heard = data;
  if (data.length && data.length < SHORT) {
    heard = new Float32Array(Math.ceil(LOOPED / data.length) * data.length);
    for (let at = 0; at < heard.length; at += data.length) heard.set(data, at);
  }
  const report = String(ffmpeg(['-v', 'info', ...PCM_IN, '-af', 'ebur128=peak=true:framelog=verbose', '-f', 'null', '-'], bytesOf(heard)).stderr);
  const summary = report.slice(report.lastIndexOf('Summary:'));
  const read = (pattern) => {
    const value = pattern.exec(summary)?.[1] ?? fail('mesure du niveau illisible');
    return value === '-inf' ? -Infinity : Number(value);
  };
  return { lufs: read(/\bI:\s+(\S+) LUFS/), peak: read(/\bPeak:\s+(\S+) dBFS/) };
}

/**
 * Applique la chaîne puis amène le niveau dans le contrat, mesuré sur les deux fichiers encodés.
 * La sortie ne change que lorsque les deux formats sont prêts.
 */
function render(row, chain, out) {
  const treated = through(trim(decode(master(row))), [...chain, `aresample=${RATE}`]);
  const before = measure(treated).lufs;
  if (!(before > -70)) fail('muette après la chaîne');
  let gain = TARGET - before, ceiling = -5.6;
  const temp = mkdtempSync(join(out, '.finish-'));
  try {
    for (let pass = 1; ; pass++) {
      const limit = 10 ** (ceiling / 20);
      const level = through(treated, [`volume=${gain.toFixed(3)}dB`, 'aresample=192000',
        `alimiter=limit=${limit.toFixed(5)}:attack=4:release=55:level=0:latency=1`, `aresample=${RATE}`]);
      const results = FORMATS.map(([extension, ...codec]) => {
        const file = join(temp, `${row.id}.${extension}`);
        ffmpeg(['-v', 'error', ...PCM_IN, ...BARE, ...codec, `file:${file}`], bytesOf(level));
        return { file, name: `${row.id}.${extension}`, ...measure(decode(file)) };
      });
      if (results.every((r) => r.lufs >= QUIETEST && r.lufs <= LOUDEST && r.peak < PEAK)) {
        for (const { file, name } of results) renameSync(file, join(out, name));
        return;
      }
      const lufs = results.reduce((total, r) => total + r.lufs, 0) / results.length;
      const peak = Math.max(...results.map((r) => r.peak));
      if (pass === PASSES || !Number.isFinite(lufs)) {
        fail(`hors contrat : ${results.map((r) => `${r.name} ${r.lufs} LUFS, ${r.peak} dBTP`).join(' ; ')}`);
      }
      if (peak >= PEAK) ceiling = Math.max(-18, ceiling - (peak - PEAK + 0.2));
      gain += TARGET - lufs;
    }
  } finally {
    rmSync(temp, { recursive: true, force: true });
  }
}

function finish(rows, given, { log, warn }) {
  const effects = loadEffects(given.effects[0]);
  const work = rows.map((row) => [row, chainFor(effects, row)]); // toutes les chaînes avant le premier fichier
  const out = resolve(given.out[0]);
  mkdirSync(out, { recursive: true });
  if (existsSync(MASTERS)) {
    const real = realpathSync(out), kept = realpathSync(MASTERS);
    if (real === kept || real.startsWith(kept + sep)) fail('--out ne peut pas être le dossier des originaux.');
  }
  let done = 0;
  for (const [row, chain] of work) {
    try {
      if (!existsSync(master(row))) fail('aucun original pour ce texte : faire « make »');
      render(row, chain, out);
      done++;
    } catch (error) {
      warn(`${row.id} : ${error.message}. Rien d'écrit ; une sortie précédente reste telle quelle.`);
    }
  }
  log(`Finies : ${done} sur ${work.length}, en Ogg et MP3, sous ${out}`);
  return done === work.length ? 0 : 1;
}

// ---- Commandes ----

/** Rend le code de sortie. `sleep` ne sert qu'aux essais. */
export async function run(argv, { env = process.env, log = console.log, warn = console.error, sleep = delay } = {}) {
  try {
    const [command, ...rest] = argv;
    if (!Object.hasOwn(OPTIONS, command ?? '')) fail(command ? `Commande inconnue : ${command}.\n${USAGE}` : USAGE);
    const given = parseOptions(command, rest);
    const table = loadTable(given.table[0]);
    if (command === 'check') {
      if (given.effects) {
        const effects = loadEffects(given.effects[0]);
        table.forEach((row) => chainFor(effects, row));
        for (const [people, entry] of Object.entries(effects)) {
          for (const name of Object.keys(entry.speaker ?? {})) {
            if (!table.some((row) => row.people === people && row.speaker === name)) log(`À vérifier : aucune réplique ${people} pour le rôle « ${name} » des effets.`);
          }
        }
      }
      log(`Table correcte : ${table.length} répliques.${given.effects ? ' Effets corrects.' : ''}`);
      return 0;
    }
    const rows = select(table, given), context = { env, log, warn, sleep };
    if (command === 'plan') return await plan(rows, context);
    if (command === 'make') return await make(rows, given, context);
    return finish(rows, given, context);
  } catch (error) {
    warn(redact(error.message));
    return 1;
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(realpathSync(process.argv[1])).href) process.exitCode = await run(process.argv.slice(2));
