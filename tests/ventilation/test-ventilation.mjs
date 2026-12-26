// @spec docs/BACKLOG.md#O6-69 | docs/BACKLOG.md#O6-70 | docs/BACKLOG.md#O6-55 | docs/BACKLOG.md#O6-57 | docs/BACKLOG.md#O6-63 | docs/BACKLOG.md#O6-67 | docs/BACKLOG.md#O6-77 | docs/DAT.md §14.75
// @verifies docs/BACKLOG.md#O6-69 | docs/BACKLOG.md#O6-70 | docs/BACKLOG.md#O6-55 | docs/BACKLOG.md#O6-57 | docs/BACKLOG.md#O6-63 | docs/BACKLOG.md#O6-67 | docs/BACKLOG.md#O6-77 | docs/DAT.md §14.75, §14.105 | CLAUDE_PROJECT.md
// Lancer : node --test tests/ventilation/test-ventilation.mjs
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { test } from 'node:test';
import { decide, parseClaude, parseFreeLimit, parseGeminiDay, parseMissions, parseReset, readMedia, REMINDER, tail, ways } from '../../scripts/ventilation.mjs';

const now = new Date(2026, 11, 25, 17, 0).getTime(), min = 60_000, day = 1440 * min;
const make = (claude = {}, rest = {}) => decide({
  now, claude: { used5h: 40, reset5h: now + 120 * min, usedWeek: 50, resetWeek: now + 3.5 * day, ...claude },
  codex: { used: 50, reset: now + day }, spent: 3, media: { used: 3, limit: 20 }, machine: { load: 5, cores: 16, freeGb: 20 }, missions: { waiting: 0, running: 2 }, running: { claude: 2, codex: 0, opencode: 1, deepseek: 0, qwen: 0, gemini: 0 }, ...rest,
});
const has = (list, text) => list.some((l) => l.includes(text));
const ORDER = 'À LANCER MAINTENANT par l\'API (OpenCode)';

