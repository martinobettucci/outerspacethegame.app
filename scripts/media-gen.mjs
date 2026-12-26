#!/usr/bin/env node
// @spec docs/BACKLOG.md#O6-84 | docs/BACKLOG.md#O6-75 | docs/BACKLOG.md#O6-77 | docs/BACKLOG.md#O6-78 | docs/DAT.md §14.105, §14.130 | CLAUDE_PROJECT.md
// Images et voix par le crédit API d'OpenAI, sous un plafond de 20 $ sur sept jours glissants.
// Un appel compte sept jours à partir de sa réservation. Le registre garde tout. Node seul.
// Il doit aussi tenir dans la bourse OpenAI, partagée avec les agents Codex (openai-purse.mjs).
// Usage : node scripts/media-gen.mjs status
//         node scripts/media-gen.mjs image --prompt-file F --out O --mission M [--size S] [--quality Q] [--transparent] [--ref image]…
//         node scripts/media-gen.mjs voice --text-file F --out O --mission M [--voice V] [--instructions-file F]
import { randomUUID } from 'node:crypto';
import { closeSync, fchmodSync, fsyncSync, lstatSync, mkdirSync, openSync, readFileSync, realpathSync, statSync, writeFileSync } from 'node:fs';
import http from 'node:http';
import https from 'node:https';
import { homedir } from 'node:os';
import { basename, dirname, extname, join, resolve, sep } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { pathToFileURL } from 'node:url';
import { balance, readOutside, readPurse, until } from './openai-purse.mjs';

// Montants en millionièmes de dollar : des entiers, sans arrondi. Aucune variable ni option ne change le plafond.
export const LIMIT = 20_000_000;
export const WINDOW_DAYS = 7;
const WEEK = WINDOW_DAYS * 24 * 3_600_000; // la fenêtre du plafond, en millisecondes
const TEXT_IN = 5, IMAGE_IN = 8, IMAGE_OUT = 30; // par jeton
const PER_REFERENCE = 100_000, MOST_CHARACTERS = 4096, FIVE_MINUTES = 300_000;
const PER_CHARACTER = 100, PER_INSTRUCTION_BYTE = 1, LEAST_VOICE = 1000;
export const VOICE_MODEL = 'gpt-4o-mini-tts';
const SIZES = ['1024x1024', '1536x1024', '1024x1536'];
/** Jetons de sortie publiés : 1024x1024, puis les deux autres tailles. */
const OUTPUT_TOKENS = { low: [824, 664], medium: [1449, 1132], high: [1756, 1372], xhigh: [3122, 2459], max: [7024, 5488] };

const USAGE = `Usage : node scripts/media-gen.mjs status
        node scripts/media-gen.mjs image --prompt-file F --out O --mission M [--size ${SIZES.join('|')}] [--quality ${Object.keys(OUTPUT_TOKENS).join('|')}] [--transparent] [--ref image]
        node scripts/media-gen.mjs voice --text-file F --out O --mission M [--voice cedar] [--instructions-file F]`;
/** Date d'un appel, telle que le script l'écrit : ISO 8601 en temps universel. */
const DATE = /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(\.\d+)?Z$/;
/** Options admises par commande, avec leur nombre maximal. 0 : un drapeau sans valeur. */
const OPTIONS = {
  status: {},
  image: { 'prompt-file': 1, out: 1, mission: 1, size: 1, quality: 1, transparent: 0, ref: 4 },
  voice: { 'text-file': 1, out: 1, mission: 1, voice: 1, 'instructions-file': 1 },
};

const fail = (message) => { throw new Error(message); };
const dollars = (micro) => `${(micro / 1e6).toFixed(4)} $`;
const oneLine = (text) => text.replace(/[\x00-\x1f\x7f-\x9f]+/g, ' ');

/** Efface la clé et tout ce qui y ressemble. */
export function redact(text, key) {
  const clean = key ? String(text).split(key).join('[clé effacée]') : String(text);
  return clean.replace(/(?<![A-Za-z0-9])sk-[\w*.-]{4,}/g, '[clé effacée]').replace(/Bearer\s+\S+/gi, 'Bearer [clé effacée]');
}

