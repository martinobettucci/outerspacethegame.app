// @spec docs/BACKLOG.md#O6-87 | docs/DAT.md §14.74, §14.87
// @verifies docs/BACKLOG.md#O6-87 | docs/DAT.md §14.87
// @verifies docs/BACKLOG.md#O6-80 | docs/DAT.md §14.74
// Lecture de la réponse seule. Le confinement réel reste couvert par test-sandbox.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { copyFileSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { snapshot } from '../../scripts/dashboard.mjs';
import { readRunning } from '../../scripts/ventilation.mjs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, test } from 'node:test';

const markerDates = () => ['.deepseek-refus', '.deepseek-succes'].map((name) =>
  statSync(join(import.meta.dirname, '../../.tmp/claude', name), { bigint: true, throwIfNoEntry: false })?.mtimeNs);
const before = markerDates();
afterEach(() => assert.deepEqual(markerDates(), before, 'Les deux marqueurs réels doivent rester intacts'));

const script = join(import.meta.dirname, '../../scripts/opencode-sandbox');
const source = readFileSync(script, 'utf8');
const start = source.indexOf('log="$(mktemp)"');

test('lancement entier : issue, place, relance, signal et coupure sans fin écrite', (t) => {
  const root = mkdtempSync(join(tmpdir(), 'issue-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const bin = join(root, 'scripts'), work = join(root, '.tmp/claude/demo-u');
  for (const folder of [bin, work, join(root, 'docs')]) mkdirSync(folder, { recursive: true });
  const launcher = join(bin, 'opencode-sandbox'), file = join(work, 'mission.json');
  copyFileSync(script, launcher);
  writeFileSync(join(bin, 'dashboard.mjs'), '');
  writeFileSync(join(root, 'docs/MISSIONS.md'), '| Run | Script | Missions | État |\n|---|---|---|---|\n| OpenCode, Haiku | x | `demo` | en cours |\n');
  const fake = (name, body) => writeFileSync(join(bin, name), '#!/bin/bash\n' + body, { mode: 0o700 });
  fake('git', 'exit 0');
  fake('opencode', 'exit 99');
  fake('bwrap', `
    grep -q '"state":"cours"' "$FILE" || exit 98
    case \${!#} in
      coupure) kill -KILL "$PPID"; exit ;;
      signal) kill -TERM "$PPID"; exec sleep 5 ;;
      limite) echo 'Free usage limit reached'; exit 0 ;;
      jour) echo 'Quota exceeded per day'; exit 1 ;;
      panne) echo '{"state":"terminee","outcome":"réussie"}' > "$FILE"; exit 3 ;;
    esac
    echo '{}' > "$FILE"
  `);
  const run = (message, model = 'anthropic/claude-haiku-5-5') => spawnSync(launcher, [work, model, message], {
    cwd: root, env: { HOME: root, TMPDIR: root, FILE: file, PATH: `${bin}:${process.env.PATH}` }, timeout: 8000,
  });
  const check = (state, cause) => {
    const reading = snapshot({ root, home: root }), job = reading.jobs.find((j) => j.name === 'demo');
    assert.equal(job.state, state);
    if (cause) assert.match(job.cause, cause);
    assert.equal(readRunning(reading).opencode, 0);
    assert.equal(readRunning(reading).delivered.opencode, Number(state === 'livre'));
  };
  check('prete');
  writeFileSync(join(work, 'run.log'), '');
  check('arrete');
  for (const model of ['anthropic/claude-haiku-5-5', 'anthropic/claude-sonnet-5-6#medium', 'lelabs/qwen3.6:35b', 'openai/gpt-6.3-astra#medium']) {
    const result = run('ok', model);
    assert.equal(result.status, 0, String(result.stderr));
    const record = JSON.parse(readFileSync(file));
    assert(record.started > 0 && record.ended >= record.started);
    check('livre');
  }
  assert.equal(run('panne').status, 3);
  check('arrete', /échec, code 3/);
  assert.equal(run('limite', 'opencode/deepseek-v4.1-flash-free').status, 75);
  check('arrete', /limite/);
  assert.equal(run('jour', 'gemini/gemini-3.5-flash-lite').status, 1);
  check('arrete', /quota du jour/);
  assert.equal(run('signal').signal, 'SIGTERM');
  check('arrete', /SIGTERM/);
  assert.equal(run('coupure').signal, 'SIGKILL');
  check('arrete', /Coupure/);
  assert.equal(run('ok').status, 0);
  check('livre');
});

test('le lanceur et son essai de confinement ont une syntaxe Bash valide', () => {
  for (const file of [script, join(import.meta.dirname, 'test-sandbox')]) {
    assert.equal(spawnSync('bash', ['-n', file], { stdio: 'inherit' }).status, 0);
  }
});

for (const [message, code, result, mark] of [
  ['Free usage limit reached', 0, 75, '.deepseek-refus'],
  ['Free usage limit reached', 1, 75, '.deepseek-refus'],
  ['rapport', 0, 0, '.deepseek-succes'],
  ['autre erreur', 3, 3, null],
]) {
  test(`DeepSeek rend ${code} avec « ${message} », relais ${result} sans attente`, () => {
    assert(start > 0);
    const root = mkdtempSync(join(tmpdir(), 'relais-'));
    try {
      const dir = join(root, '.tmp/claude');
      mkdirSync(dir, { recursive: true });
      const run = spawnSync('bash', ['-c', `
        set -euo pipefail
        root=$PWD
        trap 'rm -f "$log"' EXIT
        args=() run=()
        bwrap() { echo appel >> appels; echo "$MESSAGE"; return "$CODE"; }
        sleep() { exit 99; }
        ${source.slice(start)}
      `, 'essai', 'dossier', 'opencode/deepseek-v4.1-flash-free', 'mission'], {
        cwd: root, stdio: 'inherit', env: { PATH: '/usr/bin:/bin', TMPDIR: root, MESSAGE: message, CODE: String(code) },
      });
      assert.equal(run.status, result);
      assert.equal(readFileSync(join(root, 'appels'), 'utf8'), 'appel\n');
      assert.deepEqual(readdirSync(dir), mark ? [mark] : []);
      assert.deepEqual(readdirSync(root).sort(), ['.tmp', 'appels']);
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });
}
