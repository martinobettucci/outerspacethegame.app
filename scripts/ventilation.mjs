#!/usr/bin/env node
// @spec docs/BACKLOG.md#O6-89 | docs/BACKLOG.md#O6-86 | docs/BACKLOG.md#O6-87 | docs/BACKLOG.md#O6-84 | docs/BACKLOG.md#O6-80 | docs/BACKLOG.md#O6-55 | docs/BACKLOG.md#O6-57 | docs/BACKLOG.md#O6-62 | docs/BACKLOG.md#O6-63 | docs/BACKLOG.md#O6-67 | docs/BACKLOG.md#O6-69 | docs/BACKLOG.md#O6-70 | docs/BACKLOG.md#O6-77 | docs/BACKLOG.md#O6-79 | docs/DAT.md §14.75, §14.94, §14.105 | CLAUDE_PROJECT.md
// Dit quoi lancer et par quelle voie. Lit seulement, ne lance rien.
// Usage : node scripts/ventilation.mjs [--json] [--memoire-go=N] [--echecs-gemini=N]
import { execFile } from 'node:child_process';
import { closeSync, openSync, readdirSync, readFileSync, readSync, statSync } from 'node:fs';
import { cpus, homedir, loadavg } from 'node:os';
import { join, resolve, sep } from 'node:path';
import { pathToFileURL } from 'node:url';
import { snapshot, takesPlace } from './dashboard.mjs';
import { CODEX_MODEL, PURSE, monthly, parisDay, providerCost, readPurse, stats, until } from './openai-purse.mjs';

/** Racine du projet. Un clone sous `.tmp/` lit le registre et les missions du projet qui le contient. */
export function projectRoot(folder) {
  const cut = folder.indexOf(`${sep}.tmp${sep}`);
  return cut < 0 ? folder : folder.slice(0, cut);
}
const ROOT = projectRoot(resolve(import.meta.dirname, '..'));

const MIN = 60_000, WEEK = 7 * 24 * 60 * MIN;
export const LIMITS = {
  stop5h: 90, tight5h: 85, long5h: 75,
  stopWeekLeft: 8, tightWeekLeft: 15, otherWeekLeft: 5,
  budgetMonth: 100, budgetDay: 7, budgetWeek: 20, budgetHaikuOnly: 80, budgetStop: 95,
  codexApi: 85, geminiFailures: 2,
  agents: { claude: 4, codex: 4, opencode: 4 }, deepseek: 1, qwen: 1, gemini: 1,
};

/** Dernière ligne de chaque relevé. */
export const REMINDER = 'À écrire dans la conversation, au lancement et à l’intégration : ce relevé, la charge estimée puis réelle, la suite de chaque place libre.';

/** « Dec 25, 6:50pm », heure locale. L'année est celle qui rend la date proche. */
export function parseReset(text, now) {
  const m = /(\w{3}) (\d+), (\d+)(?::(\d+))?(am|pm)/.exec(text ?? '');
  if (!m) return null;
  const hour = (Number(m[3]) % 12) + (m[5] === 'pm' ? 12 : 0);
  const at = (year) => new Date(`${m[1]} ${m[2]}, ${year} ${hour}:${m[4] ?? '00'}`).getTime();
  const year = new Date(now).getFullYear();
  const t = at(year) < now - WEEK ? at(year + 1) : at(year);
  return Number.isFinite(t) ? t : null;
}

export function parseClaude(text, now) {
  const line = (name) => text.split('\n').find((l) => l.startsWith(name)) ?? '';
  const used = (l) => { const m = /(\d+(?:\.\d+)?)% used/.exec(l); return m ? Number(m[1]) : null; };
  const session = line('Current session'), week = line('Current week (all models)');
  if (used(session) === null || used(week) === null) return null;
  return {
    used5h: used(session), reset5h: parseReset(session.split('resets')[1], now),
    usedWeek: used(week), resetWeek: parseReset(week.split('resets')[1], now),
  };
}

