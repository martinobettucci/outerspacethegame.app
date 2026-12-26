// @spec docs/BACKLOG.md#O6-84 | docs/DAT.md §14.75
// @verifies docs/BACKLOG.md#O6-84 | docs/DAT.md §14.75, §14.105 | CLAUDE_PROJECT.md
// Lancer : node --test tests/openai-purse/test-openai-purse.mjs
// Horloge fixée, dossiers temporaires et faux OpenCode : aucun compte réel, aucun réseau, aucune clé.
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { codexCredit } from '../../scripts/codex-credit.mjs';
import { balance, openaiCost, period, readPurse, statsDays } from '../../scripts/openai-purse.mjs';

const at = (text) => Date.parse(text);
const iso = (from, to) => [new Date(from).toISOString(), new Date(to).toISOString()];
const zone = (name, action) => {
  const before = process.env.TZ;
  process.env.TZ = name;
  try { return action(); } finally { if (before === undefined) delete process.env.TZ; else process.env.TZ = before; }
};

test('périodes : avant et après le 6 janvier, mois, année, heure d’été, sous deux fuseaux de machine', () => {
  for (const name of ['Pacific/Kiritimati', 'America/Los_Angeles']) {
    zone(name, () => {
      const see = (now) => { const p = period(at(now)); return [...iso(p.from, p.to), p.limit]; };
      const first = ['2026-12-26T20:31:00.000Z', '2027-01-05T23:00:00.000Z', 35];
      assert.deepEqual(see('2026-12-26T21:31:00+01:00'), first);
      assert.deepEqual(see('2027-01-01T00:00:00+01:00'), first, 'passage d’année');
      assert.deepEqual(see('2027-01-05T23:59:59+01:00'), first);
      assert.deepEqual(see('2027-01-06T00:00:00+01:00'), ['2027-01-05T23:00:00.000Z', '2027-02-05T23:00:00.000Z', 100]);
      assert.deepEqual(see('2027-02-05T23:59:59+01:00'), ['2027-01-05T23:00:00.000Z', '2027-02-05T23:00:00.000Z', 100]);
      assert.deepEqual(see('2027-04-06T00:00:00+02:00'), ['2027-04-05T22:00:00.000Z', '2027-05-05T22:00:00.000Z', 100]);
      assert.deepEqual(see('2028-01-03T12:00:00+01:00'), ['2027-12-05T23:00:00.000Z', '2028-01-05T23:00:00.000Z', 100]);
    });
  }
});

test('--days : des jours entiers jusqu’au jour du début, aujourd’hui compris', () => {
  const from = at('2027-01-06T00:00:00+01:00');
  zone('Europe/Paris', () => {
    assert.equal(statsDays(from, from), 1);
    assert.equal(statsDays(from, at('2027-01-06T23:30:00+01:00')), 1);
    assert.equal(statsDays(from, at('2027-01-07T00:30:00+01:00')), 2);
    assert.equal(statsDays(from, at('2027-02-05T12:00:00+01:00')), 31);
  });
  zone('America/Los_Angeles', () => assert.equal(statsDays(from, at('2027-01-06T12:00:00+01:00')), 2));
  zone('Pacific/Kiritimati', () => assert.equal(statsDays(at('2026-12-26T21:31:00+01:00'), at('2027-01-02T01:00:00Z')), 7));
});

test('OpenCode : seuls les modèles « openai » comptent, un relevé douteux ne vaut jamais zéro', () => {
  const line = (providerID, cost, input = 5) => ({ model: { id: 'm', providerID }, tokens: { input, cache: { read: 0 } }, cost });
  const read = (...models) => openaiCost(JSON.stringify({ range: { from: 10 }, models }), 10);
  assert.equal(read(line('openai', 1.5), line('anthropic', 9), line('openai', 0.25)), 1.75);
  assert.equal(read(line('openai', 0, 0)), 0);
  for (const bad of [line('openai', 0), line('openai', -1), line('openai', null), { cost: 1 }]) assert.throws(() => read(bad), JSON.stringify(bad));
  for (const text of ['', '{}', 'null', '{"models":[]}', '{"range":{"from":11},"models":[]}']) assert.throws(() => openaiCost(text, 10), text);
});