function parseOptions(args, known) {
  const found = {};
  for (let i = 0; i < args.length; i++) {
    const name = args[i].startsWith('--') ? args[i].slice(2) : null;
    if (name === null || !Object.hasOwn(known, name)) fail(`Option inconnue : ${args[i]}.\n${USAGE}`);
    if (known[name] === 0) { found[name] = true; continue; }
    const value = args[++i];
    if (!value || value.startsWith('--')) fail(`--${name} attend une valeur.`);
    (found[name] ??= []).push(value);
    if (found[name].length > known[name]) fail(`--${name} : ${known[name] === 1 ? 'une seule fois' : `${known[name]} fois au plus`}.`);
  }
  return found;
}

// ---- Registre et verrou ----

/** Dossier de la clé, du registre et du verrou. */
export const mediaHome = (env) => resolve(env.ATG_MEDIA_HOME || join(homedir(), '.config/atg-media'));

/**
 * Lit le registre. Une ligne douteuse interdit toute dépense : le total serait faux.
 * `spent` et `reserved` : les appels réservés depuis moins de sept jours, ceux que le plafond compte.
 * `total` : la dépense de toujours, réservations gardées comprises.
 */
export function readLedger(file, now = Date.now()) {
  let text = '';
  try { text = readFileSync(file, 'utf8'); } catch (error) {
    if (error.code !== 'ENOENT') fail(`Registre illisible (${error.code}) : ${file}. Aucune dépense tant qu'il n'est pas lisible.`);
  }
  const damaged = (line) => fail(`Registre abîmé, ligne ${line} : ${file}. Aucune dépense avant réparation à la main.`);
  const lines = text.split('\n'), calls = new Map();
  if (lines.pop() !== '') damaged(lines.length + 1);
  lines.forEach((line, index) => {
    let entry;
    try { entry = JSON.parse(line); } catch { damaged(index + 1); }
    if (typeof entry?.id !== 'string' || !entry.id || !Number.isSafeInteger(entry.microUsd) || entry.microUsd < 0) damaged(index + 1);
    // Sans date sûre, un appel pourrait sortir du plafond : la ligne est abîmée.
    if (typeof entry.at !== 'string' || !DATE.test(entry.at) || !(Date.parse(entry.at) <= now + FIVE_MINUTES)) damaged(index + 1);
    const call = calls.get(entry.id);
    if (entry.type === 'reserve' && !call && entry.microUsd > 0) calls.set(entry.id, { ...entry, paid: null });
    else if (entry.type === 'settle' && call && call.paid === null) call.paid = entry.microUsd;
    else damaged(index + 1);
  });
  const all = [...calls.values()], recent = all.filter((c) => now - Date.parse(c.at) < WEEK);
  const paid = (c) => c.paid ?? 0, held = (c) => (c.paid === null ? c.microUsd : 0);
  const sum = (list, amount) => list.reduce((total, c) => total + amount(c), 0);
  return {
    spent: sum(recent, paid),
    reserved: sum(recent, held),
    total: sum(all, (c) => paid(c) + held(c)),
    calls: all,
  };
}

/** Date à laquelle `need` millionièmes sortent des sept jours, à la minute supérieure. */
function freedAt(calls, need, now) {
  let freed = 0;
  for (const call of calls.map((c) => ({ at: Date.parse(c.at), microUsd: c.paid ?? c.microUsd })).sort((a, b) => a.at - b.at)) {
    if (now - call.at >= WEEK) continue;
    freed += call.microUsd;
    if (freed >= need) return new Date(Math.ceil((call.at + WEEK) / 60_000) * 60_000).toLocaleString('fr-FR', { dateStyle: 'short', timeStyle: 'short' });
  }
  return null;
}

/**
 * Exécute `action` seul sur le registre. Le verrou est celui du fichier SQLite `lock.db` :
 * le système le rend quand son porteur meurt, il n'y a donc jamais de verrou abandonné à deviner.
 */
function locked(home, action) {
  let db;
  try {
    db = new DatabaseSync(join(home, 'lock.db'));
    db.exec('PRAGMA busy_timeout = 10000');
    db.exec('BEGIN IMMEDIATE');
  } catch (error) {
    db?.close();
    fail(`Verrou du registre indisponible (${error.message}). Un autre lancement le tient peut-être : réessayer.`);
  }
  try { return action(); } finally { db.close(); }
}

