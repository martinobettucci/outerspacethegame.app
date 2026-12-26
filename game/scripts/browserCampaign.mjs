#!/usr/bin/env node
// @spec docs/BACKLOG.md#O6-83 | docs/DAT.md §14.131
// Toute la campagne du navigateur en une commande, reprise après une coupure. Bases locales de développement
// seulement. La table des parcours joués est game/packages/e2e/campaign.json ; résultats sous .tmp/browser-campaign/.
// Usage : ATG_CAMPAIGN_PG=postgres://…@localhost:55432/atg node game/scripts/browserCampaign.mjs run
//         node game/scripts/browserCampaign.mjs check | list | report
import { spawn } from 'node:child_process';
import { appendFileSync, closeSync, existsSync, mkdirSync, openSync, readdirSync, readFileSync, renameSync, unlinkSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join, resolve } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { pathToFileURL } from 'node:url';

const MARK = '683';
const LOCAL_HOSTS = ['127.0.0.1', 'localhost', '[::1]'];
const FINAL = ['passed', 'failed', 'skipped'];
const ERRORS_IN_A_ROW = 5;
const GRACE_MS = 30_000;
const TECHNICAL_SCALE = 7200;
const USAGE = `Usage : node game/scripts/browserCampaign.mjs check
        node game/scripts/browserCampaign.mjs list   [--only motif] [--kind technical|played]
        node game/scripts/browserCampaign.mjs run    [--only motif] [--kind technical|played] [--retry-failed] [--keep]
        node game/scripts/browserCampaign.mjs report [--only motif] [--kind technical|played]
ATG_CAMPAIGN_PG : serveur PostgreSQL local, nécessaire pour run. --only, répétable : expression cherchée dans « type/fichier#vue ».`;

const fail = (message) => { throw new Error(message); };

// ---- Table ----

export function careersOf(source) {
  const list = source.match(/!\[([^\]]*)\]\s*\.includes\(career\)/);
  if (!list) fail('Liste des carrières introuvable dans prepareCareer.ts.');
  return [...list[1].matchAll(/'([a-z]+)'/g)].map((m) => m[1]);
}

export function checkTable(table, { played, careers, sqlExists = () => true }) {
  const errors = [], lines = table.played ?? {};
  for (const file of played) if (!lines[file]) errors.push(`Fichier joué sans ligne : ${file}.`);
  for (const [file, line] of Object.entries(lines)) {
    const bad = (why) => errors.push(`${file} : ${why}.`);
    if (!played.includes(file)) errors.push(`Ligne sans fichier : ${file}.`);
    if (!line.source) bad('source manquante');
    if (line.status === 'unknown') { if (!line.missing) bad('unknown sans dire ce qui manque'); continue; }
    if (line.status !== undefined) bad(`état inconnu ${line.status}`);
    if (!line.views?.length) { bad('aucune vue'); continue; }
    if (new Set(line.views.map((v) => v.name)).size !== line.views.length) bad('deux vues du même nom');
    for (const view of line.views) {
      const job = { ...line, ...view };
      if (job.prepare?.career) {
        if (!careers.includes(job.prepare.career[0])) bad(`carrière inconnue ${job.prepare.career[0]}`);
      } else if (job.prepare?.database !== 'migrated') bad('préparation manquante');
      if (!(job.timeScale > 0)) bad('TIME_SCALE manquant');
      for (const sql of job.sql ?? []) if (!sqlExists(sql)) bad(`SQL absent ${sql}`);
      for (const before of job.before ?? []) if (!lines[before] || lines[before].status === 'unknown') bad(`préalable non jouable ${before}`);
    }
  }
  return errors;
}

export function planJobs(table, technical) {
  const jobs = technical.map((file) => ({ key: `technical/${file}#desk`, kind: 'technical', file, view: 'desk' }));
  for (const [file, line] of Object.entries(table.played)) {
    if (line.status === 'unknown') {
      jobs.push({ key: `played/${file}#desk`, kind: 'played', file, view: 'desk', unknown: line.missing, prepare: line.prepare, timeScale: line.timeScale });
      continue;
    }
    const { views, source, env: common = {}, ...shared } = line;
    for (const { name, env: own, ...view } of views) {
      jobs.push({ before: [], ...shared, ...view, key: `played/${file}#${name}`, kind: 'played', file, view: name,
        prepareEnv: common, env: { ...common, ...own } });
    }
  }
  return jobs;
}