/** Lignes du premier tableau du registre. Une livraison en attente s'écrit « livré ». */
export function parseMissions(text) {
  const table = text.split('\n## ')[0].split('\n').filter((l) => l.startsWith('|'));
  if (table.length < 2 || !table[0].includes('État') || !table[1].startsWith('|-')) return null;
  const rows = table.slice(2);
  const states = rows.map((l) => l.split('|').at(-2).trim().toLowerCase());
  const waiting = states.filter((s) => s.startsWith('livré')).length;
  return { waiting, running: states.length - waiting };
}

/** Les agents Codex par OpenCode, sur la bourse OpenAI. Sans `running`, les places ne sont pas jugées ; `null` : illisibles. */
export function codexOpenCode({ now, codex, purse, running }) {
  const L = LIMITS;
  const free = running === undefined ? 1 : running ? L.agents.opencode - running.opencode - (running.delivered?.opencode ?? 0) : 0;
  const reason = codex && (codex.reset <= now || codex.used <= L.codexApi) ? `le forfait Codex d’abord, jusqu’à ${L.codexApi} % consommés`
    : !purse || purse.closed ? `bourse OpenAI fermée, ${purse?.closed ?? 'compte non relevé'}`
    : purse.left < PURSE.agentMinimum ? `moins de ${PURSE.agentMinimum} $ dans la bourse OpenAI`
    : free <= 0 ? (running ? 'les places d’OpenCode sont prises' : 'agents en cours illisibles') : null;
  return { state: reason ? 'ferme' : 'ouvert', reason };
}

/** Huit dates couvrent les sept jours glissants. Les cumuls plus courts ne
 * servent qu'à trouver le premier jour où le cumul repassera sous la limite. */
export async function readApi(now, env = process.env) {
  const { from, to } = monthly(now, LIMITS.budgetDay);
  const days = Math.round((parisDay(now) - from) / 86400000) + 1;
  const readings = new Map();
  const cost = (n) => {
    if (!readings.has(n)) readings.set(n, stats({ ...env, TZ: PURSE.zone }, n)
      .then((text) => providerCost(text, parisDay(now, 1 - n), 'anthropic')).catch(() => null));
    return readings.get(n);
  };
  const [spent, spentWeek] = await Promise.all([cost(days), cost(8)]);
  let weekReturn = null;
  if (spentWeek >= LIMITS.budgetWeek) {
    for (let n = 7; n >= 0; n--) {
      const remaining = n ? await cost(n) : 0;
      if (remaining === null) break;
      if (remaining < LIMITS.budgetWeek) {
        weekReturn = parisDay(now, 8 - n);
        break;
      }
    }
  }
  return { spent, spentWeek, monthReturn: to, weekReturn };
}

const validCost = (n) => Number.isFinite(n) && n >= 0;
export function apiReason({ spent, spentWeek, monthReturn, weekReturn }) {
  const L = LIMITS;
  if (!validCost(spent) || !validCost(spentWeek)) return 'dépense du mois ou des sept jours illisible, ne pas lancer';
  const month = spent >= L.budgetStop, week = spentWeek >= L.budgetWeek;
  const reasons = [];
  if (month) reasons.push(`arrêt mensuel à ${L.budgetStop} $ pour protéger le plafond de ${L.budgetMonth} $`);
  if (week) reasons.push(`limite de ${L.budgetWeek} $ sur sept jours atteinte`);
  if (!month && !week) {
    if (spent < L.budgetHaikuOnly) return null;
    reasons.push(`Sonnet fermé à partir de ${L.budgetHaikuOnly} $ par mois`);
  }
  const back = !week ? monthReturn : !month ? weekReturn : weekReturn && Math.max(monthReturn, weekReturn);
  const date = back && new Date(back).toLocaleDateString('fr-FR', { timeZone: PURSE.zone, day: 'numeric', month: 'long' });
  return `${reasons.join(' et ')} ; ${date ? `retour le ${date} au plus tôt` : 'date de retour à vérifier'}`;
}