test('forfait à l’aise : forfait ouvert, crédit API non proposé', () => {
  const r = make();
  assert(r.launch && has(r.allowed, 'Opus pour le difficile') && !has(r.allowed, ORDER));
  assert(has(r.notes, 'au rythme'));
  assert(!has(r.allowed, ORDER));
});
test('à partir de 75 %, plus de longue mission, toujours pas de crédit API', () => {
  const r = make({ used5h: 75 });
  assert(has(r.allowed, 'aucune longue mission') && !has(r.allowed, ORDER));
});
test('à partir de 85 % loin du renouvellement, OpenCode s’ouvre', () => {
  assert(!has(make({ used5h: 84 }).allowed, ORDER));
  assert(has(make({ used5h: 85 }).allowed, ORDER));
});
test('près du renouvellement, attendre plutôt que payer', () => {
  const r = make({ used5h: 95, reset5h: now + 30 * min });
  assert(has(r.notes, 'attendre') && !has(r.allowed, ORDER) && has(r.refused, 'aucun départ'));
  assert(has(make({ used5h: 95, reset5h: now + 31 * min }).allowed, ORDER));
});
test('90 % permet encore, au-delà refuse', () => {
  assert(has(make({ used5h: 90 }).allowed, 'exige Opus'));
  assert(has(make({ used5h: 91 }).refused, 'aucun départ'));
});
test('semaine presque finie : le renouvellement des cinq heures n’y change rien', () => {
  const r = make({ usedWeek: 86, used5h: 10, reset5h: now + min });
  assert(has(r.allowed, 'exige Opus') && has(r.allowed, ORDER));
  assert(!has(make({ usedWeek: 85 }).allowed, ORDER));
  assert(has(make({ usedWeek: 93 }).refused, 'restants sur la semaine'));
});
test('rythme de la semaine', () => {
  assert(has(make({ usedWeek: 24 }).notes, 'en retard'));
  assert(has(make({ usedWeek: 70 }).notes, 'en avance'));
});
test('budget du crédit API', () => {
  const at = (spent) => make({ used5h: 86 }, { spent });
  assert(has(at(79).allowed, 'Sonnet pour les tâches bornées'));
  assert(has(at(80).allowed, 'Haiku seul'));
  assert(has(at(95).refused, 'arrêt') && !has(at(95).allowed, ORDER));
});
test('un relevé impossible ferme la voie, sans estimation', () => {
  assert(has(make({}, { claude: null }).refused, 'Forfait Claude : relevé impossible'));
  assert(has(make({}, { codex: null }).refused, 'Codex : relevé impossible'));
  assert(has(make({ used5h: 86 }, { spent: null }).refused, 'illisible'));
  assert.equal(make({}, { missions: null }).launch, false);
});
test('Codex : seuils et renouvellement', () => {
  const at = (used, reset = now + day) => make({}, { codex: { used, reset } });
  assert(has(at(92).allowed, 'Codex') && has(at(93).refused, 'aucun départ') && has(at(96).refused, 'urgence'));
  assert(has(at(100, now - min).notes, 'renouvelé'));
});
test('machine et livraisons en attente', () => {
  const machineTest = (loadVal, freeGbVal = 20) => make({}, { machine: { load: loadVal, cores: 16, freeGb: freeGbVal } });

  // À 5 Go (sous le seuil de 6 Go), rien ne part
  const rLowMem = machineTest(5, 5);
  assert.equal(rLowMem.launch, false);
  assert(has(rLowMem.refused, 'Mémoire saturée') && has(rLowMem.refused, '5 Go libres'));

  // À une charge de 17 puis de 100 pour 16 cœurs avec 20 Go, le départ est permis et aucun refus ne cite la charge ni les campagnes.
  const r17 = machineTest(17, 20);
  assert.equal(r17.launch, true);
  assert(!r17.refused.some((ref) => ref.toLowerCase().includes('charge') || ref.toLowerCase().includes('campagne')));
  assert(has(r17.notes, 'Une seule campagne de tests lourde à la fois.'));

  const r100 = machineTest(100, 20);
  assert.equal(r100.launch, true);
  assert(!r100.refused.some((ref) => ref.toLowerCase().includes('charge') || ref.toLowerCase().includes('campagne')));
  assert.equal(r100.notes.at(-1), 'Une seule campagne de tests lourde à la fois.');

  assert(make({}, { missions: { waiting: 3, running: 1 } }).launch);
  const late = make({}, { missions: { waiting: 4, running: 1 } });
  assert(late.launch && has(late.refused, '4 livraisons attendent : aucune nouvelle mission qui écrit du code à intégrer. Relectures, relevés, essais et correctifs de ces livraisons partent quand même.'));
});
test('quatre Claude, quatre Codex, quatre OpenCode, douze en tout', () => {
  const at = (claude, codex, opencode) => make({}, { running: { claude, codex, opencode, deepseek: 0, qwen: 0, gemini: 0 } });
  const almost = at(3, 3, 3);
  assert(!has(almost.refused, 'au plus') && has(almost.free, 'Forfait Claude : 1 place libre sur 4') && has(almost.free, 'Codex : 1 place libre sur 4') && has(almost.free, 'OpenCode : 1 place libre en tout'));
  const full = at(4, 0, 0);
  assert(full.launch && has(full.refused, 'Claude : 4 agents') && !has(full.free, 'Forfait Claude') && has(full.free, 'Codex : 4 places libres sur 4') && has(full.free, 'OpenCode : 4 places libres en tout'));
  assert(has(at(0, 4, 0).refused, 'Codex : 4 agents') && has(at(0, 0, 4).refused, 'OpenCode : 4 agents'));
  assert.equal(at(4, 4, 4).launch, false);
  assert.equal(make({}, { running: null }).launch, false);
});
test('DeepSeek passe d’abord, et se signale quand il ne fait rien', () => {
  const at = (deepseek, opencode = deepseek, more = {}) => make({}, { running: { claude: 0, codex: 0, opencode, deepseek, qwen: 0, gemini: 0 }, ...more });
  assert(at(0).allowed[0].startsWith('DeepSeek d') && has(at(0).notes, 'DeepSeek est inactif'));
  assert(!has(at(1).allowed, 'DeepSeek d') && !has(at(1).notes, 'DeepSeek est inactif'));
  assert(!has(at(0, 4).allowed, 'DeepSeek d'));
  const limited = at(0, 0, { freeLimitAt: now - 9 * min });
  assert(has(limited.refused, 'réessayer à 17:01') && !has(limited.allowed, 'DeepSeek d') && !has(limited.notes, 'DeepSeek est inactif'));
  assert(has(at(0, 0, { freeLimitAt: now - 10 * min }).allowed, 'DeepSeek d'));
  assert.equal(parseFreeLimit('timestamp=2026-12-25T10:00:00.000Z Free usage limit reached\ntimestamp=2026-12-25T11:00:00.000Z Free usage limit reached\nautre'), Date.parse('2026-12-25T11:00:00Z'));
  assert.equal(parseFreeLimit('rien'), null);
});
test('Qwen : une seule mission, dans les quatre places d’OpenCode', () => {
  const at = (qwen, opencode) => has(make({}, { running: { claude: 0, codex: 0, opencode, deepseek: 0, qwen, gemini: 0 } }).allowed, 'Qwen');
  assert.deepEqual([at(0, 3), at(1, 1), at(0, 4)], [true, false, false]);
});
test('Gemini : une seule mission, dans les quatre places d’OpenCode et note d’inactivité', () => {
  const at = (gemini, opencode) => has(make({}, { running: { claude: 0, codex: 0, opencode, deepseek: 0, qwen: 0, gemini } }).allowed, 'Gemini');
  assert.deepEqual([at(0, 3), at(1, 1), at(0, 4)], [true, false, false]);

  const rInact = make({}, { running: { claude: 0, codex: 0, opencode: 1, deepseek: 0, qwen: 0, gemini: 0 } });
  assert(has(rInact.notes, 'Gemini est inactif'));

  const rActive = make({}, { running: { claude: 0, codex: 0, opencode: 1, deepseek: 0, qwen: 0, gemini: 1 } });
  assert(!has(rActive.notes, 'Gemini est inactif'));
});

