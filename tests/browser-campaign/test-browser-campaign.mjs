// @spec docs/BACKLOG.md#O6-83 | docs/DAT.md §14.131
// @verifies docs/BACKLOG.md#O6-83 | docs/DAT.md §14.131
// Lancer : node --test tests/browser-campaign/test-browser-campaign.mjs
// Ni base, ni navigateur, ni réseau : chaque essai monte un faux dépôt temporaire et remplace le point de
// lancement et le SQL. La table et les fichiers réels sont seulement lus (ATG_CAMPAIGN_REPO pour un autre dépôt).
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { EventEmitter } from 'node:events';
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, test } from 'node:test';
import {
  assertOwned, baseEnv, careersOf, checkTable, chooseCampaign, classify, databaseName, familyOf, launchProcess,
  loadResults, main, orderJobs, planJobs, runCampaign, selectPending, serverUrl, summarize, takeLock,
} from '../../game/scripts/browserCampaign.mjs';

const HERE = join(import.meta.dirname, '../..');
const REPO = process.env.ATG_CAMPAIGN_REPO || HERE;
const TABLE = JSON.parse(readFileSync(join(HERE, 'game/packages/e2e/campaign.json'), 'utf8'));
const SCRIPT = join(HERE, 'game/scripts/browserCampaign.mjs');
const PG = 'postgres://atg:atg@localhost:55432/atg';

const made = [];
after(() => made.forEach((dir) => rmSync(dir, { recursive: true, force: true })));

// ---- La table contre les vrais fichiers ----

const e2e = join(REPO, 'game/packages/e2e');
const played = () => readdirSync(join(e2e, 'proof')).filter((f) => f.endsWith('.play.ts')).sort();

test('chaque fichier joué a sa ligne, chaque ligne son fichier, carrières et SQL réels', () => {
  const careers = careersOf(readFileSync(join(REPO, 'game/packages/server/src/db/prepareCareer.ts'), 'utf8'));
  assert.ok(careers.includes('commerce') && careers.length > 20);
  assert.deepEqual(Object.keys(TABLE.played).sort(), played());
  assert.deepEqual(checkTable(TABLE, { played: played(), careers,
    sqlExists: (sql) => existsSync(join(e2e, sql)) }), []);
});

test('chaque vue que le fichier ou son auxiliaire sait jouer est dans sa ligne', () => {
  const helpers = { conquestBridge: ['ATG_SMALL_VIEW', 'ATG_PHONE'], courtSteps: ['ATG_FLOOR_VIEW'], raid: ['ATG_VIEW_OFF'] };
  for (const [file, line] of Object.entries(TABLE.played)) {
    if (line.status === 'unknown') continue;
    const text = readFileSync(join(e2e, 'proof', file), 'utf8');
    const wanted = new Set(text.match(/\bATG_(SMALL_VIEW|PHONE_VIEW|PHONE|VIEW_OFF|FLOOR_VIEW|REDUCED_MOTION)\b/g));
    for (const [helper, names] of Object.entries(helpers)) if (text.includes(`from './${helper}'`)) names.forEach((n) => wanted.add(n));
    const given = new Set(line.views.flatMap((v) => Object.keys(v.env ?? {})));
    assert.deepEqual([...wanted].filter((n) => !given.has(n)), [], file);
  }
});

test('les préalables forment des suites jouables, sur la même préparation à vitesse comparable', () => {
  const jobs = planJobs(TABLE, []);
  for (const job of jobs.filter((j) => !j.unknown && j.before.length)) {
    for (const file of job.before) assert.ok(jobs.some((j) => j.file === file && !j.unknown), `${job.key} : ${file}`);
  }
  const chain = orderJobs(jobs).filter((j) => j.view === 'desk' && /orbital\.play|programme|marketplace|circuit/.test(j.file));
  assert.deepEqual(chain.map((j) => j.file), ['orbital.play.ts', 'programme.play.ts', 'marketplace.play.ts', 'circuit.play.ts']);
});

test('contrôle : fichier sans ligne, ligne sans fichier, carrière inventée, unknown muet', () => {
  const table = { played: {
    'b.play.ts': { prepare: { career: ['invented'] }, timeScale: 1, views: [{ name: 'desk' }], source: 's' },
    'c.play.ts': { status: 'unknown', source: 's' },
  } };
  const errors = checkTable(table, { played: ['a.play.ts', 'b.play.ts'], careers: ['commerce'] }).join('\n');
  assert.match(errors, /sans ligne : a\.play\.ts/);
  assert.match(errors, /Ligne sans fichier : c\.play\.ts/);
  assert.match(errors, /carrière inconnue invented/);
  assert.match(errors, /unknown sans dire ce qui manque/);
});