function append(home, entry) {
  const fd = openSync(join(home, 'ledger.jsonl'), 'a', 0o600);
  try {
    fchmodSync(fd, 0o600);
    writeFileSync(fd, `${JSON.stringify(entry)}\n`);
    fsyncSync(fd);
  } finally { closeSync(fd); }
}

/** Ce que le plafond laisse encore, lu sous le verrou. */
export function creditLeft(home) {
  const { spent, reserved } = locked(home, () => readLedger(join(home, 'ledger.jsonl')));
  return Math.max(0, LIMIT - spent - reserved);
}

/** Inscrit le coût le plus haut avant l'appel, ou refuse. `outside` : la bourse hors registre, ou son erreur. */
function reserve(home, call, outside, result) {
  return locked(home, () => {
    const now = Date.now();
    const { spent, reserved, calls } = readLedger(join(home, 'ledger.jsonl'), now);
    const need = spent + reserved + call.microUsd - LIMIT;
    if (need > 0) {
      result.limit = true;
      const when = call.microUsd > LIMIT ? 'Cet appel dépasse à lui seul le plafond : le réduire.' : `Assez de crédit revient le ${freedAt(calls, need, now)}.`;
      fail(`Plafond de ${dollars(LIMIT)} sur sept jours : dépensé ${dollars(spent)}, réservé ${dollars(reserved)}, cet appel ${dollars(call.microUsd)}. ${when} Aucune requête envoyée.`);
    }
    if (outside instanceof Error) fail(`Bourse OpenAI fermée : ${outside.message}. Aucune requête envoyée.`);
    const purse = balance(now, calls, outside);
    if (purse.spent + call.microUsd > purse.limit) {
      result.purse = true;
      fail(`Bourse OpenAI de ${dollars(purse.limit)} jusqu'au ${until(purse.to)} : dépensé ou réservé ${dollars(purse.spent)}, cet appel ${dollars(call.microUsd)}. Aucune requête envoyée.`);
    }
    const id = randomUUID();
    append(home, { type: 'reserve', id, at: new Date(now).toISOString(), ...call });
    return id;
  });
}

const settle = (home, id, microUsd) => locked(home, () => append(home, { type: 'settle', id, at: new Date().toISOString(), microUsd }));

// ---- Contrôles avant la dépense ----

function readKey(home) {
  const file = join(home, 'openai.key');
  let mode, key;
  try {
    mode = statSync(file).mode;
    key = readFileSync(file, 'utf8').trim();
  } catch (error) {
    fail(`Clé illisible (${error.code}) : ${file}. La poser là, lisible par toi seul (chmod 600).`);
  }
  if (mode & 0o077) fail(`Clé lisible par d'autres : ${file}. Faire « chmod 600 » dessus. Rien n'a été envoyé.`);
  if (!/^[\x21-\x7e]+$/.test(key)) fail(`Clé vide ou mal formée : ${file}. Une seule ligne, sans espace.`);
  return key;
}

/** Chemin réel de la sortie : nouveau fichier, dans le `.tmp/` du dépôt, liens symboliques suivis. */
function checkOutput(path, root) {
  const out = resolve(path), area = join(root, '.tmp');
  let realArea, parent;
  try {
    realArea = realpathSync(area);
    parent = realpathSync(dirname(out));
  } catch { fail(`Dossier de sortie absent : ${dirname(out)}. Le créer sous ${area}.`); }
  if (parent !== realArea && !parent.startsWith(realArea + sep)) fail(`Sortie hors de .tmp/ : ${path}. Choisir un chemin sous ${area}.`);
  if (path.endsWith(sep)) fail(`--out attend un fichier, pas un dossier : ${path}.`);
  const target = join(parent, basename(out));
  try { lstatSync(target); } catch (error) {
    if (error.code === 'ENOENT') return target;
    fail(`Sortie inutilisable (${error.code}) : ${path}.`);
  }
  return fail(`La sortie existe déjà : ${path}. Choisir un autre nom.`);
}

/** Seule une adresse de cette machine peut remplacer le service : la clé ne part nulle part ailleurs. */
export function serviceBase(env) {
  const value = env.ATG_MEDIA_BASE;
  if (value === undefined) return 'https://api.openai.com';
  if (!/^http:\/\/127\.0\.0\.1(:\d{1,5})?\/?$/.test(value)) fail('ATG_MEDIA_BASE refusée : seule « http://127.0.0.1:port » est admise. La retirer pour le vrai service.');
  return value.replace(/\/$/, '');
}

