// @verifies docs/BACKLOG.md#O6-80 | docs/DAT.md §14.74
// Lecture de la réponse seule. Le confinement réel reste couvert par test-sandbox.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync } from 'node:fs';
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