export const recipeOf = (job) => JSON.stringify([job.prepare, job.prepareTimeScale ?? job.timeScale, job.prepareEnv ?? {}, job.family ?? null]);
const stateOf = (job) => JSON.stringify([recipeOf(job), job.timeScale, job.sql ?? [], job.sqlText ?? '']);

/** Les fichiers techniques d'abord ; puis, pour qu'une base serve à une suite, chaque fichier après ses préalables. */
export function orderJobs(jobs) {
  const sortKey = (j) => [j.kind === 'technical' ? '0' : '1', j.view, j.unknown ? '' : recipeOf(j), [...(j.before ?? []), j.file].join('>')].join('\u0000');
  return [...jobs].sort((a, b) => (sortKey(a) < sortKey(b) ? -1 : sortKey(a) > sortKey(b) ? 1 : 0));
}

export function filterJobs(jobs, { only = [], kind } = {}) {
  const patterns = only.map((p) => new RegExp(p));
  return jobs.filter((j) => (!kind || j.kind === kind) && (!patterns.length || patterns.some((p) => p.test(j.key))));
}

// ---- Résultats ----

export const lastResult = (record) => record?.attempts.findLast((a) => FINAL.includes(a.status));

export function selectPending(jobs, results, { retryFailed = false } = {}) {
  return jobs.filter((job) => {
    if (job.unknown) return false;
    const result = lastResult(results.get(job.key));
    return !result || (retryFailed && result.status !== 'passed');
  });
}

export function classify({ report, code, interrupted }) {
  if (interrupted) return { status: 'interrupted', reason: 'coupure' };
  const stats = report?.stats ?? {};
  const counts = { passed: stats.expected ?? 0, failed: stats.unexpected ?? 0, skipped: stats.skipped ?? 0, flaky: stats.flaky ?? 0 };
  const titles = [], skips = [];
  const walk = (suite) => {
    for (const spec of suite.specs ?? []) for (const test of spec.tests ?? []) {
      if (test.status === 'unexpected' || test.status === 'flaky') titles.push(spec.title);
      if (test.status === 'skipped') skips.push(test.annotations?.find((a) => a.type === 'skip')?.description ?? spec.title);
    }
    (suite.suites ?? []).forEach(walk);
  };
  (report?.suites ?? []).forEach(walk);
  const message = report?.errors?.[0]?.message?.split('\n')[0];
  if (!report || counts.passed + counts.failed + counts.skipped + counts.flaky === 0) {
    return { status: 'error', counts, reason: message ?? `aucun essai joué (code ${code})` };
  }
  if (counts.failed || counts.flaky || message || code !== 0) {
    return { status: 'failed', counts, reason: titles.join(' ; ') || message || `code ${code}` };
  }
  if (counts.skipped) return { status: 'skipped', counts, reason: [...new Set(skips)].join(' ; ') };
  return { status: 'passed', counts };
}

export function mergeOutcomes(outcomes) {
  const rank = ['passed', 'skipped', 'failed', 'error', 'interrupted'];
  const worst = outcomes.reduce((a, b) => (rank.indexOf(b.status) > rank.indexOf(a.status) ? b : a));
  const counts = {};
  for (const o of outcomes) for (const [k, v] of Object.entries(o.counts ?? {})) counts[k] = (counts[k] ?? 0) + v;
  return { ...worst, counts };
}

export function summarize(jobs, results, commit) {
  const summary = { passed: [], failed: [], skipped: [], never: [] };
  for (const job of jobs) {
    const record = results.get(job.key), result = lastResult(record), last = record?.attempts.at(-1);
    const line = { key: job.key, commit: result?.commit, proved: result?.status === 'passed' && result.commit === commit && !result.dirty };
    if (result) {
      const earlier = record.attempts.filter((a) => FINAL.includes(a.status)).slice(0, -1).map((a) => a.status);
      summary[result.status].push({ ...line, reason: result.reason, earlier });
    } else {
      summary.never.push({ ...line, reason: job.unknown ? `unknown : ${job.unknown}`
        : !last ? 'pas encore joué'
          : last.status === 'running' ? 'coupé pendant le passage'
            : `${last.status} : ${last.reason}` });
    }
  }
  return summary;
}

