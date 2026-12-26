#!/usr/bin/env node
// @spec docs/BACKLOG.md#O6-55 | docs/BACKLOG.md#O6-57 | docs/BACKLOG.md#O6-62 | docs/BACKLOG.md#O6-63 | docs/BACKLOG.md#O6-67 | docs/BACKLOG.md#O6-69 | docs/BACKLOG.md#O6-70 | docs/BACKLOG.md#O6-77 | docs/BACKLOG.md#O6-79 | docs/DAT.md §14.75, §14.94, §14.105 | CLAUDE_PROJECT.md
// Dit quoi lancer et par quelle voie. Lit seulement, ne lance rien.
// Usage : node scripts/ventilation.mjs [--json]
import { execFile } from 'node:child_process';
import { closeSync, openSync, readdirSync, readFileSync, readSync, statSync } from 'node:fs';
import { cpus, homedir, loadavg } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { snapshot, takesPlace } from './dashboard.mjs';

const MIN = 60_000, WEEK = 7 * 24 * 60 * MIN;
export const LIMITS = {
  stop5h: 90, tight5h: 85, long5h: 75, nearResetMin: 30,
  stopWeekLeft: 8, tightWeekLeft: 15, otherWeekLeft: 5, paceGap: 10,
  budgetHaikuOnly: 80, budgetStop: 95, minFreeGb: 6, waiting: 4,
  mediaLeft: 0.25,
  agents: { claude: 4, codex: 4, opencode: 4 }, deepseek: 1, qwen: 1, gemini: 1, deepseekPauseMin: 60,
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
  const rows = text.split('\n## ')[0].split('\n').filter((l) => l.startsWith('|')).slice(2);
  const states = rows.map((l) => l.split('|').at(-2).trim().toLowerCase());
  const waiting = states.filter((s) => s.startsWith('livré')).length;
  return { waiting, running: states.length - waiting };
}