/** État de chaque voie. Sert au conseil et au tableau de bord. */
export function ways(input) {
  const { now, claude, codex, spent, freeLimitAt, freeSuccessAt, geminiDayReset } = input;
  const L = LIMITS, left = claude && 100 - claude.usedWeek, codexLeft = codex && 100 - codex.used;
  return {
    claude: !claude ? 'inconnu' : left < L.stopWeekLeft || claude.used5h > L.stop5h ? 'ferme'
      : claude.used5h >= L.tight5h || left < L.tightWeekLeft ? 'serre' : 'ouvert',
    codex: !codex ? 'inconnu' : codex.reset <= now ? 'renouvele' : codexLeft < L.stopWeekLeft ? 'ferme' : 'ouvert',
    api: !validCost(spent) || !validCost(input.spentWeek) ? 'inconnu'
      : spent >= L.budgetStop || input.spentWeek >= L.budgetWeek ? 'ferme' : spent >= L.budgetHaikuOnly ? 'serre' : 'ouvert',
    deepseek: freeLimitAt != null && !(freeSuccessAt > freeLimitAt) ? 'pause' : 'ouvert',
    gemini: geminiDayReset > now ? 'pause' : 'ouvert',
    codexApi: codexOpenCode(input).state,
  };
}

/** Dernier refus de la limite gratuite, d'après le journal d'OpenCode. */
export function parseFreeLimit(text) {
  const line = text.split('\n').findLast((l) => l.includes('Free usage limit reached'));
  return Date.parse(/timestamp=(\S+)/.exec(line ?? '')?.[1]) || null;
}

/** Fin du quota du jour de Gemini Flash Lite, d'après le journal d'OpenCode. `null` si aucune ligne ou durée illisible. */
export function parseGeminiDay(text) {
  const lines = text.split('\n');
  const at = lines.findLastIndex((l) => l.includes('model: gemini-3.5-flash-lite') && l.includes('requests per day limit exceeded'));
  if (at < 0) return null;
  const start = Date.parse(/timestamp=(\S+)/.exec(lines[at])?.[1]);
  const block = lines.slice(at).join('\n').split('\ntimestamp=')[0];
  const m = /Please retry in (?:(\d+)h)?(?:(\d+)m)?(?:(\d+(?:\.\d+)?)s)?/.exec(block);
  if (!Number.isFinite(start) || !m || m.slice(1).every((g) => g === undefined)) return null;
  return start + ((Number(m[1] ?? 0) * 3600 + Number(m[2] ?? 0) * 60) * 1000) + Math.round(Number(m[3] ?? 0) * 1000);
}

export function memoryFits(machine) {
  const need = machine?.neededGb ?? 0;
  return Number.isFinite(machine?.freeGb) && machine.freeGb > 0 && Number.isFinite(need) && need >= 0 && need <= machine.freeGb;
}

function occupancy(running, tool) {
  const held = running.delivered?.[tool] ?? 0;
  const active = `${running[tool]} en cours sur ${LIMITS.agents[tool]}`;
  if (!held) return active;
  const places = held === 1 ? '1 place retenue par une livraison' : `${held} places retenues par des livraisons`;
  return `${active}, ${places} à intégrer`;
}

export function agentLine(running) {
  const counts = running && Object.keys(LIMITS.agents).map((tool) => `${tool} ${occupancy(running, tool)}`);
  return `Agents en cours : ${counts ? counts.join(' · ') : 'illisibles'}`;
}