export function chooseCampaign(state, commit, keep, now) {
  if (state && (state.commit === commit || keep)) return { ...state, commit };
  const runId = Math.max(Math.floor(now / 1000), Number(state?.runId ?? 0) + 1);
  return { runId: String(runId), commit, seq: 0 };
}

// ---- Bases ----

export function serverUrl(raw) {
  if (!raw) fail('ATG_CAMPAIGN_PG manque : adresse du serveur PostgreSQL local.');
  let url;
  try { url = new URL(raw); } catch { return fail('ATG_CAMPAIGN_PG illisible.'); }
  if (url.protocol !== 'postgres:' || !LOCAL_HOSTS.includes(url.hostname) || url.search || url.hash) {
    fail('ATG_CAMPAIGN_PG doit être une adresse postgres:// locale, sans paramètre.');
  }
  if (url.pathname === '/atg_dev') fail('ATG_CAMPAIGN_PG ne doit pas nommer atg_dev.');
  if (url.pathname === '' || url.pathname === '/') url.pathname = '/postgres';
  return url;
}

export const databaseUrl = (server, name) => Object.assign(new URL(server), { pathname: '/' + name }).href;

export function familyOf(job) {
  if (job.family) return job.family;
  const [career, stage] = job.prepare.career ?? ['run'];
  if (career === 'gate' && stage === 'lost') return 'gatelost';
  return career === 'evacuation' ? 'orbital' : career;
}

export function databaseName(campaign, family, seq) {
  const tail = `${MARK}${campaign.runId}${String(seq).padStart(4, '0')}`;
  return family === 'e2e' ? `atg_dev_e2e_${tail}` : `atg_dev_proof_${family}_${tail}`;
}

/** Seule une base inscrite au registre de l'outil, au nom de sa campagne, peut être supprimée. */
export function assertOwned(name, ledger) {
  const entry = ledger.find((e) => e.name === name);
  const own = entry && new RegExp(`^atg_dev_(proof_[a-z]+|e2e)_${MARK}${entry.runId}\\d{4,}$`).test(name);
  if (!own) fail(`Refus : la base ${name} n'a pas été créée par la campagne.`);
  return entry;
}

// ---- Commandes ----

export function baseEnv(env) {
  const kept = ['ATG_CHROMIUM', 'ATG_E2E_API_PORT', 'ATG_E2E_CLIENT_PORT'];
  const dropped = ['DATABASE_URL', 'TIME_SCALE', 'TICK_MS', 'PLAYWRIGHT_JSON_OUTPUT_NAME'];
  return Object.fromEntries(Object.entries(env).filter(([k]) => !dropped.includes(k) && (!k.startsWith('ATG_') || kept.includes(k))));
}

const pnpm = (...args) => ({ cmd: 'pnpm', args });
const server = (...args) => pnpm('--filter', '@atg/server', ...args);

export const commands = {
  build: () => pnpm('--filter', '@atg/shared', 'build'),
  migrate: () => server('migrate'),
  seed: () => server('seed'),
  prepare: (args) => server('exec', 'tsx', 'src/db/prepareCareer.ts', ...args),
  play: (kind, file, output, grep) => pnpm('--filter', '@atg/e2e', 'exec', 'playwright', 'test', '--config',
    kind === 'technical' ? 'playwright.config.ts' : 'playwright.proof.ts', `${kind === 'technical' ? 'tests' : 'proof'}/${file}`,
    `--output=${output}`, '--reporter=list,json', ...(grep ? ['-g', grep] : [])),
};

// ---- Point unique de lancement des processus, et dépendances réelles ----

function processTree(root) {
  const children = new Map();
  try {
    for (const pid of readdirSync('/proc').filter((n) => /^\d+$/.test(n))) {
      try {
        const stat = readFileSync(`/proc/${pid}/stat`, 'utf8');
        const parent = Number(stat.slice(stat.lastIndexOf(')') + 2).split(' ')[1]);
        children.set(parent, [...(children.get(parent) ?? []), Number(pid)]);
      } catch { /* processus déjà parti */ }
    }
  } catch { return [root]; }
  const tree = [root];
  for (let i = 0; i < tree.length; i++) tree.push(...(children.get(tree[i]) ?? []));
  return tree;
}