function readInput(path, asText = true) {
  let bytes;
  try { bytes = readFileSync(path); } catch (error) { fail(`Fichier illisible (${error.code}) : ${path}.`); }
  if (!asText) return bytes;
  const text = bytes.toString('utf8').trim();
  return text || fail(`Fichier vide : ${path}.`);
}

// ---- Les deux services ----

const isPng = (bytes) => bytes.subarray(0, 8).equals(Buffer.from('89504e470d0a1a0a', 'hex'));
const isMp3 = (bytes) => bytes.subarray(0, 3).toString('latin1') === 'ID3' || (bytes[0] === 0xff && (bytes[1] & 0xe0) === 0xe0);

function imageType(bytes) {
  if (isPng(bytes)) return ['png', 'image/png'];
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return ['jpg', 'image/jpeg'];
  if (bytes.toString('latin1', 0, 4) === 'RIFF' && bytes.toString('latin1', 8, 12) === 'WEBP') return ['webp', 'image/webp'];
  return null;
}

/** Coût réel d'après `usage`, ou `null` s'il manque une donnée : la réservation reste alors. */
export function imageCost(usage) {
  const count = (value) => Number.isSafeInteger(value) && value >= 0;
  const output = usage?.output_tokens;
  if (!count(output) || output === 0) return null;
  const details = usage.input_tokens_details, total = usage.input_tokens;
  let input;
  if (details) {
    const { text_tokens: text, image_tokens: image } = details;
    if (!count(text) || !count(image)) return null;
    // Des jetons d'entrée non détaillés se comptent au prix le plus haut.
    input = text * TEXT_IN + image * IMAGE_IN + Math.max(0, (count(total) ? total : 0) - text - image) * IMAGE_IN;
  } else {
    if (!count(total)) return null;
    input = total * IMAGE_IN;
  }
  const cost = input + output * IMAGE_OUT;
  return Number.isSafeInteger(cost) ? cost : null;
}

async function imageJob(given) {
  const size = given.size?.[0] ?? SIZES[0], quality = given.quality?.[0] ?? 'medium';
  if (!SIZES.includes(size)) fail(`--size : ${SIZES.join(', ')}.`);
  if (!Object.hasOwn(OUTPUT_TOKENS, quality)) fail(`--quality : ${Object.keys(OUTPUT_TOKENS).join(', ')}.`);
  const prompt = readInput(given['prompt-file'][0]);
  const refs = (given.ref ?? []).map((path) => {
    const bytes = readInput(path, false);
    return { bytes, type: imageType(bytes) ?? fail(`Référence refusée : ${path}. PNG, JPEG ou WebP.`) };
  });
  const fields = { model: 'gpt-image-2.6-sunburst', prompt, size, quality, n: 1, output_format: 'png', ...(given.transparent && { background: 'transparent' }) };
  const job = {
    microUsd: OUTPUT_TOKENS[quality][size === SIZES[0] ? 0 : 1] * IMAGE_OUT + Buffer.byteLength(prompt) * TEXT_IN + refs.length * PER_REFERENCE,
    path: '/v1/images/generations', type: 'application/json', body: Buffer.from(JSON.stringify(fields)),
    read(body) {
      let answer;
      try { answer = JSON.parse(body.toString('utf8')); } catch { return { bytes: null, microUsd: null }; }
      const data = answer?.data?.[0]?.b64_json;
      const bytes = typeof data === 'string' ? Buffer.from(data, 'base64') : null;
      return { bytes: bytes && isPng(bytes) ? bytes : null, microUsd: imageCost(answer?.usage) };
    },
  };
  if (!refs.length) return job;
  const form = new FormData();
  for (const [name, value] of Object.entries(fields)) form.append(name, String(value));
  refs.forEach(({ bytes, type: [extension, mime] }, i) => form.append('image[]', new Blob([bytes], { type: mime }), `ref-${i + 1}.${extension}`));
  const encoded = new Response(form);
  return { ...job, path: '/v1/images/edits', type: encoded.headers.get('content-type'), body: Buffer.from(await encoded.arrayBuffer()) };
}