/** Les places d'OpenCode sont partagées. Chaque ligne donne une alternative. */
export function decide(input) {
  const { now, claude, codex, spent, media, purse, machine, missions, running, geminiDayReset, geminiFailures = 0 } = input;
  const state = ways(input), L = LIMITS, allowed = [], refused = [], notes = [], free = [];
  const result = () => ({ launch: free.length > 0, allowed, refused, notes, free, reminder: REMINDER });
  const places = (n) => `${n} ${n > 1 ? 'places libres' : 'place libre'}`;
  if (!running) refused.push('Agents en cours illisibles, ne rien lancer.');
  if (!missions) refused.push('Registre des missions illisible, ne rien lancer.');
  if (!memoryFits(machine)) refused.push(`Mémoire saturée ou illisible (${machine?.freeGb ?? '?'} Go libres), ne rien lancer.`);
  const blocked = refused.length > 0;
  if (state.deepseek === 'pause') {
    const at = new Date(input.freeLimitAt).toLocaleString('fr-FR', { dateStyle: 'short', timeStyle: 'short' });
    refused.push(`DeepSeek : limite gratuite atteinte, dernier refus le ${at}. Il faut passer immédiatement au suivant.`);
    notes.push('Faire un essai de retour de DeepSeek avec une autre tâche utile. Lancer toute tâche prête immédiatement, sans délai.');
  }
  if (blocked) return result();
  if (!machine.neededGb) notes.push('Vérifier que la mémoire libre suffit à la charge prévue.');
  if (!Number.isSafeInteger(geminiFailures) || geminiFailures < 0) throw new Error('Nombre d’échecs Gemini invalide');

  const space = (tool) => Math.max(0, L.agents[tool] - running[tool] - (running.delivered?.[tool] ?? 0));
  const oc = space('opencode'), shared = ` (OpenCode : ${places(oc)} en tout)`;
  const waiting = Math.max(missions.waiting, running.waiting ?? 0);
  if (waiting) refused.push(`${waiting} livraison${waiting > 1 ? 's' : ''} à intégrer maintenant. Relire, tester et publier avant de réutiliser chaque place.`);
  for (const [tool, label] of [['claude', 'Claude'], ['codex', 'Codex'], ['opencode', 'OpenCode']]) {
    if (running[tool] >= L.agents[tool]) refused.push(`${label} : ${running[tool]} agents en cours pour ${L.agents[tool]} au plus, aucun départ.`);
  }

  const limited = state.deepseek === 'pause', exhausted = state.gemini === 'pause';
  const haiku = exhausted || geminiFailures >= L.geminiFailures;
  if (exhausted) refused.push(`Gemini : quota du jour épuisé, retour à ${new Date(geminiDayReset).toLocaleTimeString('fr-FR', { timeStyle: 'short' })}.`);
  else if (geminiFailures >= L.geminiFailures) notes.push('Deux échecs de Gemini sur cette tâche, Haiku permis.');
  else notes.push('Pour les tâches simples réservées à Gemini, même occupé, aucun départ Haiku. Lancer un autre travail.');
  for (const [name, label, use] of [
    ['deepseek', 'DeepSeek', ' d’abord, gratuit, pour les tâches bornées hors conception et 3D'],
    ['gemini', 'Gemini', ', gratuit, Flash Lite avant Haiku pour les petites tâches adaptées'],
    ['qwen', 'Qwen', ', gratuit, par lots de tâches très simples'],
  ]) {
    if (!oc || state[name] === 'pause' || running[name] >= L[name]) continue;
    allowed.push(label + use + '.');
    free.push(`${label} : 1 place libre${shared}.`);
    if (name !== 'qwen') {
      const next = name === 'gemini' && geminiFailures >= L.geminiFailures ? 'une autre tâche' : 'une tâche adaptée';
      notes.push(`${label} est inactif : lui donner ${next} maintenant.`);
    }
  }

  const plan = claude && state.claude !== 'ferme' && space('claude') > 0;
  const reasons = [];
  if (!space('claude')) reasons.push(running.delivered?.claude
    ? `Raison : Claude, ${occupancy(running, 'claude')}.`
    : 'Raison : les quatre places Claude sont prises.');
  if (limited) reasons.push('Raison : DeepSeek est à sa limite.');
  const apiFirst = reasons.length > 0 || state.claude !== 'ouvert';
  const apiOpen = oc && ['ouvert', 'serre'].includes(state.api);
  const sonnetApi = apiOpen && state.api === 'ouvert';
  const paid = (sonnet, simple) => [
    sonnet && 'Sonnet pour les tâches bornées que les modèles gratuits ne prennent pas',
    simple && 'Haiku pour les tâches simples',
  ].filter(Boolean).join(', ');

  if (state.api !== 'ouvert') refused.push(`Crédit API : ${apiReason(input)}.`);
  if (apiFirst) {
    if (!oc) refused.push(`Crédit API : les places d’OpenCode sont prises (${occupancy(running, 'opencode')}).`);
    if (apiOpen && (sonnetApi || haiku)) {
      const order = `À LANCER MAINTENANT par l'API (OpenCode) : ${places(oc)}. ${paid(sonnetApi, haiku)}.`;
      allowed.push([order, ...reasons].join(' '));
      free.push(`Claude par l'API : ${places(oc)}${shared}.`);
    }
  }
  if (!claude) refused.push('Forfait Claude : relevé impossible, ne rien lancer dessus.');
  else {
    const left = 100 - claude.usedWeek;
    if (left < L.stopWeekLeft) refused.push(`Forfait Claude : ${left} % restants sur la semaine, aucun départ.`);
    else if (claude.used5h > L.stop5h) refused.push(`Forfait Claude : ${claude.used5h} % de la fenêtre de 5 h, aucun départ.`);
    if (plan) {
      const fallback = paid(!apiFirst || !sonnetApi, haiku && (!apiFirst || !apiOpen));
      const opus = 'Opus pour le difficile' + (claude.used5h > L.long5h ? ', aucune longue mission Opus' : '');
      allowed.push(`Forfait Claude : ${opus}.${fallback ? ' ' + fallback + '.' : ''}`);
      free.push(`Forfait Claude : ${places(space('claude'))} sur ${L.agents.claude}.`);
    }
  }
  for (const [name, used, reset] of [['Claude', claude?.usedWeek, claude?.resetWeek], ['Codex', codex?.used, codex?.reset]]) {
    if (!(reset > now)) continue;
    const gone = Math.max(0, 100 * (1 - (reset - now) / WEEK));
    const pace = used < gone ? 'en retard, accélérer' : used > gone ? 'en avance' : 'au rythme';
    notes.push(`${name} : semaine ${pace}, ${used} % consommés pour ${+gone.toFixed(2)} % écoulés.`);
  }
  if (!codex) refused.push('Codex : relevé impossible, ne rien lancer dessus.');
  else if (state.codex === 'ferme') {
    const left = 100 - codex.used;
    refused.push(`Codex : ${left} % restants, aucun départ.${left < L.otherWeekLeft ? ' Ne plus solliciter ce forfait.' : ''}`);
  } else if (space('codex')) {
    const renewed = state.codex === 'renouvele';
    if (renewed) notes.push('Codex : forfait renouvelé depuis le dernier relevé, à relever par une mission.');
    allowed.push(!renewed && codex.used > L.codexApi
      ? `Codex : images, sons et musique. Au-delà de ${L.codexApi} %, le développement passe par OpenCode.`
      : 'Codex : images, sons, musique et développement.');
    free.push(`Codex : ${places(space('codex'))} sur ${L.agents.codex}${renewed ? ', forfait renouvelé à relever d’abord' : ''}.`);
  }
  const api = codexOpenCode(input);
  if (api.reason) refused.push(`Codex par OpenCode : fermé, ${api.reason}.`);
  else {
    allowed.push(`Codex par OpenCode : ${CODEX_MODEL}, travail difficile et indépendant, crédit OpenAI.`);
    free.push(`Codex par OpenCode : ${places(oc)}${shared}.`);
  }
  if (!media) refused.push('audiovisuel : relevé impossible');
  else if (state.codex === 'inconnu') refused.push('audiovisuel : forfait inconnu, vérifier Codex avant paiement.');
  else if (state.codex === 'ferme') {
    const round = (n) => Math.round(n * 1e6) / 1e6;
    const week = round(media.limit - media.used);
    if (week <= 0) refused.push(`Images et voix par l'API : ${media.used} $ sur ${media.limit} sur sept jours.`);
    else if (!purse || purse.closed) refused.push(`Images et voix par l'API : bourse OpenAI fermée, ${purse?.closed ?? 'compte non relevé'}.`);
    else if (purse.left <= 0) refused.push(`Images et voix par l'API : bourse OpenAI épuisée jusqu'au ${until(purse.to)}.`);
    else {
      const left = Math.min(week, round(purse.left));
      const line = `Images et voix par l'API : ${left} $ libres ${left < week ? 'dans la bourse OpenAI' : 'sur sept jours'}.`;
      free.push(line);
      allowed.push(line + ' Vérifier la réservation par scripts/media-gen.mjs.');
    }
  }
  notes.push('Une seule campagne de tests lourde à la fois.');
  return result();
}