const alive = (pid) => { try { process.kill(pid, 0); return true; } catch (error) { return error.code === 'EPERM'; } };
const signal = (pid, name) => { try { process.kill(pid, name); } catch { /* déjà parti */ } };

/** SIGINT d'abord : Playwright arrête alors ses serveurs. Ce qui reste après le délai est tué. */
export function launchProcess({ cmd, args, cwd, env, onData, graceMs = GRACE_MS }) {
  const child = spawn(cmd, args, { cwd, env, detached: true, stdio: ['ignore', 'pipe', 'pipe'] });
  child.stdout.on('data', (chunk) => onData('out', chunk));
  child.stderr.on('data', (chunk) => onData('err', chunk));
  let tree = [], timer;
  const force = () => { signal(-child.pid, 'SIGKILL'); tree.forEach((pid) => signal(pid, 'SIGKILL')); };
  const done = new Promise((ok) => {
    child.on('error', (error) => { onData('err', Buffer.from(error.message)); ok({ code: 127 }); });
    child.on('close', async (code, by) => {
      for (const end = Date.now() + graceMs; tree.some(alive) && Date.now() < end;) await delay(100);
      clearTimeout(timer);
      if (tree.some(alive)) force();
      ok({ code: code ?? 1, signal: by });
    });
  });
  return {
    pid: child.pid,
    done,
    kill(now = false) {
      tree = [...new Set([...tree, ...processTree(child.pid)])];
      if (now) return force();
      signal(-child.pid, 'SIGINT');
      timer ??= setTimeout(force, graceMs);
    },
  };
}

function realDeps(root) {
  return {
    launch: launchProcess,
    async sql(url, text) {
      const { Client } = createRequire(join(root, 'game/packages/server/package.json'))('pg');
      const client = new Client({ connectionString: url });
      await client.connect();
      try { return (await client.query(text)).rows ?? []; } finally { await client.end(); }
    },
    sleep: (ms, abort) => delay(ms, undefined, { signal: abort }),
    now: Date.now,
    env: process.env,
    signals: process,
    print: (line) => console.log(line),
  };
}

// ---- Fichiers ----

const readJson = (path, otherwise) => (existsSync(path) ? JSON.parse(readFileSync(path, 'utf8')) : otherwise);
function writeJson(path, value) {
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path + '.tmp', JSON.stringify(value, null, 1) + '\n');
  renameSync(path + '.tmp', path);
}
const slug = (key) => key.replace(/[^A-Za-z0-9._-]+/g, '_');

export function takeLock(path) {
  mkdirSync(dirname(path), { recursive: true });
  for (let tries = 0; tries < 2; tries++) {
    try {
      const fd = openSync(path, 'wx');
      writeFileSync(fd, String(process.pid));
      closeSync(fd);
      return () => unlinkSync(path);
    } catch (error) {
      if (error.code !== 'EEXIST') throw error;
      const holder = Number(readFileSync(path, 'utf8'));
      if (!holder || alive(holder)) fail(`Une campagne tient déjà le verrou (processus ${holder || '?'}) : ${path}.`);
      unlinkSync(path);
    }
  }
  return fail(`Verrou impossible à prendre : ${path}.`);
}

export function loadResults(dir) {
  const results = new Map();
  if (existsSync(dir)) for (const file of readdirSync(dir).filter((f) => f.endsWith('.json'))) {
    const record = readJson(join(dir, file));
    results.set(record.key, record);
  }
  return results;
}

export function loadProject(root) {
  const e2e = join(root, 'game/packages/e2e');
  const list = (dir, end) => readdirSync(join(e2e, dir)).filter((f) => f.endsWith(end)).sort();
  return {
    e2e,
    table: readJson(join(e2e, 'campaign.json')) ?? fail('game/packages/e2e/campaign.json manque.'),
    technical: list('tests', '.spec.ts'),
    played: list('proof', '.play.ts'),
    careers: careersOf(readFileSync(join(root, 'game/packages/server/src/db/prepareCareer.ts'), 'utf8')),
  };
}

