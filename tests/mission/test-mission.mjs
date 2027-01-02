// @spec docs/BACKLOG.md#O6-84 | docs/BACKLOG.md#O6-80 | docs/BACKLOG.md#O6-62 | docs/DAT.md §14.94
// @verifies docs/BACKLOG.md#O6-84 | docs/BACKLOG.md#O6-80 | docs/BACKLOG.md#O6-62 | docs/DAT.md §14.94, §14.75, §14.87
// Lancer : node --test tests/mission/test-mission.mjs
// Aucun appel au forfait : un faux « claude » répond aux missions et à « /usage ».
import assert from 'node:assert/strict';
import { execFile, spawn } from 'node:child_process';
import { chmodSync, cpSync, existsSync, mkdirSync, mkdtempSync, openSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { after, describe, it, test } from 'node:test';
import { promisify } from 'node:util';
import { blocker, drive, limitOf, ORDER, readCommand, registration, resumedCommand } from '../../scripts/mission.mjs';
import { LIMITS } from '../../scripts/ventilation.mjs';

const repo = resolve(import.meta.dirname, '../..'), run = promisify(execFile);
const LIMIT = "You've hit your 5-hour limit · resets 11:50pm (Europe/Paris)\n";
const hour = 3_600_000, minute = 60_000;

// ——— Le déroulé, heures et relevés injectés ———

const OPEN = { used5h: 10, usedWeek: 20, reset5h: null, resetWeek: null };
const reading = (claude = OPEN, more = {}) => ({ claude, machine: { load: 1, cores: 8, freeGb: 20 }, running: { claude: 0 }, ...more });
const cut = (work = minute) => ({ code: 1, out: LIMIT, work });
const cutAtZero = (work = minute) => ({ code: 0, out: LIMIT, work });
const ok = (work = minute) => ({ code: 0, out: 'fini\n', work });

/** Un monde sans processus : chaque lancement et chaque attente avancent l'heure. */
async function play(results, { command = ['claude', '-p', 'mission'], readings = () => reading(), stopAt = () => false } = {}) {
  const start = Date.parse('2026-12-26T00:00:00');
  let now = start;
  const calls = [], events = [], states = [], sleeps = [];
  const world = { calls, events, states, sleeps, start, at: () => now - start };
  world.end = await drive(command, {
    attempt: async (argv, resumption) => {
      const result = results.shift();
      assert.ok(result, 'lancement de trop');
      now += result.work;
      calls.push({ argv, resumption });
      return { code: result.code, signal: result.signal ?? null, tails: [result.out] };
    },
    read: async () => readings(now, start),
    now: () => now,
    sleep: async (ms) => { if (ms > 0) { sleeps.push(ms); now += ms; } },
    stopped: () => stopAt(world),
    lock: async () => () => {},
    record: (event, detail) => events.push([event, detail]),
    save: (state) => states.push(state),
    check: 10 * minute, spacing: 0,
  });
  return world;
}
const names = (world) => world.events.map(([name]) => name);

test('une coupure attend le renouvellement lu, puis reprend la même commande', async () => {
  const command = ['claude', '-p', '--model', 'm', 'mission'];
  const world = await play([cut(), ok()], {
    command,
    readings: (now, start) => reading(now < start + 3 * hour ? { ...OPEN, used5h: 100, reset5h: start + 3 * hour } : OPEN),
  });
  assert.deepEqual(names(world), ['coupée', 'reprise', 'terminée']);
  assert.equal(world.end.outcome, 'réussie');
  assert.deepEqual(world.sleeps, [3 * hour - minute], 'dès l’heure lue, moins la minute de travail');
  assert.deepEqual(world.calls.map((c) => [c.argv, c.resumption]), [[command, 0], [command, 1]]);
  const waiting = world.states.find((s) => s.state === 'attente');
  assert.equal(waiting.resumeAt, world.start + 3 * hour);
});

test('tout autre fin est définitive', async () => {
  for (const [result, outcome] of [
    [ok(), 'réussie'],
    [{ code: 3, out: 'erreur', work: 1 }, 'échec, code 3'],
    [{ code: 1, out: 'Free usage limit reached', work: 1 }, 'échec, code 1'],
    [{ code: null, signal: 'SIGKILL', out: LIMIT, work: 1 }, 'arrêtée par le signal SIGKILL'],
  ]) {
    const world = await play([result]);
    assert.equal(world.end.outcome, outcome);
    assert.deepEqual(names(world), ['terminée'], outcome);
  }
  const late = await play([{ code: 124, out: LIMIT, work: 100_000 }], { command: ['timeout', '100', 'claude', '-p', 'x'] });
  assert.equal(late.end.outcome, 'durée maximale atteinte');
});

test('une coupure qui rend le code 0 est reprise comme les autres', async () => {
  const command = ['claude', '-p', 'mission'];
  const world = await play([cutAtZero(), ok()], {
    command,
    readings: (now, start) => reading(now < start + 3 * hour ? { ...OPEN, used5h: 100, reset5h: start + 3 * hour } : OPEN),
  });
  assert.deepEqual(names(world), ['coupée', 'reprise', 'terminée']);
  assert.equal(world.end.outcome, 'réussie');
  assert.deepEqual(world.calls.map((c) => c.resumption), [0, 1]);
});

test('une réussite qui cite la limite sans finir dessus n’est pas reprise', async () => {
  const cites = [
    'Travail fini.\nLa fenêtre a été close : You\'ve hit your 5-hour limit plus tôt.\nRAPPORT FINAL\n',
    'Résumé.\nYou\'ve hit your 5-hour limit\nRAPPORT FINAL\n',
    'Note : You\'ve hit your 5-hour limit, rien à reprendre.\n',
    'RAPPORT FINAL\nFree usage limit reached, sans suite.\n',
    'RAPPORT FINAL\nYou\'ve hit your session\n',
  ];
  for (const out of cites) {
    const world = await play([{ code: 0, out, work: minute }]);
    assert.deepEqual(names(world), ['terminée'], out);
    assert.equal(world.end.outcome, 'réussie', out);
  }
});

test('la dernière ligne non vide décide, apostrophe droite ou courbe', async () => {
  const ends = ['Fin.\nYou’ve hit your 5-hour limit · resets 11:50pm\n\n\n', 'Fin.\nYou\'ve hit your weekly limit\n  \n'];
  for (const out of ends) {
    const world = await play([{ code: 0, out, work: minute }, ok()]);
    assert.deepEqual(names(world), ['coupée', 'reprise', 'terminée'], JSON.stringify(out));
  }
});

test('coupure à code 0, quatrième reprise et ancienne durée de travail', async () => {
  const world = await play([cutAtZero(), cutAtZero(), cutAtZero(), cutAtZero(), ok()]);
  assert.equal(world.calls.length, 5);
  assert.deepEqual(names(world), ['coupée', 'reprise', 'coupée', 'reprise', 'coupée', 'reprise', 'coupée', 'reprise', 'terminée']);
  assert.equal(world.end.outcome, 'réussie');
  assert.equal(world.states.at(-1).resumptions, 4);
  const spent = await play([cutAtZero(99_500)], { command: ['timeout', '100', 'claude', '-p', 'x'] });
  assert.equal(spent.end.outcome, 'durée maximale de travail atteinte');
});

test('un arrêt volontaire n’est jamais repris, pendant le travail comme pendant l’attente', async () => {
  const working = await play([cut()], { stopAt: (w) => w.calls.length === 1 });
  assert.equal(working.end.outcome, 'arrêtée volontairement');
  assert.deepEqual(names(working), ['terminée']);
  const waiting = await play([cut()], { stopAt: (w) => w.sleeps.length > 0 });
  assert.equal(waiting.end.outcome, 'arrêtée volontairement');
  assert.deepEqual(names(waiting), ['coupée', 'terminée']);
});

test('quatre coupures successives restent suivies et reprennent', async () => {
  const world = await play([cut(), cut(), cut(), cut(), ok()]);
  assert.equal(world.calls.length, 5);
  assert.deepEqual(names(world), ['coupée', 'reprise', 'coupée', 'reprise', 'coupée', 'reprise', 'coupée', 'reprise', 'terminée']);
  assert.equal(world.end.outcome, 'réussie');
  assert.equal(world.states.at(-1).resumptions, 4);
});

test('un forfait non relevé à l’heure dite fait attendre le relevé suivant', async () => {
  const world = await play([cut(), ok()], {
    readings: (now, start) => reading(now < start + 2 * hour ? { ...OPEN, used5h: 100, reset5h: start + hour } : OPEN),
  });
  assert.equal(world.calls.length, 2);
  assert.ok(world.sleeps.length > 2, 'plusieurs contrôles avant de repartir');
  assert.ok(world.sleeps.slice(1).every((ms) => ms === 10 * minute));
});

test('sans relevé, rien n’est deviné : un nouvel essai plus tard', async () => {
  const world = await play([cut(), ok()], { readings: (now, start) => reading(now < start + hour ? null : OPEN) });
  assert.equal(world.calls.length, 2);
  assert.ok(world.sleeps.every((ms) => ms === 10 * minute) && world.sleeps.length >= 6);
  assert.ok(world.states.some((s) => s.reason === 'Relevé du forfait impossible'));
});

test('une ligne retirée termine le suivi dès la coupure ou au contrôle suivant', async () => {
  const header = '| Run | Script | Missions | État |\n|---|---|---|---|\n';
  const row = '| claude -p | .tmp/claude/demo-u/MISSION.md | essai | lancée |';
  assert.equal(registration(header + row, 'demo'), true);
  assert.equal(registration(header + row.replace('lancée', 'livré'), 'demo'), false);
  assert.equal(registration(header, 'demo'), false);
  assert.equal(registration('', 'demo'), null);
  for (const first of [false, true]) {
    let checks = 0;
    const world = await play([cut()], { readings: () => {
      assert.ok(++checks <= 2);
      return reading(OPEN, { registered: first && checks === 1 });
    } });
    assert.equal(world.calls.length, 1);
    assert.equal(world.sleeps.length, Number(first));
    assert.deepEqual(names(world), ['coupée', 'terminée']);
    assert.match(world.end.outcome, /absente du registre/);
    assert.equal(world.states.at(-1).resumeAt, null);
  }
});

test('un registre illisible retarde la reprise sans la perdre', async () => {
  let checks = 0;
  const world = await play([cut(), ok()], { readings: () => reading(OPEN, { registered: ++checks < 3 ? null : true }) });
  assert.equal(world.calls.length, 2);
  assert.ok(world.states.some((s) => s.reason === 'Registre illisible'));
  assert.equal(world.end.outcome, 'réussie');
});

test('une reprise respecte le forfait, les places, la mémoire et la réserve de la semaine', () => {
  const now = 1000, check = 10, held = (more, claude) => blocker(reading(claude, more), now, check)?.reason;
  assert.equal(held(), undefined);
  assert.equal(held({ registered: false }), 'Mission absente du registre ou déjà livrée');
  assert.equal(held({ running: { claude: 3, delivered: { claude: 1 } } }), 'Aucune place libre');
  assert.equal(held({ running: { claude: LIMITS.agents.claude - 1 } }), undefined);
  assert.equal(held({ running: { claude: LIMITS.agents.claude } }), 'Aucune place libre');
  assert.equal(held({ running: null }), 'Agents en cours illisibles');
  assert.equal(held({ machine: { load: 99, cores: 8, freeGb: 20 } }), undefined, 'la charge n’interdit rien');
  assert.equal(held({ machine: { load: 1, cores: 8, freeGb: 1, neededGb: 2 } }), 'Mémoire insuffisante');
  assert.equal(held({ machine: null }), 'Mémoire insuffisante');
  assert.equal(held({}, { ...OPEN, used5h: 91 }), 'Fenêtre de cinq heures fermée');
  const week = blocker(reading({ ...OPEN, used5h: 100, reset5h: 5000, usedWeek: 93, resetWeek: 900_000 }), now, check);
  assert.deepEqual(week, { reason: 'Réserve de la semaine atteinte', at: 900_000 });
  assert.deepEqual(blocker(reading({ ...OPEN, used5h: 100, reset5h: 500 }), now, check), { reason: 'Fenêtre de cinq heures fermée', at: now + check }, 'heure passée');
});

test('la durée d’une mission compte son travail, pas ses attentes', async () => {
  const command = ['timeout', '-k', '5', '100', 'claude', '-p', 'x'];
  const world = await play([cut(40_000), cut(30_000), ok(1000)], {
    command, readings: (now, start) => reading(now < start + 5 * hour ? { ...OPEN, used5h: 100, reset5h: start + 5 * hour } : OPEN),
  });
  assert.deepEqual(world.calls.map((c) => c.argv[3]), ['100', '60s', '30s']);
  assert.ok(world.at() > 5 * hour, 'les attentes ont duré des heures');
  assert.equal(world.end.worked, 71_000);
  const spent = await play([cut(99_500)], { command });
  assert.equal(spent.end.outcome, 'durée maximale de travail atteinte');
});

test('seul un « claude » qui répond et rend la main est repris', () => {
  for (const argv of [['claude', '-p', 'x'], ['/usr/bin/claude', '--print', 'x'], ['timeout', '2h', 'claude', '-p', 'x'],
    ['env', 'A=1', 'nice', '-n', '5', 'timeout', '--signal', 'INT', '60', 'claude', '-p', 'x'], ['node', '/x/claude', '-p', 'x']]) assert.ok(readCommand(argv), argv.join(' '));
  for (const argv of [['codex', 'exec', 'claude -p'], ['claude', '--bg', 'x'], ['claude'], ['pwd'], ['sh', '-c', 'claude -p x'],
    ['timeout', '60', 'opencode', 'run', '-p', 'x']]) assert.equal(readCommand(argv), null, argv.join(' '));
  assert.equal(limitOf(['timeout', '2h', 'claude', '-p', 'x']), 7200);
  assert.equal(limitOf(['claude', '-p', 'x']), 0);
});

test('une reprise change la durée restante et abandonne un identifiant de session déjà pris', () => {
  assert.deepEqual(resumedCommand(['timeout', '10m', 'claude', '-p', '--session-id', 'abc', '--model', 'm', 'x'], 12.2), ['timeout', '13s', 'claude', '-p', '--model', 'm', 'x']);
  assert.deepEqual(resumedCommand(['claude', '--session-id=abc', '-p', 'x'], 0), ['claude', '-p', 'x']);
});

// ——— De vrais processus, sur une copie isolée des scripts ———

// Le dossier de la mission porte « scenario » : une étape par lancement, « limit », « ok » ou « fail », avec une durée.
const FAKE = `#!/usr/bin/env node
const fs = require('node:fs'), args = process.argv.slice(2);
if (args.includes('/usage')) { process.stdout.write(fs.readFileSync(process.env.FAKE_USAGE, 'utf8')); process.exit(0); }
const steps = fs.readFileSync('scenario', 'utf8').split('\\n');
const made = fs.existsSync('calls') ? fs.readFileSync('calls', 'utf8').split('\\n').length - 1 : 0;
const [kind, ms = '0'] = (steps[made] ?? 'fail').split(' ');
let input = ''; try { input = fs.readFileSync(0, 'utf8'); } catch {}
fs.appendFileSync('calls', JSON.stringify({ args, input, at: Date.now() }) + '\\n');
setTimeout(() => {
  console.log(kind === 'limit' ? "You've hit your 5-hour limit · resets 11:50pm (Europe/Paris)" : kind === 'ok' ? 'RAPPORT FINAL' : 'erreur ordinaire');
  process.exitCode = kind === 'ok' ? 0 : kind === 'limit' ? 1 : 3;
}, Number(ms));
`;

const when = (at) => {
  const d = new Date(at), h = d.getHours();
  return `${d.toLocaleString('en-US', { month: 'short' })} ${d.getDate()}, ${h % 12 || 12}:${String(d.getMinutes()).padStart(2, '0')}${h < 12 ? 'am' : 'pm'}`;
};
const usage = (used5h) => `Current session: ${used5h}% used · resets ${when(Date.now() + 2 * hour)} (Europe/Paris)\nCurrent week (all models): 20% used · resets ${when(Date.now() + 48 * hour)} (Europe/Paris)\n`;

describe('de vrais lancements', { concurrency: false }, () => {
  const root = mkdtempSync(join(tmpdir(), 'mission-')), bin = join(root, 'bin'), usageFile = join(root, 'usage');
  for (const file of ['mission', 'mission.mjs', 'dashboard.mjs', 'ventilation.mjs', 'openai-purse.mjs', 'codex-credit.mjs']) cpSync(join(repo, 'scripts', file), join(root, 'scripts', file), { recursive: true });
  mkdirSync(bin); mkdirSync(join(root, 'docs')); mkdirSync(join(root, 'home'));
  writeFileSync(join(bin, 'claude'), FAKE); chmodSync(join(bin, 'claude'), 0o755);
  const env = {
    PATH: `${bin}:${dirname(process.execPath)}:/usr/bin:/bin`, HOME: join(root, 'home'), LANG: 'C.UTF-8',
    FAKE_USAGE: usageFile, ATG_DASHBOARD: 'off', ATG_MISSION_CHECK_S: '0.4',
  };
  const script = join(root, 'scripts/mission');
  const mission = (name, ...steps) => {
    const folder = join(root, '.tmp/claude', `${name}-u`);
    mkdirSync(folder, { recursive: true });
    const jobs = readdirSync(join(root, '.tmp/claude')).filter((dir) => dir.endsWith('-u') && state(join(root, '.tmp/claude', dir))?.state !== 'terminee');
    writeFileSync(join(root, 'docs/MISSIONS.md'), ['| Run | Script | Missions | État |', '|---|---|---|---|',
      ...jobs.map((dir) => `| claude -p | .tmp/claude/${dir}/MISSION.md | essai | lancée |`)].join('\n'));
    writeFileSync(join(folder, 'scenario'), steps.join('\n'));
    writeFileSync(usageFile, usage(10));
    return folder;
  };
  const read = (folder, file) => (existsSync(join(folder, file)) ? readFileSync(join(folder, file), 'utf8') : '');
  const calls = (folder) => read(folder, 'calls').split('\n').filter(Boolean).map((l) => JSON.parse(l));
  const state = (folder) => { try { return JSON.parse(read(folder, 'mission.json')); } catch { return null; } };
  const until = async (what, test) => {
    for (const began = Date.now(); Date.now() - began < 20_000;) { if (test()) return; await new Promise((next) => setTimeout(next, 50)); }
    assert.fail(`toujours pas : ${what}`);
  };
  const launch = (folder, command = ['claude', '-p', 'mission']) => run(script, [folder, ...command], { env, timeout: 40_000 })
    .then((r) => ({ code: 0, ...r }), (e) => ({ code: e.code, stdout: e.stdout, stderr: e.stderr }));
  /** Comme l'appelant : en arrière-plan, sortie redirigée vers run.log. */
  const background = (folder, command = ['claude', '-p', 'mission']) => {
    const log = openSync(join(folder, 'run.log'), 'w');
    return spawn(script, [folder, ...command], { env, detached: true, stdio: ['ignore', log, log] });
  };
  const option = async (mode, folder) => (await run(script, [mode, folder], { env, timeout: 40_000 })).stdout.trim();

  after(async () => {
    const missions = join(root, '.tmp/claude');
    for (const name of existsSync(missions) ? readdirSync(missions) : []) {
      const found = state(join(missions, name));
      if (found && found.state !== 'terminee') await option('--stop', join(missions, name)).catch(() => {});
    }
    rmSync(root, { recursive: true, force: true });
  });

  it('limite puis réussite : même commande, ordre de reprise, run.log et EVENTS.log', { timeout: 60_000 }, async () => {
    const folder = mission('reprise', 'limit', 'ok');
    const command = ['claude', '-p', '--model', 'claude-x', 'le texte de mission'];
    assert.match((await launch(folder, ['timeout', '60', ...command])).stderr, /Durée maximale interdite/);
    assert.equal(calls(folder).length, 0);
    assert.equal((await new Promise((done) => background(folder, command).on('exit', done))), 0);
    const [first, second] = calls(folder);
    assert.deepEqual(second.args, first.args);
    assert.equal(first.input, ''); assert.equal(second.input, `${ORDER}\n`);
    assert.match(read(folder, 'run.log'), /hit your 5-hour limit[\s\S]*reprise 1[\s\S]*RAPPORT FINAL/);
    assert.match(read(folder, 'EVENTS.log'), /^\d{4}-\d\d-\d\d \d\d:\d\d:\d\d coupée : [^\n]+\n[^\n]+ reprise : 1\n[^\n]+ terminée : réussie\n$/);
    assert.ok(!read(folder, 'mission.json').includes('le texte de mission'), 'le texte de la mission reste hors de l’état');
  });

  it('un échec ordinaire n’est pas repris, et son code revient à l’appelant', { timeout: 60_000 }, async () => {
    const folder = mission('echec', 'fail', 'ok');
    const result = await launch(folder);
    assert.equal(result.code, 3);
    assert.equal(result.stdout, 'erreur ordinaire\n', 'sortie relayée à un appelant qui la capture');
    assert.equal(calls(folder).length, 1);
    assert.match(read(folder, 'EVENTS.log'), /terminée : échec, code 3/);
  });

  it('deux suivis successifs, puis les suivants redisent la fin', { timeout: 60_000 }, async () => {
    const folder = mission('suivi', 'limit 300', 'ok 300');
    const child = background(folder);
    assert.match(await option('--follow', folder), /coupée/);
    assert.match(await option('--follow', folder), /reprise : 1/);
    assert.match(await option('--follow', folder), /terminée : réussie/);
    assert.match(await option('--follow', folder), /terminée : réussie/);
    await until('la fin de l’appelant', () => child.exitCode !== null);
  });

  it('le lancement survit à la mort de l’appelant, et refuse un doublon', { timeout: 60_000 }, async () => {
    const folder = mission('orpheline', 'limit 1500', 'ok');
    const caller = background(folder);
    await until('le premier lancement', () => calls(folder).length === 1);
    assert.match((await launch(folder)).stderr, /déjà suivie/);
    const parent = Number(readFileSync(`/proc/${state(folder).runner.pid}/stat`, 'utf8').split(') ')[1].split(' ')[1]);
    assert.notEqual(parent, caller.pid, 'le lancement n’est pas un enfant de l’appelant');
    process.kill(-caller.pid, 'SIGKILL');
    await until('la fin', () => state(folder)?.state === 'terminee');
    assert.equal(calls(folder).length, 2);
    assert.equal(state(folder).outcome, 'réussie');
    assert.match(read(folder, 'run.log'), /RAPPORT FINAL/);
  });

  it('le runner disparaît dès la fin, sans minuteur oublié', { timeout: 60_000 }, async () => {
    const folder = mission('minuteur', 'limit', 'ok');
    const child = spawn(script, [folder, 'claude', '-p', 'x'], { env: { ...env, ATG_MISSION_CHECK_S: '6' }, stdio: 'ignore' });
    await until('la fin', () => state(folder)?.state === 'terminee');
    const ended = Date.now(), { runner } = state(folder);
    await until('la sortie du runner', () => !existsSync(`/proc/${runner.pid}`));
    assert.ok(Date.now() - ended < 2000, `runner encore là ${Date.now() - ended} ms après la fin`);
    await until('la fin de l’appelant', () => child.exitCode !== null);
  });

  it('un lancement tué pendant le travail n’est dit terminé qu’à la fin de l’agent', { timeout: 60_000 }, async () => {
    const folder = mission('agent-seul', 'ok 2500');
    background(folder);
    await until('l’agent', () => calls(folder).length === 1 && state(folder)?.agent);
    const { runner, agent } = state(folder);
    process.kill(runner.pid, 'SIGKILL');
    assert.match((await launch(folder)).stderr, /déjà suivie/, 'pas de second agent dans le dossier');
    assert.match(await option('--follow', folder), /le lancement a disparu/);
    assert.equal(existsSync(`/proc/${agent.pid}`) && readFileSync(`/proc/${agent.pid}/stat`, 'utf8').split(') ')[1][0] !== 'Z', false, 'agent fini');
  });

  it('« --stop » arrête l’agent au travail sans le reprendre', { timeout: 60_000 }, async () => {
    const folder = mission('arret', 'limit 30000', 'ok');
    const child = background(folder);
    await until('l’agent', () => calls(folder).length === 1 && state(folder)?.agent);
    const { agent } = state(folder);
    assert.match(await option('--stop', folder), /terminée : arrêtée volontairement/);
    await until('la fin de l’appelant', () => child.exitCode !== null);
    assert.equal(child.exitCode, 143);
    assert.equal(existsSync(`/proc/${agent.pid}`), false, 'agent arrêté');
    assert.equal(calls(folder).length, 1);
  });

  it('en attente : le tableau le montre sans compter de place, puis « --stop » l’arrête', { timeout: 60_000 }, async () => {
    const folder = mission('attente', 'limit', 'ok');
    writeFileSync(usageFile, usage(100));
    const child = background(folder);
    await until('l’attente', () => state(folder)?.state === 'attente');
    const { snapshot } = await import(join(root, 'scripts/dashboard.mjs'));
    const job = () => snapshot({ home: join(root, 'home') }).jobs.find((j) => j.name === 'attente');
    assert.deepEqual([job().state, job().resumptions, job().reason], ['attente', 0, 'Fenêtre de cinq heures fermée']);
    assert.ok(job().resumeAt > Date.now() + hour);
    assert.equal(snapshot({ home: join(root, 'home') }).jobs.filter((j) => j.state === 'cours').length, 0);
    assert.match(await option('--stop', folder), /arrêtée volontairement/);
    await until('la fin de l’appelant', () => child.exitCode !== null);
    assert.equal(calls(folder).length, 1);
    assert.equal(job().state, 'arrete', 'arrêtée et encore au registre');
    const register = join(root, 'docs/MISSIONS.md');
    const rows = readFileSync(register, 'utf8').split('\n');
    writeFileSync(register, rows.filter((line) => !line.includes('/attente-u/')).join('\n'));
    assert.equal(job(), undefined, 'hors registre et terminée');
  });

  it('un lancement tué est dit perdu, par le suivi et par le tableau', { timeout: 60_000 }, async () => {
    const folder = mission('perdue', 'limit', 'ok');
    writeFileSync(usageFile, usage(100));
    background(folder);
    await until('l’attente', () => state(folder)?.state === 'attente');
    process.kill(state(folder).runner.pid, 'SIGKILL');
    const { snapshot } = await import(join(root, 'scripts/dashboard.mjs'));
    await until('l’abandon', () => snapshot({ home: join(root, 'home') }).jobs.some((j) => j.name === 'perdue' && j.state === 'arrete'));
    assert.match(await option('--follow', folder), /coupée/);
    assert.match(await option('--follow', folder), /terminée : le lancement a disparu/);
    assert.equal(calls(folder).length, 1);
  });

  it('deux reprises s’attendent l’une l’autre', { timeout: 60_000 }, async () => {
    const one = mission('paire-une', 'limit', 'ok 1500'), two = mission('paire-deux', 'limit', 'ok 1500');
    const results = await Promise.all([launch(one), launch(two)]);
    assert.deepEqual(results.map((r) => r.code), [0, 0]);
    const [a, b] = [one, two].map((folder) => calls(folder)[1].at).sort((x, y) => x - y);
    assert.ok(b - a >= 350, `reprises à ${b - a} ms l’une de l’autre`);
  });

  it('un lanceur OpenCode qui attend son quota garde sa place', { timeout: 60_000 }, async () => {
    const folder = mission('quota'), launcher = join(root, 'scripts/opencode-sandbox');
    writeFileSync(launcher, '#!/usr/bin/env bash\nsleep 30\n:\n'); chmodSync(launcher, 0o755);
    // Faux lanceur, sans bwrap, comme pendant son attente. Le chemin du dossier est relatif.
    const child = spawn('scripts/opencode-sandbox', ['.tmp/claude/quota-u', 'gemini/gemini-3.5-flash-lite', 'texte privé'], { cwd: root, env, detached: true, stdio: 'ignore' });
    try {
      const { snapshot } = await import(join(root, 'scripts/dashboard.mjs')), { readRunning } = await import(join(root, 'scripts/ventilation.mjs'));
      const job = () => snapshot({ home: join(root, 'home') }).jobs.find((j) => j.name === 'quota');
      await until('le lanceur', () => job());
      assert.deepEqual([job().state, job().tool, job().way], ['quota', 'opencode', 'gratuit']);
      const running = readRunning();
      assert.deepEqual([running.opencode, running.gemini, running.claude], [1, 1, 0]);
    } finally { process.kill(-child.pid, 'SIGKILL'); }
    assert.ok(existsSync(folder));
  });

  it('les autres commandes gardent leur comportement', { timeout: 60_000 }, async () => {
    const folder = mission('autre');
    const result = await launch(folder, ['sh', '-c', 'echo "You have hit your limit"; exit 1']);
    assert.equal(result.code, 1);
    assert.equal(result.stdout, 'You have hit your limit\n');
    assert.equal(existsSync(join(folder, 'mission.json')), false);
    await assert.rejects(option('--follow', folder), /aucune mission suivie/);
    await assert.rejects(option('--stop', folder), /aucune mission suivie/);
    await assert.rejects(run(script, ['--stop', root], { env }), /sous .tmp\/claude/);
  });
});