// ---- Refus ----

test('adresse non locale, paramètres, atg_dev : refusés', () => {
  for (const url of [undefined, 'postgres://u@db.example.org/atg', 'postgres://u@10.0.0.2/atg', 'postgresql://u@localhost/atg',
    'postgres://u@localhost/atg?host=db.example.org', 'postgres://u@localhost/atg_dev']) {
    assert.throws(() => serverUrl(url), /ATG_CAMPAIGN_PG/, String(url));
  }
  assert.equal(serverUrl('postgres://u@127.0.0.1:55432').pathname, '/postgres');
});

test('seule une base du registre, au nom de sa campagne, se supprime', () => {
  const campaign = { runId: '1800000000' };
  const name = databaseName(campaign, 'commerce', 1);
  assert.equal(name, 'atg_dev_proof_commerce_68318000000000001');
  assert.ok(assertOwned(name, [{ name, runId: campaign.runId }]));
  assert.throws(() => assertOwned(name, []), /pas été créée/);
  for (const other of ['atg_dev', 'atg_dev_proof_commerce_1', 'atg']) {
    assert.throws(() => assertOwned(other, [{ name: other, runId: campaign.runId }]), /Refus/);
  }
  assert.match(databaseName(campaign, familyOf({ prepare: { career: ['gate', 'lost'] } }), 2), /^atg_dev_proof_gatelost_\d+$/);
  assert.match(databaseName(campaign, 'e2e', 3), /^atg_dev_e2e_\d+$/);
  assert.equal(familyOf({ prepare: { career: ['evacuation'] } }), 'orbital');
});

test('les variables de la session ne passent pas aux essais', () => {
  assert.deepEqual(baseEnv({ PATH: 'p', ATG_SMALL_VIEW: '1', ATG_CHROMIUM: 'c', DATABASE_URL: 'x', TIME_SCALE: '2', ATG_CAMPAIGN_PG: PG }),
    { PATH: 'p', ATG_CHROMIUM: 'c' });
});

// ---- Verdicts ----

const report = (stats, extra = {}) => ({ stats: { expected: 0, unexpected: 0, skipped: 0, flaky: 0, ...stats }, ...extra });

test('un essai ignoré n’est jamais compté réussi', () => {
  assert.equal(classify({ report: report({ expected: 2 }), code: 0 }).status, 'passed');
  assert.equal(classify({ report: report({ expected: 2, skipped: 1 }), code: 0 }).status, 'skipped');
  assert.equal(classify({ report: report({ skipped: 3 }), code: 0 }).status, 'skipped');
  assert.equal(classify({ report: report({ expected: 1, unexpected: 1 }), code: 1 }).status, 'failed');
  assert.equal(classify({ report: report({ flaky: 1 }), code: 0 }).status, 'failed');
  assert.equal(classify({ report: report({ expected: 1 }), code: 1 }).status, 'failed');
  assert.equal(classify({ report: report({}, { errors: [{ message: 'port taken' }] }), code: 1 }).status, 'error');
  assert.equal(classify({ report: undefined, code: 0 }).status, 'error');
  assert.equal(classify({ report: report({ expected: 1 }), code: 0, interrupted: true }).status, 'interrupted');
  const job = { key: 'k' };
  const results = new Map([['k', { attempts: [{ status: 'skipped', commit: 'c', reason: 'why' }] }]]);
  const summary = summarize([job], results, 'c');
  assert.equal(summary.passed.length, 0);
  assert.equal(summary.skipped[0].reason, 'why');
});

test('reste à jouer : final gardé, coupure rejouée, échec rejoué seulement sur demande', () => {
  const jobs = ['passed', 'failed', 'skipped', 'running', 'interrupted', 'error', 'blocked', 'new'].map((key) => ({ key }));
  jobs.push({ key: 'unknown', unknown: 'x' });
  const results = new Map(jobs.map((j) => [j.key, { attempts: [{ status: j.key }] }]));
  results.delete('new');
  assert.deepEqual(selectPending(jobs, results).map((j) => j.key), ['running', 'interrupted', 'error', 'blocked', 'new']);
  assert.deepEqual(selectPending(jobs, results, { retryFailed: true }).map((j) => j.key),
    ['failed', 'skipped', 'running', 'interrupted', 'error', 'blocked', 'new']);
});

