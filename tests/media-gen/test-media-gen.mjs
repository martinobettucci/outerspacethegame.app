// @spec docs/BACKLOG.md#O6-98 | docs/BACKLOG.md#O6-84 | docs/BACKLOG.md#O6-75 | docs/BACKLOG.md#O6-77 | docs/BACKLOG.md#O6-78 | docs/DAT.md §14.105, §14.130
// @verifies docs/BACKLOG.md#O6-98 | docs/BACKLOG.md#O6-84 | docs/BACKLOG.md#O6-75 | docs/BACKLOG.md#O6-77 | docs/BACKLOG.md#O6-78 | docs/DAT.md §14.105, §14.130 | CLAUDE_PROJECT.md
// Lancer : node --test tests/media-gen/test-media-gen.mjs
// Aucun service extérieur : un serveur local de remplacement, et ATG_MEDIA_HOME dans un dossier temporaire.
import assert from 'node:assert/strict';
import { execFile, spawn } from 'node:child_process';
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, symlinkSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, test } from 'node:test';
import { ADVICE, creditLeft, imageCost, readLedger, redact, run, serviceBase, voiceCost } from '../../scripts/media-gen.mjs';
import { period } from '../../scripts/openai-purse.mjs';

const ROOT = join(import.meta.dirname, '../..');
const SCRIPT = join(ROOT, 'scripts/media-gen.mjs');
const KEY = 'sk-proj-essai_0123456789-abcdefXYZ';
const PNG = Buffer.concat([Buffer.from('89504e470d0a1a0a', 'hex'), Buffer.from('image d’essai')]);
const MP3 = Buffer.concat([Buffer.from('ID3'), Buffer.from('voix d’essai')]);
const USAGE = { input_tokens: 150, input_tokens_details: { text_tokens: 100, image_tokens: 50 }, output_tokens: 1000 };
const REAL = 100 * 5 + 50 * 8 + 1000 * 30;
const PROMPT = 'Une tour de métal';
const BOOKED = 1449 * 30 + Buffer.byteLength(PROMPT) * 5; // medium, 1024x1024
const HOUR = 3_600_000, DAY = 24 * HOUR, WEEK = 7 * DAY;
/** Date d'un appel fait il y a `ms` millisecondes. */
const ago = (ms) => new Date(Date.now() - ms).toISOString();
const booking = (id, at, microUsd) => ({ type: 'reserve', id, at, kind: 'image', mission: 'm', out: 'x', microUsd });
/** Dépense « openai » vue par le faux OpenCode. */
const openai = (b, cost) => writeFileSync(b.stats, JSON.stringify({ range: { from: 0 }, models: [{ model: { id: 'gpt-6.3-astra', providerID: 'openai' }, tokens: { input: 1 }, cost }] }));
const purseLimit = () => period(Date.now()).limit;
/** Combien de fois le repère dépassé est dit. */
const advised = (text) => text.split('Repère de ').length - 1;
const warning = (micro) => `Repère de 20.0000 $ sur sept jours dépassé : ${(micro / 1e6).toFixed(4)} $ avec cet appel. L'appel part.`;

mkdirSync(join(ROOT, '.tmp'), { recursive: true });
const cleanups = [];
after(() => cleanups.reverse().forEach((done) => done()));
function folder(parent) {
  const path = mkdtempSync(join(parent, 'media-gen-test-'));
  cleanups.push(() => rmSync(path, { recursive: true, force: true }));
  return path;
}

const image = (usage = USAGE, data = PNG.toString('base64')) => (res) => res.end(JSON.stringify({ data: [{ b64_json: data }], usage }));
const voice = (res) => res.end(MP3);
const error = (status, message) => (res) => { res.statusCode = status; res.end(JSON.stringify({ error: { message } })); };

/** Un bac d'essai : serveur de remplacement, clé, dossier de sortie sous `.tmp/`. */
async function bench(answer = image()) {
  const home = folder(tmpdir()), out = folder(join(ROOT, '.tmp')), requests = [];
  const server = createServer((req, res) => {
    const chunks = [];
    req.on('data', (c) => chunks.push(c));
    req.on('end', () => {
      requests.push({ url: req.url, headers: req.headers, body: Buffer.concat(chunks) });
      box.answer(res, req);
    });
  });
  await new Promise((done) => server.listen(0, '127.0.0.1', done));
  cleanups.push(() => { server.closeAllConnections(); server.close(); });
  // Faux OpenCode et faux compte : aucun essai ne lit ceux de la personne.
  const stats = join(home, 'stats.json');
  writeFileSync(stats, '{"range":{"from":0},"models":[]}');
  writeFileSync(join(home, 'opencode'), `#!/bin/sh\ncat '${stats}'\n`, { mode: 0o755 });
  const env = { PATH: `${home}:${process.env.PATH}`, HOME: home, ATG_MEDIA_HOME: home, ATG_MEDIA_BASE: `http://127.0.0.1:${server.address().port}` };
  writeFileSync(join(home, 'openai.key'), `${KEY}\n`, { mode: 0o600 });
  const file = (name, content) => { writeFileSync(join(out, name), content); return join(out, name); };
  const prompt = file('prompt.txt', `${PROMPT}\n`), text = file('texte.txt', 'Bonjour capitaine.\n');
  const box = {
    stats, home, out, env, requests, answer, file, prompt, text, port: server.address().port,
    ledger: join(home, 'ledger.jsonl'),
    /** Lance la vraie ligne de commande. */
    cli: (args, more = {}) => new Promise((done) => {
      execFile(process.execPath, [SCRIPT, ...args], { env: { ...env, ...more }, timeout: 30_000 }, (e, stdout, stderr) => done({ code: e ? e.code : 0, stdout, stderr, all: stdout + stderr }));
    }),
    image: (name = 'a.png', ...more) => box.cli(['image', '--prompt-file', prompt, '--out', join(out, name), '--mission', 'essai', ...more]),
    voice: (name = 'a.mp3', ...more) => box.cli(['voice', '--text-file', text, '--out', join(out, name), '--mission', 'essai', ...more]),
    lines: () => (existsSync(box.ledger) ? readFileSync(box.ledger, 'utf8').trim().split('\n').map((l) => JSON.parse(l)) : []),
    /** [dépensé, réservé] d'après la commande status. */
    totals: async () => {
      const { stdout } = await box.cli(['status']);
      return /dépensé (\S+) \$ · réservé (\S+) \$/.exec(stdout).slice(1).map((v) => Math.round(Number(v) * 1e4) / 1e4);
    },
    write: (...entries) => writeFileSync(box.ledger, entries.map((e) => `${JSON.stringify(e)}\n`).join(''), { mode: 0o600 }),
    spend: (micro) => box.write(booking('ancien', new Date().toISOString(), micro)),
  };
  return box;
}
const usd = (micro) => Math.round(micro / 100) / 1e4;