/** Coût d'une réplique : le texte, la consigne et un minimum (DAT §14.130). */
export const voiceCost = (text, instructions = '') =>
  Math.max(LEAST_VOICE, text.length * PER_CHARACTER + Buffer.byteLength(instructions) * PER_INSTRUCTION_BYTE);

function voiceJob(given) {
  const voice = given.voice?.[0] ?? 'cedar';
  if (!/^[a-z]+$/.test(voice)) fail('--voice : un nom de voix en minuscules, par exemple cedar.');
  const input = readInput(given['text-file'][0]);
  const instructions = given['instructions-file'] && readInput(given['instructions-file'][0]);
  if (input.length > MOST_CHARACTERS) fail(`Texte trop long : ${input.length} caractères pour ${MOST_CHARACTERS} au plus. Le couper.`);
  if (instructions?.length > MOST_CHARACTERS) fail(`Consignes trop longues : ${instructions.length} caractères pour ${MOST_CHARACTERS} au plus.`);
  // Le service ne rend aucune consommation : la réservation est le coût.
  const microUsd = voiceCost(input, instructions);
  return {
    microUsd, path: '/v1/audio/speech', type: 'application/json',
    body: Buffer.from(JSON.stringify({ model: VOICE_MODEL, input, voice, instructions, response_format: 'mp3' })),
    read: (body) => ({ bytes: isMp3(body) ? body : null, microUsd }),
  };
}

/**
 * Un seul envoi, sans nouvel essai. `node:http` ne suit aucune redirection, et `agent: false`
 * écarte le mandataire des variables d'environnement. Une coupure après l'en-tête garde le statut.
 */
function post(url, headers, body, timeoutMs) {
  return new Promise((done, reject) => {
    const signal = AbortSignal.timeout(timeoutMs);
    const why = (error) => (signal.aborted ? new Error('délai dépassé') : error);
    let answered = false;
    const request = (url.protocol === 'https:' ? https : http).request(url, { method: 'POST', agent: false, signal, headers: { ...headers, 'Content-Length': body.length } }, (response) => {
      answered = true;
      const chunks = [];
      const end = () => done({ status: response.statusCode, headers: response.headers, cut: !response.complete, body: Buffer.concat(chunks) });
      response.on('data', (chunk) => chunks.push(chunk));
      response.on('error', end);
      response.on('end', end);
      response.on('close', end);
    });
    request.on('error', (error) => { if (!answered) reject(why(error)); });
    request.end(body);
  });
}

function serviceMessage(body, key) {
  let message = body.toString('utf8');
  try { message = String(JSON.parse(message).error.message); } catch { /* le texte brut suffit */ }
  // Effacer avant de couper : une clé coupée en deux ne serait plus reconnue.
  return oneLine(redact(message, key)).slice(0, 300) || 'sans message';
}

// ---- Commandes ----

