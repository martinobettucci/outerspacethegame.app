// @spec docs/BACKLOG.md#O6-98 | docs/BACKLOG.md#O6-86 | docs/BACKLOG.md#O6-87 | docs/BACKLOG.md#O6-84 | docs/BACKLOG.md#O6-85 | docs/BACKLOG.md#O6-80 | docs/BACKLOG.md#O6-82 | docs/BACKLOG.md#O6-56 | docs/BACKLOG.md#O6-57 | docs/BACKLOG.md#O6-60 | docs/BACKLOG.md#O6-61 | docs/BACKLOG.md#O6-62 | docs/BACKLOG.md#O6-65 | docs/BACKLOG.md#O6-77 | docs/DAT.md §14.87, §14.94
// @verifies docs/BACKLOG.md#O6-98 | docs/BACKLOG.md#O6-86 | docs/BACKLOG.md#O6-87 | docs/BACKLOG.md#O6-84 | docs/BACKLOG.md#O6-85 | docs/BACKLOG.md#O6-80 | docs/BACKLOG.md#O6-82 | docs/BACKLOG.md#O6-56 | docs/BACKLOG.md#O6-57 | docs/BACKLOG.md#O6-60 | docs/BACKLOG.md#O6-61 | docs/BACKLOG.md#O6-62 | docs/BACKLOG.md#O6-65 | docs/BACKLOG.md#O6-77 | docs/DAT.md §14.87, §14.94
// Lancer : node --test tests/dashboard/test-dashboard.mjs
import assert from 'node:assert/strict';
import { execFile, spawn } from 'node:child_process';
import { chmodSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { test } from 'node:test';
import { promisify } from 'node:util';
import { CONSTANTS, help, openNow, rules } from '../../scripts/rules.mjs';
import { addresses, cached, codexByApi, ending, mergeJobs, missionCost, modelName, readProcess, readRegister, serve, stopCause, takesPlace, wayOf } from '../../scripts/dashboard.mjs';

const root = resolve(import.meta.dirname, '../..'), run = promisify(execFile);
const at = (argv, folder = 'essai-u') => readProcess({ argv, cwd: `/r/.tmp/claude/${folder}` }, '/r');
const REGISTER = `# M
| Run | Script | Missions et unités | État |
|---|---|---|---|
| \`wf_1\` | lot | \`un\` (O1.1), relecture \`deux\` (O1.2, O1.3) | en cours |
| \`claude -p\`, Sonnet | x | \`trois\` (O2.1) | livré, à relire |
| OpenCode, Haiku | y | \`quatre\` | en cours |

## Bilan

| Date | Mission | Modèle | Voie | Durée | Coût | Issue |
|---|---|---|---|---|---|---|
| 25/12 | \`ancien\` (O0.1) | Opus | forfait | 10 min | forfait | acceptée |

## Preuves
| Preuve | Pour | État |
|---|---|---|
| \`autre\` | x | y |
`;
const merge = (extra) => mergeJobs({ live: [], agents: [], register: readRegister(REGISTER), activity: () => null, ...extra });
const by = (jobs, id) => jobs.find((j) => j.id === id);

test('chaque agent délégué est reconnu à sa commande', () => {
  assert.deepEqual(at(['claude', '-p', '--model', 'claude-opus-5-6', 'mission']), { tool: 'claude', name: 'essai', model: 'claude-opus-5-6' });
  assert.equal(at(['node', '/x/codex', 'exec', '-m', 'gpt-6.3-astra', 'mission']).tool, 'codex');
  assert.deepEqual(at(['bwrap', '--chdir', '/r/.tmp/claude/oc-u', '/h/opencode', 'run', '-m', 'anthropic/claude-haiku-5-5', 'x']),
    { tool: 'opencode', name: 'oc', model: 'anthropic/claude-haiku-5-5' });
});

test('les autres programmes ne sont pas des agents délégués', () => {
  assert.equal(at(['claude', '-p', '/usage']), null, 'relevé du forfait');
  assert.equal(at(['claude']), null, 'session du responsable');
  assert.equal(at(['codex']), null);
  assert.equal(at(['timeout', '60', 'claude', '-p', 'x']), null, 'enveloppe');
  assert.equal(readProcess({ argv: ['claude', '-p', 'x'], cwd: '/ailleurs' }, '/r'), null);
  assert.equal(readProcess({ argv: ['claude', '-p', 'x'], cwd: null }, '/r'), null);
});

test('forfait, crédit API et gratuit', () => {
  assert.equal(wayOf('claude', 'claude-sonnet-5-6'), 'forfait');
  assert.equal(wayOf('codex', 'gpt-6.3-astra'), 'forfait');
  assert.equal(wayOf('opencode', 'anthropic/claude-sonnet-5-6#medium'), 'api');
  assert.equal(wayOf('opencode', 'opencode/deepseek-v4.1-flash-free'), 'gratuit');
  assert.equal(modelName('anthropic/claude-sonnet-5-6#medium'), 'sonnet 5.6 (medium)');
  assert.equal(modelName('lelabs/qwen3.6:35b'), 'qwen3.6:35b');
  assert.equal(modelName(null), null);
});

test('un Codex lancé avec le dossier de l’API passe par le crédit API', () => {
  const env = (value) => `PATH=/bin\0CODEX_HOME=${value}\0X=1\0`;
  assert.equal(codexByApi(env('/h/.config/atg-media/codex-home'), '/r', '/h'), true);
  assert.equal(codexByApi(env('/h/.config/atg-media/codex-home/'), '/r', '/h'), true);
  assert.equal(codexByApi(env('/h/.codex'), '/r', '/h'), false);
  assert.equal(codexByApi('PATH=/bin\0', '/r', '/h'), false);
  assert.equal(codexByApi(null, '/r', '/h'), false);
  const live = { tool: 'codex', name: 'astra', model: 'gpt-6.3-astra', started: 1 };
  assert.equal(by(merge({ live: [{ ...live, api: true }] }), 'astra').way, 'api');
  assert.equal(by(merge({ live: [live] }), 'astra').way, 'forfait');
});

test('une mission Codex finie garde sa voie par la colonne Run et son coût par le relevé', () => {
  const register = readRegister(REGISTER.replace('| `claude -p`, Sonnet |', '| `codex exec` Astra, API OpenAI |'));
  const job = by(mergeJobs({ live: [], agents: [], register, activity: () => null }), 'trois');
  assert.deepEqual([job.tool, job.way, job.model], ['codex', 'api', 'astra']);
  const spending = { orphan: false, folders: { '/r/.tmp/claude/trois-u': { usd: 1, incomplete: false }, '/r/.tmp/claude/trois-u/essai': { usd: 2, incomplete: true },
    '/autre/.tmp/claude/trois-u': { usd: 9, incomplete: false }, '/r': { usd: 4, incomplete: false } } };
  assert.deepEqual(missionCost(spending, '/r', 'trois'), { usd: 3, incomplete: true });
  assert.equal(missionCost(spending, '/r', 'un'), null);
});

test('le relevé donne le coût à la mission, sans envoyer les chemins à la page', async () => {
  const { snapshot } = await import('../../scripts/dashboard.mjs');
  const work = mkdtempSync(join(tmpdir(), 'dashboard-cost-'));
  try {
    mkdirSync(join(work, 'docs'));
    writeFileSync(join(work, 'docs/MISSIONS.md'), '# M\n| Run | Script | Missions et unités | État |\n|---|---|---|---|\n| Codex, API OpenAI | x | `astra` | livré |\n');
    const folder = join(work, '.tmp/claude/astra-u');
    const credit = () => ({ week: 1, month: 2, unknown: [], damaged: false, orphan: false, incomplete: false, folders: { [folder]: { usd: 3, incomplete: false } } });
    const reading = snapshot({ root: work, home: work, credit });
    assert.deepEqual(by(reading.jobs, 'astra').cost, { usd: 3, incomplete: false });
    assert.deepEqual(reading.codexApi, { week: 1, month: 2, unknown: [], damaged: false, incomplete: false });
    assert.equal(snapshot({ root: work, home: work, credit: () => { throw new Error('illisible'); } }).codexApi, null);
  } finally { rmSync(work, { recursive: true, force: true }); }
});

test('le registre donne les unités, l’état et l’issue', () => {
  const { missions, outcomes } = readRegister(REGISTER);
  assert.deepEqual([...missions.keys()], ['un', 'deux', 'trois', 'quatre']);
  assert.equal(missions.get('deux').units, 'O1.2, O1.3');
  assert.deepEqual(outcomes, { ancien: { date: '25/12', duration: '10 min', cost: 'forfait', issue: 'acceptée' } });
});

test('une mission sans processus est livrée ou arrêtée, jamais en cours', () => {
  const jobs = merge();
  assert.equal(by(jobs, 'un').state, 'arrete'); assert.equal(by(jobs, 'un').kind, 'workflow');
  assert.equal(by(jobs, 'trois').state, 'livre'); assert.equal(by(jobs, 'trois').model, 'sonnet');
  assert.equal(by(jobs, 'quatre').tool, 'opencode'); assert.equal(by(jobs, 'quatre').way, 'api');
});

test('une ligne « à lancer » ne montre rien, et un dossier de script ne nomme qu’une mission', () => {
  const head = '# M\n| Run | Script | Missions et unités | État |\n|---|---|---|---|\n';
  const lancer = '| à lancer | `.tmp/claude/oc-red-refusal-u/RESULT.md` | correction de l’essai `refusal-language` : lire le prix (`shared/src/pods.ts:104`) | à confier |';
  assert.deepEqual([...readRegister(head + lancer + '\n').missions.keys()], []);
  const own = '| `claude -p`, Opus | `.tmp/claude/alpha-u/MISSION.md` | `alpha` (O7.1 et `beta`), `gamma` (O7.2) | en cours |';
  const { missions } = readRegister(head + own + '\n');
  assert.deepEqual([...missions.keys()], ['alpha']);
  assert.equal(missions.get('alpha').units, 'O7.1 et `beta`');
  const sans = '| `wf_2` | lot | `un` (O1.1 `x`), voir (`bad.name`), `a.b`, `deux` | en cours |';
  assert.deepEqual([...readRegister(head + sans + '\n').missions.values()].map((m) => [m.name, m.units]), [['un', 'O1.1 `x`'], ['deux', null]]);
});

test('une mission finie sans processus est livrée si elle a réussi, sinon arrêtée par sa cause', () => {
  const done = (outcome) => ({ state: 'terminee', outcome, resumptions: 0 });
  const jobs = merge({ runs: new Map([['un', done('réussie')], ['quatre', done('abandonnée')], ['trois', done('échec')]]) });
  assert.deepEqual([by(jobs, 'un').state, by(jobs, 'un').cause], ['livre', null], 'registre en cours, issue réussie');
  assert.deepEqual([by(jobs, 'quatre').state, by(jobs, 'quatre').cause], ['arrete', 'abandonnée']);
  assert.deepEqual([by(jobs, 'trois').state, by(jobs, 'trois').cause], ['livre', null], 'le registre dit livré');
  const limited = merge({ cause: () => 'Limite du forfait atteinte', runs: new Map([['quatre', done('abandonnée')]]) });
  assert.deepEqual([by(limited, 'quatre').state, by(limited, 'quatre').cause], ['arrete', 'Limite du forfait atteinte']);
  const live = merge({ live: [{ tool: 'opencode', name: 'quatre', model: 'gemini/gemini-3.5-flash-lite', started: 1 }], runs: new Map([['quatre', done('réussie')]]) });
  assert.equal(by(live, 'quatre').state, 'cours', 'un processus vivant prime');
});

test('l’outil et le modèle viennent du lancement, pas du nom de la mission', () => {
  const { missions } = readRegister(REGISTER.replace('| x | `trois`', '| `.tmp/claude/codex-opencode-haiku-u/MISSION.md` | `codex-opencode-haiku`'));
  const { tool, model } = missions.get('codex-opencode-haiku');
  assert.deepEqual({ tool, model }, { tool: 'claude', model: 'sonnet' });
});

test('un arrêt dit quelle limite l’a causé, et seulement un arrêt', () => {
  assert.equal(stopCause("Tableau de bord déjà ouvert\nYou've hit your 5-hour limit · resets 11:50pm\n"), 'Limite du forfait atteinte');
  assert.equal(stopCause("You've hit your weekly limit"), 'Limite du forfait atteinte');
  assert.equal(stopCause('\x1b[91mError: \x1b[0mFree usage limit reached. Connect a provider'), 'Limite gratuite atteinte');
  assert.equal(stopCause(''), null); assert.equal(stopCause('Mission terminée'), null);
  const jobs = merge({ hasLog: () => true, cause: () => 'Limite du forfait atteinte', live: [{ tool: 'claude', name: 'un', model: 'claude-opus-5-6', started: 1 }] });
  assert.equal(by(jobs, 'un').cause, null, 'en cours'); assert.equal(by(jobs, 'trois').cause, null, 'livrée');
  assert.equal(by(jobs, 'quatre').cause, 'Limite du forfait atteinte');
});

test('un processus et une transcription complètent le registre sans doublon', () => {
  const agent = { id: 'agent-1', tool: 'claude', name: 'un', model: null, kind: 'workflow', role: 'verify', started: 1, active: 2, state: 'cours' };
  const jobs = merge({ live: [{ tool: 'claude', name: 'trois', model: 'claude-opus-5-6', started: 5 }], agents: [agent, { ...agent, id: 'agent-2', name: 'libre', state: 'livre' }] });
  assert.equal(jobs.length, 5);
  assert.deepEqual([by(jobs, 'un').state, by(jobs, 'un').units, by(jobs, 'un').role], ['cours', 'O1.1', 'verify']);
  assert.deepEqual([by(jobs, 'trois').state, by(jobs, 'trois').started, by(jobs, 'trois').model], ['cours', 5, 'opus 5.6']);
  assert.equal(by(jobs, 'agent-2').state, 'livre');
});

test('la fin d’une transcription dit si l’agent travaille, a livré ou s’est arrêté', () => {
  const line = (type, message, more = {}) => JSON.stringify({ type, message, ...more });
  const call = (name, id = 'a') => line('assistant', { stop_reason: 'tool_use', content: [{ type: 'tool_use', id, name }] });
  const reply = (content = 'reçu', is_error = false, id = 'a') => line('user', { content: [{ type: 'tool_result', tool_use_id: id, content, is_error }] });
  const closed = line('assistant', { stop_reason: 'end_turn' });
  const read = (...lines) => ending(`coupé\n${lines.join('\n')}\n`);
  assert.equal(read(line('user', { content: 'mission' }), closed), 'livre');
  for (const name of ['SubagentHandback', 'StructuredOutput']) {
    assert.equal(read(call(name), reply()), 'livre', name);
    assert.equal(read(call(name)), 'cours', `${name} sans retour`);
    assert.equal(read(call(name), reply('refusé', true)), 'cours', `${name} refusé`);
    assert.equal(read(call(name), reply(), line('user', { content: 'une suite' })), 'cours', `${name} puis relance`);
  }
  assert.equal(read(call('Bash')), 'cours');
  assert.equal(read(call('Bash'), reply()), 'cours');
  assert.equal(read(call('Bash'), reply('Exit code 1', true)), 'cours');
  assert.equal(read(call('Bash'), reply('Exit code 137\nThis command was cut off: it was killed while Claude Code was shutting down', true)), 'arrete');
  assert.equal(read(line('assistant', { stop_reason: 'stop_sequence', content: [{ type: 'text', text: 'limite' }] }, { isApiErrorMessage: true })), 'arrete');
  assert.equal(ending(''), 'cours');
});

test('un lanceur OpenCode sans bwrap attend son quota et garde sa place', () => {
  const launcher = ['bash', '/r/scripts/opencode-sandbox', '.tmp/claude/oc-u', 'gemini/gemini-3.5-flash-lite', 'mission'];
  assert.deepEqual(readProcess({ argv: launcher, cwd: '/r' }, '/r'), { tool: 'opencode', name: 'oc', model: 'gemini/gemini-3.5-flash-lite', waiting: true });
  assert.equal(readProcess({ argv: launcher, cwd: '/ailleurs' }, '/r'), null);
  assert.equal(readProcess({ argv: ['bash', '-c', 'scripts/opencode-sandbox x'], cwd: '/r' }, '/r'), null);
  const jobs = merge({ live: [{ tool: 'opencode', name: 'quatre', model: 'gemini/gemini-3.5-flash-lite', started: 1, waiting: true }] });
  assert.equal(by(jobs, 'quatre').state, 'quota');
  assert.deepEqual(jobs.filter(takesPlace).map((j) => j.name), ['quatre']);
});

test('une mission qui attend le forfait se dit telle, compte ses reprises et ne prend aucune place', () => {
  const run = { state: 'attente', resumptions: 1, resumeAt: 5, reason: null, lost: false, model: 'claude-x-1-2' };
  const jobs = merge({ cause: () => 'Limite du forfait atteinte', runs: new Map([['un', run], ['libre', run], ['partie', { ...run, lost: true }],
    ['finie', { state: 'terminee', resumptions: 3 }], ['trois', { state: 'terminee', resumptions: 2 }]]) });
  assert.deepEqual([by(jobs, 'un').state, by(jobs, 'un').resumptions, by(jobs, 'un').resumeAt, by(jobs, 'un').cause], ['attente', 1, 5, null]);
  assert.deepEqual([by(jobs, 'libre').state, by(jobs, 'libre').tool, by(jobs, 'libre').model], ['attente', 'claude', 'x 1.2']);
  assert.deepEqual([by(jobs, 'partie').state, by(jobs, 'partie').cause], ['arrete', 'Reprise abandonnée : le lancement a disparu']);
  assert.equal(by(jobs, 'finie'), undefined, 'terminée et hors registre');
  assert.deepEqual([by(jobs, 'trois').state, by(jobs, 'trois').resumptions], ['livre', 2]);
  assert.equal(jobs.filter(takesPlace).length, 0);
  const resumed = merge({ runs: new Map([['un', run]]), live: [{ tool: 'claude', name: 'un', model: null, started: 1 }] });
  assert.deepEqual([by(resumed, 'un').state, by(resumed, 'un').resumptions], ['cours', 1]);
});

test('un agent arrêté ne compte plus parmi ceux qui travaillent', () => {
  const agent = { id: 'agent-1', tool: 'claude', name: 'libre', model: null, kind: 'sous-agent', role: null, started: 1, active: 2, state: 'arrete' };
  const jobs = merge({ agents: [agent, { ...agent, id: 'agent-3', name: 'trois' }] });
  assert.equal(by(jobs, 'agent-1').state, 'arrete');
  assert.equal(by(jobs, 'trois').state, 'livre');
});

test('l’adresse du réseau local est donnée, sans les cartes virtuelles', () => {
  const card = (address, internal = false) => [{ family: 'IPv4', address, internal }];
  const cards = { lo: card('127.0.0.1', true), wlan0: card('192.168.1.5'), docker0: card('172.17.0.1') };
  assert.equal(addresses({ port: 4180, host: '0.0.0.0' }, cards), 'http://127.0.0.1:4180/ (réseau local : http://192.168.1.5:4180/)');
  assert.equal(addresses({ port: 4180, host: '127.0.0.1' }, cards), 'http://127.0.0.1:4180/');
});

test('un relevé lent n’est lu qu’une fois et ne fait pas attendre', async () => {
  let reads = 0, release; const read = cached(() => { reads++; return new Promise((done) => { release = done; }); }, 50);
  assert.equal(read(), null); assert.equal(read(), null); assert.equal(reads, 1);
  release('a'); await new Promise((next) => setTimeout(next, 5));
  assert.equal(read(), 'a'); assert.equal(reads, 1);
  await new Promise((next) => setTimeout(next, 60));
  assert.equal(read(), 'a', 'l’ancien relevé reste pendant le suivant'); assert.equal(reads, 2);
});

const free = () => new Promise((done) => { const s = createServer().listen(0, '127.0.0.1', () => { const { port } = s.address(); s.close(() => done(port)); }); });
const holder = async (port) => Number(/pid=(\d+)/.exec((await run('ss', ['-ltnpH', `sport = :${port}`])).stdout)?.[1]);

test('une mission ouvre le tableau une seule fois, et part même s’il est en panne', async () => {
  mkdirSync(join(root, '.tmp/claude'), { recursive: true });
  const work = mkdtempSync(join(root, '.tmp/claude/dashboard-test-')), port = await free();
  // Le tableau demande les forfaits au premier relevé. Aucun compte réel ici.
  for (const tool of ['claude', 'opencode']) {
    writeFileSync(join(work, tool), '#!/bin/sh\nexit 1\n', { mode: 0o755 });
  }
  const env = { HOME: work, PATH: `${work}:${process.env.PATH}`, ATG_DASHBOARD_PORT: String(port) };
  const launch = (more = {}, folder = work) => run(join(root, 'scripts/mission'), [folder, 'pwd'], { env: { ...env, ...more } });
  let pid;
  try {
    const [first, second] = await Promise.all([launch(), launch()]);
    assert.equal(first.stdout.trim(), work); assert.equal(second.stdout.trim(), work);
    pid = await holder(port);
    assert.match((await run('ss', ['-ltnH', `sport = :${port}`])).stdout, /0\.0\.0\.0:/, 'ouvert au réseau local par défaut');
    assert.match((await launch()).stderr, /déjà ouvert/);
    assert.equal(await holder(port), pid, 'un seul serveur');
    assert.ok(Array.isArray((await (await fetch(`http://127.0.0.1:${port}/api/jobs`)).json()).jobs));
    assert.equal((await fetch(`http://127.0.0.1:${port}/api/jobs`, { method: 'POST' })).status, 405);
    assert.equal((await fetch(`http://127.0.0.1:${port}/docs/BACKLOG.md`)).status, 404);
    const other = createServer((q, r) => r.end('autre')); const taken = await free();
    await new Promise((done) => other.listen(taken, '127.0.0.1', done));
    try {
      const result = await launch({ ATG_DASHBOARD_PORT: String(taken) });
      assert.match(result.stderr, /autre programme/); assert.equal(result.stdout.trim(), work);
    } finally { other.close(); }
    await assert.rejects(launch({}, root), /sous .tmp\/claude/);
  } finally { if (pid) process.kill(pid); rmSync(work, { recursive: true, force: true }); }
});

test('un vrai processus de mission est relevé, puis disparaît', async () => {
  const { snapshot } = await import('../../scripts/dashboard.mjs');
  mkdirSync(join(root, '.tmp/claude'), { recursive: true });
  const work = mkdtempSync(join(root, '.tmp/claude/dashboard-live-')), name = work.split('/').at(-1);
  // Copie de Node nommée « claude » : /proc montre un vrai processus de ce nom.
  const bin = join(work, 'claude'); writeFileSync(bin, readFileSync(process.execPath)); chmodSync(bin, 0o755);
  const child = spawn(bin, ['-e', 'console.log(1); setInterval(()=>{}, 1000)', '--', '-p', '--model', 'claude-haiku-5-5', 'texte privé'], { cwd: work, argv0: 'claude' });
  try {
    await new Promise((done) => child.stdout.once('data', done));
    const reading = snapshot(), job = by(reading.jobs, name);
    assert.deepEqual([job.state, job.model, job.way], ['cours', 'haiku 5.5', 'forfait']);
    assert.ok(Math.abs(Date.now() - job.started) < 60_000);
    assert.ok(!JSON.stringify(reading).includes('texte privé'), 'la mission donnée à l’agent reste privée');
  } finally { child.kill(); await new Promise((done) => child.once('exit', done)); rmSync(work, { recursive: true, force: true }); }
  assert.equal(by(snapshot().jobs, name), undefined);
});

test('la page classe par type et garde une mission retirée dans le navigateur seulement', async (t) => {
  const { chromium } = await import(join(root, 'game/packages/e2e/node_modules/@playwright/test/index.mjs'));
  const captures = process.env.ATG_CAPTURES;
  const held = { state: 'attente', resumptions: 0, resumeAt: Date.now() + 90_000, reason: null, lost: false, model: 'claude-opus-5-6' };
  let reading = { at: Date.now(), complete: true, outcomes: {}, jobs: merge({ hasLog: () => true, cause: () => 'Limite gratuite atteinte',
    runs: new Map([['deux', { ...held, resumptions: 1 }], ['sans-releve', { ...held, reason: 'Relevé du forfait impossible' }]]), live: [
    { tool: 'opencode', name: 'attend-gemini', model: 'gemini/gemini-3.5-flash-lite', started: Date.now() - 120_000, waiting: true },
    { tool: 'claude', name: 'trois', model: 'claude-sonnet-5-6', started: Date.now() - 4_000_000 },
    { tool: 'codex', name: 'une-mission-au-nom-vraiment-tres-long-pour-voir-le-retour-a-la-ligne', model: 'gpt-6.3-astra', started: Date.now() - 60_000 },
    { tool: 'codex', name: 'astra-api', model: 'gpt-6.3-astra', started: Date.now(), api: true },
    { tool: 'opencode', name: 'gratuite', model: 'opencode/deepseek-v4.1-flash-free', started: Date.now() }] }) };
  const spending = { week: 4.5, month: 12.25, unknown: [], damaged: false, incomplete: false };
  Object.assign(by(reading.jobs, 'astra-api'), { cost: { usd: 1.75, incomplete: false } });
  reading.codexApi = spending;
  reading.help = help({ plans: null });
  const port = await free(), server = await serve({ port, host: '127.0.0.1' }, () => ({ ...reading, at: Date.now() }));
  const browser = await chromium.launch(); t.after(async () => { await browser.close(); server.close(); });
  const context = await browser.newContext({ viewport: { width: 1280, height: 900 } }), page = await context.newPage();
  const errors = []; page.on('console', (m) => m.type() === 'error' && errors.push(m.text())); page.on('pageerror', (e) => errors.push(String(e)));
  const shot = async (name) => captures && page.screenshot({ path: join(captures, `${name}.jpg`), type: 'jpeg', quality: 85, fullPage: true });
  const region = (name) => page.getByRole('region', { name });
  await page.goto(`http://127.0.0.1:${port}/`);
  await region('Claude').getByRole('row', { name: /trois.*En cours.*Forfait.*sonnet 5\.6.*1 h 06/ }).waitFor();
  await region('Codex').getByRole('row', { name: /tres-long.*En cours.*Forfait/ }).waitFor();
  await region('OpenCode').getByRole('row', { name: /quatre.*Arrêté.*Limite gratuite.*Crédit API/ }).waitFor();
  await region('OpenCode').getByRole('row', { name: /gratuite.*Gratuit/ }).waitFor();
  await region('OpenCode').getByRole('row', { name: /attend-gemini.*En attente du quota.*Gratuit/ }).waitFor();
  await region('Claude').getByRole('row', { name: /deux.*En attente du forfait.*Reprise prévue à .*1 reprise.*Forfait/ }).waitFor();
  await region('Claude').getByRole('row', { name: /sans-releve.*En attente du forfait.*Nouvel essai à .* : relevé du forfait impossible/ }).waitFor();
  await region('Claude').getByText('1 en cours, 2 en attente, 4 missions suivies').waitFor();
  await page.getByText('Aucune mission archivée dans ce navigateur.').waitFor();
  await page.getByText('Relevé des forfaits en cours…').waitFor();
  const hour = 3_600_000, plans = { now: Date.now(), claude: { used5h: 86, reset5h: Date.now() + 2.5 * hour, usedWeek: 28, resetWeek: Date.now() + 60 * hour },
    codex: { at: Date.now() - hour, used: 100, reset: Date.now() + 130 * hour }, spent: 3.21, spentWeek: 2.75, media: { used: 6.4, advice: 20 }, freeLimitAt: Date.now(),
    ways: { claude: 'serre', codex: 'ferme', api: 'ouvert', deepseek: 'pause' }, limits: { agents: { claude: 4, codex: 4, opencode: 4 }, deepseek: 1, qwen: 1, gemini: 1, budget: 100, budgetDay: 7, budgetWeek: 20 } };
  reading = { ...reading, plans };
  const plan = (name) => page.getByRole('article', { name });
  await plan('Claude').getByText('3 places libres sur 4').waitFor({ timeout: 8000 });
  for (const text of ['Se serre', '86 % consommés', '28 % consommés']) await plan('Claude').getByText(text).waitFor();
  for (const text of ['Aucun départ possible, 2 en cours sur 4', 'Fermé', '100 % consommés']) await plan('Codex').getByText(text).waitFor();
  for (const text of ['2 places libres sur 4', 'En pause', /Qwen, gratuit\s*0 en cours sur 1/, /Gemini, gratuit\s*1 en cours sur 1/, /Limite atteinte, passer à la voie suivante/, /3,21 \$ sur 100/, /2,75 \$ sur 20/]) await plan('OpenCode').getByText(text).waitFor();
  for (const text of ['Claude par l’API', 'Images et voix par l’API', /6,4 \$ sur 20 \$ conseillés/]) await plan('OpenCode').getByText(text).waitFor();
  const byApi = page.getByRole('group', { name: 'Codex par l’API' });
  await byApi.getByText('4,5 $ sur sept jours').waitFor();
  await byApi.getByText('Mois en cours : 12,25 $. Coût calculé, compté dans le crédit OpenAI.').waitFor();
  assert.equal(await byApi.locator('.bar').count(), 0, 'sans plafond, pas de barre');
  await region('Codex').getByRole('row', { name: /astra-api.*Crédit API.*1,75 \$, coût calculé/ }).waitFor();
  await shot('tableau');
  reading = { ...reading, codexApi: { ...spending, incomplete: true, damaged: true, unknown: ['un-modele-inconnu-au-nom-vraiment-tres-tres-long'] } };
  await byApi.getByText(/Relevé incomplet : fichier illisible ou ligne abîmée, modèle sans prix connu/).waitFor({ timeout: 8000 });
  await page.setViewportSize({ width: 390, height: 844 });
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'pas de défilement, relevé incomplet');
  await page.setViewportSize({ width: 1280, height: 900 });
  reading = { ...reading, codexApi: null };
  await plan('OpenCode').getByText(/Codex par l’API\s*Relevé impossible/).waitFor({ timeout: 8000 });
  reading = { ...reading, codexApi: spending };

  reading = { ...reading, jobs: reading.jobs.filter((j) => j.id !== 'trois'), outcomes: { trois: { date: '25/12', duration: '28 min', cost: 'forfait', issue: 'acceptée' } } };
  await region('Archives').getByRole('row', { name: /trois.*Claude.*Forfait.*acceptée/ }).waitFor({ timeout: 8000 });
  assert.equal(await region('Claude').getByRole('row', { name: /trois/ }).count(), 0);
  reading = { ...reading, outcomes: {} };
  await page.reload();
  await region('Archives').getByRole('row', { name: /trois.*acceptée/ }).waitFor();
  await shot('archives');
  const other = await (await browser.newContext()).newPage(); await other.goto(`http://127.0.0.1:${port}/`);
  await other.getByRole('region', { name: 'Codex' }).getByRole('row').nth(1).waitFor();
  assert.equal(await other.getByRole('row', { name: /trois/ }).count(), 0, 'rien côté serveur');

  reading = { ...reading, plans: { ...plans, claude: null, codex: null, spent: null, ways: { claude: 'inconnu', codex: 'inconnu', api: 'inconnu', deepseek: 'ouvert' } } };
  await plan('Claude').getByText('Relevé impossible').waitFor({ timeout: 8000 });
  await plan('Codex').getByText('Non relevé').waitFor(); await plan('OpenCode').getByText(/DeepSeek, gratuit/).waitFor(); await plan('OpenCode').getByText('1 en cours sur 1').first().waitFor();
  reading = { ...reading, plans };
  await plan('Claude').getByText('Se serre').waitFor({ timeout: 8000 });
  await page.setViewportSize({ width: 390, height: 844 });
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'pas de défilement horizontal');
  await shot('telephone');
  reading = { ...reading, complete: false, jobs: [] };
  await page.getByRole('alert').getByText(/registre des missions est illisible/).waitFor({ timeout: 8000 });
  await region('Archives').getByRole('row', { name: /trois/ }).waitFor();
  assert.equal(await region('Archives').getByRole('row', { name: /gratuite/ }).count(), 0, 'rien n’est archivé à tort');
  // Crédit OpenAI et voie Codex par OpenCode, puis l'aide à la souris et au clavier.
  reading = { ...reading, complete: true, plans: { ...plans, purse: { to: Date.parse('2027-01-05T23:00:00Z'), limit: 35, spent: 12.5, left: 22.5 }, codexWay: { state: 'ouvert', reason: null } } };
  const purse = plan('OpenCode').getByRole('group', { name: 'Crédit OpenAI' });
  await purse.getByText('12,5 $ sur 35').waitFor({ timeout: 8000 });
  await purse.getByText('Reste 22,5 $, jusqu’au 06/01/2027 00:00 (Paris)').waitFor();
  await plan('OpenCode').getByRole('group', { name: 'Codex par OpenCode' }).getByText('Ouvert').waitFor();
  reading = { ...reading, plans: { ...reading.plans, purse: { to: reading.plans.purse.to, limit: 35, closed: 'compte OpenCode illisible' }, codexWay: { state: 'ferme', reason: 'bourse OpenAI fermée' } } };
  await purse.getByText(/Bourse fermée jusqu’à réparation : compte OpenCode illisible/).waitFor({ timeout: 8000 });
  const button = page.getByRole('button', { name: 'Aide' }), dialog = page.getByRole('dialog', { name: 'Les règles des missions' });
  const focused = () => page.evaluate(() => document.activeElement.id);
  await button.click();
  for (const { title } of rules()) await dialog.getByRole('heading', { name: title }).waitFor();
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'aide : pas de défilement horizontal');
  assert.ok(await page.locator('#help-body').evaluate((n) => { n.scrollTop = 1e6; return n.scrollTop > 0 && n.scrollWidth <= n.clientWidth; }), 'aide : défile dans la fenêtre');
  await shot('aide-telephone');
  await page.keyboard.press('Escape');
  await dialog.waitFor({ state: 'hidden' });
  assert.equal(await focused(), 'help-open');
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.keyboard.press('Enter');
  await dialog.waitFor();
  await shot('aide');
  await dialog.getByRole('button', { name: 'Fermer' }).click();
  await dialog.waitFor({ state: 'hidden' });
  assert.equal(await focused(), 'help-open');
  await button.click();
  await page.mouse.click(600, 450);
  assert.ok(await dialog.isVisible(), 'un clic dedans ne ferme pas');
  await page.mouse.click(5, 5);
  await dialog.waitFor({ state: 'hidden' });
  assert.equal(await focused(), 'help-open');
  assert.deepEqual(errors, []);
  server.closeAllConnections(); server.close();
  await page.getByRole('alert').getByText(/ne répond plus/).waitFor({ timeout: 8000 });
  await shot('panne');
});