test('autre commit : nouvelle campagne, sauf --keep', () => {
  const state = { runId: '1', commit: 'a', seq: 4 };
  assert.equal(chooseCampaign(state, 'a', false, 9000).runId, '1');
  assert.equal(chooseCampaign(state, 'b', false, 9000).runId, '9');
  assert.deepEqual(chooseCampaign(state, 'b', true, 9000), { runId: '1', commit: 'b', seq: 4 });
});

test('verrou : une seule campagne ; celui d’un processus mort est repris', () => {
  const dir = mkdtempSync(join(tmpdir(), 'campaign-lock-'));
  made.push(dir);
  const path = join(dir, 'lock');
  const release = takeLock(path);
  assert.throws(() => takeLock(path), /verrou/);
  release();
  writeFileSync(path, '999999999');
  takeLock(path)();
  assert.ok(!existsSync(path));
});

// ---- Campagne entière sur un faux dépôt ----

const desk = [{ name: 'desk' }];
const line = (prepare, timeScale, more) => ({ prepare, timeScale, views: desk, source: 'essai', ...more });
const MINI = { played: {
  'a.play.ts': line({ career: ['commerce'] }, 3600),
  'b.play.ts': line({ career: ['commerce'] }, 3600, { before: ['a.play.ts'] }),
  'c.play.ts': line({ database: 'migrated' }, 1),
  'd.play.ts': { status: 'unknown', missing: 'TIME_SCALE', source: 'essai' },
} };

function fakeRepo(table = MINI) {
  const root = mkdtempSync(join(tmpdir(), 'campaign-repo-'));
  made.push(root);
  const put = (path, text) => { mkdirSync(join(root, path, '..'), { recursive: true }); writeFileSync(join(root, path), text); };
  put('game/packages/e2e/campaign.json', JSON.stringify(table));
  put('game/packages/e2e/tests/t.spec.ts', '');
  for (const file of Object.keys(table.played)) put('game/packages/e2e/proof/' + file, '');
  put('game/packages/server/src/db/prepareCareer.ts', "if (![\n 'commerce',\n ].includes(career)) {}");
  return root;
}

/** Remplace les processus et le serveur. `outcome(file)` donne les compteurs du rapport, ou 'hang'. */
function fakeDeps({ commit = 'aaaa', outcome = () => ({ expected: 1 }), databases = new Set() } = {}) {
  const calls = [], queries = [], lines = [], signals = new EventEmitter();
  let clock = 1_800_000_000_000;
  const deps = {
    env: { ATG_CAMPAIGN_PG: PG, ATG_PHONE: '1' }, signals, print: (l) => lines.push(l), now: () => (clock += 1000),
    sleep: async () => {},
    async sql(url, text) {
      queries.push(text);
      const create = text.match(/^CREATE DATABASE "([^"]+)"/), drop = text.match(/^DROP DATABASE IF EXISTS "([^"]+)"/);
      if (create) databases.add(create[1]);
      if (drop) databases.delete(drop[1]);
      return [];
    },
    launch({ cmd, args, env, onData }) {
      const what = [cmd, ...args].join(' ');
      calls.push({ what, env });
      let finish;
      const done = new Promise((ok) => (finish = ok));
      const file = args.includes('test') ? args[args.indexOf('--config') + 2].split('/')[1] : undefined;
      const result = file && outcome(file);
      queueMicrotask(() => {
        if (cmd === 'git') onData('out', args[0] === 'rev-parse' ? commit + '\n' : '');
        if (result === 'hang') return void deps.onHang?.();
        if (result) writeFileSync(env.PLAYWRIGHT_JSON_OUTPUT_NAME, JSON.stringify(report(result)));
        finish({ code: result?.unexpected ? 1 : 0 });
      });
      return { pid: 4242, done, kill: () => finish({ code: 130 }) };
    },
  };
  const playedFiles = () => calls.filter((c) => c.what.includes('playwright test')).map((c) => c.what.match(/(?:proof|tests)\/(\S+)/)[1]);
  return { deps, calls, queries, lines, signals, databases, playedFiles };
}

const run = (root, fake, options) => runCampaign({ root, out: join(root, '.tmp/browser-campaign'), ...options }, fake.deps);
const stored = (root, campaign) => loadResults(join(root, '.tmp/browser-campaign/campaigns', campaign.runId, 'results'));