test('image : requête exacte, fichier PNG, réservation remplacée par le coût réel', async () => {
  const b = await bench();
  const r = await b.image('a.png', '--transparent');
  assert.equal(r.code, 0, r.all);
  assert.deepEqual(readFileSync(join(b.out, 'a.png')), PNG);
  assert.equal(b.requests.length, 1);
  assert.equal(b.requests[0].url, '/v1/images/generations');
  assert.equal(b.requests[0].headers.authorization, `Bearer ${KEY}`);
  assert.deepEqual(JSON.parse(b.requests[0].body), { model: 'gpt-image-2.6-sunburst', prompt: PROMPT, size: '1024x1024', quality: 'medium', n: 1, output_format: 'png', background: 'transparent' });
  assert.deepEqual(b.lines().map((l) => [l.type, l.microUsd]), [['reserve', BOOKED], ['settle', REAL]]);
  assert.deepEqual(await b.totals(), [usd(REAL), 0]);
  assert.equal(statSync(b.ledger).mode & 0o777, 0o600);
});

test('image avec références : service de retouche, champs image[] répétés, 0,10 $ chacune', async () => {
  const b = await bench(image({}));
  const ref = b.file('ref.png', PNG);
  const r = await b.image('a.png', '--ref', ref, '--ref', ref, '--size', '1536x1024', '--quality', 'max');
  assert.equal(r.code, 0, r.all);
  assert.equal(b.requests[0].url, '/v1/images/edits');
  assert.match(b.requests[0].headers['content-type'], /^multipart\/form-data; boundary=/);
  const form = await new Response(b.requests[0].body, { headers: { 'content-type': b.requests[0].headers['content-type'] } }).formData();
  assert.equal(form.getAll('image[]').length, 2);
  assert.deepEqual(['model', 'prompt', 'size', 'quality', 'n', 'output_format', 'background'].map((n) => form.get(n)), ['gpt-image-2.6-sunburst', PROMPT, '1536x1024', 'max', '1', 'png', null]);
  assert.equal(b.lines()[0].microUsd, 5488 * 30 + Buffer.byteLength(PROMPT) * 5 + 200_000);
});

test('table des réservations : chaque qualité, chaque taille', async () => {
  const b = await bench(image({}));
  const table = { low: [824, 664], medium: [1449, 1132], high: [1756, 1372], xhigh: [3122, 2459], max: [7024, 5488] };
  for (const [quality, [square, other]] of Object.entries(table)) {
    for (const [size, tokens] of [['1024x1024', square], ['1536x1024', other], ['1024x1536', other]]) {
      const r = await b.image(`${quality}-${size}.png`, '--quality', quality, '--size', size);
      assert.equal(r.code, 0, r.all);
      assert.equal(b.lines().at(-1).microUsd, tokens * 30 + Buffer.byteLength(PROMPT) * 5, `${quality} ${size}`);
    }
  }
});

test('voix : requête exacte, MP3, coût du texte et de la consigne', async () => {
  const b = await bench(voice);
  const r = await b.voice('a.mp3', '--instructions-file', b.file('ton.txt', 'Calme.'));
  assert.equal(r.code, 0, r.all);
  assert.deepEqual(readFileSync(join(b.out, 'a.mp3')), MP3);
  assert.equal(b.requests[0].url, '/v1/audio/speech');
  assert.deepEqual(JSON.parse(b.requests[0].body), { model: 'gpt-4o-mini-tts', input: 'Bonjour capitaine.', voice: 'cedar', instructions: 'Calme.', response_format: 'mp3' });
  assert.equal(b.lines()[0].microUsd, 18 * 100 + 6);
  assert.deepEqual(await b.totals(), [usd(18 * 100 + 6), 0]);
});