async function generate(command, given, { env, home, root, timeoutMs, log, warn, result }) {
  const source = command === 'image' ? 'prompt-file' : 'text-file';
  for (const name of [source, 'out', 'mission']) if (!given[name]) fail(`--${name} manque.\n${USAGE}`);
  const job = command === 'image' ? await imageJob(given) : voiceJob(given);
  const target = checkOutput(given.out[0], root);
  const url = new URL(serviceBase(env) + job.path);
  const key = readKey(home);
  // Lu avant le verrou : lire OpenCode est long, et le verrou ne protège que le registre.
  const outside = await readOutside({ env, home, now: Date.now() }).catch((error) => error);
  const id = reserve(home, { kind: command, mission: redact(oneLine(given.mission[0]), key).slice(0, 200), out: target, microUsd: job.microUsd }, outside, result);
  result.id = id;
  const kept = `La réservation de ${dollars(job.microUsd)} reste comptée. Voir « status » avant de relancer.`;

  let answer;
  try {
    answer = await post(url, { Authorization: `Bearer ${key}`, 'Content-Type': job.type }, job.body, timeoutMs);
  } catch (error) {
    fail(`Service coupé ou muet (${redact(error.message, key)}). ${kept}`);
  }
  const { status, headers, cut, body } = answer;
  result.status = status;
  const wait = headers['retry-after'];
  if (/^\d+$/.test(wait ?? '')) result.retryAfter = Number(wait);
  if (status >= 400 && status < 500) {
    settle(home, id, 0);
    fail(`Refusé par le service (${status}) : ${serviceMessage(body, key)}. Rien n'est compté : corriger puis relancer.`);
  }
  if (cut) fail(`Réponse coupée (${status}). ${kept}`);
  if (status !== 200) fail(`Erreur du service (${status}) : ${serviceMessage(body, key)}. ${kept}`);

  const { bytes, microUsd } = job.read(body);
  if (microUsd !== null) {
    try { settle(home, id, microUsd); } catch (error) { warn(redact(`Coût réel non inscrit : ${error.message} La réservation reste.`, key)); }
  }
  const counted = microUsd === null ? `${dollars(job.microUsd)} réservés et gardés, faute de consommation lisible` : `${dollars(microUsd)} comptés`;
  if (!bytes) fail(`Réponse abîmée : aucun fichier écrit. Coût : ${counted}.`);
  let written = target;
  try { writeFileSync(written, bytes, { flag: 'wx' }); } catch (error) {
    // Le résultat est payé : un nom apparu entre-temps ne doit pas le faire perdre.
    if (error.code !== 'EEXIST') fail(`Écriture impossible (${error.code}) : ${target}. Coût : ${counted}.`);
    written = `${target}.${id}${extname(target)}`;
    writeFileSync(written, bytes, { flag: 'wx' });
  }
  result.written = written;
  log(redact(`Écrit : ${written}\nCoût : ${counted}. À regarder ou écouter avant d'entrer dans le jeu.`, key));
}

async function status({ env, home, log }) {
  const purse = await readPurse({ env, media: { mediaHome, readLedger } });
  const { spent, reserved, total, calls } = locked(home, () => readLedger(join(home, 'ledger.jsonl')));
  log(`Dépensé : ${dollars(spent)} · réservé : ${dollars(reserved)} · reste : ${dollars(Math.max(0, LIMIT - spent - reserved))} sur ${dollars(LIMIT)} sur sept jours`);
  log(`Depuis le début : ${dollars(total)}, réservations gardées comprises`);
  if (purse.closed) log(`Crédit OpenAI : bourse fermée, ${purse.closed}. Aucun appel ne partira.`);
  else {
    const left = Math.max(0, Math.min(LIMIT - spent - reserved, Math.round(purse.left * 1e6)));
    log(`Crédit OpenAI : ${dollars(Math.round(purse.spent * 1e6))} sur ${dollars(purse.limit * 1e6)}, jusqu'au ${until(purse.to)}. Reste pour les images et voix : ${dollars(left)}`);
  }
  for (const call of calls.slice(-10)) {
    const cost = call.paid === null ? `réservé ${dollars(call.microUsd)}` : call.paid === 0 ? 'refusé, rien' : `payé ${dollars(call.paid)}`;
    log(redact(oneLine(`${call.at}  ${call.kind}  ${call.mission}  ${cost}  ${call.out}`)));
  }
}

/**
 * Rend le code de sortie. `timeoutMs` ne sert qu'aux essais : la ligne de commande attend cinq minutes.
 * `result` est rempli pour un appelant : `id` dès qu'une requête est réservée, puis `status`,
 * `retryAfter` (secondes demandées), `written`, `limit` quand le plafond refuse, ou `purse` quand c'est la bourse.
 */
export async function run(argv, { env = process.env, timeoutMs = FIVE_MINUTES, log = console.log, warn = console.error, result = {} } = {}) {
  try {
    const [command, ...rest] = argv;
    if (!Object.hasOwn(OPTIONS, command ?? '')) fail(command ? `Commande inconnue : ${command}.\n${USAGE}` : USAGE);
    const given = parseOptions(rest, OPTIONS[command]);
    const home = mediaHome(env);
    mkdirSync(home, { recursive: true, mode: 0o700 });
    const context = { env, home, root: join(import.meta.dirname, '..'), timeoutMs, log, warn, result };
    if (command === 'status') await status(context);
    else await generate(command, given, context);
    return 0;
  } catch (error) {
    warn(redact(error.message));
    return 1;
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(realpathSync(process.argv[1])).href) process.exitCode = await run(process.argv.slice(2));