const run = (cmd, args) => new Promise((done) => {
  const child = execFile(cmd, args, { timeout: 45_000, maxBuffer: 1 << 24 }, (error, out) => done(error ? null : out));
  child.stdin?.end();
});
const attempt = (read) => { try { return read(); } catch { return null; } };

/** Fin d'un fichier. Un journal de Codex peut peser plusieurs gigaoctets. */
export function tail(file, bytes = 4 << 20) {
  const { size } = statSync(file), length = Math.min(size, bytes), buffer = Buffer.alloc(length);
  const fd = openSync(file, 'r');
  try { readSync(fd, buffer, 0, length, size - length); } finally { closeSync(fd); }
  return buffer.toString('utf8');
}

/** Dernier relevé écrit par Codex, à la fin de ses vingt journaux les plus récents. */
function readCodex() {
  const root = join(homedir(), '.codex/sessions');
  const files = readdirSync(root, { recursive: true }).filter((f) => f.endsWith('.jsonl'))
    .map((f) => join(root, f)).map((f) => [statSync(f).mtimeMs, f]).sort((a, b) => b[0] - a[0]).slice(0, 20);
  let best = null;
  for (const [, file] of files) {
    for (const line of tail(file).split('\n')) {
      if (!line.includes('"rate_limits"')) continue;
      const entry = attempt(() => JSON.parse(line));
      const p = (entry?.payload?.rate_limits ?? entry?.rate_limits)?.primary;
      if (p?.window_minutes === 10_080 && (!best || entry.timestamp > best.at)) best = { at: entry.timestamp, used: p.used_percent, reset: p.resets_at * 1000 };
    }
  }
  return best;
}