test('Gemini : fin du quota du jour lue dans le journal', () => {
  const start = Date.parse('2026-12-26T01:56:04.485Z');
  const line = 'timestamp=2026-12-26T01:56:04.485Z level=ERROR service=llm * Quota exceeded for metric: generativelanguage, limit: 500, model: gemini-3.5-flash-lite, description: Generate content requests per day limit exceeded on Free Tier. See https://ai.google.dev/gemini-api/docs/rate-limits \nPlease retry in 6h3m55.587158653s.\n ...';
  assert.equal(parseGeminiDay(line), start + 21_835_587);
  assert.equal(parseGeminiDay('timestamp=2026-12-26T02:00:00.000Z level=ERROR model: gemini-3.5-flash-lite, description: Generate content requests per day limit exceeded.\nPlease retry in 45m.\n'), Date.parse('2026-12-26T02:00:00Z') + 45 * min);
  assert.equal(parseGeminiDay('timestamp=2026-12-26T02:00:00.000Z level=ERROR model: gemini-3.5-flash-lite, description: Generate content requests per day limit exceeded. Please retry in 30s.'), Date.parse('2026-12-26T02:00:00Z') + 30_000);
  const last = 'timestamp=2026-12-26T01:00:00.000Z model: gemini-3.5-flash-lite, description: requests per day limit exceeded. Please retry in 1h.\ntimestamp=2026-12-26T03:00:00.000Z model: gemini-3.5-flash-lite, description: requests per day limit exceeded. Please retry in 2h.\n';
  assert.equal(parseGeminiDay(last), Date.parse('2026-12-26T05:00:00Z'));
});