test('voix très courte : la longue consigne et le minimum sont comptés', async () => {
  const b = await bench(voice);
  writeFileSync(b.text, 'Oui.');
  const long = 'Voix posée, lente. '.repeat(100);
  const tone = b.file('ton.txt', long);
  assert.equal((await b.voice('a.mp3', '--instructions-file', tone)).code, 0);
  assert.equal((await b.voice('b.mp3')).code, 0);
  const booked = 4 * 100 + Buffer.byteLength(long.trim());
  // Avant : 4 caractères seulement, soit 0,0004 $.
  assert.deepEqual(b.lines().filter((l) => l.type === 'reserve').map((l) => l.microUsd), [booked, 1000]);
  assert(booked > 2000);
  assert.equal(voiceCost('Oui.'), 1000);
  assert.equal(voiceCost('a'.repeat(10)), 1000);
  assert.equal(voiceCost('a'.repeat(11)), 1100);
  assert.equal(voiceCost('a'.repeat(10), 'é'), 1002);
  assert.equal((await creditLeft(b.env)).left, purseLimit() * 1e6 - booked - 1000);
});

test('résultat rendu à un appelant : statut, attente demandée, repère, bourse', async () => {
  const b = await bench((res) => { res.writeHead(429, { 'retry-after': '7' }); res.end('{}'); });
  const call = async (name) => {
    const result = {};
    const code = await run(['voice', '--text-file', b.text, '--out', join(b.out, name), '--mission', 'm'], { env: b.env, result, log: () => {}, warn: () => {} });
    return { code, ...result };
  };
  const refused = await call('a.mp3');
  assert.deepEqual([refused.code, refused.status, refused.retryAfter, typeof refused.id, refused.written], [1, 429, 7, 'string', undefined]);
  b.answer = voice;
  const done = await call('b.mp3');
  assert.deepEqual([done.code, done.status, done.written.endsWith('b.mp3')], [0, 200, true]);
  b.spend(ADVICE);
  const beyond = await call('c.mp3');
  assert.deepEqual([beyond.code, beyond.written.endsWith('c.mp3'), beyond.limit, beyond.purse], [0, true, undefined, undefined]);
  assert.equal(beyond.advice, warning(ADVICE + voiceCost('Bonjour capitaine.')));
  openai(b, purseLimit());
  assert.deepEqual(await call('d.mp3'), { code: 1, purse: true });
});

test('voix : 4096 caractères au plus', async () => {
  const b = await bench(voice);
  writeFileSync(b.text, 'a'.repeat(4097));
  assert.match((await b.voice()).stderr, /Texte trop long/);
  assert.equal(b.requests.length, 0);
  writeFileSync(b.text, 'a'.repeat(4096));
  assert.equal((await b.voice()).code, 0);
  assert.equal(b.lines()[0].microUsd, 409_600);
});

test('repère : atteint exactement, rien n’est dit ; dépassé d’un millionième, l’appel part et c’est dit une fois', async () => {
  assert.equal(ADVICE, 20_000_000);
  const b = await bench();
  b.spend(ADVICE - BOOKED);
  const exact = await b.image();
  assert.equal(exact.code, 0, exact.all);
  assert.equal(advised(exact.all), 0, exact.all);
  for (const [name, spent] of [['b.png', ADVICE - BOOKED + 1], ['c.png', ADVICE]]) {
    b.spend(spent);
    const r = await b.image(name);
    assert.equal(r.code, 0, r.all);
    assert.equal(advised(r.all), 1, r.all);
    assert(r.stderr.includes(warning(spent + BOOKED)), r.stderr);
  }
  assert.equal(b.requests.length, 3);
});

test('bourse : aucune variable ni option ne la change', async () => {
  const b = await bench();
  openai(b, purseLimit());
  const env = { ATG_MEDIA_LIMIT: '1000', ATG_MEDIA_ADVICE: '1000', ATG_MEDIA_BUDGET: '1000', ATG_MEDIA_PURSE: '1000' };
  const r = await b.cli(['image', '--prompt-file', b.prompt, '--out', join(b.out, 'a.png'), '--mission', 'm'], env);
  assert.match(r.stderr, /Bourse OpenAI de .* Aucune requête envoyée/);
  for (const option of ['--limit', '--budget', '--force', '--limit=1000']) assert.match((await b.image('a.png', option, '1000')).stderr, /Option inconnue/);
  assert.equal(b.requests.length, 0);
});

test('film : la bourse ne refuse pas, et tout reste compté', async () => {
  const b = await bench();
  openai(b, purseLimit());
  const r1 = await b.image('a.png');
  assert.equal(r1.code, 1);
  assert.match(r1.stderr, /Bourse OpenAI de .* Aucune requête envoyée/);
  assert.equal(b.requests.length, 0);

  const r2 = await b.image('b.png', '--film');
  assert.equal(r2.code, 0, r2.all);
  assert.equal(b.requests.length, 1);
  const entry = b.lines().find((l) => l.type === 'reserve');
  assert.deepEqual([entry.film, entry.microUsd], [true, BOOKED]);

  const r3 = await b.image('c.png');
  assert.equal(r3.code, 1);
  assert.match(r3.stderr, /Bourse OpenAI de .* Aucune requête envoyée/);
  assert.equal(b.requests.length, 1);

  writeFileSync(b.stats, 'panne');
  const r4 = await b.image('d.png', '--film');
  assert.equal(r4.code, 1);
  assert.match(r4.stderr, /Bourse OpenAI fermée : compte OpenCode illisible/);
  assert.equal(b.requests.length, 1);
});