const checkProject = (project) => checkTable(project.table,
  { played: project.played, careers: project.careers, sqlExists: (sql) => existsSync(join(project.e2e, sql)) });

// ---- Campagne ----

export async function runCampaign({ root, out, only, kind, retryFailed, keep }, deps) {
  const project = loadProject(root);
  const errors = checkProject(project);
  if (errors.length) fail(`Table incohérente :\n${errors.join('\n')}`);
  const pg = serverUrl(deps.env.ATG_CAMPAIGN_PG);
  const release = takeLock(join(out, 'lock'));
  const abort = new AbortController();
  let current, cut, campaign, statePath;
  const onSignal = (name) => {
    current?.kill(Boolean(cut));
    cut ??= name;
    abort.abort();
  };
  const names = ['SIGINT', 'SIGTERM', 'SIGHUP'];
  const handlers = names.map((name) => [name, () => onSignal(name)]);
  handlers.forEach(([name, handler]) => deps.signals.on(name, handler));

  const env = baseEnv(deps.env), game = join(root, 'game');
  const admin = (text) => deps.sql(pg.href, text);
  const interrupted = () => { if (cut) throw new Error('coupure'); };

  async function call(command, extra = {}, log, stale) {
    interrupted();
    let stdout = '';
    current = deps.launch({ ...command, cwd: game, env: { ...env, ...extra }, onData: (stream, chunk) => {
      if (stream === 'out') stdout = (stdout + chunk).slice(-65536);
      if (log) appendFileSync(log, chunk);
    } });
    if (stale) writeJson(statePath, { ...campaign, child: { pid: current.pid, marker: stale } });
    try {
      const result = await current.done;
      return { ...result, stdout };
    } finally {
      current = undefined;
      if (stale) writeJson(statePath, campaign);
    }
  }

  try {
    mkdirSync(out, { recursive: true });
    writeFileSync(join(out, '.gitignore'), '*\n');
    const git = async (...args) => {
      const r = await call({ cmd: 'git', args });
      if (r.code !== 0) fail('Commit illisible : git a échoué.');
      return r.stdout.trim();
    };
    const commit = await git('rev-parse', 'HEAD');
    const dirty = Boolean(await git('status', '--porcelain', '--untracked-files=no'));
    statePath = join(out, 'campaign.json');
    const previous = readJson(statePath);
    if (previous?.child) deps.killStale?.(previous.child);
    campaign = chooseCampaign(previous, commit, keep, deps.now());
    delete campaign.child;
    writeJson(statePath, campaign);
    const dir = join(out, 'campaigns', campaign.runId), resultsDir = join(dir, 'results');
    const results = loadResults(resultsDir);

    const ledgerPath = join(out, 'databases.json');
    let ledger = readJson(ledgerPath, []);
    const where = `${pg.hostname}:${pg.port}`;
    async function drop(name) {
      const entry = assertOwned(name, ledger);
      await admin(`DROP DATABASE IF EXISTS "${entry.name}" WITH (FORCE)`);
      ledger = ledger.filter((e) => e !== entry);
      writeJson(ledgerPath, ledger);
    }
    async function create(family, template) {
      const name = databaseName(campaign, family, ++campaign.seq);
      writeJson(statePath, campaign);
      if ((await admin(`SELECT 1 FROM pg_database WHERE datname = '${name}'`)).length) fail(`Refus : la base ${name} existe déjà.`);
      ledger.push({ name, runId: campaign.runId, server: where });
      writeJson(ledgerPath, ledger);
      await admin(`CREATE DATABASE "${name}"${template ? ` TEMPLATE "${template}"` : ''}`);
      return name;
    }
    const dropAll = async () => { for (const e of ledger.filter((x) => x.server === where)) await drop(e.name); };
    await dropAll();

    const all = orderJobs(planJobs(project.table, project.technical));
    const pending = selectPending(filterJobs(all, { only, kind }), results, { retryFailed });
    deps.print(`Campagne ${campaign.runId}, commit ${commit.slice(0, 10)}${dirty ? ' (arbre modifié)' : ''} : ${pending.length} passages à jouer.`);
    if (!pending.length) return { code: 0, campaign, played: [] };

    const logOf = (name) => { mkdirSync(join(dir, 'logs'), { recursive: true }); return join(dir, 'logs', name + '.log'); };
    async function must(command, extra, log) {
      const r = await call(command, extra, log);
      interrupted();
      if (r.code !== 0) fail(`préparation en échec (code ${r.code}), voir ${log}`);
      return r;
    }
    await must(commands.build(), {}, logOf('build'));

    const templates = new Map(), broken = new Map();
    let live, technicalDb, inARow = 0;
    const played = [];

    async function prepareInto(name, job, log) {
      const scale = String(job.prepareTimeScale ?? job.timeScale);
      const extra = { DATABASE_URL: databaseUrl(pg, name), TIME_SCALE: scale, ATG_TEST_ENDPOINTS: '0',
        NODE_ENV: 'development', ATG_LOCAL_REGISTRY: '1', ...job.prepareEnv };
      if (!job.prepare.career) {
        await must(commands.migrate(), extra, log);
        if (job.prepare.seed) await must(commands.seed(), extra, log);
        return {};
      }
      const { stdout } = await must(commands.prepare(job.prepare.career), extra, log);
      const printed = {};
      for (const line of stdout.split('\n')) if (line.startsWith('{')) try { Object.assign(printed, JSON.parse(line)); } catch { /* autre ligne */ }
      return Object.fromEntries(Object.entries(job.capture ?? {}).map(([variable, key]) =>
        [variable, printed[key] ?? fail(`prepareCareer n'a pas imprimé « ${key} », voir ${log}`)]));
    }

    /** Une carrière qui vieillit se prépare pour son seul passage ; les autres se préparent une fois puis se copient. */
    async function freshDatabase(job, log) {
      const family = familyOf(job);
      if (!job.keeps && (job.prepareTimeScale ?? job.timeScale) !== 1) {
        const name = await create(family);
        return { name, captured: await prepareInto(name, job, log) };
      }
      let template = templates.get(recipeOf(job));
      if (!template) {
        const name = await create(family);
        template = { name, captured: await prepareInto(name, job, log) };
        templates.set(recipeOf(job), template);
      }
      return { name: await create(family, template.name), captured: template.captured };
    }

    async function playwright(job, db, attempt, { grep, timeScale } = {}) {
      const id = `${slug(job.key)}.${attempt}`;
      const report = join(dir, 'reports', id + '.json'), output = join(dir, 'output', id), log = logOf(id);
      mkdirSync(dirname(report), { recursive: true });
      if (existsSync(report)) unlinkSync(report);
      const extra = job.kind === 'technical'
        ? { DATABASE_URL: databaseUrl(pg, db.name), PLAYWRIGHT_JSON_OUTPUT_NAME: report }
        : { DATABASE_URL: databaseUrl(pg, db.name), TIME_SCALE: String(timeScale ?? job.timeScale), ATG_TEST_ENDPOINTS: '0',
          ...job.env, ...db.captured, PLAYWRIGHT_JSON_OUTPUT_NAME: report };
      const { code } = await call(commands.play(job.kind, job.file, output, grep), extra, log, output);
      let parsed;
      try { parsed = readJson(report); } catch { /* rapport tronqué */ }
      return { ...classify({ report: parsed, code, interrupted: Boolean(cut) }), log, report };
    }

    async function playedDatabase(job, attempt) {
      const state = stateOf(job);
      if (live?.state === state && JSON.stringify(live.history) === JSON.stringify(job.before)) return live;
      if (live) { await drop(live.name); live = undefined; }
      const recipe = recipeOf(job);
      if (broken.has(recipe)) return { blocked: broken.get(recipe) };
      let db;
      try {
        db = await freshDatabase(job, logOf(`${slug(job.key)}.${attempt}.prepare`));
      } catch (error) {
        if (!cut) broken.set(recipe, `préparation déjà en échec : ${error.message}`);
        throw error;
      }
      live = { ...db, state, history: [] };
      for (const sql of job.sql ?? []) await deps.sql(databaseUrl(pg, db.name), readFileSync(join(project.e2e, sql), 'utf8'));
      if (job.sqlText) await deps.sql(databaseUrl(pg, db.name), job.sqlText);
      for (const file of job.before) {
        const setup = all.find((j) => j.kind === 'played' && j.file === file);
        const outcome = await playwright({ ...setup, key: `${job.key}.before-${file}`, timeScale: job.timeScale }, live, attempt);
        interrupted();
        if (outcome.status !== 'passed') return { blocked: `préalable ${file} non réussi (${outcome.status}), voir ${outcome.log}` };
        live.history.push(file);
      }
      return live;
    }

    async function attemptJob(job, attempt) {
      if (job.needsPort && job.needsPort !== pg.port) return { status: 'blocked', reason: `demande le serveur du port ${job.needsPort}` };
      if (job.kind === 'technical') {
        if (!technicalDb) {
          const name = await create('e2e');
          const extra = { DATABASE_URL: databaseUrl(pg, name), TIME_SCALE: String(TECHNICAL_SCALE), NODE_ENV: 'development' };
          await must(commands.migrate(), extra, logOf('technical.prepare'));
          await must(commands.seed(), extra, logOf('technical.prepare'));
          technicalDb = { name };
        }
        return playwright(job, technicalDb, attempt);
      }
      const db = await playedDatabase(job, attempt);
      if (db.blocked) return { status: 'blocked', reason: db.blocked };
      if (job.waitSeconds) await deps.sleep(job.waitSeconds * 1000, abort.signal);
      const outcomes = [];
      for (const step of job.steps ?? [{ grep: job.grep }]) {
        outcomes.push(await playwright(job, db, `${attempt}${job.steps ? '-' + outcomes.length : ''}`, step));
        if (cut || !['passed', 'skipped'].includes(outcomes.at(-1).status)) break;
      }
      const outcome = mergeOutcomes(outcomes);
      if (outcome.status === 'passed') db.history.push(job.file);
      else db.state = undefined;
      return outcome;
    }

    for (const [index, job] of pending.entries()) {
      if (cut) break;
      const record = results.get(job.key) ?? { key: job.key, kind: job.kind, file: job.file, view: job.view, attempts: [] };
      const path = join(resultsDir, slug(job.key) + '.json');
      const attempt = record.attempts.length + 1;
      const started = { commit, dirty, startedAt: new Date(deps.now()).toISOString() };
      record.attempts.push({ ...started, status: 'running' });
      results.set(job.key, record);
      writeJson(path, record);
      let outcome;
      try {
        outcome = await attemptJob(job, attempt);
      } catch (error) {
        outcome = { status: cut ? 'interrupted' : 'error', reason: error.message };
        if (live) { await drop(live.name); live = undefined; }
        if (job.kind === 'technical' && !cut) technicalDb = undefined;
      }
      record.attempts[attempt - 1] = { ...started, ...outcome, endedAt: new Date(deps.now()).toISOString() };
      writeJson(path, record);
      played.push({ key: job.key, ...outcome });
      deps.print(`[${index + 1}/${pending.length}] ${outcome.status} ${job.key}${outcome.status === 'passed' ? '' : ' — ' + outcome.reason}`);
      inARow = outcome.status === 'error' ? inARow + 1 : outcome.status === 'blocked' ? inARow : 0;
      if (inARow >= ERRORS_IN_A_ROW) { deps.print(`Arrêt après ${inARow} pannes de suite : voir les journaux sous ${join(dir, 'logs')}.`); break; }
    }
    await dropAll();
    const code = cut ? (cut === 'SIGINT' ? 130 : cut === 'SIGTERM' ? 143 : 129)
      : played.length === pending.length && played.every((p) => p.status === 'passed') ? 0 : 1;
    return { code, campaign, played };
  } catch (error) {
    if (!cut) throw error;
    return { code: cut === 'SIGINT' ? 130 : cut === 'SIGTERM' ? 143 : 129, played: [] };
  } finally {
    handlers.forEach(([name, handler]) => deps.signals.off(name, handler));
    release();
  }
}