test('Codex sur API reste sur API en cours et livré, une série sans agent ne prend aucune place', () => {
  const register = readRegister(REGISTER.replace('OpenCode, Haiku', 'codex exec, API OpenAI').replace('Sonnet | x', 'sans agent | x'));
  assert.equal(register.missions.has('trois'), false);
  for (const live of [[], [{ tool: 'codex', name: 'quatre' }]]) {
    const job = by(merge({ register, live }), 'quatre');
    assert.deepEqual([job.tool, job.way], ['codex', 'api']);
  }
});

test('OpenCode sur OpenAI : crédit API et modèle, en cours comme au registre', () => {
  assert.equal(wayOf('opencode', 'openai/gpt-6.3-astra#medium'), 'api');
  assert.equal(modelName('openai/gpt-6.3-astra#medium'), 'gpt-6.3-astra (medium)');
  const register = readRegister(REGISTER.replace('OpenCode, Haiku', 'OpenCode, Astra'));
  const job = by(merge({ register }), 'quatre');
  assert.deepEqual([job.tool, job.way, job.model], ['opencode', 'api', 'astra']);
});

const text = (sections) => sections.flatMap((s) => [s.title, ...s.rules.map((r) => r.text)]).join('\n');

test('aide : toutes les sections, chaque voie avec son état, ni chemin personnel ni secret', () => {
  const sections = help({ plans: null });
  assert.deepEqual(sections.map((s) => s.title), ['Qui fait quoi', 'L’ordre des modèles', 'Quand changer de voie', 'Les places', 'L’argent', 'Avant, pendant, après', 'Ce qui est interdit']);
  assert(sections.every((s) => s.rules.length && s.rules.every((r) => r.text && r.source)));
  assert.equal(sections[1].rules.filter((r) => r.state && !r.state.open).length, 9);
  assert.doesNotMatch(JSON.stringify(sections), /\/home\/|~\/|\.key|sk-|quote/);
});