test('lancements simultanés sur le dernier crédit de la bourse : un seul passe, même au-delà du repère', async () => {
  const b = await bench((res) => setTimeout(() => image()(res), 400));
  // Un long registre : la lecture dure assez pour que, sans verrou, plusieurs lancements se croisent.
  b.spend(ADVICE);
  const old = booking('', new Date().toISOString(), 1);
  writeFileSync(b.ledger, Array.from({ length: 20_000 }, (_, i) => `${JSON.stringify({ ...old, id: `n${i}` })}\n`).join(''), { flag: 'a' });
  // La bourse ne laisse que le coût d'un appel.
  openai(b, purseLimit() - (ADVICE + 20_000 + BOOKED) / 1e6);
  const results = await Promise.all(Array.from({ length: 8 }, (_, i) => b.image(`${i}.png`)));
  assert.equal(results.filter((r) => r.code === 0).length, 1, results.map((r) => r.all).join('\n'));
  assert(results.filter((r) => r.code).every((r) => r.stderr.includes('Bourse OpenAI de') && advised(r.all) === 0));
  assert.equal(b.requests.length, 1);
});

test('4xx libère la réservation, sans nouvel essai', async () => {
  for (const status of [400, 401, 429]) {
    const b = await bench(error(status, 'demande refusée'));
    const r = await b.image();
    assert.equal(r.code, 1);
    assert.match(r.stderr, new RegExp(`Refusé par le service \\(${status}\\) : demande refusée`));
    assert.deepEqual(await b.totals(), [0, 0]);
    assert.equal(b.requests.length, 1);
  }
});

test('5xx, réponse inattendue et coupure gardent la réservation, sans nouvel essai', async () => {
  const answers = {
    '500': error(500, 'panne'), '503': error(503, 'panne'), '201': (res) => { res.statusCode = 201; res.end('{}'); },
    'coupure avant la réponse': (res, req) => req.socket.destroy(),
    'coupure pendant la réponse': (res, req) => { res.writeHead(200, { 'content-length': 1000 }); res.write('{"data":', () => req.socket.destroy()); },
  };
  for (const [name, answer] of Object.entries(answers)) {
    for (const command of ['image', 'voice']) {
      const b = await bench(answer);
      const r = await b[command]();
      assert.equal(r.code, 1, `${name} ${command}`);
      assert.match(r.stderr, /reste comptée/, `${name} ${command}`);
      assert.deepEqual(await b.totals(), [0, usd(command === 'image' ? BOOKED : 1800)], `${name} ${command}`);
      assert.equal(b.requests.length, 1);
      assert(!existsSync(join(b.out, command === 'image' ? 'a.png' : 'a.mp3')));
    }
  }
});

test('4xx au corps coupé : le refus libère quand même', async () => {
  const b = await bench((res, req) => { res.writeHead(400, { 'content-length': 1000 }); res.write('{', () => req.socket.destroy()); });
  assert.equal((await b.image()).code, 1);
  assert.deepEqual(await b.totals(), [0, 0]);
});

test('délai dépassé : la réservation reste', async () => {
  const b = await bench(() => {});
  const said = [];
  const code = await run(['image', '--prompt-file', b.prompt, '--out', join(b.out, 'a.png'), '--mission', 'm'], { env: b.env, timeoutMs: 300, warn: (t) => said.push(t), log: () => {} });
  assert.equal(code, 1);
  assert.match(said.join(), /délai dépassé.*reste comptée/);
  assert.deepEqual(await b.totals(), [0, usd(BOOKED)]);
});

test('redirection non suivie, mandataire de l’environnement ignoré', async () => {
  const other = await bench();
  const b = await bench((res) => { res.writeHead(307, { location: `http://127.0.0.1:${other.port}/vol` }); res.end(); });
  const r = await b.image();
  assert.match(r.stderr, /Erreur du service \(307\)/);
  assert.equal(other.requests.length, 0);
  b.answer = image();
  const proxy = `http://127.0.0.1:${other.port}`;
  const through = await b.cli(['image', '--prompt-file', b.prompt, '--out', join(b.out, 'b.png'), '--mission', 'm'], { NODE_USE_ENV_PROXY: '1', HTTP_PROXY: proxy, http_proxy: proxy });
  assert.equal(through.code, 0, through.all);
  assert.equal(other.requests.length, 0);
});

test('usage absent ou incomplet : la réservation reste, le fichier est écrit', async () => {
  const bad = [undefined, {}, { input_tokens: 10 }, { output_tokens: 10 }, { input_tokens: 10, output_tokens: '10' }, { input_tokens: 10, output_tokens: 0 },
    { input_tokens: '10', output_tokens: 10 }, { input_tokens: 10, output_tokens: 10, input_tokens_details: { text_tokens: 10 } }, { input_tokens: -1, output_tokens: 10 }];
  for (const usage of bad) assert.equal(imageCost(usage), null, JSON.stringify(usage));
  const b = await bench(image({ output_tokens: 10 }));
  const r = await b.image();
  assert.equal(r.code, 0, r.all);
  assert.match(r.stdout, /réservés et gardés/);
  assert(existsSync(join(b.out, 'a.png')));
  assert.deepEqual(await b.totals(), [0, usd(BOOKED)]);
});