// ---- Commandes de lecture ----

/** Le commit courant, lu par git par le même point de lancement. */
export async function currentCommit(root, deps) {
  let text = '';
  const child = deps.launch({ cmd: 'git', args: ['rev-parse', 'HEAD'], cwd: root, env: baseEnv(deps.env),
    onData: (stream, chunk) => { if (stream === 'out') text += chunk; } });
  const { code } = await child.done;
  return code === 0 ? text.trim() : undefined;
}

function preparation(job) {
  if (!job.prepare) return 'préparation inconnue';
  const base = job.prepare.career ? job.prepare.career.join(' ') : job.prepare.seed ? 'base migrée et semée' : 'base migrée';
  return `${base}, ×${job.timeScale ?? '?'}`;
}

export function listLines(jobs, results, commit) {
  return jobs.map((job) => {
    const result = lastResult(results.get(job.key));
    const state = job.unknown ? 'unknown' : !result ? 'à jouer'
      : `${result.status}${result.commit === commit && !result.dirty ? ' sur ce commit' : ` (${result.commit.slice(0, 10)}${result.dirty ? ', arbre modifié' : ''})`}`;
    return `${job.key}\t${job.kind === 'technical' ? `base technique, ×${TECHNICAL_SCALE}` : preparation(job)}\t${state}`;
  });
}