/** État de chaque voie. Sert au conseil et au tableau de bord. */
export function ways({ now, claude, codex, spent, freeLimitAt, geminiDayReset }) {
  const L = LIMITS, left = claude && 100 - claude.usedWeek, codexLeft = codex && 100 - codex.used;
  return {
    claude: !claude ? 'inconnu' : left < L.stopWeekLeft || claude.used5h > L.stop5h ? 'ferme'
      : claude.used5h >= L.tight5h || left < L.tightWeekLeft ? 'serre' : 'ouvert',
    codex: !codex ? 'inconnu' : codex.reset <= now ? 'renouvele' : codexLeft < L.stopWeekLeft ? 'ferme' : 'ouvert',
    api: spent === null ? 'inconnu' : spent >= L.budgetStop ? 'ferme' : spent >= L.budgetHaikuOnly ? 'serre' : 'ouvert',
    deepseek: freeLimitAt && now - freeLimitAt < L.deepseekPauseMin * MIN ? 'pause' : 'ouvert',
    gemini: geminiDayReset > now ? 'pause' : 'ouvert',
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

/** `null` veut dire « relevé impossible » : la voie concernée reste fermée. */
export function decide({ now, claude, codex, spent, media = null, machine, missions, running, freeLimitAt = null, geminiDayReset = null }) {
  const state = ways({ now, claude, codex, spent, freeLimitAt, geminiDayReset });
  const L = LIMITS, allowed = [], refused = [], notes = [];
  const geminiAgain = geminiDayReset && new Date(geminiDayReset).toLocaleTimeString('fr-FR', { timeStyle: 'short' });
  let order = null, byApi = 0, tightPays = false;
  // Places Claude prises ou DeepSeek à sa limite : l'API part, sans attendre le renouvellement.
  const reasons = [];
  if (running && running.claude >= L.agents.claude) reasons.push('Raison : les quatre places Claude sont prises.');
  if (state.deepseek === 'pause') reasons.push('Raison : DeepSeek est à sa limite.');
  const api = () => {
    if (spent === null) return refused.push('Crédit API : dépense du mois illisible, ne pas lancer.');
    if (spent >= L.budgetStop) return refused.push(`Crédit API : ${spent.toFixed(2)} $ dépensés, arrêt des départs par l'API.`);
    const free = running ? L.agents.opencode - running.opencode : 0;
    if (free <= 0) return refused.push('Crédit API : les places d’OpenCode sont prises, aucun départ par l’API.');
    // Mémoire ou registre : « ne rien lancer » est déjà dit plus bas.
    if (machine.freeGb < L.minFreeGb || missions === null) return;
    const simple = state.gemini === 'pause'
      ? `Sonnet pour les tâches bornées, Haiku pour les simples, Gemini étant épuisé jusqu'à ${geminiAgain}.`
      : 'Sonnet pour les tâches bornées que les modèles gratuits ne prennent pas. Les simples attendent Gemini, jamais Haiku.';
    byApi = free;
    order = `À LANCER MAINTENANT par l'API (OpenCode) : ${free} ${free > 1 ? 'places libres' : 'place libre'}. ${[spent >= L.budgetHaikuOnly ? 'Haiku seul (budget).' : simple, ...reasons].join(' ')}`;
  };

  if (!claude) refused.push('Forfait Claude : relevé impossible, ne rien lancer dessus.');
  else {
    const left = 100 - claude.usedWeek;
    const wait = claude.reset5h === null ? null : Math.max(0, Math.round((claude.reset5h - now) / MIN));
    const weekOver = left < L.stopWeekLeft, shortOver = claude.used5h > L.stop5h;
    const tight = state.claude !== 'ouvert';
    if (weekOver) refused.push(`Forfait Claude : ${left} % restants sur la semaine, aucun départ.`);
    else if (shortOver) refused.push(`Forfait Claude : ${claude.used5h} % de la fenêtre de 5 h, aucun départ.`);
    else if (tight) allowed.push('Forfait Claude : seulement ce qui exige Opus.');
    else if (claude.used5h >= L.long5h) allowed.push('Forfait Claude : aucune longue mission Opus.');
    else allowed.push('Forfait Claude : Opus pour le difficile, Sonnet pour les tâches bornées que les modèles gratuits ne peuvent pas prendre.');
    if (tight) {
      const weekFine = left >= L.tightWeekLeft;
      if (weekFine && wait !== null && wait <= L.nearResetMin) {
        if (!reasons.length) notes.push(`Fenêtre de 5 h renouvelée dans ${wait} min : attendre et intégrer, sans payer le crédit API, sauf blocage.`);
      } else tightPays = true;
    }
    if (claude.resetWeek !== null) {
      const gone = Math.round(100 * Math.min(1, Math.max(0, 1 - (claude.resetWeek - now) / WEEK)));
      const gap = claude.usedWeek - gone;
      if (gap <= -L.paceGap) notes.push(`Semaine en retard : ${claude.usedWeek} % consommés pour ${gone} % écoulés. Utiliser chaque fenêtre de 5 h.`);
      else if (gap >= L.paceGap) notes.push(`Semaine en avance : ${claude.usedWeek} % consommés pour ${gone} % écoulés. Préférer les modèles gratuits, puis Sonnet.`);
      else notes.push(`Semaine au rythme : ${claude.usedWeek} % consommés pour ${gone} % écoulés.`);
    }
  }
  if (claude && (tightPays || reasons.length)) api();

  if (!codex) refused.push('Codex : relevé impossible, ne rien lancer dessus.');
  else if (state.codex === 'renouvele') notes.push('Codex : forfait renouvelé depuis le dernier relevé, à relever par une mission.');
  else {
    const left = 100 - codex.used, until = new Date(codex.reset).toLocaleString('fr-FR', { dateStyle: 'short', timeStyle: 'short' });
    if (left < L.otherWeekLeft) refused.push(`Codex : ${left} % restants, réservé à l'urgence jusqu'au ${until}.`);
    else if (left < L.stopWeekLeft) refused.push(`Codex : ${left} % restants, aucun départ jusqu'au ${until}.`);
    else allowed.push(`Codex : ${left} % restants. Images, sons, musique et développement.`);
  }
  const again = freeLimitAt && new Date(freeLimitAt + L.deepseekPauseMin * MIN).toLocaleTimeString('fr-FR', { timeStyle: 'short' });
  const busy = running?.deepseek ?? 0;
  const space = (tool) => running ? Math.max(0, Math.min(L[tool] - running[tool], L.agents.opencode - running.opencode)) : 0;
  if (state.deepseek === 'pause') refused.push(`DeepSeek : limite gratuite atteinte, réessayer à ${again}.`);
  else if (space('deepseek')) allowed.unshift(`DeepSeek d'abord, gratuit, en plus du forfait : toute tâche bornée, sauf conception et 3D, une mission à la fois.`);
  if (state.gemini === 'pause') refused.push(`Gemini : quota du jour épuisé, retour à ${geminiAgain}.`);
  if (order) allowed.unshift(order);
  if (state.deepseek === 'ouvert' && running && !busy) notes.push('DeepSeek est inactif : lui donner la prochaine tâche bornée.');
  if (space('gemini') && state.gemini === 'ouvert') allowed.push('Gemini, gratuit, à la place de Haiku : toute petite tâche bornée, une mission à la fois. Flash Lite par défaut, Hydrogen deux ou trois fois par jour.');
  if (running && running.gemini === 0 && state.gemini === 'ouvert') notes.push('Gemini est inactif : lui donner la prochaine petite tâche.');
  if (space('qwen')) allowed.push('Qwen, gratuit : un lot de tâches très simples, sans urgence, une mission à la fois.');

  const mediaLeft = media && media.limit - media.used, mediaOpen = media !== null && mediaLeft >= L.mediaLeft;
  if (!media) refused.push('audiovisuel : relevé impossible');
  else if (mediaOpen) allowed.push(`Images et voix par l'API : ${mediaLeft.toFixed(2)} $ libres sur sept jours, par scripts/media-gen.mjs.${state.codex === 'ouvert' ? ' Le forfait Codex, ouvert, passe d’abord.' : state.codex === 'renouvele' ? ' Le forfait Codex, renouvelé, passe d’abord : le relever.' : ''}`);
  else refused.push(`Images et voix par l'API : ${media.used.toFixed(2)} $ sur ${media.limit} sur sept jours, moins de ${L.mediaLeft.toFixed(2)} $ libres.`);

  let launch = true;
  if (running === null) { launch = false; refused.push('Agents en cours illisibles, ne rien lancer.'); }
  else {
    const names = { claude: 'Claude', codex: 'Codex', opencode: 'OpenCode' };
    for (const [tool, most] of Object.entries(L.agents)) if (running[tool] >= most) refused.push(`${names[tool]} : ${running[tool]} agents en cours pour ${most} au plus, aucun départ.`);
    if (Object.entries(L.agents).every(([tool, most]) => running[tool] >= most)) launch = false;
  }
  if (missions === null) { launch = false; refused.push('Registre des missions illisible, ne rien lancer.'); }
  else if (missions.waiting >= L.waiting) refused.push(`${missions.waiting} livraisons attendent : aucune nouvelle mission qui écrit du code à intégrer. Relectures, relevés, essais et correctifs de ces livraisons partent quand même.`);

  if (machine.freeGb < L.minFreeGb) {
    launch = false;
    refused.push(`Mémoire saturée (${machine.freeGb.toFixed(0)} Go libres, seuil ${L.minFreeGb} Go) : ne rien lancer.`);
  } else {
    notes.push('Une seule campagne de tests lourde à la fois.');
  }

  return { launch, allowed, refused, notes, free: freePlaces(), reminder: REMINDER };

  /** Une ligne par voie qui a une place libre et un usage permis. Rien si rien ne doit partir. */
  function freePlaces() {
    const lines = [];
    if (running === null || missions === null || machine.freeGb < L.minFreeGb) return lines;
    const places = (n) => `${n} ${n > 1 ? 'places libres' : 'place libre'}`;
    const plan = (tool) => Math.max(0, L.agents[tool] - running[tool]);
    const shared = ` (OpenCode : ${places(plan('opencode'))} en tout)`;
    if (claude && state.claude !== 'ferme' && plan('claude')) {
      lines.push(`Forfait Claude : ${places(plan('claude'))} sur ${L.agents.claude}${state.claude === 'serre' ? ', pour ce qui exige Opus seulement' : ''}.`);
    }
    if (order) lines.push(`Claude par l'API : ${places(byApi)}${shared}.`);
    if (plan('codex') && state.codex === 'ouvert') lines.push(`Codex : ${places(plan('codex'))} sur ${L.agents.codex}.`);
    if (plan('codex') && state.codex === 'renouvele') lines.push(`Codex : ${places(plan('codex'))} sur ${L.agents.codex}, forfait renouvelé à relever d'abord.`);
    if (mediaOpen && state.codex !== 'ouvert' && state.codex !== 'renouvele') lines.push(`Images et voix par l'API : ${mediaLeft.toFixed(2)} $ libres sur sept jours.`);
    for (const [name, label] of [['deepseek', 'DeepSeek'], ['gemini', 'Gemini'], ['qwen', 'Qwen']]) {
      // Qwen n'a pas de pause : son état n'existe pas.
      if (space(name) && state[name] !== 'pause') lines.push(`${label} : ${places(space(name))}${shared}.`);
    }
    return lines;
  }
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
export function readRunning() {
  const live = snapshot().jobs.filter(takesPlace);
  const count = Object.keys(LIMITS.agents).map((tool) => [tool, live.filter((j) => j.tool === tool).length]);
  return { ...Object.fromEntries(count), ...Object.fromEntries(['deepseek', 'qwen', 'gemini'].map((name) => [name, live.filter((j) => j.model?.includes(name)).length])) };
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
  const [claude, media, stats] = await Promise.all([
    readClaude(),
    readMedia(),
    // « --days 0 » veut dire aujourd'hui : le mois commence donc au jour courant moins un.
    run('opencode', ['stats', '--standalone', '--models', '--cost', '--json', '--days', String(new Date(now).getDate() - 1)]),
  ]);
  const log = attempt(() => tail(join(homedir(), '.local/share/opencode/log/opencode.log')));
  return {
    now, claude, media, codex: attempt(readCodex),
    freeLimitAt: attempt(() => parseFreeLimit(log)),
    geminiDayReset: attempt(() => parseGeminiDay(log)),
    spent: attempt(() => JSON.parse(stats).models.filter((m) => m.model.providerID === 'anthropic').reduce((sum, m) => sum + m.cost, 0)),
  };
}

async function main() {
  const root = join(import.meta.dirname, '..');
  const input = {
    ...await readPlans(),
    machine: readMachine(),
    running: attempt(readRunning),
    missions: attempt(() => parseMissions(readFileSync(join(root, 'docs/MISSIONS.md'), 'utf8'))),
  };
  const result = decide(input);
  if (process.argv.includes('--json')) return console.log(JSON.stringify({ input, result }, null, 2));
  const { claude, codex, spent, media, missions, machine, running } = input;
  console.log(`Claude : ${claude ? `${claude.used5h} % sur 5 h, ${claude.usedWeek} % sur la semaine` : 'illisible'}`);
  console.log(`Codex : ${codex ? `${codex.used} % sur la semaine, relevé du ${codex.at}` : 'illisible'}`);
  console.log(`Crédit API du mois : ${spent === null ? 'illisible' : `${spent.toFixed(2)} $ sur 100`}`);
  console.log(media ? `Images et voix par l'API : ${media.used.toFixed(2)} $ sur ${media.limit} sur sept jours` : 'audiovisuel : relevé impossible');
  console.log(`DeepSeek : ${ways(input).deepseek === 'pause' ? 'limite atteinte, en pause' : 'disponible'}`);
  console.log(`Gemini : ${ways(input).gemini === 'pause' ? 'quota du jour épuisé' : 'disponible'}`);
  console.log(`Machine : charge ${machine.load.toFixed(0)} pour ${machine.cores} cœurs, ${machine.freeGb.toFixed(0)} Go libres`);
  console.log(`Agents en cours : ${running ? Object.entries(LIMITS.agents).map(([tool, most]) => `${tool} ${running[tool]} sur ${most}`).join(', ') : 'illisibles'}`);
  console.log(`Registre : ${missions ? `${missions.running + missions.waiting} missions, dont ${missions.waiting} à intégrer` : 'illisible'}`);
  console.log(`\n${result.launch ? 'Départs possibles' : 'AUCUN DÉPART'}`);
  const show = (title, lines) => lines.length && console.log(`\n${title}\n${lines.map((l) => `- ${l}`).join('\n')}`);
  show(result.launch ? 'Voies ouvertes' : 'Voies ouvertes une fois le blocage levé', result.allowed); show('Interdit maintenant', result.refused); show('À savoir', result.notes);
  show('Places libres, à remplir maintenant ou à justifier dans la conversation', result.free);
  console.log(`\n${result.reminder}`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await main();