/** Forfait Claude, ou `null` s'il est illisible. La lecture ne consomme rien. */
export async function readClaude() {
  const usage = await run('claude', ['-p', '/usage']);
  return usage ? parseClaude(usage, Date.now()) : null;
}

export const readMachine = () => ({ load: loadavg()[0], cores: cpus().length, freeGb: Number(/MemAvailable:\s+(\d+)/.exec(readFileSync('/proc/meminfo', 'utf8'))[1]) / 1048576 });

/** Places prises, comme le tableau de bord les compte. */
export function readRunning({ jobs } = snapshot({ root: ROOT })) {
  const live = jobs.filter(takesPlace);
  const pending = jobs.filter((j) => j.state === 'livre' && j.note != null);
  const count = (list) => Object.fromEntries(Object.keys(LIMITS.agents).map((tool) => [tool, list.filter((j) => j.tool === tool).length]));
  return { ...count(live), delivered: count(pending), waiting: pending.length,
    ...Object.fromEntries(['deepseek', 'qwen', 'gemini'].map((name) => [name, live.filter((j) => j.model?.includes(name)).length])) };
}

/** Crédit des images et des voix engagé sur sept jours, en dollars. `null` si le registre est illisible. */
export async function readMedia(env = process.env) {
  try {
    // Chargé à la demande : lire les places ne doit pas dépendre du registre audiovisuel.
    const { LIMIT, mediaHome, readLedger } = await import('./media-gen.mjs');
    const { spent, reserved } = readLedger(join(mediaHome(env), 'ledger.jsonl'));
    return { used: (spent + reserved) / 1e6, limit: LIMIT / 1e6 };
  } catch { return null; }
}