test('Gemini : quota par minute, autre modèle, texte vide ou durée illisible ignorés', () => {
  const minute = 'timestamp=2026-12-26T01:56:04.485Z model: gemini-3.5-flash-lite, description: Generate content requests per minute limit exceeded. Please retry in 30s.';
  const other = 'timestamp=2026-12-26T01:56:04.485Z model: gemini-2.5-pro, description: Generate content requests per day limit exceeded. Please retry in 1h.';
  const unreadable = 'timestamp=2026-12-26T01:56:04.485Z model: gemini-3.5-flash-lite, description: requests per day limit exceeded. Please retry soon.';
  assert.deepEqual([parseGeminiDay(minute), parseGeminiDay(other), parseGeminiDay(''), parseGeminiDay('rien'), parseGeminiDay(unreadable)], [null, null, null, null, null]);
});
test('état des voies', () => {
  const at = (o) => ways({ now, claude: null, codex: null, spent: null, freeLimitAt: null, ...o });
  assert.deepEqual(at({}), { claude: 'inconnu', codex: 'inconnu', api: 'inconnu', deepseek: 'ouvert', gemini: 'ouvert' });
  assert.deepEqual([at({ geminiDayReset: now + min }).gemini, at({ geminiDayReset: now }).gemini], ['pause', 'ouvert']);
  const c = (used5h, usedWeek) => at({ claude: { used5h, usedWeek } }).claude;
  assert.deepEqual([c(84, 85), c(85, 0), c(0, 86), c(91, 0), c(0, 93)], ['ouvert', 'serre', 'serre', 'ferme', 'ferme']);
  assert.deepEqual([at({ codex: { used: 100, reset: now + min } }).codex, at({ codex: { used: 100, reset: now } }).codex], ['ferme', 'renouvele']);
  assert.deepEqual([79, 80, 95].map((spent) => at({ spent }).api), ['ouvert', 'serre', 'ferme']);
});
test('lecture des relevés', () => {
  const text = 'x\nCurrent session: 75% used · 3h of 5h · resets Dec 25, 6:50pm (Europe/Paris)\nCurrent week (all models): 24% used · day 5 of 7 · resets Dec 28, 4pm (Europe/Paris)\n';
  const c = parseClaude(text, now);
  assert.deepEqual(c, { used5h: 75, usedWeek: 24, reset5h: new Date(2026, 11, 25, 18, 50).getTime(), resetWeek: new Date(2026, 11, 28, 16).getTime() });
  assert.equal(parseClaude('erreur', now), null);
  assert.equal(parseReset('Jan 2, 12am', now), new Date(2027, 0, 2).getTime());
  assert.deepEqual(parseMissions('| Run | État |\n|---|---|\n| a | lancé |\n| b | livré 25/12 |\n\n## Bilan\n| c | livré |\n'), { waiting: 1, running: 1 });
});
test('seule la fin d’un journal est lue', () => {
  const file = join(mkdtempSync(join(tmpdir(), 'ventilation-')), 'journal');
  writeFileSync(file, 'début-fin');
  assert.equal(tail(file, 3), 'fin');
  assert.equal(tail(file), 'début-fin');
  rmSync(dirname(file), { recursive: true });
});

const tightRunning = (opencode, deepseek = 0) => ({ claude: 0, codex: 0, opencode, deepseek, qwen: 0, gemini: 0 });
const real = (claude = {}, rest = {}) => make({ used5h: 99, reset5h: now + 130 * min, usedWeek: 43, ...claude }, {
  spent: 3.21, running: tightRunning(1), missions: { waiting: 4, running: 1 }, ...rest,
});