test('campagne entière : ordre, bases, environnement, nettoyage', async () => {
  const root = fakeRepo(), fake = fakeDeps();
  const { code, campaign } = await run(root, fake);
  assert.equal(code, 0);
  assert.deepEqual(fake.playedFiles(), ['t.spec.ts', 'a.play.ts', 'b.play.ts', 'c.play.ts']);
  assert.equal(fake.calls.filter((c) => c.what.includes('prepareCareer.ts commerce')).length, 1, 'b continue la base de a');
  assert.equal(fake.databases.size, 0);
  const b = fake.calls.find((c) => c.what.includes('proof/b.play.ts'));
  assert.equal(b.env.TIME_SCALE, '3600');
  assert.equal(b.env.ATG_TEST_ENDPOINTS, '0');
  assert.equal(b.env.ATG_PHONE, undefined);
  assert.match(b.env.DATABASE_URL, /\/atg_dev_proof_commerce_683\d+$/);
  assert.equal(stored(root, campaign).size, 4);
  assert.equal(readFileSync(join(root, '.tmp/browser-campaign/.gitignore'), 'utf8'), '*\n');
  assert.ok(!existsSync(join(root, '.tmp/browser-campaign/lock')));

  const again = fakeDeps();
  await run(root, again);
  assert.deepEqual(again.playedFiles(), []);
});

test('préalable rejoué sans écraser son résultat ; préalable en échec : jamais joué, avec la raison', async () => {
  const root = fakeRepo(), first = fakeDeps();
  await run(root, first, { only: ['a\\.play'] });
  const second = fakeDeps();
  const { campaign } = await run(root, second, { only: ['b\\.play'] });
  assert.deepEqual(second.playedFiles(), ['a.play.ts', 'b.play.ts']);
  assert.equal(stored(root, campaign).get('played/a.play.ts#desk').attempts.length, 1);

  const other = fakeRepo(), broken = fakeDeps({ outcome: (f) => (f === 'a.play.ts' ? { unexpected: 1 } : { expected: 1 }) });
  const result = await run(other, broken);
  assert.equal(result.code, 1);
  const b = stored(other, result.campaign).get('played/b.play.ts#desk').attempts[0];
  assert.equal(b.status, 'blocked');
  assert.match(b.reason, /préalable a\.play\.ts/);
});

test('échec rejoué sur demande seulement, les deux résultats restent', async () => {
  const root = fakeRepo();
  await run(root, fakeDeps({ outcome: (f) => (f === 'c.play.ts' ? { unexpected: 1 } : { expected: 1 }) }));
  const plain = fakeDeps();
  await run(root, plain);
  assert.deepEqual(plain.playedFiles(), []);
  const retry = fakeDeps();
  const { campaign } = await run(root, retry, { retryFailed: true });
  assert.deepEqual(retry.playedFiles(), ['c.play.ts']);
  assert.deepEqual(stored(root, campaign).get('played/c.play.ts#desk').attempts.map((a) => a.status), ['failed', 'passed']);
});

for (const [name, code] of [['SIGINT', 130], ['SIGTERM', 143]]) {
  test(`coupure par ${name} : résultats lisibles, bases rendues, la suite reprend`, async () => {
    const root = fakeRepo(), fake = fakeDeps({ outcome: (f) => (f === 'a.play.ts' ? 'hang' : { expected: 1 }) });
    fake.deps.onHang = () => fake.signals.emit(name);
    const first = await run(root, fake);
    assert.equal(first.code, code);
    assert.equal(fake.databases.size, 0);
    assert.equal(fake.signals.listenerCount(name), 0);
    const next = fakeDeps();
    const second = await run(root, next);
    assert.equal(second.code, 0);
    assert.deepEqual(next.playedFiles(), ['a.play.ts', 'b.play.ts', 'c.play.ts']);
    const records = stored(root, second.campaign);
    assert.deepEqual(records.get('played/a.play.ts#desk').attempts.map((a) => a.status), ['interrupted', 'passed']);
    assert.equal(records.get('technical/t.spec.ts#desk').attempts.length, 1);
  });
}

