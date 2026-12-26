#!/usr/bin/env node
// @spec docs/BACKLOG.md#O6-84 | docs/BACKLOG.md#O6-82 | docs/DAT.md §14.87
// Coût calculé de Codex par l'API, d'après les journaux de son propre dossier. Lit seulement
// les fichiers sessions/**/*.jsonl : jamais auth.json ni un autre fichier de ce dossier.
// Usage : node scripts/codex-credit.mjs [dossier de Codex]
import { closeSync, openSync, readSync, readdirSync, statSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

/** Prix publiés, en dollars par million de jetons, relevés le 2026-12-26.
 * `long` vaut pour une réponse de plus de 272 000 jetons d'entrée. */
export const PRICES = {
  read: '2026-12-26',
  longAbove: 272_000,
  models: {
    'gpt-6.3-astra': {
      short: { input: 8, cached: 0.4, write: 10, output: 40 },
      long: { input: 16, cached: 0.8, write: 20, output: 60 },
    },
  },
};

const WEEK = 7 * 24 * 3_600_000;
/** Une dernière ligne sans fin, dans un fichier plus ancien, ne s'écrira plus. */
const WRITING = 60_000;
const USAGE_MARK = '"token_usage_record"', META_MARK = '"session_meta"';
const known = new Map();

/** Coût d'une réponse en dollars, `null` si son modèle n'a pas de prix. */
export function costOf(model, usage) {
  if (!Object.hasOwn(PRICES.models, model)) return null;
  const price = PRICES.models[model][usage.input > PRICES.longAbove ? 'long' : 'short'];
  // Le raisonnement est déjà compté dans la sortie.
  return ((usage.input - usage.cached - usage.write) * price.input + usage.cached * price.cached
    + usage.write * price.write + usage.output * price.output) / 1e6;
}

const count = (n) => Number.isFinite(n) && n >= 0;

/** Réponse d'une ligne « token_usage_record », `null` si la ligne est abîmée. */
function record({ timestamp, payload }) {
  const at = Date.parse(timestamp), { model, response_id: id, usage } = payload ?? {};
  if (!Number.isFinite(at) || typeof model !== 'string' || typeof id !== 'string' || !usage) return null;
  const { input_tokens: input, cached_input_tokens: cached = 0, cache_write_input_tokens: write = 0, output_tokens: output } = usage;
  if (![input, cached, write, output].every(count) || cached + write > input) return null;
  return { at, id, model, input, cached, write, output };
}

/** `open` : la dernière ligne, sans retour à la ligne, peut être en cours d'écriture. */
function readLine(line, open, found) {
  if (!line.length) return;
  const broken = () => { found[open ? 'partial' : 'damaged'] = true; };
  if (line[0] !== 0x7b || line[line.length - 1] !== 0x7d) return broken();
  if (!line.includes(USAGE_MARK) && (found.cwd !== null || !line.includes(META_MARK))) return;
  let entry;
  try { entry = JSON.parse(line.toString('utf8')); } catch { return broken(); }
  if (entry.type === 'session_meta' && found.cwd === null && typeof entry.payload?.cwd === 'string') found.cwd = entry.payload.cwd;
  if (entry.type !== 'token_usage_record') return;
  const one = record(entry);
  if (one) found.records.push(one); else found.damaged = true;
}

/** Lit par blocs : un journal peut peser plusieurs dizaines de Mo. */
function readFile(file, size) {
  const found = { cwd: null, records: [], damaged: false, partial: false };
  const block = Buffer.alloc(Math.min(size, 1 << 20));
  const fd = openSync(file, 'r');
  try {
    let pieces = [], done = 0;
    while (done < size) {
      const length = readSync(fd, block, 0, Math.min(block.length, size - done), done);
      if (!length) break;
      done += length;
      const chunk = block.subarray(0, length);
      let from = 0;
      for (let end = chunk.indexOf(10); end >= 0; end = chunk.indexOf(10, from)) {
        const last = chunk.subarray(from, end);
        readLine(pieces.length ? Buffer.concat([...pieces, last]) : last, false, found);
        pieces = []; from = end + 1;
      }
      if (from < length) pieces.push(Buffer.from(chunk.subarray(from)));
    }
    if (pieces.length) readLine(Buffer.concat(pieces), true, found);
  } finally { closeSync(fd); }
  return found;
}

/** Journaux d'un dossier. Les liens ne sont pas suivis : ils pourraient mener ailleurs. */
function journals(folder, failed, files = []) {
  for (const entry of readdirSync(folder, { withFileTypes: true })) {
    const path = join(folder, entry.name);
    if (entry.isDirectory()) {
      try { journals(path, failed, files); } catch { failed(); }
    } else if (entry.isFile() && entry.name.endsWith('.jsonl')) files.push(path);
  }
  return files;
}

export const defaultHome = (home = homedir()) => join(home, '.config/atg-media/codex-home');

/** Sept jours glissants, mois en cours et total par dossier de travail, en dollars.
 * Un dossier absent vaut zéro. `orphan` : un manque qu'aucun dossier de travail ne porte.
 * Avec `since`, `period` donne en plus la dépense depuis cet instant. */
export function codexCredit(dir = defaultHome(), { now = Date.now(), since } = {}) {
  const report = { week: 0, month: 0, folders: {}, unknown: [], damaged: false, orphan: false, incomplete: false };
  if (since !== undefined) report.period = 0;
  const failed = () => { report.damaged = report.orphan = true; };
  let files = [];
  try { files = journals(join(dir, 'sessions'), failed).sort(); } catch (error) { if (error.code !== 'ENOENT') throw error; }
  const today = new Date(now), monthStart = new Date(today.getFullYear(), today.getMonth(), 1).getTime();
  const seen = new Set(), unknown = new Set();
  for (const file of files) {
    let found, info;
    try {
      info = statSync(file);
      const last = known.get(file);
      if (last?.size === info.size && last.mtimeMs === info.mtimeMs) found = last.found;
      else {
        found = readFile(file, info.size);
        known.set(file, { size: info.size, mtimeMs: info.mtimeMs, found });
      }
    } catch { known.delete(file); failed(); continue; }
    const damaged = found.damaged || (found.partial && now - info.mtimeMs > WRITING);
    const folder = found.cwd === null ? null : (report.folders[found.cwd] ??= { usd: 0, incomplete: false });
    if (damaged) {
      report.damaged = true;
      if (folder) folder.incomplete = true; else report.orphan = true;
    }
    for (const one of found.records) {
      if (seen.has(one.id)) continue;
      seen.add(one.id);
      const usd = costOf(one.model, one);
      if (usd === null) {
        unknown.add(one.model);
        if (folder) folder.incomplete = true;
        continue;
      }
      if (folder) folder.usd += usd;
      if (now - one.at < WEEK) report.week += usd;
      if (one.at >= monthStart) report.month += usd;
      if (since !== undefined && one.at >= since) report.period += usd;
    }
  }
  report.unknown = [...unknown].sort();
  report.incomplete = report.damaged || unknown.size > 0;
  return report;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try { console.log(JSON.stringify(codexCredit(process.argv[2]), null, 2)); }
  catch (error) { console.error(`[codex-credit] relevé impossible : ${error.message}`); process.exitCode = 1; }
}