test('coût réel : détail, sans détail au prix le plus haut, reste non détaillé compté', () => {
  assert.equal(imageCost(USAGE), REAL);
  assert.equal(imageCost({ input_tokens: 100, output_tokens: 10 }), 100 * 8 + 300);
  assert.equal(imageCost({ input_tokens_details: { text_tokens: 1, image_tokens: 1 }, output_tokens: 1 }), 43);
  assert.equal(imageCost({ input_tokens: 10, input_tokens_details: { text_tokens: 1, image_tokens: 1 }, output_tokens: 1 }), 5 + 8 + 8 * 8 + 30);
});

test('image payée mais réponse abîmée : le coût reste compté', async () => {
  const answers = [
    [(res) => res.end('pas du JSON'), [0, usd(BOOKED)]],
    [(res) => res.end(JSON.stringify({ usage: USAGE })), [usd(REAL), 0]],
    [image(USAGE, Buffer.from('pas une image').toString('base64')), [usd(REAL), 0]],
    [image(undefined, ''), [usd(REAL), 0]], // `undefined` reprend USAGE
    [(res) => res.end('null'), [0, usd(BOOKED)]],
  ];
  for (const [answer, totals] of answers) {
    const b = await bench(answer);
    const r = await b.image();
    assert.equal(r.code, 1);
    assert.match(r.stderr, /Réponse abîmée/);
    assert.deepEqual(await b.totals(), totals);
    assert(!existsSync(join(b.out, 'a.png')));
  }
  const b = await bench((res) => res.end());
  assert.match((await b.voice()).stderr, /Réponse abîmée/);
  assert.deepEqual(await b.totals(), [usd(1800), 0]);
});

test('nom apparu pendant l’appel : le résultat payé va à côté, rien n’est remplacé', async () => {
  const b = await bench((res) => { writeFileSync(join(b.out, 'a.png'), 'autre'); image()(res); });
  const r = await b.image();
  assert.equal(r.code, 0, r.all);
  assert.equal(readFileSync(join(b.out, 'a.png'), 'utf8'), 'autre');
  const beside = readdirSync(b.out).find((n) => n.startsWith('a.png.'));
  assert.deepEqual(readFileSync(join(b.out, beside)), PNG);
  assert(r.stdout.includes(beside));
});

test('registre illisible ou abîmé : aucune dépense', async () => {
  const good = { type: 'reserve', id: 'a', at: ago(HOUR), microUsd: 5 };
  const line = (o) => `${JSON.stringify(o)}\n`;
  const damaged = {
    'pas du JSON': 'xx\n', 'dernière ligne sans fin': JSON.stringify(good), 'ligne coupée': `${line(good)}{"type":"se`, 'ligne vide': `${line(good)}\n`,
    'montant texte': line({ ...good, microUsd: '5' }), 'montant négatif': line({ ...good, microUsd: -5 }), 'réservation nulle': line({ ...good, microUsd: 0 }),
    'sans identifiant': line({ ...good, id: undefined }), 'type inconnu': line({ ...good, type: 'x' }), 'réservation double': line(good) + line(good),
    'règlement sans réservation': line({ ...good, type: 'settle' }), 'règlement double': line(good) + line({ ...good, type: 'settle' }) + line({ ...good, type: 'settle' }), 'null': 'null\n',
  };
  const b = await bench();
  for (const [name, content] of Object.entries(damaged)) {
    writeFileSync(b.ledger, content);
    const r = await b.image();
    assert.match(r.stderr, /Registre abîmé, ligne \d+/, name);
    assert.match((await b.cli(['status'])).stderr, /Registre abîmé/, name);
    assert.equal(readFileSync(b.ledger, 'utf8'), content, name);
  }
  rmSync(b.ledger);
  mkdirSync(b.ledger);
  assert.match((await b.image()).stderr, /Registre illisible/);
  rmSync(b.ledger, { recursive: true });
  if (process.getuid() !== 0) {
    b.spend(1);
    chmodSync(b.ledger, 0o000);
    assert.match((await b.image()).stderr, /Registre illisible \(EACCES\)/);
  }
  assert.equal(b.requests.length, 0);
});

/** Un autre processus prend le verrou du registre et ne le rend pas. */
async function holder(home) {
  const code = `const { DatabaseSync } = require('node:sqlite'); const db = new DatabaseSync(process.argv[1]); db.exec('BEGIN IMMEDIATE'); console.log('pris'); setInterval(() => db, 1000);`;
  const child = spawn(process.execPath, ['-e', code, join(home, 'lock.db')], { stdio: ['ignore', 'pipe', 'inherit'] });
  cleanups.push(() => child.kill('SIGKILL'));
  await new Promise((done) => child.stdout.once('data', done));
  return child;
}

test('verrou : tenu, aucune requête ; porteur mort, repris aussitôt', async () => {
  const b = await bench();
  const child = await holder(b.home);
  const waiting = b.image();
  await new Promise((done) => setTimeout(done, 700));
  assert.equal(b.requests.length, 0);
  child.kill('SIGKILL');
  const r = await waiting;
  assert.equal(r.code, 0, r.all);
  await holder(b.home).then((dead) => new Promise((done) => { dead.once('exit', done); dead.kill('SIGKILL'); }));
  assert.equal((await b.image('b.png')).code, 0);
});

test('verrou jamais rendu : abandon avec un message, aucune requête', async () => {
  const b = await bench();
  await holder(b.home);
  const r = await b.image();
  assert.match(r.stderr, /Verrou du registre indisponible.*réessayer/);
  assert.equal(b.requests.length, 0);
});