test('aide : un nombre changé dans une constante change la page', () => {
  const { limits, purse, media } = CONSTANTS;
  const changes = [
    { limits: { ...limits, budgetWeek: 61 } },
    { limits: { ...limits, codexApi: 61 } }, { limits: { ...limits, stopWeekLeft: 61 } }, { limits: { ...limits, stop5h: 61 } },
    { limits: { ...limits, agents: { ...limits.agents, opencode: 61 } } }, { limits: { ...limits, budgetMonth: 61 } },
    { purse: { ...purse, limit: 61 } }, { purse: { ...purse, agentMinimum: 61 } }, { media: { ...media, usd: 61 } },
  ];
  assert(!text(rules()).includes('61'));
  const money = rules().flatMap((s) => s.rules).find((r) => r.text.startsWith('Images et voix : ')).text;
  assert.match(money, /20 \$ conseillés sur 7 jours glissants/);
  assert.doesNotMatch(money, /au plus/);
  for (const change of changes) assert(text(rules({ ...CONSTANTS, ...change })).includes('61'), JSON.stringify(change));
});

test('aide : chaque règle tirée de CLAUDE_PROJECT.md y est encore', () => {
  const flat = (s) => s.replace(/\s+/g, ' ');
  const missing = (file) => rules().flatMap((s) => s.rules).filter((r) => r.source === 'CLAUDE_PROJECT.md' && !(r.quote && file.includes(flat(r.quote)))).map((r) => r.quote);
  const contract = flat(readFileSync(join(root, 'CLAUDE_PROJECT.md'), 'utf8'));
  assert.deepEqual(missing(contract), []);
  assert.deepEqual(missing(contract.replace('Aucune mission ne lit une clé.', '')), ['Aucune mission ne lit une clé.']);
});

