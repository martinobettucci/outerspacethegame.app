// @spec docs/BACKLOG.md#O6-98 | docs/BACKLOG.md#O6-84 | docs/BACKLOG.md#O6-78 | docs/BACKLOG.md#O6-79 | docs/BACKLOG.md#O6-81 | docs/DAT.md §14.130
// @verifies docs/BACKLOG.md#O6-98 | docs/BACKLOG.md#O6-84 | docs/BACKLOG.md#O6-78 | docs/BACKLOG.md#O6-79 | docs/BACKLOG.md#O6-81 | docs/DAT.md §14.130, §14.105 | docs/AUDIO_PLAN.md §11 | CLAUDE_PROJECT.md
// Lancer : node --test tests/voice-batch/test-voice-batch.mjs   (ffmpeg et ffprobe requis)
// Aucun service extérieur : un serveur local de remplacement. Chaque essai copie les deux scripts
// dans un faux dépôt temporaire : ni les vrais originaux ni le vrai registre ne sont touchés.
import assert from 'node:assert/strict';
import { execFile, execFileSync, spawn, spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { appendFileSync, copyFileSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, test } from 'node:test';
import { chainFor, FILTERS, fingerprint } from '../../scripts/voice-batch.mjs';
import { ADVICE, voiceCost } from '../../scripts/media-gen.mjs';
import { period } from '../../scripts/openai-purse.mjs';

const SCRIPTS = join(import.meta.dirname, '../../scripts');
const KEY = 'sk-proj-essai_0123456789-abcdefXYZ';
const cleanups = [];
after(() => cleanups.reverse().forEach((done) => done()));

// ---- Sons d'essai, faits une fois par ffmpeg ----

const made = new Map();
function sound(expression, seconds) {
  const key = `${expression}/${seconds}`;
  if (!made.has(key)) {
    made.set(key, execFileSync('ffmpeg', ['-v', 'error', '-f', 'lavfi', '-i', `aevalsrc='${expression}':d=${seconds}:s=24000`, '-c:a', 'libmp3lame', '-q:a', '2', '-f', 'mp3', 'pipe:1']));
  }
  return made.get(key);
}
const voiced = (from, to) => `between(t\\,${from}\\,${to})*0.2*(sin(2*PI*150*t)+0.6*sin(2*PI*320*t)+0.3*sin(2*PI*1900*t))*(0.6+0.4*sin(2*PI*5*t))`;
/** Le texte demandé choisit le son rendu. */
function speech(text) {
  if (text.includes('muet')) return sound('0', 1);
  if (text.includes('court')) return sound(voiced(0.3, 0.5), 0.9); // moins de 0,4 s une fois coupé
  if (text.includes('bref')) return sound(voiced(0.3, 0.95), 1.3); // moins d'une seconde
  if (text.includes('pointu')) return sound('0.02*sin(2*PI*300*t)+0.9*lt(mod(t\\,0.25)\\,0.0004)', 2); // crêtes très au-dessus du niveau
  return sound(voiced(0.4, 1.9), 2.4);
}

// ---- Bac d'essai ----

const ok = (res, body) => res.end(speech(body.input));
const status = (code, headers = {}) => (res) => { res.writeHead(code, headers); res.end(JSON.stringify({ error: { message: `refus ${code}` } })); };

const line = (id, more = {}) => ({
  id, speaker: 'turret_light', people: 'human', gender: 'she', language: 'en', occasion: 'select', take: 1,
  text: `Line ${id}.`, voice: 'cedar', instructions: 'Calm and short.', ...more,
});
const cost = (row) => voiceCost(row.text, row.instructions);
/** Dépense « openai » vue par le faux OpenCode. */
const openai = (b, usd) => writeFileSync(b.stats, JSON.stringify({ range: { from: 0 }, models: [{ model: { id: 'm', providerID: 'openai' }, tokens: { input: 1 }, cost: usd }] }));
/** Laisse dans la bourse exactement `micro` millionièmes, hors registre. */
const purseLeaves = (b, micro) => openai(b, period(Date.now()).limit - micro / 1e6);
const EFFECTS = {
  human: { chain: ['highpass=f=135', 'lowpass=f=6500', 'equalizer=f=2160:t=q:w=1:g=1.6'] },
  forged: { chain: ['highpass=f=90', 'chorus=in_gain=0.6:out_gain=0.9:delays=30:decays=0.4:speeds=0.5:depths=1.5', 'rubberband=pitch=0.92'] },
  vess: { chain: ['lowpass=f=9000', 'aecho=in_gain=0.8:out_gain=0.85:delays=55|90:decays=0.25|0.15'] },
};

async function bench(rows = [line('a'), line('b'), line('c')], answer = ok) {
  const root = mkdtempSync(join(tmpdir(), 'voice-batch-test-'));
  cleanups.push(() => rmSync(root, { recursive: true, force: true }));
  for (const name of ['scripts', '.tmp', 'home', 'out']) mkdirSync(join(root, name));
  for (const name of ['media-gen.mjs', 'voice-batch.mjs', 'openai-purse.mjs', 'codex-credit.mjs']) copyFileSync(join(SCRIPTS, name), join(root, 'scripts', name));
  const requests = [];
  const server = createServer((req, res) => {
    const chunks = [];
    req.on('data', (c) => chunks.push(c));
    req.on('end', () => {
      const body = JSON.parse(Buffer.concat(chunks));
      requests.push(body);
      box.answer(res, body);
    });
  });
  await new Promise((done) => server.listen(0, '127.0.0.1', done));
  cleanups.push(() => { server.closeAllConnections(); server.close(); });
  const home = join(root, 'home');
  writeFileSync(join(home, 'openai.key'), KEY, { mode: 0o600 });
  // Faux OpenCode : aucun essai ne lit les comptes de la personne.
  const stats = join(root, 'stats.json');
  writeFileSync(stats, '{"range":{"from":0},"models":[]}');
  mkdirSync(join(root, 'bin'));
  writeFileSync(join(root, 'bin/opencode'), `#!/bin/sh\ncat '${stats}'\n`, { mode: 0o755 });
  // HOME aussi : rien ne peut atteindre la vraie clé. TMPDIR : un processus tué ne laisse rien ailleurs.
  const env = { PATH: `${join(root, 'bin')}:${process.env.PATH}`, HOME: home, TMPDIR: root, ATG_MEDIA_HOME: home, ATG_MEDIA_BASE: `http://127.0.0.1:${server.address().port}` };
  const script = join(root, 'scripts/voice-batch.mjs');
  const masters = join(root, '.tmp/voices/masters'), ledger = join(home, 'ledger.jsonl');
  const jsonl = (file) => (existsSync(file) ? readFileSync(file, 'utf8').split('\n').slice(0, -1).map((l) => JSON.parse(l)) : []);
  const box = {
    stats, root, home, env, script, masters, ledger, requests, answer,
    table: join(root, 'table.jsonl'), effects: join(root, 'effects.json'), out: join(root, 'out'),
    journal: join(masters, 'journal.jsonl'),
    write: (list) => writeFileSync(box.table, list.map((r) => `${typeof r === 'string' ? r : JSON.stringify(r)}\n`).join('')),
    setEffects: (value) => writeFileSync(box.effects, typeof value === 'string' ? value : JSON.stringify(value)),
    cli: (args) => new Promise((done) => {
      execFile(process.execPath, [script, ...args], { env, timeout: 120_000 }, (e, stdout, stderr) => done({ code: e ? e.code : 0, stdout, stderr, all: stdout + stderr }));
    }),
    check: (...more) => box.cli(['check', '--table', box.table, ...more]),
    plan: (...more) => box.cli(['plan', '--table', box.table, ...more]),
    make: (...more) => box.cli(['make', '--table', box.table, '--max-usd', '5', '--mission', 'essai', ...more]),
    finish: (...more) => box.cli(['finish', '--table', box.table, '--effects', box.effects, '--out', box.out, ...more]),
    entries: () => jsonl(ledger),
    reserved: () => jsonl(ledger).filter((l) => l.type === 'reserve').map((l) => l.microUsd),
    /** Dépense comptée ou gardée, d'après le registre. */
    spent: () => {
      const all = jsonl(ledger), settled = new Map(all.filter((l) => l.type === 'settle').map((l) => [l.id, l.microUsd]));
      return all.filter((l) => l.type === 'reserve').reduce((total, l) => total + (settled.get(l.id) ?? l.microUsd), 0);
    },
    spend: (microUsd) => appendFileSync(ledger, `${JSON.stringify({ type: 'reserve', id: `autre-${Math.random()}`, at: new Date().toISOString(), kind: 'image', mission: 'm', out: 'x', microUsd })}\n`),
    master: (row) => join(masters, `${row.id}.${fingerprint({ ...row, text: row.text.trim(), instructions: row.instructions.trim() })}.mp3`),
    originals: () => (existsSync(masters) ? readdirSync(masters).filter((n) => n.endsWith('.mp3')).sort() : []),
  };
  box.write(rows);
  box.setEffects(EFFECTS);
  return box;
}

const digest = (path) => createHash('sha256').update(readFileSync(path)).digest('hex');
const pcm = (path) => execFileSync('ffmpeg', ['-v', 'error', '-i', path, '-ac', '1', '-ar', '48000', '-f', 'f32le', 'pipe:1'], { maxBuffer: 1 << 28 });
const seconds = (path) => pcm(path).length / 4 / 48_000;
/** Mesure indépendante du script, directement sur le fichier livré. `loops` : répétitions d'une réplique trop courte. */
function level(path, loops = 0) {
  const report = String(spawnSync('ffmpeg', ['-nostdin', '-stream_loop', `${loops}`, '-i', path, '-af', 'ebur128=peak=true:framelog=verbose', '-f', 'null', '-']).stderr);
  const summary = report.slice(report.lastIndexOf('Summary:'));
  return { lufs: Number(/\bI:\s+(\S+) LUFS/.exec(summary)[1]), peak: Number(/\bPeak:\s+(\S+) dBFS/.exec(summary)[1]) };
}
const inContract = ({ lufs, peak }, name) => {
  assert(lufs >= -19.6 && lufs <= -18.5, `${name} : ${lufs} LUFS`);
  assert(peak < -4.8, `${name} : crête ${peak} dBTP`);
};

// ---- Table et choix ----

test('table : chaque champ contrôlé, doublon d’id, numéro de ligne, aucune requête ni écriture', async () => {
  const b = await bench();
  const fine = await b.check('--effects', b.effects);
  assert.equal(fine.code, 0, fine.all);
  assert.match(fine.stdout, /Table correcte : 3 répliques\. Effets corrects\./);
  const refused = async (rows, message) => {
    b.write(rows);
    const r = await b.check();
    assert.equal(r.code, 1, JSON.stringify(rows));
    assert.match(r.stderr, message, JSON.stringify(rows));
  };
  for (const field of Object.keys(line('x'))) {
    const partial = line('x');
    delete partial[field];
    await refused([line('a'), partial], new RegExp(`Table, ligne 2 : champ « ${field} » manquant`));
  }
  const bad = {
    id: ['A', 'a_b', 'a b', '../a', 'a.b', '', 7], speaker: ['', 'Elias', 'a/b'], people: ['humain', ''], gender: ['he/she', 'f'], language: ['de', 'EN'],
    occasion: ['', 'Select'], take: [0, 1.5, '1', -1], text: ['', '   ', 5, 'a'.repeat(4097)], voice: ['Cedar', '', '--out'], instructions: [null, 'a'.repeat(4097)],
  };
  for (const [field, values] of Object.entries(bad)) {
    for (const value of values) await refused([line('a'), line('x', { [field]: value })], new RegExp(`Table, ligne 2 : champ « ${field} » refusé`));
  }
  await refused([line('a'), { ...line('x'), volume: 3 }], /ligne 2 : champ inconnu « volume »/);
  await refused([line('a'), '{"__proto__":1}'], /ligne 2 : champ inconnu « __proto__ »/);
  await refused([line('a'), line('b'), line('a', { text: 'Autre.' })], /ligne 3 : id « a » déjà pris ligne 1/);
  await refused([line('a'), '{"id":'], /ligne 2 : pas du JSON/);
  await refused(['[1]'], /ligne 1 : un objet JSON/);
  await refused(['null'], /ligne 1 : un objet JSON/);
  await refused([], /Table vide/);
  b.write([line('a', { instructions: '' }), '', line('b')]);
  assert.match((await b.check()).stdout, /2 répliques/);
  assert.match((await b.cli(['check', '--table', join(b.root, 'rien')])).stderr, /Fichier illisible/);
  assert.equal(b.requests.length, 0);
  assert.deepEqual(readdirSync(b.home), ['openai.key']);
  assert(!existsSync(b.masters));
});

test('choix : valeurs additionnées, options croisées, rien trouvé est une erreur', async () => {
  const rows = [line('a'), line('b', { people: 'vess', gender: 'he' }), line('c', { people: 'forged', language: 'fr', take: 2 }),
    line('d', { speaker: 'elias', occasion: 'accept', gender: 'androgynous' })];
  const b = await bench(rows);
  const count = async (...args) => {
    const r = await b.plan(...args);
    assert.equal(r.code, 0, r.all);
    return Number(/Choix : (\d+)/.exec(r.stdout)[1]);
  };
  assert.equal(await count(), 4);
  assert.equal(await count('--people', 'vess', '--people', 'forged'), 2);
  assert.equal(await count('--people', 'vess', '--people', 'human', '--gender', 'he'), 1);
  assert.equal(await count('--id', 'a', '--id', 'd'), 2);
  assert.equal(await count('--speaker', 'elias'), 1);
  assert.equal(await count('--language', 'fr', '--take', '2'), 1);
  assert.equal(await count('--occasion', 'accept'), 1);
  assert.match((await b.plan('--people', 'vess', '--language', 'fr')).stderr, /Aucune réplique ne correspond/);
  assert.match((await b.plan('--id', 'z')).stderr, /Aucune réplique/);
  assert.match((await b.plan('--voix', 'cedar')).stderr, /Option inconnue/);
  assert.match((await b.plan('--max-usd', '1')).stderr, /Option inconnue/);
  assert.match((await b.plan('--table', b.table)).stderr, /une seule fois/);
  assert.match((await b.cli(['plan'])).stderr, /--table manque/);
  assert.match((await b.cli(['vendre'])).stderr, /Commande inconnue/);
  assert.equal(b.requests.length, 0);
});

test('plan : compte, coût et crédit, sans aucune requête ni clé', async () => {
  const rows = [line('a'), line('b', { text: 'Ready and listening.' })];
  const b = await bench(rows);
  rmSync(join(b.home, 'openai.key'));
  b.spend(5_000_000);
  const r = await b.plan();
  assert.equal(r.code, 0, r.all);
  assert.match(r.stdout, /À faire : 2 \(dont 0 modifiées\) · déjà faites : 0 · incertaines : 0/);
  assert.match(r.stdout, new RegExp(`Caractères : ${rows[0].text.length + rows[1].text.length} · coût le plus haut : ${((cost(rows[0]) + cost(rows[1])) / 1e6).toFixed(4)} \\$`));
  assert.match(r.stdout, new RegExp(`Crédit restant : ${(period(Date.now()).limit - 5).toFixed(4)} \\$ dans la bourse OpenAI jusqu'au`));
  assert.equal(b.requests.length, 0);
  assert(!existsSync(b.masters));
});

test('coût : une réplique très courte avec une longue consigne est comptée en entier', async () => {
  const instructions = 'Speak slowly, with a warm and rich tone. '.repeat(90).trim();
  const b = await bench([line('long', { text: 'Yes.', instructions }), line('min', { text: 'No.', instructions: '' })]);
  const long = 4 * 100 + Buffer.byteLength(instructions);
  assert(long > 4000, 'au caractère seul, la première coûterait 0,0004 $');
  assert.match((await b.plan()).stdout, new RegExp(`coût le plus haut : ${((long + 1000) / 1e6).toFixed(4)} \\$`));
  const r = await b.make();
  assert.equal(r.code, 0, r.all);
  assert.deepEqual(b.reserved(), [long, 1000]);
  assert.equal(b.spent(), long + 1000);
  assert(!('instructions' in b.requests[1]), 'consigne vide : rien envoyé');
});

// ---- Fabrication ----

test('make : un appel par réplique, originaux nommés, puis plus rien à payer', async () => {
  const rows = [line('a'), line('b', { voice: 'marin' })];
  const b = await bench(rows);
  const first = await b.make();
  assert.equal(first.code, 0, first.all);
  assert.deepEqual(b.requests[1], { model: 'gpt-4o-mini-tts', input: 'Line b.', voice: 'marin', instructions: 'Calm and short.', response_format: 'mp3' });
  assert.equal(b.requests.length, 2);
  assert.deepEqual(b.originals(), rows.map((r) => b.master(r).slice(b.masters.length + 1)).sort());
  assert.deepEqual(readFileSync(b.master(rows[0])), speech('Line a.'));
  assert(!readdirSync(b.masters).some((n) => n.endsWith('.part')));
  assert.deepEqual(readFileSync(b.journal, 'utf8').trim().split('\n').map((l) => JSON.parse(l).event), ['sent', 'done', 'sent', 'done']);
  assert.equal(b.spent(), cost(rows[0]) + cost(rows[1]));
  assert(b.entries().every((e) => e.type === 'settle' || e.mission === 'essai'));
  const again = await b.make();
  assert.equal(again.code, 0, again.all);
  // Un champ qui n'entre pas dans le son ne coûte rien.
  b.write([line('a', { take: 9, speaker: 'autre', people: 'vess', occasion: 'accept', gender: 'he', language: 'fr' }), rows[1]]);
  assert.equal((await b.make()).code, 0);
  assert.equal(b.requests.length, 2);
  assert(!(first.all + again.all).includes(KEY));
});

test('ligne modifiée refaite seule ; retour à l’ancien texte sans paiement', async () => {
  const rows = [line('a'), line('b')];
  const b = await bench(rows);
  assert.equal((await b.make()).code, 0);
  const old = b.master(rows[1]), before = [digest(old), statSync(old).mtimeMs];
  for (const [field, value] of [['text', 'Another line.'], ['voice', 'ash'], ['instructions', 'Louder.']]) {
    const changed = line('b', { [field]: value }), sent = b.requests.length;
    b.write([rows[0], changed]);
    const plan = await b.plan();
    assert.match(plan.stdout, /À faire : 1 \(dont 1 modifiées\) · déjà faites : 1/, field);
    assert.match(plan.stdout, /modifiée +b/);
    assert.equal((await b.make()).code, 0);
    assert.equal(b.requests.length, sent + 1, field);
    assert(existsSync(b.master(changed)) && existsSync(old));
  }
  b.write(rows);
  const spent = b.spent(), sent = b.requests.length;
  assert.equal((await b.make()).code, 0);
  assert.deepEqual([b.requests.length, b.spent()], [sent, spent]);
  assert.deepEqual([digest(old), statSync(old).mtimeMs], before);
  assert.equal(b.originals().length, 5);
});

test('refus avant départ : --max-usd ou bourse trop basse, aucune requête', async () => {
  const rows = [line('a'), line('b')];
  const b = await bench(rows), total = cost(rows[0]) + cost(rows[1]);
  const make = (max) => b.cli(['make', '--table', b.table, '--max-usd', max, '--mission', 'm']);
  const low = await make(((total - 1) / 1e6).toFixed(6));
  assert.equal(low.code, 1);
  assert.match(low.stderr, /au-dessus de --max-usd.*Aucune requête/);
  for (const max of ['-1', 'beaucoup', '1e3', '1,5']) assert.match((await make(max)).stderr, /--max-usd attend un montant/, max);
  assert.match((await b.cli(['make', '--table', b.table, '--mission', 'm'])).stderr, /--max-usd manque/);
  assert.match((await b.cli(['make', '--table', b.table, '--max-usd', '1'])).stderr, /--mission manque/);
  purseLeaves(b, total - 1);
  assert.match((await b.make()).stderr, /au-dessus du crédit restant .* dans la bourse OpenAI.*Aucune requête/);
  assert.equal(b.requests.length, 0);
  assert.equal(b.entries().length, 0);
  // Exactement assez : la série passe.
  purseLeaves(b, total);
  assert.equal((await make((total / 1e6).toFixed(6))).code, 0);
  assert.equal(b.requests.length, 2);
});

test('la série passe le repère des sept jours : elle part, et le repère n’est dit qu’une fois', async () => {
  const rows = [line('a'), line('b'), line('c')];
  const b = await bench(rows);
  b.spend(ADVICE);
  const r = await b.make();
  assert.equal(r.code, 0, r.all);
  assert.equal(b.requests.length, 3);
  assert.equal(r.all.split('Repère de ').length - 1, 1, r.all);
  assert.match(r.stderr, /Repère de 20\.0000 \$ sur sept jours dépassé : .* avec cet appel\. L'appel part\./);
  assert.match(r.stdout, /Faites : 3 · .* non tentées : 0/);
});

test('arrêt en cours de série dès que la bourse ne laisse plus passer', async () => {
  const rows = [line('a'), line('b'), line('c')];
  const b = await bench(rows);
  // Une autre dépense arrive pendant le premier appel : il manque un millionième pour le deuxième.
  b.answer = (res, body) => { purseLeaves(b, cost(rows[0]) + cost(rows[1]) - 1); b.answer = ok; ok(res, body); };
  const r = await b.make();
  assert.equal(r.code, 1);
  assert.match(r.stderr, /Arrêt de la série\. b : Bourse OpenAI de .* Aucune requête envoyée/);
  assert.match(r.stdout, /Faites : 1 · .* non tentées : 2/);
  assert.equal(b.requests.length, 1);
  assert.deepEqual(b.originals().length, 1);
  assert.match((await b.plan()).stdout, /incertaines : 0/);
});

test('pas de clé : arrêt au premier appel, rien de compté, rien d’incertain', async () => {
  const b = await bench();
  rmSync(join(b.home, 'openai.key'));
  const r = await b.make();
  assert.match(r.stderr, /Arrêt de la série\. a : Clé illisible/);
  assert.equal(b.requests.length, 0);
  assert.match((await b.plan()).stdout, /incertaines : 0/);
});

/** Lance `make` et attend que la requête numéro `count` soit arrivée. */
async function started(b, count) {
  const child = spawn(process.execPath, [b.script, 'make', '--table', b.table, '--max-usd', '5', '--mission', 'essai'], { env: b.env, stdio: 'ignore' });
  cleanups.push(() => child.kill('SIGKILL'));
  const exit = new Promise((done) => child.once('exit', done));
  for (let waited = 0; b.requests.length < count; waited += 20) {
    assert(waited < 30_000, 'requête jamais arrivée');
    await new Promise((done) => setTimeout(done, 20));
  }
  return { child, exit };
}

test('processus tué pendant un appel : reprise sans double paiement, puis reprise demandée', async () => {
  const rows = [line('a'), line('b'), line('c')];
  const b = await bench(rows);
  b.answer = (res, body) => { if (body.input !== 'Line b.') ok(res, body); }; // b : jamais de réponse
  const { child, exit } = await started(b, 2);
  child.kill('SIGKILL');
  await exit;
  b.answer = ok;
  const resumed = await b.make();
  assert.equal(resumed.code, 1, resumed.all);
  assert.match(resumed.stdout, /Incertaine, laissée de côté : b/);
  assert.deepEqual(b.requests.map((r) => r.input), ['Line a.', 'Line b.', 'Line c.'], 'ni a ni b repayées');
  assert.equal(b.spent(), cost(rows[0]) + cost(rows[1]) + cost(rows[2]), 'la réservation de b reste');
  const plan = await b.plan();
  assert.match(plan.stdout, /déjà faites : 2 · incertaines : 1/);
  assert.match(plan.stdout, /incertaine b\nAvec --retry-uncertain/);
  // Une reprise refusée ou jamais partie laisse la ligne incertaine.
  b.answer = status(400);
  assert.equal((await b.make('--retry-uncertain')).code, 1);
  rmSync(join(b.home, 'openai.key'));
  assert.equal((await b.make('--retry-uncertain')).code, 1);
  writeFileSync(join(b.home, 'openai.key'), KEY, { mode: 0o600 });
  assert.match((await b.plan()).stdout, /incertaines : 1/);
  b.answer = ok;
  b.requests.splice(3);
  const retried = await b.make('--retry-uncertain');
  assert.equal(retried.code, 0, retried.all);
  assert.deepEqual(b.requests.map((r) => r.input).slice(3), ['Line b.']);
  assert(existsSync(b.master(rows[1])));
  assert.match((await b.plan()).stdout, /déjà faites : 3 · incertaines : 0/);
});

test('deux make ensemble : le second est refusé sans requête', async () => {
  const b = await bench();
  let release;
  b.answer = (res, body) => { release = () => { b.answer = ok; ok(res, body); }; };
  const { exit } = await started(b, 1);
  const second = await b.make();
  assert.equal(second.code, 1);
  assert.match(second.stderr, /Un autre « make » est en cours/);
  assert.equal(b.requests.length, 1);
  release();
  assert.equal(await exit, 0);
  assert.equal(b.requests.length, 3);
});

test('journal : fin coupée ignorée, ligne abîmée bloquante, original retiré jamais repayé seul', async () => {
  const rows = [line('a'), line('b')];
  const b = await bench(rows);
  assert.equal((await b.make('--id', 'a')).code, 0);
  appendFileSync(b.journal, '{"id":"b","pri'); // mort pendant l'écriture d'avant l'appel
  assert.equal((await b.make()).code, 0);
  assert.equal(b.requests.length, 2);
  rmSync(b.master(rows[0]));
  assert.match((await b.plan()).stdout, /incertaines : 1/);
  assert.equal((await b.make()).code, 1);
  assert.equal(b.requests.length, 2);
  // Un original abîmé à la main reste en place : ni remplacé ni repayé.
  writeFileSync(b.master(rows[1]), '');
  assert.match((await b.plan('--id', 'b')).stdout, /déjà faites : 1/);
  assert.equal((await b.make('--id', 'b')).code, 0);
  assert.match((await b.finish('--id', 'b')).stderr, /b : ffmpeg a échoué/);
  assert.equal(b.requests.length, 2);
  appendFileSync(b.journal, 'xx\n');
  assert.match((await b.make()).stderr, /Journal abîmé, ligne 5/);
  assert.equal(b.requests.length, 2);
});

test('son laissé par un processus tué : nommé avant de repayer, jamais touché', async () => {
  const rows = [line('a'), line('b')];
  const b = await bench(rows);
  assert.equal((await b.make('--id', 'a')).code, 0);
  const print = fingerprint(rows[1]), part = join(b.masters, `b.${print}.0123abcd.part`);
  appendFileSync(b.journal, `${JSON.stringify({ id: 'b', print, event: 'sent' })}\n`);
  writeFileSync(part, 'son');
  writeFileSync(join(b.masters, `b.${'0'.repeat(16)}.0123abcd.part`), 'autre texte');
  const named = `son peut-être déjà payé : ${part}, à écouter avant de repayer`;
  const files = readdirSync(b.masters).sort();
  for (const r of [await b.plan(), await b.make()]) {
    assert(r.stdout.includes(named), r.all);
    assert.equal(r.stdout.split('son peut-être').length, 2, 'ce fichier seulement');
  }
  assert.equal(b.requests.length, 1);
  assert.deepEqual(readdirSync(b.masters).sort(), files);
  const retried = await b.make('--retry-uncertain');
  assert.equal(retried.code, 0, retried.all);
  assert(retried.stdout.includes(named) && retried.stdout.indexOf(named) < retried.stdout.indexOf('Faite : b'), retried.all);
  assert.equal(readFileSync(part, 'utf8'), 'son');
});

test('trop de requêtes : attente puis succès', async () => {
  const b = await bench([line('a')]);
  let refusals = 2;
  b.answer = (res, body) => (refusals-- > 0 ? status(429, { 'retry-after': '1' })(res) : ok(res, body));
  const from = Date.now(), r = await b.make();
  assert.equal(r.code, 0, r.all);
  assert(Date.now() - from >= 2000);
  assert.match(r.stdout, /Trop de requêtes : attente de 1 s/);
  assert.equal(b.requests.length, 3);
  assert.equal(b.spent(), cost(line('a')), 'les refus ne comptent pas');
});

test('trop de requêtes : cinq nouveaux essais au plus, et pas d’attente sans fin', async () => {
  const b = await bench(undefined, status(429, { 'retry-after': '0' }));
  const r = await b.make();
  assert.equal(r.code, 1);
  assert.match(r.stderr, /Arrêt de la série\. a : Trop de requêtes/);
  assert.equal(b.requests.length, 6);
  assert.equal(b.spent(), 0);
  b.answer = status(429, { 'retry-after': '86400' });
  assert.match((await b.make()).stderr, /86400 s demandées/);
  assert.equal(b.requests.length, 7);
  assert.match((await b.plan()).stdout, /À faire : 3 .*incertaines : 0/);
});

test('réplique refusée : gratuite, nommée à la fin ; clé refusée : arrêt', async () => {
  const b = await bench();
  b.answer = (res, body) => (body.input === 'Line b.' ? status(400)(res) : ok(res, body));
  const r = await b.make();
  assert.equal(r.code, 1);
  assert.match(r.stdout, /Faites : 2 .*non tentées : 0\nRefusées par le service, rien de compté : b/);
  assert.equal(b.spent(), cost(line('a')) + cost(line('c')));
  b.answer = status(401);
  const sent = b.requests.length;
  assert.match((await b.make()).stderr, /Arrêt de la série\. b : Refusé par le service \(401\)/);
  assert.equal(b.requests.length, sent + 1);
});

test('panne ou réponse abîmée : ligne incertaine, arrêt après trois de suite', async () => {
  const rows = ['a', 'b', 'c', 'd', 'e'].map((id) => line(id));
  const b = await bench(rows, status(500));
  const r = await b.make();
  assert.equal(r.code, 1);
  assert.match(r.stderr, /semble en panne/);
  assert.match(r.stdout, /non tentées : 2\nIncertaines, peut-être facturées : a, b, c/);
  assert.equal(b.requests.length, 3);
  b.answer = (res) => res.end('pas un son');
  const damaged = await b.make('--id', 'd');
  assert.match(damaged.stderr, /d : Réponse abîmée/);
  assert.match((await b.plan()).stdout, /incertaines : 4/);
  b.answer = ok;
  assert.equal((await b.make()).code, 1);
  assert.deepEqual(b.requests.map((q) => q.input), ['Line a.', 'Line b.', 'Line c.', 'Line d.', 'Line e.']);
});

// ---- Finition ----

test('finish : formats, niveau et crête des deux fichiers, sans réseau, originaux intacts, rejouable', async () => {
  const rows = [
    line('long', { text: 'A long line.' }),
    line('court', { text: 'court', people: 'vess' }),
    line('bref', { text: 'bref' }),
    line('pointu', { text: 'pointu', people: 'forged' }),
  ];
  const b = await bench(rows);
  assert.equal((await b.make()).code, 0);
  const sources = b.originals().map((n) => join(b.masters, n));
  const snapshot = () => sources.map((p) => [digest(p), statSync(p).mtimeMs]).concat([[digest(b.journal), 0], [digest(b.ledger), 0]]);
  const before = snapshot(), sent = b.requests.length;
  rmSync(join(b.home, 'openai.key')); // ni clé ni appel pour finir

  const r = await b.finish();
  assert.equal(r.code, 0, r.all);
  assert.match(r.stdout, /Finies : 4 sur 4/);
  const names = rows.flatMap((row) => [`${row.id}.mp3`, `${row.id}.ogg`]).sort();
  assert.deepEqual(readdirSync(b.out).sort(), names, 'aucun dossier de travail laissé');
  for (const name of names) {
    const file = join(b.out, name), id = name.slice(0, -4);
    const info = JSON.parse(execFileSync('ffprobe', ['-v', 'error', '-show_format', '-show_streams', '-of', 'json', file]));
    assert.deepEqual([info.streams.length, info.streams[0].channels, info.streams[0].sample_rate, info.streams[0].codec_name], [1, 1, '48000', name.endsWith('ogg') ? 'vorbis' : 'mp3']);
    assert.deepEqual([info.format.tags, info.streams[0].tags], [undefined, undefined], `${name} : métadonnées`);
    const length = seconds(file);
    inContract(level(file, length < 0.4 ? Math.ceil(3 / length) - 1 : 0), name);
    const data = new Float32Array(new Uint8Array(pcm(file)).buffer);
    assert(data.every((v) => Math.abs(v) < 1), `${id} : saturation`);
  }
  // Les cas voulus sont bien là, et le silence est coupé des deux bouts.
  assert(seconds(join(b.out, 'court.ogg')) < 0.4, `${seconds(join(b.out, 'court.ogg'))}`);
  assert(seconds(join(b.out, 'bref.mp3')) > 0.6 && seconds(join(b.out, 'bref.mp3')) < 1);
  assert(seconds(join(b.out, 'long.ogg')) > 1.45 && seconds(join(b.out, 'long.ogg')) < 1.65, `${seconds(join(b.out, 'long.ogg'))}`);
  for (const row of rows) assert(Math.abs(seconds(join(b.out, `${row.id}.ogg`)) - seconds(join(b.out, `${row.id}.mp3`))) <= 0.075, row.id);

  const sounds = () => names.map((n) => createHash('sha256').update(pcm(join(b.out, n))).digest('hex'));
  const heard = sounds();
  assert.equal((await b.finish()).code, 0);
  assert.deepEqual(sounds(), heard, 'mêmes originaux et réglages : même son');
  assert.deepEqual(snapshot(), before);
  assert.deepEqual(b.originals().map((n) => join(b.masters, n)), sources);
  assert.equal(b.requests.length, sent);
});

test('finish : une ligne hors contrat n’entre pas, une sortie précédente reste, les autres sortent', async () => {
  const rows = [line('a'), line('b')];
  const b = await bench(rows);
  assert.equal((await b.make()).code, 0);
  assert.equal((await b.finish()).code, 0);
  const kept = [digest(join(b.out, 'b.ogg')), digest(join(b.out, 'b.mp3'))];

  b.write([rows[0], line('b', { text: 'muet' }), line('c')]);
  assert.equal((await b.make('--id', 'b')).code, 0);
  const r = await b.finish();
  assert.equal(r.code, 1);
  assert.match(r.stderr, /b : original muet\. Rien d'écrit/);
  assert.match(r.stderr, /c : aucun original pour ce texte/);
  assert.match(r.stdout, /Finies : 1 sur 3/);
  assert.deepEqual([digest(join(b.out, 'b.ogg')), digest(join(b.out, 'b.mp3'))], kept);
  assert.deepEqual(readdirSync(b.out).sort(), ['a.mp3', 'a.ogg', 'b.mp3', 'b.ogg']);

  const inside = await b.cli(['finish', '--table', b.table, '--effects', b.effects, '--out', b.masters]);
  assert.match(inside.stderr, /dossier des originaux/);
});

// ---- Effets ----

test('effets : filtre interdit, option ou valeur refusée, peuple sans chaîne : rien n’est écrit', async () => {
  const b = await bench([line('a'), line('v', { people: 'vess' })]);
  assert.equal((await b.make()).code, 0);
  const refused = async (effects, message) => {
    b.setEffects(effects);
    for (const r of [await b.check('--effects', b.effects), await b.finish()]) {
      assert.equal(r.code, 1, JSON.stringify(effects));
      assert.match(r.stderr, message, JSON.stringify(effects));
    }
  };
  const human = (...chain) => ({ human: { chain }, vess: { chain: ['anull'] } });
  for (const filter of ['amovie=/etc/hostname', 'movie=x', 'arnndn=m=x', 'sofalizer=sofa=x', 'afir', 'ladspa=file=x', 'lv2=p=x', 'asendcmd=f=x', 'ametadata=file=/tmp/x',
    'firequalizer=dumpfile=/tmp/x', 'azmq', 'highpass@x=f=100', '[a]highpass=f=100', 'highpass,amovie=x', 'constructor', '']) {
    await refused(human(filter), /filtre interdit|option refusée/);
  }
  for (const filter of ['highpass=/f=/etc/hostname', 'volume=/volume=/etc/hostname', 'highpass=100', 'highpass=f=100:file=x', 'highpass=', 'highpass=f=1=2', 'anull=x=1', 'volume=eval=frame']) {
    await refused(human(filter), /option refusée/);
  }
  for (const value of ['/etc/hostname', '100,amovie=x', '100;amovie=x', '100[a]', "'x'", 'a\\b', 'volume(0)', '1 2', '']) {
    await refused(human(`highpass=f=${value}`), /valeur refusée|option refusée/);
  }
  await refused(human(12), /comme un texte/);
  await refused({ human: { chain: ['anull'] } }, /Aucune chaîne pour le peuple « vess » \(réplique v\)/);
  await refused({ human: { chain: [] }, vess: { chain: ['anull'] } }, /liste de filtres/);
  await refused({ human: { gender: { she: ['anull'] } }, vess: { chain: ['anull'] } }, /liste de filtres/);
  await refused({ ...human('anull'), robot: { chain: ['anull'] } }, /peuple inconnu/);
  await refused({ ...human('anull'), human: { chain: ['anull'], gender: { elle: ['anull'] } } }, /genre inconnu/);
  await refused({ ...human('anull'), human: { chain: ['anull'], speaker: { x: ['amovie=x'] } } }, /filtre interdit/);
  await refused({ ...human('anull'), human: { chain: ['anull'], volume: 2 } }, /clé inconnue/);
  await refused('{', /pas du JSON/);
  await refused('[]', /un objet JSON/);
  assert.deepEqual(readdirSync(b.out), []);
});

test('effets : la chaîne du rôle l’emporte sur celle du genre, puis celle du peuple', async () => {
  const effects = { human: { chain: ['anull'], gender: { she: ['lowpass=f=300'] }, speaker: { elias: ['highpass=f=900'] } } };
  assert.deepEqual(chainFor(effects, line('a', { speaker: 'elias' })), ['highpass=f=900']);
  assert.deepEqual(chainFor(effects, line('a')), ['lowpass=f=300']);
  assert.deepEqual(chainFor(effects, line('a', { gender: 'he' })), ['anull']);
  assert.deepEqual(chainFor(effects, line('a', { speaker: 'constructor', gender: 'he' })), ['anull']);
  // Et le son livré change bien avec la chaîne remplacée.
  const b = await bench([line('a'), line('b', { gender: 'he' })]);
  b.setEffects(effects);
  assert.equal((await b.make()).code, 0);
  assert.equal((await b.finish()).code, 0);
  assert.notDeepEqual(pcm(join(b.out, 'a.ogg')), pcm(join(b.out, 'b.ogg')));
});

// Les deux réglages réels de la voix des Forgés : chaîne du peuple de effects-B-flat.json et de effects-C-flat.json.
const robot = (dry, wet, regen, ...grain) => [
  'acompressor=threshold=-24dB:ratio=4:attack=4:release=70',
  `afftfilt=real=${dry}*re+${wet}*cos(PI*b)*sqrt(re*re+im*im):imag=${dry}*im:win_size=1024:overlap=0.742188`,
  `flanger=delay=5.50:depth=0:regen=${regen}:width=60:speed=0.1`,
  ...grain,
  'aecho=in_gain=0.8:out_gain=0.8:delays=6|11:decays=0.34|0.2',
  'highpass=f=135', 'lowpass=f=6500', 'equalizer=f=2700:t=q:w=1.1:g=4',
];
const ROBOTS = {
  B: robot('0.25', '0.75', 45),
  C: robot('0.15', '0.85', 50, 'tremolo=f=58:d=0.5', 'acrusher=bits=7:mode=log:mix=0.35:aa=1'),
};

test('afftfilt : les deux réglages réels passent et une réplique courte sort au bon niveau', async () => {
  const rows = [line('court', { text: 'court', people: 'forged' }), line('bref', { text: 'bref', people: 'forged' })];
  const b = await bench(rows);
  assert.equal((await b.make()).code, 0);
  for (const [setting, chain] of Object.entries(ROBOTS)) {
    b.setEffects({ forged: { chain } });
    const checked = await b.check('--effects', b.effects);
    assert.equal(checked.code, 0, `${setting} : ${checked.all}`);
    const r = await b.finish();
    assert.equal(r.code, 0, `${setting} : ${r.all}`);
    for (const name of rows.flatMap((row) => [`${row.id}.ogg`, `${row.id}.mp3`])) {
      const file = join(b.out, name), length = seconds(file);
      inContract(level(file, length < 0.4 ? Math.ceil(3 / length) - 1 : 0), `${setting} ${name}`);
    }
  }
});

test('afftfilt : grammaire fermée pour real et imag, règle ordinaire partout ailleurs', async () => {
  const b = await bench([line('a')]);
  const check = (filter) => {
    b.setEffects({ human: { chain: [filter] } });
    return b.check('--effects', b.effects);
  };
  const accepted = async (filter) => {
    const r = await check(filter);
    assert.equal(r.code, 0, `${filter} : ${r.all}`);
  };
  const refused = async (filter) => {
    const r = await check(filter);
    assert.equal(r.code, 1, filter);
    assert.match(r.stderr, /valeur refusée|option refusée/, filter);
  };
  const long = `${'1+'.repeat(99)}re`;
  assert.equal(long.length, 200);
  await accepted(`afftfilt=real=${long}`);
  const bad = ['print(1)', 'st(0,1)', 'ld(0)', 'random(0)', 'random', 're,im', 're;im', '[re]', "'re'", '"re"', 're\\im', 're/2', 're + im',
    'rebre', 'reim', 're2', '2re', '1e3', 'pi', 're|im', '-3dB', '', `1${long}`, 're+'.repeat(100_000)];
  for (const key of ['real', 'imag']) for (const value of bad) await refused(`afftfilt=${key}=${value}`);
  const expression = 'cos(PI*b)';
  for (const filter of [`afftfilt=win_size=${expression}`, `afftfilt=overlap=${expression}`, `volume=volume=${expression}`,
    `highpass=f=${expression}`, `aecho=delays=${expression}`, 'afftfilt=re', 'afftfilt=win_func=hann']) {
    await refused(filter);
  }
});

const SAMPLE = {
  f: '1000', t: 'q', w: '1', p: '2', g: '1.5', in_gain: '0.6', out_gain: '0.8', delays: '40', decays: '0.3', speeds: '0.5', depths: '2',
  delay: '3', depth: '2', regen: '0', width: '70', speed: '0.5', shape: 'sinusoidal', phase: '25', interp: 'linear', decay: '0.4', type: 't', d: '0.5',
  level_in: '1', threshold: '0.5', ratio: '2', attack: '5', release: '50', makeup: '1', knee: '2', mix: '0.5', volume: '-3dB', output: '1', param: '1',
  oversample: '2', level_out: '1', bits: '12', mode: 'log', aa: '0.5', samples: '1', dry: '1', wet: '0.5', boost: '2', feedback: '0.5', cutoff: '100',
  slope: '0.5', amount: '1', drive: '8', blend: '0', freq: '7500', ceil: '10000', i: '2', shift: '0.5', level: '1', order: '8', tempo: '1.05', pitch: '0.9',
  formant: 'preserved', pitchq: 'quality', transients: 'smooth', r: '44100',
  real: 're', imag: 'im', win_size: '1024', overlap: '0.75',
};

test('liste des filtres : chaque option existe, marche avec ffmpeg et ne nomme aucun fichier', () => {
  for (const [name, options] of Object.entries(FILTERS)) {
    const help = String(execFileSync('ffmpeg', ['-hide_banner', '-h', `filter=${name}`]));
    for (const option of options) {
      const described = new RegExp(`^ +${option} +<\\S+> +\\S+(.*)$`, 'm').exec(help);
      assert(described, `${name} : option ${option} inconnue de ffmpeg`);
      assert.doesNotMatch(described[1], /file|path|\burl\b/i, `${name} ${option}`);
    }
    const values = { ...SAMPLE, ...(name === 'asoftclip' && { type: 'tanh' }) };
    const filter = options.length ? `${name}=${options.map((o) => `${o}=${values[o]}`).join(':')}` : name;
    const run = spawnSync('ffmpeg', ['-v', 'error', '-f', 'lavfi', '-i', 'sine=d=0.5:r=48000', '-af', filter, '-f', 'null', '-']);
    assert.equal(run.status, 0, `${filter} : ${run.stderr}`);
  }
});

test('bourse OpenAI : reste annoncé, série refusée sans requête, puis arrêtée par media-gen', async () => {
  const rows = [line('a'), line('b')];
  const b = await bench(rows);
  const { limit } = period(Date.now());
  openai(b, limit - 0.001);
  assert.match((await b.plan()).stdout, /Crédit restant : 0\.0010 \$ dans la bourse OpenAI jusqu'au/);
  assert.match((await b.make()).stderr, /au-dessus du crédit restant 0\.0010 \$ dans la bourse OpenAI.*Aucune requête/s);
  writeFileSync(b.stats, 'panne');
  assert.match((await b.make()).stderr, /bourse OpenAI fermée, compte OpenCode illisible\. Aucune requête/);
  assert.equal(b.requests.length, 0);
  writeFileSync(b.stats, '{"range":{"from":0},"models":[]}');
  b.answer = (res, body) => { openai(b, limit); b.answer = ok; ok(res, body); };
  const r = await b.make();
  assert.equal(r.code, 1, r.all);
  assert.match(r.stderr, /Arrêt de la série\. b : Bourse OpenAI de/);
  assert.equal(b.requests.length, 1);
});