test('clé lisible par d’autres, absente ou mal formée : refus avant tout', async () => {
  const b = await bench(), key = join(b.home, 'openai.key');
  for (const mode of [0o640, 0o604, 0o644, 0o620]) {
    chmodSync(key, mode);
    const r = await b.image();
    assert.match(r.stderr, /Clé lisible par d'autres/, mode.toString(8));
    assert(!r.all.includes(KEY));
  }
  chmodSync(key, 0o600);
  for (const content of ['', `${KEY}\nsk-seconde-ligne`, `${KEY} fin`]) {
    writeFileSync(key, content);
    const r = await b.image();
    assert.match(r.stderr, /mal formée/);
    assert(!r.all.includes(KEY));
  }
  rmSync(key);
  assert.match((await b.image()).stderr, /Clé illisible/);
  assert.equal(b.requests.length, 0);
  assert(!existsSync(b.ledger));
});

test('clé jamais dans la sortie ni au registre, même renvoyée par le service', async () => {
  const echo = [KEY, `Bearer ${KEY}`, `Incorrect API key: ${KEY}`, 'masquée sk-proj-abc***wxyz', `${'x'.repeat(290)}${KEY}`, `colléaaa${KEY}fin`];
  for (const status of [401, 500]) {
    for (const said of echo) {
      for (const answer of [error(status, said), (res) => { res.statusCode = status; res.end(said); }]) {
        const b = await bench(answer);
        const r = await b.image();
        assert(!r.all.includes('essai_0123') && !r.all.includes('sk-proj'), r.all);
        assert(!readFileSync(b.ledger, 'utf8').includes('essai_0123'));
      }
    }
  }
  const b = await bench();
  const r = await b.cli(['image', '--prompt-file', b.prompt, '--out', join(b.out, 'a.png'), '--mission', `m ${KEY}`]);
  assert(!(r.all + (await b.cli(['status'])).all + readFileSync(b.ledger, 'utf8')).includes('essai_0123'));
  assert(!(await b.cli([KEY])).all.includes('essai_0123'));
  assert(!(await b.cli(['status', KEY])).all.includes('essai_0123'));
  assert.equal(redact('.tmp/desk-item.png task-force'), '.tmp/desk-item.png task-force');
});

test('base : 127.0.0.1 seulement', async () => {
  const b = await bench();
  const refused = [`http://127.0.0.1.exemple.com:${b.port}`, `http://127.0.0.1@exemple.com`, `http://127.0.0.1:80@exemple.com`, 'http://exemple.com', 'https://api.openai.com',
    `http://localhost:${b.port}`, 'http://127.0.0.1\\@exemple.com', 'http://127.0.0.1#@exemple.com', `http://127.0.0.1:${b.port}/chemin`, `https://127.0.0.1:${b.port}`, ''];
  for (const value of refused) {
    assert.throws(() => serviceBase({ ATG_MEDIA_BASE: value }), /refusée/, value);
  }
  for (const value of refused.slice(0, 3)) assert.match((await b.cli(['image', '--prompt-file', b.prompt, '--out', join(b.out, 'a.png'), '--mission', 'm'], { ATG_MEDIA_BASE: value })).stderr, /ATG_MEDIA_BASE refusée/);
  assert.equal(serviceBase({}), 'https://api.openai.com');
  assert.equal(b.requests.length, 0);
  assert(!existsSync(b.ledger));
});

test('sortie existante ou hors de .tmp/ : refus avant la dépense, liens symboliques compris', async () => {
  const b = await bench(), outside = folder(tmpdir());
  b.file('plein.png', 'x');
  symlinkSync(join(outside, 'absent.png'), join(b.out, 'lien-mort.png'));
  symlinkSync(join(outside, 'present.png'), join(b.out, 'lien.png'));
  symlinkSync(outside, join(b.out, 'dossier-dehors'));
  mkdirSync(join(b.out, 'dossier'));
  const cases = [
    [join(b.out, 'plein.png'), /existe déjà/], [join(b.out, 'lien-mort.png'), /existe déjà/], [join(b.out, 'lien.png'), /existe déjà/], [join(b.out, 'dossier'), /existe déjà/],
    [join(b.out, 'dossier-dehors/a.png'), /hors de \.tmp/], [join(outside, 'a.png'), /hors de \.tmp/], [join(ROOT, 'a.png'), /hors de \.tmp/],
    [`${ROOT}/.tmp/../a.png`, /hors de \.tmp/], [`${ROOT}/.tmp`, /hors de \.tmp/], [join(b.out, 'pas-la/a.png'), /Dossier de sortie absent/], [`${join(b.out, 'x')}/`, /pas un dossier/],
  ];
  for (const [path, message] of cases) {
    const r = await b.cli(['image', '--prompt-file', b.prompt, '--out', path, '--mission', 'm']);
    assert.match(r.stderr, message, path);
  }
  assert.equal(b.requests.length, 0);
  assert(!existsSync(b.ledger));
  assert.deepEqual(readdirSync(outside), []);
});

test('entrées et options : refus avant la dépense', async () => {
  const b = await bench();
  const full = ['image', '--prompt-file', b.prompt, '--out', join(b.out, 'a.png'), '--mission', 'm'];
  const cases = [
    [[], /Usage/], [['video'], /Commande inconnue/], [['__proto__'], /Commande inconnue/], [['status', '--all'], /Option inconnue/], [['status', 'x'], /Option inconnue/],
    [[...full, '--voice', 'cedar'], /Option inconnue/], [[...full, 'reste'], /Option inconnue/], [[...full, '--toString', 'x'], /Option inconnue/],
    [[...full, '--mission', 'n'], /une seule fois/], [[...full, '--size'], /attend une valeur/], [[...full, '--size', '--transparent'], /attend une valeur/],
    [[...full, '--size', '512x512'], /--size/], [[...full, '--quality', 'constructor'], /--quality/], [[...full, '--ref', b.text], /Référence refusée/],
    [[...full, '--ref', join(b.out, 'rien.png')], /Fichier illisible/], [[...full, ...Array(5).fill(['--ref', b.prompt]).flat()], /4 fois au plus/],
    [full.slice(0, 5), /--mission manque/], [['image', '--out', 'x', '--mission', 'm'], /--prompt-file manque/],
    [['image', '--prompt-file', b.file('vide.txt', ' \n'), '--out', join(b.out, 'a.png'), '--mission', 'm'], /Fichier vide/],
    [['voice', '--text-file', b.text, '--out', join(b.out, 'a.mp3'), '--mission', 'm', '--voice', 'Ce dar'], /--voice/],
  ];
  for (const [args, message] of cases) {
    const r = await b.cli(args);
    assert.equal(r.code, 1, args.join(' '));
    assert.match(r.stderr, message, args.join(' '));
  }
  assert.equal(b.requests.length, 0);
  assert(!existsSync(b.ledger));
});

test('status : la semaine et son repère, ce que laisse la bourse, dix derniers appels, aucune requête', async () => {
  const b = await bench(voice);
  const left = (micro) => `Reste pour les images et voix : ${((purseLimit() * 1e6 - micro) / 1e6).toFixed(4)} $`;
  rmSync(join(b.home, 'openai.key'));
  const empty = (await b.cli(['status'])).stdout.trim().split('\n');
  assert.equal(empty[0], 'Sur sept jours : dépensé 0.0000 $ · réservé 0.0000 $ · repère conseillé 20.0000 $');
  assert(empty.at(-1).endsWith(left(0)), empty.at(-1));
  writeFileSync(join(b.home, 'openai.key'), KEY);
  chmodSync(join(b.home, 'openai.key'), 0o600);
  for (let i = 0; i < 11; i++) assert.equal((await b.cli(['voice', '--text-file', b.text, '--out', join(b.out, `${i}.mp3`), '--mission', `mission-${i}`])).code, 0);
  const sent = b.requests.length;
  const { stdout } = await b.cli(['status']);
  assert.match(stdout, /^Sur sept jours : dépensé 0\.0198 \$ · réservé 0\.0000 \$ · repère conseillé 20\.0000 \$$/m);
  assert.match(stdout, /Depuis le début : 0\.0198 \$/);
  assert(stdout.includes(left(19_800)), stdout);
  assert.equal(stdout.trim().split('\n').length, 13);
  assert(!stdout.includes('mission-0 ') && stdout.includes('mission-10 '));
  assert.equal(b.requests.length, sent);
  // « dépassé » au-delà du repère seulement ; le reste ne suit que la bourse.
  for (const [spent, over] of [[ADVICE, ''], [ADVICE + 1, ', dépassé']]) {
    b.spend(spent);
    const lines = (await b.cli(['status'])).stdout.split('\n');
    assert.equal(lines[0], `Sur sept jours : dépensé 0.0000 $ · réservé 20.0000 $ · repère conseillé 20.0000 $${over}`);
    assert(lines[2].endsWith(left(spent)), lines[2]);
  }
  openai(b, purseLimit() + 1);
  assert.match((await b.cli(['status'])).stdout, /Reste pour les images et voix : 0\.0000 \$/);
});

test('sept jours glissants : un appel ne compte plus après sept jours, le total garde tout', async () => {
  const b = await bench(), now = Date.parse('2027-03-10T12:00:00.000Z');
  const at = (ms) => new Date(now - ms).toISOString();
  b.write(
    booking('sorti', at(WEEK + 1000), 1), booking('juste', at(WEEK), 2), booking('dedans', at(WEEK - HOUR), 4),
    { type: 'settle', id: 'dedans', at: at(WEEK - HOUR), microUsd: 3 }, booking('vieux-paye', at(30 * DAY), 100),
    { type: 'settle', id: 'vieux-paye', at: at(30 * DAY), microUsd: 90 }, booking('ouvert', at(6 * DAY + 23 * HOUR), 8),
    booking('refuse', at(HOUR), 16), { type: 'settle', id: 'refuse', at: at(HOUR), microUsd: 0 },
    booking('avance', at(-5 * 60_000), 32), // horloge en avance de cinq minutes : compté
  );
  const { spent, reserved, total, calls } = readLedger(b.ledger, now);
  assert.deepEqual([spent, reserved, total], [3, 8 + 32, 1 + 2 + 3 + 90 + 8 + 32]);
  assert.equal(calls.length, 7);
});

test('sept jours glissants : un appel sorti ne dit plus rien, les deux totaux restent montrés', async () => {
  const b = await bench();
  b.write(booking('sorti', ago(WEEK + 1000), ADVICE));
  const r = await b.image();
  assert.equal(r.code, 0, r.all);
  assert.equal(advised(r.all), 0, r.all);
  const { stdout } = await b.cli(['status']);
  assert.match(stdout, new RegExp(`dépensé ${(REAL / 1e6).toFixed(4)} \\$ .*repère conseillé`));
  assert.match(stdout, new RegExp(`Depuis le début : ${((ADVICE + REAL) / 1e6).toFixed(4)} \\$`));
  assert.equal(b.lines().length, 3, 'le registre n’est jamais coupé');
});

test('au-delà du repère : la phrase dit la somme des sept jours, et un appel qui le passe à lui seul part', async () => {
  const b = await bench();
  const entry = (id, ago_, micro) => booking(id, ago(ago_), micro);
  b.write(entry('sorti', 8 * DAY, ADVICE), entry('b', 2 * DAY, ADVICE - 20_000), entry('a', 6 * DAY, 20_000));
  const r = await b.image();
  assert.equal(r.code, 0, r.all);
  assert(r.stderr.includes(warning(ADVICE + BOOKED)), r.stderr);
  b.write();
  writeFileSync(b.prompt, 'a'.repeat(ADVICE / 5));
  const alone = await b.image('b.png');
  assert.equal(alone.code, 0, alone.all);
  assert(alone.stderr.includes(warning(1449 * 30 + ADVICE)), alone.stderr);
  assert.equal(b.requests.length, 2);
});

test('date absente, illisible ou dans le futur : registre abîmé, aucune dépense', async () => {
  const b = await bench();
  const good = booking('a', ago(HOUR), 5), settled = { type: 'settle', id: 'a', at: ago(HOUR), microUsd: 5 };
  const bad = [undefined, null, 0, Date.now(), '', 'hier', '1', '2026', '2026-12-26', '2026-13-40T00:00:00Z', ago(-6 * 60_000), ago(-DAY)];
  for (const at of bad) {
    for (const [lines, number] of [[[{ ...good, at }], 1], [[good, { ...settled, at }], 2]]) {
      b.write(...lines);
      assert.throws(() => readLedger(b.ledger), new RegExp(`Registre abîmé, ligne ${number} `), String(at));
    }
  }
  b.write({ ...good, at: ago(-DAY) });
  assert.match((await b.image()).stderr, /Registre abîmé, ligne 1/);
  assert.match((await b.cli(['status'])).stderr, /Registre abîmé, ligne 1/);
  assert.equal(b.requests.length, 0);
});

test('bourse OpenAI : à la limite exacte passe, un millionième au-dessus est refusé sans requête', async () => {
  const b = await bench();
  openai(b, purseLimit() - (BOOKED - 1) / 1e6);
  const result = {}, said = [];
  const args = ['image', '--prompt-file', b.prompt, '--out', join(b.out, 'a.png'), '--mission', 'm'];
  assert.equal(await run(args, { env: b.env, result, log: () => {}, warn: (t) => said.push(t) }), 1);
  assert.match(said.join(), /Bourse OpenAI de .* Aucune requête envoyée/);
  assert.deepEqual([result.purse, result.advice, result.id], [true, undefined, undefined]);
  assert.equal(b.requests.length, 0);
  assert(!existsSync(b.ledger));
  openai(b, purseLimit() - BOOKED / 1e6);
  const r = await b.image();
  assert.equal(r.code, 0, r.all);
  assert.equal(b.requests.length, 1);
});

test('bourse OpenAI au-delà du repère : le dernier crédit passe et le dit, un millionième de plus est refusé sans dire qu’il part', async () => {
  const b = await bench();
  b.spend(ADVICE);
  openai(b, purseLimit() - (ADVICE + BOOKED - 1) / 1e6);
  const refused = await b.image();
  assert.equal(refused.code, 1, refused.all);
  assert.match(refused.stderr, /Bourse OpenAI de .* Aucune requête envoyée/);
  assert.equal(advised(refused.all), 0, refused.all);
  assert.equal(b.requests.length, 0);
  assert.equal(b.lines().length, 1);
  openai(b, purseLimit() - (ADVICE + BOOKED) / 1e6);
  const last = await b.image();
  assert.equal(last.code, 0, last.all);
  assert.equal(advised(last.all), 1, last.all);
  assert.equal(b.requests.length, 1);
});

test('bourse OpenAI : les agents Codex de l’API comptent, un compte illisible refuse', async () => {
  const b = await bench(), sessions = join(b.home, 'codex-home/sessions');
  mkdirSync(sessions, { recursive: true });
  const line = (model, output) => `${JSON.stringify({ timestamp: new Date().toISOString(), type: 'token_usage_record', payload: { model, response_id: 'r', usage: { input_tokens: 0, output_tokens: output } } })}\n`;
  const refused = async (message) => {
    const r = await b.image();
    assert.equal(r.code, 1, r.all);
    assert.match(r.stderr, message);
    assert.match((await b.cli(['status'])).stdout, /Sur sept jours : dépensé/);
  };
  writeFileSync(join(sessions, 'a.jsonl'), line('gpt-6.3-astra', purseLimit() * 25_000));
  await refused(/Bourse OpenAI de/);
  writeFileSync(join(sessions, 'a.jsonl'), line('inconnu', 1));
  await refused(/Bourse OpenAI fermée : compte Codex incomplet/);
  writeFileSync(join(sessions, 'a.jsonl'), 'abîmé\n');
  await refused(/Bourse OpenAI fermée : compte Codex incomplet/);
  rmSync(join(b.home, 'codex-home'), { recursive: true });
  writeFileSync(b.stats, 'panne');
  await refused(/Bourse OpenAI fermée : compte OpenCode illisible/);
  assert.match((await b.cli(['status'])).stdout, /bourse fermée/);
  assert.equal(b.requests.length, 0);
});
