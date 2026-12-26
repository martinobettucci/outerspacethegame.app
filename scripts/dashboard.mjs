#!/usr/bin/env node
// @spec docs/BACKLOG.md#O6-86 | docs/BACKLOG.md#O6-87 | docs/BACKLOG.md#O6-84 | docs/BACKLOG.md#O6-85 | docs/BACKLOG.md#O6-80 | docs/BACKLOG.md#O6-82 | docs/BACKLOG.md#O6-56 | docs/BACKLOG.md#O6-57 | docs/BACKLOG.md#O6-60 | docs/BACKLOG.md#O6-61 | docs/BACKLOG.md#O6-62 | docs/BACKLOG.md#O6-65 | docs/DAT.md §14.87, §14.94 | CLAUDE_PROJECT.md
// Tableau de bord des agents délégués. Lit seulement, n'agit sur aucune mission.
// Usage : node scripts/dashboard.mjs [--ensure]
//   --ensure : le démarre en arrière-plan s'il ne répond pas déjà, puis rend la main.
import { spawn } from 'node:child_process';
import { closeSync, openSync, readFileSync, readSync, readdirSync, readlinkSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { homedir, networkInterfaces } from 'node:os';
import { basename, join, resolve, sep } from 'node:path';
import { pathToFileURL } from 'node:url';

const ROOT = resolve(import.meta.dirname, '..');
const RECENT = 30 * 60_000;
const attempt = (read, fallback = null) => { try { return read(); } catch { return fallback; } };
const missionName = (folder) => folder.replace(/-u$/, '');

/** Voie de paiement d'un modèle OpenCode. */
export function wayOf(tool, model) {
  if (tool !== 'opencode') return 'forfait';
  return /^(anthropic|openai)\//.test(model ?? '') ? 'api' : 'gratuit';
}

/** Vrai pour un Codex lancé avec le dossier de l'API. Seule CODEX_HOME est retenue. */
export function codexByApi(environ, cwd, home) {
  const value = environ?.split('\0').find((v) => v.startsWith('CODEX_HOME='))?.slice('CODEX_HOME='.length);
  return Boolean(value) && resolve(cwd ?? sep, value) === join(home, '.config/atg-media/codex-home');
}

/** Coût calculé d'une mission, d'après le relevé par dossier de travail. `null` sans dossier. */
export function missionCost(spending, root, name) {
  const missions = join(root, '.tmp/claude') + sep;
  const own = Object.entries(spending.folders)
    .filter(([cwd]) => cwd.startsWith(missions) && missionName(cwd.slice(missions.length).split(sep)[0]) === name).map(([, folder]) => folder);
  return own.length ? { usd: own.reduce((sum, f) => sum + f.usd, 0), incomplete: spending.orphan || own.some((f) => f.incomplete) } : null;
}

/** Nom lisible : « claude-opus-5-6 » donne « opus 5.6 ». */
export function modelName(model) {
  if (!model) return null;
  const [, id, effort] = /^(?:[^/]*\/)?([^#]+)(?:#(.*))?$/.exec(model) ?? [null, model];
  const name = id.replace(/^claude-/, '').replace(/-(\d+)-(\d+)$/, ' $1.$2');
  return effort ? `${name} (${effort})` : name;
}

const after = (argv, ...flags) => {
  for (const flag of flags) { const i = argv.indexOf(flag); if (i >= 0 && argv[i + 1]) return argv[i + 1]; }
  return null;
};

/** Reconnaît un agent délégué à sa commande. `null` pour tout autre processus. */
export function readProcess({ argv, cwd }, root) {
  const missions = join(root, '.tmp/claude') + sep;
  const found = (tool, folder, model) => folder?.startsWith(missions)
    ? { tool, name: missionName(folder.slice(missions.length).split(sep)[0]), model } : null;
  const first = basename(argv[0] ?? '');
  // Le lanceur d'OpenCode reste en vie quand il attend un quota : sans bwrap, la mission attend.
  if (first === 'bash' && basename(argv[1] ?? '') === 'opencode-sandbox' && argv[2] && (cwd || argv[2].startsWith(sep))) {
    const launcher = found('opencode', resolve(cwd ?? sep, argv[2]), argv[3] ?? null);
    return launcher && { ...launcher, waiting: true };
  }
  if (first === 'bwrap' && argv.some((a) => basename(a) === 'opencode') && argv.includes('run')) {
    return found('opencode', after(argv, '--chdir'), after(argv, '-m'));
  }
  const at = ['claude', 'codex'].includes(first) ? 0 : ['claude', 'codex'].includes(basename(argv[1] ?? '')) && first === 'node' ? 1 : -1;
  if (at < 0) return null;
  const args = argv.slice(at + 1), tool = basename(argv[at]);
  if (args.includes('/usage')) return null;
  if (tool === 'codex') return args[0] === 'exec' ? found(tool, cwd, after(args, '-m', '--model')) : null;
  return args.some((a) => ['-p', '--print', '--bg'].includes(a)) ? found(tool, cwd, after(args, '--model')) : null;
}

/** Instant de départ d'un processus vivant, en tics depuis le démarrage. `null` sinon. */
export function startOf(pid) {
  const stat = attempt(() => readFileSync(`/proc/${pid}/stat`, 'utf8'));
  if (!stat) return null;
  // Le nom du programme, entre parenthèses, peut contenir des espaces.
  const fields = stat.slice(stat.lastIndexOf(')') + 2).split(' ');
  return fields[0] === 'Z' ? null : Number(fields[19]);
}

/** Vrai si ce processus tourne encore. Un numéro réattribué ne compte pas. */
export const alive = (proc) => Boolean(proc?.start) && startOf(proc.pid) === proc.start;

/** États écrits par les lancements qui reprennent leur mission (DAT §14.94). */
export function readRuns(root) {
  const missions = join(root, '.tmp/claude'), runs = new Map();
  for (const folder of attempt(() => readdirSync(missions), [])) {
    const run = attempt(() => JSON.parse(readFileSync(join(missions, folder, 'mission.json'), 'utf8')));
    if (run) runs.set(missionName(folder), { ...run, lost: run.state !== 'terminee' && !alive(run.runner) });
  }
  return runs;
}

function processes(root, home) {
  const boot = Number(/^btime (\d+)/m.exec(readFileSync('/proc/stat', 'utf8'))[1]);
  const best = new Map();
  for (const pid of readdirSync('/proc')) {
    if (!/^\d+$/.test(pid)) continue;
    const argv = attempt(() => readFileSync(`/proc/${pid}/cmdline`, 'utf8').split('\0'));
    if (!argv?.[0]) continue;
    const cwd = attempt(() => readlinkSync(`/proc/${pid}/cwd`));
    const agent = readProcess({ argv, cwd }, root);
    if (!agent) continue;
    if (agent.tool === 'codex' && codexByApi(attempt(() => readFileSync(`/proc/${pid}/environ`, 'utf8')), cwd, home)) agent.api = true;
    const ticks = startOf(pid);
    if (ticks === null) continue;
    const started = (boot + ticks / 100) * 1000;
    const other = best.get(agent.name);
    if (!other) best.set(agent.name, { ...agent, started });
    // Un seul processus au travail suffit : le lanceur vit aussi pendant la mission.
    else best.set(agent.name, { ...(agent.waiting ? other : agent), waiting: Boolean(agent.waiting && other.waiting), started: Math.min(started, other.started), ...(agent.api || other.api ? { api: true } : {}) });
  }
  return [...best.values()];
}

const newest = (folder, keep = () => true) => attempt(() => readdirSync(folder).filter(keep)
  .reduce((last, f) => Math.max(last, attempt(() => statSync(join(folder, f)).mtimeMs, 0)), 0), 0) || null;
const slug = (path) => path.replace(/[^A-Za-z0-9]/g, '-');

function lastActivity(name, tool, root, home) {
  for (const folder of [`${name}-u`, name]) {
    const path = join(root, '.tmp/claude', folder), files = newest(path);
    if (files === null) continue;
    return Math.max(files, tool === 'claude' ? newest(join(home, '.claude/projects', slug(path)), (f) => f.endsWith('.jsonl')) ?? 0 : 0);
  }
  return null;
}

/** Outils par lesquels un sous-agent ou un agent de workflow remet son rapport. */
const HANDBACK = new Set(['SubagentHandback', 'StructuredOutput']);

/** Ce que la fin d'une transcription dit de l'agent : cours, livre ou arrete.
 * Le résultat d'un outil ordinaire laisse l'agent au travail. */
export function ending(tail) {
  const said = tail.split('\n').map((l) => attempt(() => JSON.parse(l))).filter((e) => e?.type === 'assistant' || e?.type === 'user');
  const blocks = (e) => (Array.isArray(e.message?.content) ? e.message.content : []);
  const last = said.at(-1);
  if (!last) return 'cours';
  // Une limite de forfait atteinte est écrite comme une réponse de l'agent.
  if (last.isApiErrorMessage) return 'arrete';
  if (last.type === 'assistant') return last.message?.stop_reason === 'end_turn' ? 'livre' : 'cours';
  const names = new Map(said.flatMap(blocks).filter((b) => b.type === 'tool_use').map((b) => [b.id, b.name]));
  const results = blocks(last).filter((b) => b.type === 'tool_result');
  if (results.some((r) => !r.is_error && HANDBACK.has(names.get(r.tool_use_id)))) return 'livre';
  return results.some((r) => r.is_error && JSON.stringify(r.content).includes('killed while Claude Code was shutting down')) ? 'arrete' : 'cours';
}

function tailOf(file, bytes = 1 << 18) {
  const { size } = statSync(file), length = Math.min(size, bytes), buffer = Buffer.alloc(length), fd = openSync(file, 'r');
  try { readSync(fd, buffer, 0, length, size - length); } finally { closeSync(fd); }
  return buffer.toString('utf8');
}

export const PLAN_LIMIT = 'Limite du forfait atteinte';

/** Limite qui a arrêté une mission, lue à la fin de son journal de lancement. */
export function stopCause(tail) {
  const end = tail.trimEnd().split('\n').slice(-3).join('\n');
  if (/hit your .*limit/i.test(end)) return PLAN_LIMIT;
  return /free usage limit reached/i.test(end) ? 'Limite gratuite atteinte' : null;
}

const causeOf = (name, root) => attempt(() => stopCause(tailOf(join(root, '.tmp/claude', `${name}-u`, 'run.log'), 4096)));

/** Une mission au travail, ou qui attend un quota dans son lanceur, occupe une place. */
export const takesPlace = (job) => job.state === 'cours' || job.state === 'quota';

/** Sous-agents et workflows des sessions de ce projet, écrits récemment. */
function subagents(root, home, now) {
  const project = join(home, '.claude/projects', slug(root)), found = [];
  for (const session of attempt(() => readdirSync(project, { withFileTypes: true }), [])) {
    if (!session.isDirectory()) continue;
    const base = join(project, session.name, 'subagents');
    const folders = [base, ...attempt(() => readdirSync(join(base, 'workflows')).map((w) => join(base, 'workflows', w)), [])];
    for (const folder of folders) for (const file of attempt(() => readdirSync(folder), [])) {
      if (!/^agent-.*\.jsonl$/.test(file)) continue;
      const path = join(folder, file), info = attempt(() => statSync(path));
      if (!info || now - info.mtimeMs > RECENT) continue;
      const meta = attempt(() => JSON.parse(readFileSync(path.replace(/\.jsonl$/, '.meta.json'), 'utf8')), {});
      const label = String(meta.description ?? meta.agentType ?? 'sous-agent');
      found.push({
        id: basename(file, '.jsonl'), tool: 'claude', name: label.split(':').at(-1).trim(), model: meta.model ?? null,
        kind: folder === base ? 'sous-agent' : 'workflow', role: label.includes(':') ? label.split(':')[0] : null,
        started: info.birthtimeMs, active: info.mtimeMs, state: attempt(() => ending(tailOf(path)), 'cours'),
      });
    }
  }
  return found;
}

const cells = (line) => line.split('|').slice(1, -1).map((c) => c.trim());
const tableOf = (part) => (part ?? '').split('\n').filter((l) => l.startsWith('|')).slice(2).map(cells);

/** Missions nommées par une ligne du registre, avec leurs unités (DAT §14.87). */
function namesOf(script, names) {
  // Un nom entre accents graves et sa parenthèse ; une parenthèse seule ne nomme rien.
  const tokens = [...names.matchAll(/`([^`]+)`(?:\s*\(([^)]*)\))?|\([^)]*\)/g)]
    .filter(([, name]) => name).map(([, name, units]) => ({ name, units: units ?? null }));
  const folder = /\.tmp\/claude\/([^/\s`]+)\//.exec(script)?.[1];
  // Un dossier de script désigne la seule mission de la ligne.
  if (folder) { const name = missionName(folder); return [[name, tokens.find((t) => t.name === name)?.units ?? null]]; }
  return tokens.filter((t) => /^[A-Za-z0-9-]+$/.test(t.name)).map((t) => [t.name, t.units]);
}

/** Registre : missions du premier tableau, et issue de chaque ligne du Bilan. */
export function readRegister(text) {
  const parts = text.split('\n## '), missions = new Map(), outcomes = {};
  for (const [run = '', script = '', names = '', state = ''] of tableOf(parts[0])) {
    // Une ligne « à lancer » n’est pas encore un travail : elle ne montre rien.
    if (run.toLowerCase() === 'à lancer' || /sans agent/i.test(run)) continue;
    for (const [name, units] of namesOf(script, names)) {
      // La colonne « Run » seule : le chemin contient le nom de la mission, qui peut citer un outil.
      const hint = run.toLowerCase();
      missions.set(name, {
        name, units, codexApi: /codex/.test(hint) && /\bapi\b/.test(hint), state: state.replaceAll('`', ''),
        tool: /opencode/.test(hint) ? 'opencode' : /codex/.test(hint) ? 'codex' : 'claude',
        kind: /\bwf_/.test(run) ? 'workflow' : 'commande',
        model: /\b(opus|sonnet|haiku|deepseek|qwen|gemini|astra)\b/.exec(hint)?.[1] ?? null,
      });
    }
  }
  for (const [date, names = '', , , duration, cost, issue] of tableOf(parts.find((p) => p.startsWith('Bilan')))) {
    for (const [, name] of names.matchAll(/`([^`]+)`/g)) outcomes[name] = { date, duration, cost, issue };
  }
  return { missions, outcomes };
}

/** Réunit les relevés en une ligne par mission. */
export function mergeJobs({ live, agents, register, activity, cause = () => null, hasLog = () => false, runs = new Map() }) {
  const jobs = new Map();
  const add = (job) => jobs.set(job.id, { units: null, note: null, started: null, active: null, kind: 'commande', role: null, model: null, ...job });
  const wayModel = (tool, model) => ({ way: wayOf(tool, model), model: modelName(model) });
  for (const m of register.missions.values()) {
    const delivered = /^livré/i.test(m.state);
    add({ id: m.name, name: m.name, tool: m.tool, kind: m.kind, units: m.units, note: m.state, active: activity(m.name, m.tool),
      way: m.codexApi ? 'api' : m.tool === 'opencode' ? (/sonnet|haiku|astra/.test(m.model ?? '') ? 'api' : 'gratuit') : 'forfait', model: m.model,
      state: delivered ? 'livre' : m.tool === 'opencode' && !runs.has(m.name) && !hasLog(m.name) ? 'prete' : 'arrete' });
  }
  for (const p of live) {
    const known = jobs.get(p.name);
    add({ ...known, id: p.name, name: p.name, tool: p.tool, kind: 'commande', ...wayModel(p.tool, p.model), ...(p.api || (p.tool === 'codex' && known?.way === 'api') ? { way: 'api' } : {}), started: p.started, active: activity(p.name, p.tool), state: p.waiting ? 'quota' : 'cours' });
  }
  // Le plus récent en dernier : il décide de l'état d'une mission relue plusieurs fois.
  for (const a of [...agents].sort((x, y) => x.active - y.active)) {
    const known = jobs.get(a.name), id = known ? a.name : a.id;
    if (known && takesPlace(known) && known.kind === 'commande') continue;
    const state = a.state === 'cours' || !known ? a.state : a.state === 'livre' && known.state === 'arrete' ? 'livre' : known.state;
    add({ ...known, id, name: a.name, tool: 'claude', kind: a.kind, role: a.role, ...wayModel('claude', a.model), started: a.started, active: a.active, state });
  }
  // Une mission qui attend le forfait n'a pas de processus : son lancement le dit.
  for (const [name, run] of runs) {
    const waiting = run.state === 'attente';
    if (!jobs.has(name)) {
      if (!waiting) continue;
      add({ id: name, name, tool: 'claude', ...wayModel('claude', run.model), active: activity(name, 'claude'), state: 'arrete' });
    }
    const job = jobs.get(name);
    job.resumptions = run.resumptions || 0;
    if (takesPlace(job)) continue;
    if (run.tool === 'opencode') {
      Object.assign(job, wayModel('opencode', run.model), { started: run.started, active: run.ended ?? job.active });
      if (run.state === 'cours') {
        Object.assign(job, run.lost ? { state: 'arrete', endCause: 'Coupure : lancement disparu sans issue' } : { state: 'cours' });
        continue;
      }
    }
    // Après une relance OpenCode, l'issue courante remplace même une ancienne livraison.
    if (run.state === 'terminee') {
      if (run.tool === 'opencode' || !/^livré/i.test(job.note ?? '')) Object.assign(job, run.outcome === 'réussie' ? { state: 'livre' } : { state: 'arrete', endCause: run.outcome ?? null });
      continue;
    }
    if (!waiting) continue;
    if (run.lost) Object.assign(job, { state: 'arrete', lost: true });
    else Object.assign(job, { state: 'attente', resumeAt: run.resumeAt, reason: run.reason });
  }
  // Un ancien journal ne doit pas masquer le résultat du dernier lancement OpenCode.
  const why = (j) => (j.state !== 'arrete' ? null : j.lost ? 'Reprise abandonnée : le lancement a disparu'
    : runs.get(j.name)?.tool === 'opencode' ? j.endCause : cause(j.name) ?? j.endCause ?? null);
  return [...jobs.values()].map((j) => ({ ...j, cause: why(j) })).sort((x, y) => x.name.localeCompare(y.name));
}

export function snapshot({ root = ROOT, home = homedir(), now = Date.now(), credit = null } = {}) {
  const register = attempt(() => readRegister(readFileSync(join(root, 'docs/MISSIONS.md'), 'utf8')));
  const jobs = mergeJobs({
    live: processes(root, home), agents: subagents(root, home, now), runs: readRuns(root),
    hasLog: (name) => ['-u', ''].some((suffix) => attempt(() => statSync(join(root, '.tmp/claude', name + suffix, 'run.log')), false)),
    register: register ?? { missions: new Map() }, activity: (name, tool) => lastActivity(name, tool, root, home), cause: (name) => causeOf(name, root),
  });
  const spending = credit && attempt(() => credit({ home, now }));
  if (spending) for (const job of jobs) if (job.tool === 'codex' && job.way === 'api') job.cost = missionCost(spending, root, job.name);
  // Les chemins des dossiers de travail restent sur le serveur.
  const codexApi = spending ? (({ week, month, unknown, damaged, incomplete }) => ({ week, month, unknown, damaged, incomplete }))(spending) : null;
  // Sans registre lu, la page ne doit rien archiver : une mission y manquerait à tort.
  return { at: now, complete: register !== null, jobs, outcomes: register?.outcomes ?? {}, codexApi };
}

/** Adresse locale, puis celles à ouvrir depuis un téléphone du même réseau. */
export function addresses({ port, host }, cards = networkInterfaces()) {
  const local = `http://${host === '0.0.0.0' ? '127.0.0.1' : host}:${port}/`;
  if (host !== '0.0.0.0') return local;
  const found = Object.entries(cards).filter(([name]) => !/^(docker|br-|veth|virbr)/.test(name)).flatMap(([, list]) => list)
    .filter((a) => a.family === 'IPv4' && !a.internal).map((a) => `http://${a.address}:${port}/`);
  return found.length ? `${local} (réseau local : ${found.join(', ')})` : local;
}

/** Garde les relevés des forfaits trois minutes : les lire lance deux programmes.
 * Une demande n'attend jamais, elle reçoit le dernier relevé connu. */
export function cached(read, every = 3 * 60_000) {
  let value = null, at = -Infinity, busy = false;
  return () => {
    if (!busy && Date.now() - at >= every) {
      busy = true;
      read().then((fresh) => { value = fresh; }, (error) => { console.error(error); }).finally(() => { at = Date.now(); busy = false; });
    }
    return value;
  };
}

/** Chargés au premier relevé, jamais attendus au chargement : ventilation.mjs importe ce fichier. */
let tools = null;

async function plans() {
  const [ventilation, rules] = await Promise.all([import('./ventilation.mjs'), import('./rules.mjs')]);
  tools = { ventilation, rules };
  const { LIMITS, readPlans, ways } = ventilation, reading = await readPlans();
  return { ...reading, ways: ways(reading), limits: { ...LIMITS, budget: LIMITS.budgetMonth } };
}

/** Ce qui dépend des agents en cours se juge à chaque demande, pas au rythme des forfaits. */
function withWays(reading, latest) {
  if (!tools) return { ...reading, plans: latest };
  const { codexOpenCode, readMachine, readRunning } = tools.ventilation;
  const running = attempt(() => readRunning(reading));
  const shown = latest && { ...latest, codexWay: codexOpenCode({ ...latest, now: reading.at, running }) };
  return { ...reading, plans: shown, help: tools.rules.help({ plans: shown, running, machine: attempt(readMachine), complete: reading.complete }) };
}

/** Relevé de Codex par l'API, chargé à la demande : lire les places ne doit pas en dépendre. */
async function codexReader() {
  try {
    const { codexCredit, defaultHome } = await import('./codex-credit.mjs');
    return ({ home, now }) => codexCredit(defaultHome(home), { now });
  } catch (error) { console.error(error); return null; }
}

const settings = () => {
  const port = Number(process.env.ATG_DASHBOARD_PORT || 4180), host = process.env.ATG_DASHBOARD_HOST || '0.0.0.0';
  if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error('ATG_DASHBOARD_PORT doit être un port, de 1 à 65535');
  return { port, host, url: `http://${host === '0.0.0.0' ? '127.0.0.1' : host}:${port}/` };
};

export function serve({ port, host }, read = snapshot) {
  const page = join(import.meta.dirname, 'dashboard.html');
  const server = createServer((request, response) => {
    const path = new URL(request.url, 'http://local').pathname;
    const send = (code, type, body) => response.writeHead(code, {
      'content-type': `${type}; charset=utf-8`, 'cache-control': 'no-store', 'x-content-type-options': 'nosniff', 'x-atg-dashboard': encodeURIComponent(ROOT),
      'content-security-policy': "default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; connect-src 'self'; img-src data:",
    }).end(request.method === 'HEAD' ? undefined : body);
    if (!['GET', 'HEAD'].includes(request.method)) return send(405, 'text/plain', 'Lecture seule');
    try {
      if (path === '/') return send(200, 'text/html', readFileSync(page));
      if (path === '/api/jobs') return send(200, 'application/json', request.method === 'HEAD' ? '' : JSON.stringify(read()));
      send(404, 'text/plain', 'Page inconnue');
    } catch (error) { console.error(error); send(500, 'text/plain', 'Relevé impossible'); }
  });
  return new Promise((done, fail) => server.once('error', fail).listen(port, host, () => done(server)));
}

/** `true` : le tableau de ce dépôt. `false` : personne. Sinon une erreur. */
async function answers(url) {
  const reply = await fetch(url, { method: 'HEAD', signal: AbortSignal.timeout(2000) }).catch((error) => {
    if (error.cause?.code === 'ECONNREFUSED') return null;
    throw new Error(`${url} ne répond pas correctement (${error.cause?.code ?? error.name})`);
  });
  if (!reply) return false;
  if (reply.headers.get('x-atg-dashboard') !== encodeURIComponent(ROOT)) throw new Error(`${url} est occupé par un autre programme : choisir ATG_DASHBOARD_PORT`);
  return true;
}

async function ensure({ url, port, host }) {
  const shown = addresses({ port, host });
  if (await answers(url)) return `Tableau de bord déjà ouvert : ${shown}`;
  spawn(process.execPath, [import.meta.filename], { cwd: ROOT, detached: true, stdio: 'ignore' }).unref();
  for (let i = 0; i < 50; i++) {
    await new Promise((next) => setTimeout(next, 100));
    if (await answers(url)) return `Tableau de bord ouvert : ${shown}`;
  }
  throw new Error('le tableau de bord ne démarre pas : lancer node scripts/dashboard.mjs pour voir l’erreur');
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    if (process.env.ATG_DASHBOARD === 'off') console.log('Tableau de bord désactivé (ATG_DASHBOARD=off)');
    else if (process.argv.includes('--ensure')) console.log(await ensure(settings()));
    else { const chosen = settings(), latest = cached(plans), credit = await codexReader(); await serve(chosen, () => { const fresh = latest(); return withWays(snapshot({ credit }), fresh); }); console.log(`Tableau de bord : ${addresses(chosen)}`); }
  } catch (error) { console.error(`[dashboard] ${error.message}`); process.exitCode = 1; }
}