test('somme : registre payé et réservé depuis le début, Codex et OpenCode, arrondie vers le haut', () => {
  const call = (when, microUsd, paid = null) => ({ at: when, microUsd, paid });
  const calls = [call('2026-12-26T20:30:59Z', 9e6), call('2026-12-26T20:31:00Z', 2e6), call('2026-12-27T10:00:00Z', 5e6, 1e6), call('2026-12-28T10:00:00Z', 7e6, 0)];
  assert.equal(balance(at('2026-12-30T00:00:00Z'), calls, { codex: 0.1, opencode: 0.2 }).spent, 3_300_000);
  assert.equal(balance(at('2026-12-30T00:00:00Z'), [], { codex: 0.0000001, opencode: 0 }).spent, 1);
  assert.equal(balance(at('2027-01-06T12:00:00Z'), calls, { codex: 0, opencode: 0 }).spent, 0, 'la période d’avant est ignorée');
});

/** Un faux compte entier : registre, journaux Codex et OpenCode. */
function account(t) {
  const home = mkdtempSync(join(tmpdir(), 'openai-purse-'));
  t.after(() => rmSync(home, { recursive: true, force: true }));
  const sessions = join(home, 'codex-home/sessions'), stats = join(home, 'stats.json'), args = join(home, 'args');
  mkdirSync(sessions, { recursive: true });
  writeFileSync(join(home, 'opencode'), `#!/bin/sh\necho "$*" > '${args}'\ncat '${stats}'\n`, { mode: 0o755 });
  writeFileSync(stats, '{"range":{"from":0},"models":[{"model":{"id":"gpt-6.3-astra","providerID":"openai"},"tokens":{"input":1},"cost":2}]}');
  const env = { PATH: `${home}:/usr/bin:/bin`, HOME: home, ATG_MEDIA_HOME: home };
  const usage = (id, when) => JSON.stringify({ timestamp: when, type: 'token_usage_record', payload: { model: 'gpt-6.3-astra', response_id: id, usage: { input_tokens: 0, output_tokens: 100_000 } } });
  return { home, sessions, stats, args, env, usage };
}

test('bourse : les trois comptes, sans la dépense d’avant la période', async (t) => {
  const a = account(t), now = at('2027-01-08T12:00:00+01:00');
  writeFileSync(join(a.sessions, 's.jsonl'), `${a.usage('avant', '2027-01-05T10:00:00Z')}\n${a.usage('après', '2027-01-07T10:00:00Z')}\n`);
  const book = (id, when) => JSON.stringify({ type: 'reserve', id, at: when, microUsd: 1_000_000 });
  writeFileSync(join(a.home, 'ledger.jsonl'), `${book('avant', '2027-01-05T10:00:00Z')}\n${book('après', '2027-01-07T10:00:00Z')}\n`);
  const purse = await readPurse({ env: a.env, now });
  assert.deepEqual([purse.spent, purse.left, purse.limit, purse.closed], [7, 93, 100, undefined]);
});

test('bourse illisible : fermée avec sa raison, jamais zéro, sans chemin personnel', async (t) => {
  const a = account(t), now = at('2026-12-27T12:00:00+01:00');
  const closed = async (reason) => {
    const got = await readPurse({ env: a.env, now });
    assert.match(got.closed ?? '', reason);
    assert.deepEqual([got.spent, got.left, got.limit], [undefined, undefined, 35]);
    assert(!got.closed.includes(a.home));
  };
  writeFileSync(join(a.home, 'ledger.jsonl'), 'abîmé\n');
  await closed(/^registre des images/);
  rmSync(join(a.home, 'ledger.jsonl'));
  writeFileSync(join(a.sessions, 's.jsonl'), 'abîmé\n');
  await closed(/^compte Codex incomplet/);
  rmSync(a.sessions, { recursive: true });
  writeFileSync(a.sessions, 'pas un dossier');
  await closed(/^compte Codex illisible/);
  rmSync(a.sessions);
  writeFileSync(a.stats, 'panne');
  await closed(/^compte OpenCode illisible/);
  rmSync(join(a.home, 'opencode'));
  a.env.PATH = a.home;
  await closed(/^compte OpenCode illisible/);
});

test('codex-credit : un début de période ajoute « period » sans changer les autres sorties', (t) => {
  const a = account(t), now = at('2027-01-08T12:00:00Z');
  writeFileSync(join(a.sessions, 's.jsonl'), `${a.usage('1', '2027-01-05T10:00:00Z')}\n${a.usage('2', '2027-01-07T10:00:00Z')}\n`);
  const plain = codexCredit(join(a.home, 'codex-home'), { now }), dated = codexCredit(join(a.home, 'codex-home'), { now, since: at('2027-01-06T00:00:00Z') });
  assert.deepEqual(dated, { ...plain, period: 4 });
  assert(!('period' in plain));
});