export function reportLines(summary) {
  const titles = { passed: 'Réussis', failed: 'En échec', skipped: 'Ignorés (non réussis)', never: 'Jamais joués' };
  const lines = Object.entries(titles).map(([k, title]) => `${title} : ${summary[k].length}`);
  lines.push(`Prouvés sur ce commit : ${summary.passed.filter((l) => l.proved).length}`);
  for (const k of ['failed', 'skipped', 'never']) {
    if (!summary[k].length) continue;
    lines.push('', `${titles[k]} :`, ...summary[k].map((l) => `  ${l.key} — ${l.reason}${l.earlier?.length ? ` (avant : ${l.earlier.join(', ')})` : ''}`));
  }
  return lines;
}

export function parseArgs(argv) {
  const [command, ...args] = argv;
  if (!['check', 'list', 'run', 'report'].includes(command)) fail(USAGE);
  const options = { only: [] };
  for (let i = 0; i < args.length; i++) {
    if (command !== 'check' && args[i] === '--only' && args[i + 1]) options.only.push(args[++i]);
    else if (command !== 'check' && args[i] === '--kind' && ['technical', 'played'].includes(args[i + 1])) options.kind = args[++i];
    else if (command === 'run' && args[i] === '--retry-failed') options.retryFailed = true;
    else if (command === 'run' && args[i] === '--keep') options.keep = true;
    else fail(`Option inconnue : ${args[i]}.\n${USAGE}`);
  }
  return { command, ...options };
}