test('aide : l’état des voies suit le relevé', () => {
  const running = { claude: 0, codex: 0, opencode: 1, deepseek: 0, qwen: 1, gemini: 0 };
  const plans = { ways: { claude: 'ferme', codex: 'ferme', api: 'ouvert', deepseek: 'pause', gemini: 'ouvert' }, codex: { used: 99 },
    purse: { left: 20 }, media: { used: 1, advice: 20 }, codexWay: { state: 'ouvert', reason: null } };
  const open = (more) => openNow({ plans, running, machine: { freeGb: 4 }, complete: true, ...more });
  const names = (states) => Object.keys(states).filter((n) => states[n].open);
  assert.deepEqual(names(open()), ['gemini', 'haiku', 'sonnet', 'codexApi', 'media']);
  assert.equal(open({ plans: null }).haiku.text, 'Relevé en cours');
  const closed = { ...plans, apiReason: 'limite de 20 $ sur sept jours atteinte ; retour le 2 janvier au plus tôt', ways: { ...plans.ways, api: 'ferme' } };
  assert.match(open({ plans: closed }).sonnet.text, /sept jours.*2 janvier/);
  assert.match(text(help({ plans: closed, running, complete: true, machine: { freeGb: 4 } })), /sept jours.*2 janvier/);
  const via = (claude, api) => open({ plans: { ...plans, ways: { ...plans.ways, claude, api } } });
  for (const model of ['haiku', 'sonnet']) {
    assert(via('ouvert', 'ferme')[model].open);
    assert.match(via('ferme', 'ferme')[model].text, /forfait Claude.*crédit API/);
    assert.equal(via('ferme', 'serre')[model].open, model === 'haiku');
  }
  assert.match(open().deepseek.text, /en pause/);
  // La semaine au-delà du repère ne ferme rien : seule la bourse ferme les images et voix.
  assert(open({ plans: { ...plans, media: { used: 45, advice: 20 } } }).media.open);
  for (const [change, reason] of [[{ purse: { left: 0 } }, /bourse OpenAI fermée ou épuisée/], [{ media: null }, /registre des images et voix non relevé/]]) {
    const { open: isOpen, text: said } = open({ plans: { ...plans, ...change } }).media;
    assert(!isOpen);
    assert.match(said, reason);
    assert.doesNotMatch(said, /semaine|sept jours|plafond/);
  }
  for (const more of [{ machine: { freeGb: 0 } }, { running: null }, { complete: false }, { plans: null }]) assert.deepEqual(names(open(more)), []);
});