test('cas réel : quatre livraisons attendent, le crédit API part quand même et passe en premier', () => {
  const r = real();
  assert.equal(r.launch, true);
  assert.equal(r.allowed[0], `${ORDER} : 3 places libres. Sonnet pour les tâches bornées que les modèles gratuits ne prennent pas. Les simples attendent Gemini, jamais Haiku.`);
  assert(has(r.allowed.slice(1), 'DeepSeek d'));
  assert(has(r.refused, '4 livraisons attendent'));
});
test('ordre API : forfait serré, fermé sur 5 h ou sur la semaine', () => {
  for (const claude of [{ used5h: 85 }, { used5h: 91 }, { used5h: 10, usedWeek: 93, reset5h: now + min }]) {
    assert(real(claude).allowed[0].startsWith(ORDER));
  }
});
test('ordre API : pas à 30 min ou moins du renouvellement', () => {
  assert(!has(real({ reset5h: now + 20 * min }).allowed, ORDER));
  assert(!has(real({ reset5h: now + 20 * min }).refused, 'places d’OpenCode'));
});
test('ordre API : Haiku seul à 80 $, arrêt à 95 $ ou budget illisible', () => {
  assert.equal(real({}, { spent: 80 }).allowed[0], `${ORDER} : 3 places libres. Haiku seul (budget).`);
  assert(!has(real({}, { spent: 95 }).allowed, ORDER) && has(real({}, { spent: 95 }).refused, 'arrêt'));
  assert(!has(real({}, { spent: null }).allowed, ORDER) && has(real({}, { spent: null }).refused, 'illisible'));
});
test('ordre API : places prises ou agents illisibles', () => {
  assert(real({}, { running: tightRunning(3) }).allowed[0].startsWith(`${ORDER} : 1 place libre.`));
  for (const running of [tightRunning(4), null]) {
    const r = real({}, { running });
    assert(!has(r.allowed, ORDER) && has(r.refused, 'places d’OpenCode sont prises'));
  }
  assert.equal(real({}, { running: null }).launch, false);
});
test('mémoire insuffisante ou registre illisible : rien ne part', () => {
  assert.equal(real({}, { machine: { load: 5, cores: 16, freeGb: 5 } }).launch, false);
  assert.equal(real({}, { missions: null }).launch, false);
});
test('Gemini épuisé : l’ordre API le dit, sans phrase Gemini ni note d’inactivité', () => {
  const until = new Date(now + 6 * 60 * min).toLocaleTimeString('fr-FR', { timeStyle: 'short' });
  const r = real({}, { geminiDayReset: now + 6 * 60 * min });
  assert.equal(r.allowed[0], `${ORDER} : 3 places libres. Sonnet pour les tâches bornées, Haiku pour les simples, Gemini étant épuisé jusqu'à ${until}.`);
  assert(!has(r.allowed, 'Gemini, gratuit') && !has(r.notes, 'Gemini est inactif'));
  assert(has(r.refused, `Gemini : quota du jour épuisé, retour à ${until}.`));
});
test('Gemini : quota du jour renouvelé, l’heure passée ne bloque plus', () => {
  const r = real({}, { geminiDayReset: now - min });
  assert.equal(r.allowed[0], `${ORDER} : 3 places libres. Sonnet pour les tâches bornées que les modèles gratuits ne prennent pas. Les simples attendent Gemini, jamais Haiku.`);
  assert(!has(r.refused, 'Gemini : quota') && has(make({}, { geminiDayReset: now - min }).allowed, 'Gemini, gratuit'));
});

const idle = { claude: 0, codex: 0, opencode: 0, deepseek: 0, qwen: 0, gemini: 0 };
const ways_ = (lines) => lines.map((l) => l.split(' : ')[0]);