export async function main(argv, { root = resolve(import.meta.dirname, '../..'), deps = realDeps(root) } = {}) {
  const options = parseArgs(argv);
  const out = join(root, '.tmp/browser-campaign');
  if (options.command === 'run') return (await runCampaign({ ...options, root, out }, deps)).code;
  const project = loadProject(root);
  if (options.command === 'check') {
    const errors = checkProject(project);
    errors.forEach(deps.print);
    const lines = Object.values(project.table.played), unknown = lines.filter((l) => l.status === 'unknown').length;
    deps.print(`${project.technical.length} fichiers techniques, ${project.played.length} joués, ${unknown} unknown, ${errors.length} erreur(s).`);
    return errors.length ? 1 : 0;
  }
  const commit = await currentCommit(root, deps);
  const campaign = readJson(join(out, 'campaign.json'));
  const results = campaign ? loadResults(join(out, 'campaigns', campaign.runId, 'results')) : new Map();
  const jobs = filterJobs(orderJobs(planJobs(project.table, project.technical)), options);
  (options.command === 'list' ? listLines(jobs, results, commit) : reportLines(summarize(jobs, results, commit))).forEach(deps.print);
  return 0;
}

/** Un processus de navigateur resté d'une campagne tuée : reconnu à son dossier de sortie, puis arrêté. */
function killStale({ pid, marker }) {
  try {
    if (!readFileSync(`/proc/${pid}/cmdline`, 'utf8').includes(marker)) return;
  } catch { return; }
  processTree(pid).forEach((p) => signal(p, 'SIGKILL'));
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const root = resolve(import.meta.dirname, '../..');
  try {
    process.exitCode = await main(process.argv.slice(2), { root, deps: { ...realDeps(root), killStale } });
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
