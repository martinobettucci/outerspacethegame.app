// @spec docs/BACKLOG.md#O6-84 | docs/BACKLOG.md#O6-82 | docs/DAT.md §14.87
// @verifies docs/BACKLOG.md#O6-84 | docs/BACKLOG.md#O6-82 | docs/DAT.md §14.87
// Lancer : node --test tests/codex-credit/test-codex-credit.mjs
import assert from 'node:assert/strict';
import { appendFileSync, chmodSync, mkdirSync, mkdtempSync, rmSync, statSync, symlinkSync, utimesSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { codexCredit, costOf, PRICES } from '../../scripts/codex-credit.mjs';

const NOW = new Date(2026, 11, 26, 12).getTime(), DAY = 24 * 3_600_000;
const meta = (cwd) => JSON.stringify({ timestamp: new Date(NOW).toISOString(), type: 'session_meta', payload: { cwd } });
const usage = (id, { at = NOW - 1000, model = 'gpt-6.3-astra', input = 0, cached = 0, write = 0, output = 1_000_000 } = {}) => JSON.stringify({
  timestamp: new Date(at).toISOString(), type: 'token_usage_record',
  payload: { response_id: id, model, usage: { input_tokens: input, cached_input_tokens: cached, cache_write_input_tokens: write, output_tokens: output, reasoning_output_tokens: 5 } },
});
/** Un dossier de Codex : un fichier par entrée, chaque entrée est une liste de lignes. */
function home(t, files) {
  const dir = mkdtempSync(join(tmpdir(), 'codex-credit-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  mkdirSync(join(dir, 'sessions/2026/12'), { recursive: true });
  for (const [name, lines] of Object.entries(files)) writeFileSync(join(dir, 'sessions/2026/12', name), lines.join('\n') + '\n');
  return dir;
}
const read = (dir, now = NOW) => codexCredit(dir, { now });
const close = (got, want) => assert.ok(Math.abs(got - want) < 1e-9, `${got} au lieu de ${want}`);

test('chaque jeton a son prix, et les prix longs au-delà de 272 000', () => {
  assert.equal(PRICES.read, '2026-12-26');
  close(costOf('gpt-6.3-astra', { input: 142325, cached: 140818, write: 1504, output: 89 }), (3 * 8 + 140818 * 0.4 + 1504 * 10 + 89 * 40) / 1e6);
  close(costOf('gpt-6.3-astra', { input: 272_000, cached: 0, write: 0, output: 0 }), 272_000 * 8 / 1e6);
  close(costOf('gpt-6.3-astra', { input: 272_001, cached: 1000, write: 2000, output: 10 }), (269_001 * 16 + 1000 * 0.8 + 2000 * 20 + 10 * 60) / 1e6);
  assert.equal(costOf('inconnu', { input: 1, cached: 0, write: 0, output: 1 }), null);
  assert.equal(costOf('toString', { input: 1, cached: 0, write: 0, output: 1 }), null);
});

test('sept jours glissants, mois en cours, total par dossier, une réponse une seule fois', (t) => {
  const dir = home(t, {
    'a.jsonl': [meta('/r/.tmp/claude/un-u'), usage('1'), usage('2', { at: NOW - 8 * DAY }), usage('3', { at: NOW - 40 * DAY }), usage('1')],
    'b.jsonl': [meta('/r/.tmp/claude/deux-u'), usage('1'), usage('4', { at: NOW - 7 * DAY + 1 })],
  });
  const got = read(dir);
  close(got.week, 80); close(got.month, 120);
  close(got.folders['/r/.tmp/claude/un-u'].usd, 120); close(got.folders['/r/.tmp/claude/deux-u'].usd, 40);
  assert.deepEqual([got.incomplete, got.unknown, got.damaged], [false, [], false]);
});

test('un dossier absent vaut zéro, et les autres fichiers ne sont jamais lus', (t) => {
  assert.deepEqual(read('/nulle/part'), { week: 0, month: 0, folders: {}, unknown: [], damaged: false, orphan: false, incomplete: false });
  const dir = home(t, { 'notes.txt': ['{abîmé'] });
  writeFileSync(join(dir, 'auth.json'), usage('secret'));
  writeFileSync(join(dir, 'autre.jsonl'), usage('hors sessions') + '\n');
  symlinkSync(join(dir, 'auth.json'), join(dir, 'sessions/lien.jsonl'));
  assert.deepEqual([read(dir).week, read(dir).incomplete], [0, false]);
});

test('un modèle sans prix est nommé et rend le relevé incomplet', (t) => {
  const got = read(home(t, { 'a.jsonl': [meta('/w'), usage('1'), usage('2', { model: 'gpt-neuf' })] }));
  close(got.week, 40);
  assert.deepEqual([got.incomplete, got.damaged, got.unknown, got.folders['/w'].incomplete], [true, false, ['gpt-neuf'], true]);
});

test('une ligne abîmée rend le relevé incomplet', (t) => {
  for (const bad of ['{"type":"response_item","payload":', '{"type":"token_usage_record"}', usage('9', { input: 1, cached: 2 }), '{"token_usage_record" x}']) {
    const got = read(home(t, { 'a.jsonl': [meta('/w'), bad, usage('1')] }));
    close(got.week, 40);
    assert.deepEqual([got.incomplete, got.damaged, got.folders['/w'].incomplete], [true, true, true], bad);
  }
});

test('une ligne qui parle d’un relevé n’en est pas un', (t) => {
  const talk = JSON.stringify({ type: 'response_item', payload: { text: usage('cité') } });
  const got = read(home(t, { 'a.jsonl': [meta('/w'), talk] }));
  assert.deepEqual([got.week, got.incomplete], [0, false]);
});

test('une dernière ligne en cours d’écriture attend, puis compte comme abîmée', (t) => {
  const dir = home(t, { 'a.jsonl': [meta('/w'), usage('1')] }), file = join(dir, 'sessions/2026/12/a.jsonl');
  const next = usage('2');
  appendFileSync(file, next.slice(0, 20));
  const soon = statSync(file).mtimeMs + 1000;
  assert.equal(codexCredit(dir, { now: soon }).incomplete, false);
  assert.equal(codexCredit(dir, { now: soon + 120_000 }).incomplete, true);
  appendFileSync(file, next.slice(20) + '\n');
  assert.equal(codexCredit(dir, { now: soon + 120_000 }).incomplete, false);
});

test('un fichier inchangé n’est pas relu, un fichier changé l’est', (t) => {
  const dir = home(t, { 'a.jsonl': [meta('/w'), usage('1')] }), file = join(dir, 'sessions/2026/12/a.jsonl');
  const stamp = new Date(NOW);
  utimesSync(file, stamp, stamp);
  close(read(dir).week, 40);
  // Même taille et même date : le contenu gardé en mémoire sert.
  writeFileSync(file, [meta('/w'), usage('1', { output: 2_000_000 })].join('\n') + '\n');
  utimesSync(file, stamp, stamp);
  close(read(dir).week, 40);
  utimesSync(file, stamp, new Date(NOW + 1000));
  close(read(dir).week, 80);
});

test('de longues lignes et un gros fichier sont lus par blocs', (t) => {
  const long = JSON.stringify({ type: 'response_item', payload: { text: 'é'.repeat(3 << 20) } });
  const got = read(home(t, { 'a.jsonl': [meta('/w'), long, usage('1'), long, usage('2')] }));
  close(got.week, 80);
  assert.equal(got.incomplete, false);
});

test('un fichier illisible rend le relevé incomplet', { skip: process.getuid() === 0 }, (t) => {
  const dir = home(t, { 'a.jsonl': [meta('/w'), usage('1')], 'b.jsonl': [usage('2')] });
  chmodSync(join(dir, 'sessions/2026/12/b.jsonl'), 0);
  const got = read(dir);
  close(got.week, 40);
  assert.deepEqual([got.incomplete, got.damaged, got.orphan], [true, true, true]);
});
