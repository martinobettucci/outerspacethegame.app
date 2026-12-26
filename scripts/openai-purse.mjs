// @spec docs/BACKLOG.md#O6-86 | docs/BACKLOG.md#O6-84 | docs/DAT.md §14.75, §14.105 | CLAUDE_PROJECT.md
// La bourse commune à tout ce qui est payé à OpenAI : seule source de ses nombres. Lit seulement.
// Images et voix (registre de media-gen), Codex CLI par l'API (ses journaux), modèles « openai » d'OpenCode.
import { execFile } from 'node:child_process';
import { join } from 'node:path';
import { codexCredit } from './codex-credit.mjs';

/** Montants en dollars. `since` : 26 décembre 2026, 21 h 31 à Paris. Sous `agentMinimum`, aucun agent ne part. */
export const PURSE = { zone: 'Europe/Paris', since: Date.parse('2026-12-26T21:31:00+01:00'), firstLimit: 35, limit: 100, day: 6, agentMinimum: 10 };
export const CODEX_MODEL = 'openai/gpt-6.3-astra#medium';
const DAY = 24 * 3_600_000;

const wall = new Intl.DateTimeFormat('en-US', { timeZone: PURSE.zone, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', second: 'numeric' });
const paris = (at) => Object.fromEntries(wall.formatToParts(at).map((p) => [p.type, Number(p.value)]));

/** Minuit à Paris. `month` part de zéro et peut déborder. Le changement d'heure ne tombe jamais le 6. */
function midnight(year, month, day) {
  const utc = Date.UTC(year, month, day), p = paris(utc);
  return 2 * utc - Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second);
}

/** Période en cours : de `from` à `to`, avec sa limite. Ne dépend pas du fuseau de la machine. */
export function period(now) {
  const start = paris(PURSE.since), firstEnd = midnight(start.year, start.month - (start.day < PURSE.day ? 1 : 0), PURSE.day);
  if (now < firstEnd) return { from: PURSE.since, to: firstEnd, limit: PURSE.firstLimit };
  return { ...monthly(now, PURSE.day), limit: PURSE.limit };
}

export function monthly(now, day) {
  const p = paris(now), month = p.month - (p.day < day ? 2 : 1);
  return { from: midnight(p.year, month, day), to: midnight(p.year, month + 1, day) };
}

export function parisDay(now, offset = 0) {
  const p = paris(now);
  return midnight(p.year, p.month - 1, p.day + offset);
}

export const until = (to) => `${new Date(to).toLocaleString('fr-FR', { timeZone: PURSE.zone, dateStyle: 'short', timeStyle: 'short' })} (Paris)`;

/** « --days N » d'OpenCode : N jours entiers à l'heure de la machine, aujourd'hui compris (vérifié sur OpenCode).
 * Le jour du début entre en entier : jamais moins que la période. */
export function statsDays(from, now) {
  const day = (at) => { const d = new Date(at); return Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()); };
  return Math.max(0, Math.round((day(now) - day(from)) / DAY)) + 1;
}

/** Dépense des modèles « openai », en dollars. Refuse un relevé douteux plutôt que de compter zéro. */
export function openaiCost(text, since) {
  return providerCost(text, since, 'openai');
}

export function providerCost(text, since, provider) {
  const { range, models } = JSON.parse(text);
  if (!Array.isArray(models)) throw new Error('relevé sans modèles');
  // OpenCode dit d'où il a compté : un relevé qui commence après la période en oublierait une partie.
  if (!Number.isFinite(range?.from) || range.from > since) throw new Error('relevé trop court');
  return models.reduce((sum, { model, cost, tokens }) => {
    if (typeof model?.providerID !== 'string' || !model.providerID.trim()) throw new Error('modèle sans fournisseur');
    if (model.providerID !== provider) return sum;
    // Des jetons sans coût : OpenCode ne connaît pas le prix.
    if (!Number.isFinite(cost) || cost < 0 || (cost === 0 && /[1-9]/.test(JSON.stringify(tokens ?? null)))) throw new Error(`modèle sans prix connu (${model.id})`);
    return sum + cost;
  }, 0);
}

export const stats = (env, days) => new Promise((done, fail) => {
  const child = execFile('opencode', ['stats', '--standalone', '--models', '--cost', '--json', '--days', String(days)],
    { env, timeout: 45_000, maxBuffer: 1 << 24 }, (error, out) => (error ? fail(error) : done(out)));
  child.stdin?.end();
});

/** Ce qui est payé hors du registre des images et voix. `home` : le dossier de media-gen.
 * Les erreurs ne portent aucun chemin : le tableau de bord les montre. */
export async function readOutside({ env, home, now }) {
  const { from } = period(now);
  let report;
  try { report = codexCredit(join(home, 'codex-home'), { now, since: from }); } catch { throw new Error('compte Codex illisible'); }
  if (report.incomplete) {
    throw new Error(`compte Codex incomplet (${report.unknown.length ? `modèle sans prix connu : ${report.unknown.join(', ')}` : 'fichier illisible ou ligne abîmée'})`);
  }
  let opencode;
  try { opencode = openaiCost(await stats(env, statsDays(from, now)), from); } catch (error) {
    throw new Error(`compte OpenCode illisible${error.message.startsWith('modèle sans prix') ? ` (${error.message})` : ''}`);
  }
  return { codex: report.period, opencode };
}

/** Somme de la période, en millionièmes de dollar. `calls` : ceux du registre, réservations comprises. */
export function balance(now, calls, outside) {
  const { from, to, limit } = period(now);
  const media = calls.filter((c) => Date.parse(c.at) >= from).reduce((sum, c) => sum + (c.paid ?? c.microUsd), 0);
  // Arrondi vers le haut, sans le bruit des nombres à virgule.
  const spent = media + Math.ceil((outside.codex + outside.opencode) * 1e6 - 1e-3);
  return { from, to, limit: limit * 1e6, spent };
}

/** La bourse en dollars. Un compte illisible la ferme : `closed` dit pourquoi, sans `spent` ni `left`.
 * `media` : media-gen se passe lui-même ; l'importer pendant qu'il s'exécute ne finirait jamais. */
export async function readPurse({ env = process.env, now = Date.now(), media } = {}) {
  const { from, to, limit } = period(now);
  try {
    const { mediaHome, readLedger } = media ?? await import('./media-gen.mjs');
    const home = mediaHome(env), outside = await readOutside({ env, home, now });
    let calls;
    try { ({ calls } = readLedger(join(home, 'ledger.jsonl'), now)); } catch { throw new Error('registre des images et voix illisible'); }
    const { spent } = balance(now, calls, outside);
    return { from, to, limit, spent: spent / 1e6, left: (limit * 1e6 - spent) / 1e6 };
  } catch (error) { return { from, to, limit, closed: error.message }; }
}