test('places libres : une ligne par voie ouverte, sans la note d’avant', () => {
  const r = make({}, { running: idle });
  assert.deepEqual(ways_(r.free), ['Forfait Claude', 'Codex', 'Images et voix par l\'API', 'DeepSeek', 'Gemini', 'Qwen']);
  assert(!has(r.notes, 'Places libres') && !has([...r.allowed, ...r.notes], 'indépendants'));
  assert.equal(r.reminder, REMINDER);
  assert.equal(REMINDER, 'À écrire dans la conversation, au lancement et à l’intégration : ce relevé, la charge estimée puis réelle, la suite de chaque place libre.');
});
test('places libres : Claude par l’API seulement quand le script l’ouvre', () => {
  assert(!has(make({}, { running: idle }).free, 'Claude par l\'API'));
  const tight = make({ used5h: 86 }, { running: idle });
  assert(has(tight.free, 'Claude par l\'API : 4 places libres (OpenCode : 4 places libres en tout).') && has(tight.free, 'exige Opus seulement'));
  const over = make({ used5h: 91 }, { running: idle });
  assert(!has(over.free, 'Forfait Claude') && has(over.free, 'Claude par l\'API'));
  for (const rest of [{ spent: 95 }, { spent: null }]) assert(!has(make({ used5h: 91 }, { running: idle, ...rest }).free, 'Claude par l\'API'));
});
test('places libres : une voie fermée n’y figure pas, sa raison reste dans les refus', () => {
  const r = make({}, {
    running: idle, claude: null, codex: { used: 100, reset: now + day }, media: { used: 19.76, limit: 20 },
    freeLimitAt: now - min, geminiDayReset: now + 60 * min,
  });
  assert.deepEqual(ways_(r.free), ['Qwen']);
  for (const reason of ['Forfait Claude : relevé impossible', 'Codex : 0 % restants', 'Images et voix par l\'API : 19.76 $ sur 20 sur sept jours', 'DeepSeek : limite gratuite', 'Gemini : quota du jour']) assert(has(r.refused, reason), reason);
  const busy = make({}, { running: { claude: 4, codex: 4, opencode: 3, deepseek: 1, qwen: 1, gemini: 1 } });
  assert.deepEqual(ways_(busy.free), ['Images et voix par l\'API']);
});
test('places libres : Codex renouvelé à relever, illisible absent', () => {
  assert(has(make({}, { codex: { used: 100, reset: now - min } }).free, 'Codex : 4 places libres sur 4, forfait renouvelé'));
  assert(!has(make({}, { codex: null }).free, 'Codex'));
});
test('images et voix : ouvertes à partir de 0,25 $ libres', () => {
  const at = (media) => make({}, { media });
  assert(has(at({ used: 19.75, limit: 20 }).free, 'Images et voix par l\'API : 0.25 $ libres sur sept jours.'));
  const short = at({ used: 19.750001, limit: 20 });
  assert(!has(short.free, 'Images et voix') && !has(short.allowed, 'Images et voix') && has(short.refused, 'moins de 0.25 $ libres'));
  assert(!has(at({ used: 20.3, limit: 20 }).free, 'Images et voix'));
  const unread = at(null);
  assert(unread.launch && !has(unread.free, 'Images et voix') && has(unread.refused, 'audiovisuel : relevé impossible'));
});
test('places libres : aucune ligne sous 6 Go, ni quand rien ne doit partir', () => {
  for (const rest of [{ machine: { load: 1, cores: 16, freeGb: 5.9 } }, { running: null }, { missions: null }]) assert.deepEqual(make({}, rest).free, [], JSON.stringify(rest));
  assert(make({}, { machine: { load: 1, cores: 16, freeGb: 6 } }).free.length);
});
test('aucun conseil de durée maximale ni d’arrêt d’une mission', () => {
  const cases = [make(), make({ used5h: 75 }), make({ used5h: 86 }), make({ used5h: 91 }), make({}, { spent: 95, codex: { used: 100, reset: now - min } })];
  const said = cases.flatMap((r) => [...r.allowed, ...r.refused, ...r.notes, ...r.free, r.reminder]).join('\n');
  assert.doesNotMatch(said, /durée|mission courte|missions courtes|minutes au plus|arrêter|interrompre|tuer|timeout/i);
});
test('registre audiovisuel : lu dans ATG_MEDIA_HOME, sept jours seulement, illisible sans planter', async () => {
  const home = mkdtempSync(join(tmpdir(), 'ventilation-media-')), ledger = join(home, 'ledger.jsonl');
  const line = (id, ago, microUsd) => `${JSON.stringify({ type: 'reserve', id, at: new Date(Date.now() - ago).toISOString(), microUsd })}\n`;
  try {
    assert.deepEqual(await readMedia({ ATG_MEDIA_HOME: home }), { used: 0, limit: 20 });
    writeFileSync(ledger, line('a', 8 * day, 5_000_000) + line('b', day, 1_500_000));
    assert.deepEqual(await readMedia({ ATG_MEDIA_HOME: home }), { used: 1.5, limit: 20 });
    writeFileSync(ledger, 'abîmé\n');
    assert.equal(await readMedia({ ATG_MEDIA_HOME: home }), null);
    rmSync(ledger);
    mkdirSync(ledger);
    assert.equal(await readMedia({ ATG_MEDIA_HOME: home }), null);
  } finally { rmSync(home, { recursive: true, force: true }); }
});