test('mort du processus : le passage coupé se lit, le verrou et les bases laissées sont repris', async () => {
  const root = fakeRepo(), out = join(root, '.tmp/browser-campaign');
  const code = `
    import { appendFileSync } from 'node:fs';
    import { EventEmitter } from 'node:events';
    import { runCampaign } from ${JSON.stringify('file://' + SCRIPT)};
    setInterval(() => {}, 1000);
    await runCampaign({ root: ${JSON.stringify(root)}, out: ${JSON.stringify(out)}, only: ['c\\\\.play'] }, {
      env: { ATG_CAMPAIGN_PG: ${JSON.stringify(PG)} }, signals: new EventEmitter(), print() {}, now: Date.now,
      async sql() { return []; },
      launch({ args, onData }) {
        const hang = args.includes('test');
        if (args[0] === 'rev-parse') onData('out', 'aaaa');
        if (hang) process.stdout.write('en cours\\n');
        return { pid: 1, done: hang ? new Promise(() => {}) : Promise.resolve({ code: 0 }), kill() {} };
      },
    });`;
  const child = spawn(process.execPath, ['--input-type=module', '-e', code], { stdio: ['ignore', 'pipe', 'inherit'] });
  await new Promise((ok, no) => {
    child.stdout.once('data', ok);
    child.once('exit', () => no(new Error('le processus est sorti avant le passage')));
  });
  child.removeAllListeners('exit');
  const dead = new Promise((ok) => child.once('exit', ok));
  child.kill('SIGKILL');
  await dead;
  assert.ok(existsSync(join(out, 'lock')));
  const left = JSON.parse(readFileSync(join(out, 'databases.json'), 'utf8')).map((e) => e.name);
  assert.equal(left.length, 2, 'le modèle et sa copie');

  const next = fakeDeps();
  const { code: exit, campaign } = await run(root, next, { only: ['c\\.play'] });
  assert.equal(exit, 0);
  for (const name of left) assert.ok(next.queries.some((q) => q.startsWith(`DROP DATABASE IF EXISTS "${name}"`)), name);
  assert.deepEqual(stored(root, campaign).get('played/c.play.ts#desk').attempts.map((a) => a.status), ['running', 'passed']);
});

test('autre commit : tout est rejoué ; --keep continue, l’ancien résultat n’est pas « sur ce commit »', async () => {
  const root = fakeRepo();
  const first = await run(root, fakeDeps());
  const kept = fakeDeps({ commit: 'bbbb' });
  await run(root, kept, { keep: true });
  assert.deepEqual(kept.playedFiles(), []);
  const reading = fakeDeps({ commit: 'bbbb' });
  await main(['report'], { root, deps: reading.deps });
  assert.ok(reading.lines.includes('Réussis : 4'));
  assert.ok(reading.lines.includes('Prouvés sur ce commit : 0'));
  assert.ok(reading.lines.some((l) => l.includes('d.play.ts#desk — unknown : TIME_SCALE')));
  const fresh = fakeDeps({ commit: 'cccc' });
  const { campaign } = await run(root, fresh);
  assert.notEqual(campaign.runId, first.campaign.runId);
  assert.equal(fresh.playedFiles().length, 4);
  assert.equal(stored(root, first.campaign).size, 4, 'les anciens résultats restent');
});

test('table incohérente ou adresse distante : rien n’est lancé', async () => {
  const root = fakeRepo(), fake = fakeDeps();
  fake.deps.env = { ATG_CAMPAIGN_PG: 'postgres://u@db.example.org/x' };
  await assert.rejects(run(root, fake), /ATG_CAMPAIGN_PG/);
  writeFileSync(join(root, 'game/packages/e2e/proof/e.play.ts'), '');
  await assert.rejects(run(root, fake), /e\.play\.ts/);
  assert.equal(fake.calls.length, 0);
});

test('préparation en échec : les passages de la même préparation ne la relancent pas', async () => {
  const table = { played: { 'a.play.ts': line({ career: ['commerce'] }, 1), 'b.play.ts': line({ career: ['commerce'] }, 1) } };
  const root = fakeRepo(table), fake = fakeDeps();
  const real = fake.deps.launch;
  fake.deps.launch = (spec) => (spec.args.includes('src/db/prepareCareer.ts')
    ? (fake.calls.push({ what: 'prepare' }), { pid: 1, done: Promise.resolve({ code: 1 }), kill() {} })
    : real(spec));
  const { campaign } = await run(root, fake, { kind: 'played' });
  assert.equal(fake.calls.filter((c) => c.what === 'prepare').length, 1);
  assert.deepEqual([...stored(root, campaign).values()].map((r) => r.attempts[0].status).sort(), ['blocked', 'error']);
  assert.equal(fake.databases.size, 0);
});

test('arrêt d’un processus : SIGINT d’abord, puis tout l’arbre après le délai', async () => {
  const code = `process.on('SIGINT', () => console.log('reçu')); console.log('prêt'); setInterval(() => {}, 1000);`;
  let text = '', ready;
  const waiting = new Promise((ok) => (ready = ok));
  const child = launchProcess({ cmd: process.execPath, args: ['-e', code], cwd: tmpdir(), env: process.env, graceMs: 500,
    onData: (stream, chunk) => { text += chunk; if (text.includes('prêt')) ready(); } });
  await waiting;
  child.kill();
  const result = await child.done;
  assert.match(text, /reçu/);
  assert.equal(result.signal, 'SIGKILL');
});