/** Relevés des forfaits et du budget. `null` pour ce qui n'a pas pu être lu. */
export async function readPlans() {
  const now = Date.now();
  const [claude, media, purse, api] = await Promise.all([
    readClaude(),
    readMedia(),
    readPurse({ now }),
    readApi(now),
  ]);
  const log = attempt(() => tail(join(homedir(), '.local/share/opencode/log/opencode.log')));
  const stamp = (name) => attempt(() => statSync(join(ROOT, '.tmp/claude', name)).mtimeMs);
  return {
    now, claude, media, purse, codex: attempt(readCodex),
    freeLimitAt: Math.max(stamp('.deepseek-refus'), attempt(() => parseFreeLimit(log))) || null,
    freeSuccessAt: stamp('.deepseek-succes'),
    geminiDayReset: attempt(() => parseGeminiDay(log)),
    ...api, apiReason: apiReason(api),
  };
}

async function main() {
  const option = (name) => Number(process.argv.find((a) => a.startsWith(name + '='))?.split('=')[1] ?? 0);
  const input = {
    geminiFailures: option('--echecs-gemini'),
    ...await readPlans(),
    machine: { ...readMachine(), neededGb: option('--memoire-go') },
    running: attempt(readRunning),
    missions: attempt(() => parseMissions(readFileSync(join(ROOT, 'docs/MISSIONS.md'), 'utf8'))),
  };
  const result = decide(input);
  if (process.argv.includes('--json')) return console.log(JSON.stringify({ input, result }, null, 2));
  const { claude, codex, spent, media, purse, missions, machine, running } = input;
  console.log(`Claude : ${claude ? `${claude.used5h} % sur 5 h, ${claude.usedWeek} % sur la semaine` : 'illisible'}`);
  console.log(`Codex : ${codex ? `${codex.used} % sur la semaine, relevé du ${codex.at}` : 'illisible'}`);
  console.log(`Claude API du ${LIMITS.budgetDay} au ${LIMITS.budgetDay} (Paris) : ${spent === null ? 'illisible' : `${spent.toFixed(2)} $ sur ${LIMITS.budgetMonth}`}`);
  console.log(`Claude API sur sept jours glissants (8 dates) : ${input.spentWeek === null ? 'illisible' : `${input.spentWeek.toFixed(2)} $ sur ${LIMITS.budgetWeek}`}`);
  console.log(media ? `Images et voix par l'API : ${media.used.toFixed(2)} $ sur ${media.limit} sur sept jours` : 'audiovisuel : relevé impossible');
  console.log(purse.closed ? `Crédit OpenAI : bourse fermée, ${purse.closed}`
    : `Crédit OpenAI : ${purse.spent.toFixed(2)} $ sur ${purse.limit}, reste ${Math.max(0, Math.floor(purse.left * 100) / 100).toFixed(2)} $, jusqu'au ${until(purse.to)}`);
  console.log(`DeepSeek : ${ways(input).deepseek === 'pause' ? 'limite atteinte, en pause' : 'aucun refus actif'}`);
  console.log(`Gemini : ${ways(input).gemini === 'pause' ? 'quota du jour épuisé' : 'aucun refus actif'}`);
  console.log(`Machine : charge ${machine.load.toFixed(0)} pour ${machine.cores} cœurs, ${machine.freeGb.toFixed(0)} Go libres`);
  console.log(agentLine(running));
  console.log(`Registre : ${missions ? `${missions.running + missions.waiting} missions, dont ${missions.waiting} à intégrer` : 'illisible'}`);
  console.log(`\n${result.launch ? 'Départs possibles' : 'AUCUN DÉPART'}`);
  const show = (title, lines) => lines.length && console.log(`\n${title}\n${lines.map((l) => `- ${l}`).join('\n')}`);
  show('Voies ouvertes', result.allowed); show('Interdit maintenant', result.refused); show('À savoir', result.notes);
  show('Places libres, à remplir maintenant', result.free);
  console.log(`\n${result.reminder}`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await main();
