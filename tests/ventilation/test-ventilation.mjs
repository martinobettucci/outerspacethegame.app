// @spec docs/BACKLOG.md#O6-98 | docs/BACKLOG.md#O6-89 | docs/BACKLOG.md#O6-86 | docs/BACKLOG.md#O6-87 | docs/BACKLOG.md#O6-84 | docs/BACKLOG.md#O6-80 | docs/BACKLOG.md#O6-69 | docs/BACKLOG.md#O6-70 | docs/BACKLOG.md#O6-55 | docs/BACKLOG.md#O6-57 | docs/BACKLOG.md#O6-63 | docs/BACKLOG.md#O6-67 | docs/BACKLOG.md#O6-77 | docs/BACKLOG.md#O6-79 | docs/DAT.md §14.75
// @verifies docs/BACKLOG.md#O6-98 | docs/BACKLOG.md#O6-89 | docs/BACKLOG.md#O6-86 | docs/BACKLOG.md#O6-87 | docs/BACKLOG.md#O6-84 | docs/BACKLOG.md#O6-80 | docs/BACKLOG.md#O6-69 | docs/BACKLOG.md#O6-70 | docs/BACKLOG.md#O6-55 | docs/BACKLOG.md#O6-57 | docs/BACKLOG.md#O6-63 | docs/BACKLOG.md#O6-67 | docs/BACKLOG.md#O6-77 | docs/BACKLOG.md#O6-79 | docs/DAT.md §14.75, §14.105 | CLAUDE_PROJECT.md
// Lancer : node --test tests/ventilation/test-ventilation.mjs
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { cpSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { apiReason, projectRoot, readApi } from '../../scripts/ventilation.mjs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { test } from 'node:test';
import { agentLine, decide, parseClaude, parseFreeLimit, parseGeminiDay, parseMissions, parseReset, readMedia, readRunning, REMINDER, tail, ways } from '../../scripts/ventilation.mjs';

const now = new Date(2026, 11, 25, 17, 0).getTime(), min = 60_000, day = 1440 * min;
const make = (claude = {}, rest = {}) => decide({
  now, claude: { used5h: 40, reset5h: now + 120 * min, usedWeek: 50, resetWeek: now + 3.5 * day, ...claude },
  codex: { used: 50, reset: now + day }, spent: 3, spentWeek: 2, media: { used: 3, advice: 20 }, purse: { to: now + day, limit: 100, spent: 0, left: 100 }, machine: { load: 5, cores: 16, freeGb: 20 }, missions: { waiting: 0, running: 2 }, running: { claude: 2, codex: 0, opencode: 1, deepseek: 0, qwen: 0, gemini: 0 }, ...rest,
});
const has = (list, text) => list.some((l) => l.includes(text));
const ORDER = 'À LANCER MAINTENANT par l\'API (OpenCode)';

test('Claude API : 15 à minuit à Paris, huit dates et retour prudent après le nouvel an', async (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'api-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  writeFileSync(join(dir, 'opencode'), `#!/bin/bash
[[ $1 == stats && $TZ == Europe/Paris ]] || exit 1
n=\${!#}
echo "$n" >> "$PATH/calls"
if (( n > 8 )); then cost=65
elif (( n >= 6 )); then cost=$WEEK
else cost=12; fi
echo '{"range":{"from":0},"models":[{"model":{"providerID":"anthropic"},"cost":'"\$cost"'},{"model":{"providerID":"openai"},"cost":90}]}'
`, { mode: 0o700 });
  const read = async (iso, WEEK = '19.99') => {
    writeFileSync(join(dir, 'calls'), '');
    return readApi(Date.parse(iso), { PATH: dir, WEEK });
  };
  const calls = () => readFileSync(join(dir, 'calls'), 'utf8').trim().split('\n').map(Number).sort((a, b) => a - b);
  const before = await read('2027-01-14T22:59:59Z');
  assert.equal(before.monthReturn, Date.parse('2027-01-14T23:00Z'));
  assert.deepEqual(calls(), [8, 31]);
  const after = await read('2027-01-14T23:00Z');
  assert.deepEqual(calls(), [1, 8]);
  assert.deepEqual([after.spent, after.spentWeek], [12, 19.99]);
  assert(has(make({ used5h: 91 }, after).allowed, ORDER));
  const summer = await read('2027-06-14T22:00Z');
  assert.equal(summer.monthReturn, Date.parse('2027-07-14T22:00Z'));
  assert.deepEqual(calls(), [1, 8]);
  const protection = { ...after, spent: 80 };
  assert.match(apiReason(protection), /Sonnet fermé.*15 février/);
  assert.equal(ways(protection).api, 'serre');
  for (const amount of ['20', '20.01']) {
    const api = await read('2026-12-30T12:00Z', amount);
    assert.deepEqual(calls(), [5, 6, 7, 8, 16]);
    assert.equal(api.weekReturn, Date.parse('2027-01-01T23:00Z'));
    const result = make({ used5h: 91 }, api);
    assert(!has(result.allowed, ORDER));
    assert(has(result.refused, 'sept jours atteinte ; retour le 2 janvier au plus tôt'));
    for (const spent of [95, 95.01, 100, 100.01]) {
      assert.match(apiReason({ ...api, spent }), /mensuel.*sept jours.*15 janvier/);
      assert(!has(make({ used5h: 91 }, { ...api, spent }).allowed, ORDER));
    }
  }
  for (const cost of ['null', '-1', '"20"', 'invalide']) {
    const api = await read('2026-12-30T12:00Z', cost);
    assert.equal(api.spentWeek, null);
    assert.equal(ways(api).api, 'inconnu');
    assert(!has(make({ used5h: 91 }, api).allowed, ORDER));
  }
});

test('forfait à l’aise : forfait ouvert, crédit API non proposé', () => {
  const r = make();
  assert(r.launch && has(r.allowed, 'Opus pour le difficile') && !has(r.allowed, ORDER));
  assert(has(r.notes, 'au rythme'));
  assert(!has(r.allowed, ORDER));
});
test('au-delà de 75 %, plus de longue mission, toujours pas de crédit API', () => {
  assert(!has(make({ used5h: 75 }).allowed, 'aucune longue mission'));
  const r = make({ used5h: 75.01 });
  assert(has(r.allowed, 'aucune longue mission') && !has(r.allowed, ORDER));
});
test('à partir de 85 % loin du renouvellement, OpenCode s’ouvre', () => {
  assert(!has(make({ used5h: 84 }).allowed, ORDER));
  assert(has(make({ used5h: 85 }).allowed, ORDER));
});
test('près du renouvellement, lancer sans attendre', () => {
  const r = make({ used5h: 95, reset5h: now + 30 * min });
  assert(!has(r.notes, 'attendre') && has(r.allowed, ORDER) && has(r.refused, 'aucun départ'));
  assert(has(make({ used5h: 95, reset5h: now + 31 * min }).allowed, ORDER));
});
test('90 % permet encore, au-delà refuse', () => {
  assert(has(make({ used5h: 90 }).allowed, 'Opus pour le difficile'));
  assert(has(make({ used5h: 91 }).refused, 'aucun départ'));
});
test('semaine presque finie : le renouvellement des cinq heures n’y change rien', () => {
  const r = make({ usedWeek: 86, used5h: 10, reset5h: now + min });
  assert(has(r.allowed, 'Opus pour le difficile') && has(r.allowed, ORDER));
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
  assert(!has(at(80).allowed, ORDER) && has(at(80).refused, 'Sonnet fermé') && has(at(80).allowed, 'Sonnet pour les tâches bornées'));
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
  assert(has(at(92).allowed, 'Codex') && has(at(93).refused, 'aucun départ') && has(at(96).refused, 'Ne plus solliciter'));
  assert(has(at(100, now - min).notes, 'renouvelé'));
});
test('machine et livraisons en attente', () => {
  const machineTest = (loadVal, freeGbVal = 20) => make({}, { machine: { load: loadVal, cores: 16, freeGb: freeGbVal, neededGb: 6 } });

  // À 5 Go (besoin estimé à 6 Go), rien ne part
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

  assert(has(make({}, { missions: { waiting: 3, running: 1 } }).refused, '3 livraisons à intégrer'));
  const late = make({}, { missions: { waiting: 4, running: 1 } });
  assert(late.launch && has(late.refused, '4 livraisons à intégrer maintenant. Relire, tester et publier avant de réutiliser chaque place.'));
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
  const limited = at(0, 0, { freeLimitAt: now - 59 * min });
  assert(has(limited.refused, 'passer immédiatement au suivant') && !has(limited.allowed, 'DeepSeek d') && !has(limited.notes, 'DeepSeek est inactif'));
  assert(!has(at(0, 0, { freeLimitAt: now - 60 * min }).allowed, 'DeepSeek d'));
  assert(has(at(0, 0, { freeLimitAt: now - 60 * min, freeSuccessAt: now }).allowed, 'DeepSeek d'));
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
  const at = (o) => ways({ now, claude: null, codex: null, spent: null, spentWeek: 2, freeLimitAt: null, ...o });
  assert.deepEqual(at({}), { claude: 'inconnu', codex: 'inconnu', api: 'inconnu', deepseek: 'ouvert', gemini: 'ouvert', codexApi: 'ferme' });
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

test('cas réel : quatre livraisons attendent, le crédit API part quand même après le gratuit', () => {
  const r = real();
  assert.equal(r.launch, true);
  assert.equal(orders(r)[0], `${ORDER} : 3 places libres. Sonnet pour les tâches bornées que les modèles gratuits ne prennent pas.`);
  assert(r.allowed[0].startsWith('DeepSeek d'));
  assert(has(r.refused, '4 livraisons à intégrer'));
});
test('ordre API : forfait serré, fermé sur 5 h ou sur la semaine', () => {
  for (const claude of [{ used5h: 85 }, { used5h: 91 }, { used5h: 10, usedWeek: 93, reset5h: now + min }]) {
    assert(orders(real(claude)).length === 1);
  }
});
test('ordre API : même à 30 min ou moins du renouvellement', () => {
  assert(has(real({ reset5h: now + 20 * min }).allowed, ORDER));
  assert(!has(real({ reset5h: now + 20 * min }).refused, 'places d’OpenCode'));
});
test('ordre API : Haiku seul à 80 $, arrêt à 95 $ ou budget illisible', () => {
  assert.equal(orders(real({}, { spent: 80, geminiFailures: 2 }))[0], `${ORDER} : 3 places libres. Haiku pour les tâches simples.`);
  assert.deepEqual(orders(real({}, { spent: 80, geminiFailures: 1 })), []);
  assert(!has(real({}, { spent: 95 }).allowed, ORDER) && has(real({}, { spent: 95 }).refused, 'arrêt'));
  assert(!has(real({}, { spent: null }).allowed, ORDER) && has(real({}, { spent: null }).refused, 'illisible'));
});
test('ordre API : places prises ou agents illisibles', () => {
  assert(orders(real({}, { running: tightRunning(3) }))[0].startsWith(`${ORDER} : 1 place libre.`));
  for (const running of [tightRunning(4), null]) {
    const r = real({}, { running });
    assert(!has(r.allowed, ORDER) && has(r.refused, running ? 'places d’OpenCode sont prises' : 'Agents en cours illisibles'));
  }
  assert.equal(real({}, { running: null }).launch, false);
});
test('mémoire insuffisante ou registre illisible : rien ne part', () => {
  assert.equal(real({}, { machine: { load: 5, cores: 16, freeGb: 5, neededGb: 6 } }).launch, false);
  assert.equal(real({}, { missions: null }).launch, false);
});
test('Gemini épuisé : l’ordre API le dit, sans phrase Gemini ni note d’inactivité', () => {
  const until = new Date(now + 6 * 60 * min).toLocaleTimeString('fr-FR', { timeStyle: 'short' });
  const r = real({}, { geminiDayReset: now + 6 * 60 * min });
  assert.equal(orders(r)[0], `${ORDER} : 3 places libres. Sonnet pour les tâches bornées que les modèles gratuits ne prennent pas, Haiku pour les tâches simples.`);
  assert(!has(r.allowed, 'Gemini, gratuit') && !has(r.notes, 'Gemini est inactif'));
  assert(has(r.refused, `Gemini : quota du jour épuisé, retour à ${until}.`));
});
test('Gemini : quota du jour renouvelé, l’heure passée ne bloque plus', () => {
  const r = real({}, { geminiDayReset: now - min });
  assert.equal(orders(r)[0], `${ORDER} : 3 places libres. Sonnet pour les tâches bornées que les modèles gratuits ne prennent pas.`);
  assert(!has(r.refused, 'Gemini : quota') && has(make({}, { geminiDayReset: now - min }).allowed, 'Gemini, gratuit'));
});

const idle = { claude: 0, codex: 0, opencode: 0, deepseek: 0, qwen: 0, gemini: 0 };
const ways_ = (lines) => lines.map((l) => l.split(' : ')[0]);

test('places libres : une ligne par voie ouverte, sans la note d’avant', () => {
  const r = make({}, { running: idle });
  assert.deepEqual(ways_(r.free), ['DeepSeek', 'Gemini', 'Qwen', 'Forfait Claude', 'Codex']);
  assert(!has(r.notes, 'Places libres') && !has([...r.allowed, ...r.notes], 'indépendants'));
  assert.equal(r.reminder, REMINDER);
  assert.equal(REMINDER, 'À écrire dans la conversation, au lancement et à l’intégration : ce relevé, la charge estimée puis réelle, la suite de chaque place libre.');
});
test('places libres : Claude par l’API seulement quand le script l’ouvre', () => {
  assert(!has(make({}, { running: idle }).free, 'Claude par l\'API'));
  const tight = make({ used5h: 86 }, { running: idle });
  assert(has(tight.free, 'Claude par l\'API : 4 places libres (OpenCode : 4 places libres en tout).') && has(tight.allowed, 'Opus pour le difficile, aucune longue mission Opus'));
  const over = make({ used5h: 90 }, { running: idle });
  assert(has(over.free, 'Forfait Claude') && has(over.free, 'Claude par l\'API'));
  const closed = make({ used5h: 91 }, { running: idle });
  assert(!has(closed.free, 'Forfait Claude') && has(closed.free, "Claude par l'API"));
  for (const rest of [{ spent: 95 }, { spent: null }]) assert(!has(make({ used5h: 91 }, { running: idle, ...rest }).free, 'Claude par l\'API'));
});
test('places libres : une voie fermée n’y figure pas, sa raison reste dans les refus', () => {
  const r = make({}, {
    running: idle, claude: null, codex: { used: 100, reset: now + day }, media: { used: 20, advice: 20 },
    freeLimitAt: now - min, geminiDayReset: now + 60 * min,
  });
  // La semaine au repère ne ferme pas les images et voix.
  assert.deepEqual(ways_(r.free), ['Qwen', "Claude par l'API", 'Codex par OpenCode', "Images et voix par l'API"]);
  for (const reason of ['Forfait Claude : relevé impossible', 'Codex : 0 % restants', 'DeepSeek : limite gratuite', 'Gemini : quota du jour']) assert(has(r.refused, reason), reason);
  assert(!has(r.refused, 'Images et voix'));
  const busy = make({}, { running: { claude: 4, codex: 4, opencode: 3, deepseek: 1, qwen: 1, gemini: 1 }, codex: { used: 95, reset: now + day } });
  // Quatre places Claude prises : la dernière place d'OpenCode va à Claude par l'API.
  assert.deepEqual(ways_(busy.free), ['Claude par l\'API', 'Codex par OpenCode', 'Images et voix par l\'API']);
  assert(has(busy.free, 'Claude par l\'API : 1 place libre'));
});
test('places libres : Codex renouvelé à relever, illisible absent', () => {
  assert(has(make({}, { codex: { used: 100, reset: now - min } }).free, 'Codex : 4 places libres sur 4, forfait renouvelé'));
  assert(!has(make({}, { codex: null }).free, 'Codex : '));
});
test('images et voix : la bourse seule décide, même sous 0,25 $, la semaine ne ferme rien', () => {
  const at = (left, used = 3) => make({}, { codex: { used: 95, reset: now + day }, media: { used, advice: 20 }, purse: { to: now + day, limit: 100, spent: 100 - left, left } });
  assert(has(at(0.25, 45).free, "Images et voix par l'API : 0.25 $ libres dans la bourse OpenAI."));
  const short = at(0.249999, 45);
  assert(has(short.free, '0.249999 $ libres') && has(short.allowed, 'Vérifier la réservation') && !has(short.refused, 'Images et voix'));
  for (const left of [0, -0.3]) assert(!has(at(left, 0).free, 'Images et voix') && has(at(left, 0).refused, 'bourse OpenAI épuisée'));
  const unread = make({}, { codex: { used: 95, reset: now + day }, media: null });
  assert(unread.launch && !has(unread.free, 'Images et voix') && has(unread.refused, 'audiovisuel : relevé impossible'));
});

test('images et voix : Codex ouvert, renouvelé ou fermé', () => {
  const at = (used, reset) => {
    const r = make({}, { codex: { used, reset } });
    return { line: r.allowed.find((l) => l.startsWith('Images et voix')), free: has(r.free, 'Images et voix') };
  };
  const open = at(50, now + day), renewed = at(100, now - min), closed = at(95, now + day);
  assert(open.line === undefined && has(make().free, 'Codex') && !open.free);
  assert(renewed.line === undefined && has(make({}, { codex: { used: 100, reset: now - min } }).free, 'forfait renouvelé') && !renewed.free);
  assert(closed.line.endsWith(' par scripts/media-gen.mjs.') && closed.free);
});
test('places libres : aucune ligne si le besoin dépasse la mémoire disponible, ni quand rien ne doit partir', () => {
  for (const rest of [{ machine: { load: 1, cores: 16, freeGb: 5.9, neededGb: 6 } }, { running: null }, { missions: null }]) assert.deepEqual(make({}, rest).free, [], JSON.stringify(rest));
  assert(make({}, { machine: { load: 1, cores: 16, freeGb: 6, neededGb: 6 } }).free.length);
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
    assert.deepEqual(await readMedia({ ATG_MEDIA_HOME: home }), { used: 0, advice: 20 });
    writeFileSync(ledger, line('a', 8 * day, 5_000_000) + line('b', day, 1_500_000));
    assert.deepEqual(await readMedia({ ATG_MEDIA_HOME: home }), { used: 1.5, advice: 20 });
    writeFileSync(ledger, 'abîmé\n');
    assert.equal(await readMedia({ ATG_MEDIA_HOME: home }), null);
    rmSync(ledger);
    mkdirSync(ledger);
    assert.equal(await readMedia({ ATG_MEDIA_HOME: home }), null);
  } finally { rmSync(home, { recursive: true, force: true }); }
});

const FOUR = 'Raison : les quatre places Claude sont prises.', PAUSED = 'Raison : DeepSeek est à sa limite.';
/** Forfait à l'aise, sauf indication. */
const launch = ({ claude = 0, opencode = 0, plan = {}, ...rest } = {}) => make(plan, { running: { ...idle, claude, opencode }, ...rest });
const orders = (r) => r.allowed.filter((l) => l.startsWith(ORDER));
const limit = { freeLimitAt: now - min };
const BASE = `${ORDER} : 4 places libres. Sonnet pour les tâches bornées que les modèles gratuits ne prennent pas.`;

test('ordre API : quatre places Claude prises, forfait à l’aise', () => {
  const r = launch({ claude: 4 });
  assert.deepEqual(orders(r), [`${BASE} ${FOUR}`]);
  assert.equal(r.allowed[0].startsWith('DeepSeek d'), true);
  assert.equal(r.allowed[3], orders(r)[0]);
  assert(has(r.free, 'Claude par l\'API : 4 places libres'));
});
test('ordre API : DeepSeek en pause seul', () => {
  const r = launch({ claude: 3, ...limit });
  assert.deepEqual(orders(r), [`${BASE} ${PAUSED}`]);
  assert(has(r.free, 'Claude par l\'API'));
});
test('ordre API : les deux raisons, un seul ordre, aussi avec un forfait serré', () => {
  for (const plan of [{}, { used5h: 86 }, { used5h: 91 }]) assert.deepEqual(orders(launch({ claude: 4, plan, ...limit })), [`${BASE} ${FOUR} ${PAUSED}`]);
});
test('ordre API : près du renouvellement, les deux nouveaux cas n’attendent pas', () => {
  const plan = { used5h: 95, reset5h: now + 20 * min };
  for (const rest of [{ claude: 4 }, limit]) {
    const r = launch({ plan, ...rest });
    assert.equal(orders(r).length, 1);
    assert(!has(r.notes, 'attendre'));
  }
  const alone = launch({ plan });
  assert(orders(alone).length === 1 && !has(alone.notes, 'attendre'));
});
test('ordre API : budget atteint ou illisible, aucun ordre', () => {
  for (const spent of [95, null]) {
    const r = launch({ claude: 4, spent, ...limit });
    assert(!orders(r).length && !has(r.free, 'Claude par l\'API') && has(r.refused, 'Crédit API'));
  }
});
test('ordre API : OpenCode plein, aucun ordre', () => {
  const r = launch({ claude: 4, opencode: 4, ...limit });
  assert(!orders(r).length && has(r.refused, 'places d’OpenCode sont prises'));
});
test('ordre API : mémoire insuffisante ou registre illisible, aucun ordre', () => {
  for (const rest of [{ machine: { load: 1, cores: 16, freeGb: 5, neededGb: 6 } }, { missions: null }]) {
    assert(!orders(make({}, { running: { ...idle, claude: 4 }, ...limit, ...rest })).length, JSON.stringify(rest));
  }
  // Agents illisibles : ce n'est pas « places prises ».
  const unread = make({}, { running: null });
  assert(!orders(unread).length && !has(unread.refused, 'Crédit API'));
});
test('ordre API : ni places prises ni DeepSeek en pause, aucun ordre ni raison', () => {
  const r = launch({ claude: 3, freeLimitAt: now - 60 * min, freeSuccessAt: now });
  assert(!orders(r).length && !has(r.free, 'Claude par l\'API'));
  assert(!has(launch({ plan: { used5h: 86 } }).allowed, 'Raison'));
});

test('un seul relevé manque, les autres voies restent disponibles', () => {
  for (const extra of [{}, limit, { running: { ...idle, claude: 4 } }]) {
    const r = make({}, { claude: null, ...extra });
    assert.equal(orders(r).length, 1);
    assert(!has(r.free, 'Forfait Claude') && has(r.free, 'Codex'));
  }
  for (const spent of [null, 95, 100, NaN]) {
    const r = make({ used5h: 87 }, { spent });
    assert(!orders(r).length && has(r.allowed, 'Sonnet pour les tâches bornées'));
  }
});

test('Gemini occupé, quota et deux échecs, même protection sur les deux voies', () => {
  const running = { ...idle, opencode: 1, gemini: 1 };
  for (const used5h of [40, 85]) {
    for (const geminiFailures of [0, 1, 2]) {
      const r = make({ used5h }, { running, geminiFailures });
      const line = r.allowed.find((l) => l.includes('Haiku pour les tâches simples'));
      assert.equal(Boolean(line), geminiFailures >= 2);
      if (line) assert.equal(line.startsWith(ORDER), used5h === 85);
    }
    const daily = make({ used5h }, { running, geminiDayReset: now + min });
    assert(has(daily.allowed, 'Haiku pour les tâches simples'));
  }
});

test('une livraison retient sa place dès la première et laisse les autres libres', () => {
  const jobs = Array.from({ length: 3 }, () => ({ tool: 'claude', state: 'cours' }));
  jobs.push({ tool: 'claude', state: 'livre', note: 'livré' });
  const r = make({}, { running: readRunning({ jobs }), missions: { waiting: 1 } });
  assert(has(r.refused, '1 livraison') && !has(r.free, 'Forfait Claude'));
  assert(has(r.free, 'Codex') && has(r.free, 'DeepSeek') && has(r.free, "Claude par l'API"));
  jobs.pop();
  assert(has(make({}, { running: readRunning({ jobs }) }).free, 'Forfait Claude : 1 place libre'));
});

test('aucune place utilisable, aucun ordre contradictoire', () => {
  const r = make({ used5h: 91 }, { running: { ...idle, opencode: 4, codex: 4 } });
  assert.equal(r.launch, false);
  assert.deepEqual([...r.allowed, ...r.free], []);
  assert(!has(r.notes, 'inactif'));
  assert(make({}, { machine: { freeGb: 1, neededGb: 0.4 } }).launch);
  assert(!make({}, { machine: { freeGb: 0 } }).launch);
});

test('la semaine avance sans écart arbitraire de dix points', () => {
  assert(has(make({ usedWeek: 49 }).notes, 'Claude : semaine en retard'));
  assert(has(make({ usedWeek: 51 }).notes, 'Claude : semaine en avance'));
});

test('registre absent ou abîmé et forfait Codex inconnu, aucun paiement média par défaut', () => {
  assert.equal(parseMissions('texte sans registre'), null);
  const r = make({}, { codex: null });
  assert(!has(r.allowed, 'Images et voix') && has(r.refused, 'audiovisuel : forfait inconnu'));
  assert.throws(() => make({}, { geminiFailures: 1.5 }), /invalide/);
});

test('26 décembre, 18 h 38 : trois places communes et 90 dollars libres, un seul ordre', () => {
  const running = { ...idle, claude: 4, opencode: 1, gemini: 1 };
  const r = make({ reset5h: now + min }, { running, spent: 10, ...limit });
  assert.deepEqual(orders(r), [`${ORDER} : 3 places libres. Sonnet pour les tâches bornées que les modèles gratuits ne prennent pas. ${FOUR} ${PAUSED}`]);
  assert(!has(r.free, 'Forfait Claude') && !has(r.free, 'Gemini') && !has(r.free, 'DeepSeek'));
  assert(has(r.free, 'Qwen') && !has(r.allowed, 'Haiku'));
});

test('deux forfaits fermés, les gratuits et le crédit restent utilisables', () => {
  const r = make({ usedWeek: 94 }, { codex: { used: 97, reset: now + day } });
  assert.deepEqual(ways_(r.free), ['DeepSeek', 'Gemini', 'Qwen', "Claude par l'API", 'Codex par OpenCode', "Images et voix par l'API"]);
  assert(!has(r.allowed, 'Opus'));
});

test('DeepSeek : dater le dernier refus et essayer le retour sans bloquer le travail prêt', () => {
  const r = make({}, { freeLimitAt: now - 23 * min });
  assert.match(r.refused.join(' '), /DeepSeek .*dernier refus le .*16:37/);
  assert(has(r.notes, 'essai de retour de DeepSeek avec une autre tâche utile. Lancer toute tâche prête immédiatement, sans délai'));
  assert.equal(orders(r).length, 1);
});

test('les livraisons occupent deux places OpenCode dans le relevé et le refus', () => {
  const running = { ...idle, opencode: 2, delivered: { opencode: 2 } };
  const r = make({ used5h: 85 }, { running, missions: { waiting: 2 } });
  const count = '2 en cours sur 4, 2 places retenues par des livraisons à intégrer';
  assert(agentLine(running).includes('opencode ' + count));
  assert(has(r.refused, `les places d’OpenCode sont prises (${count})`));
  assert.deepEqual(orders(r), []);
});

test('Codex par OpenCode : au-delà de 85 %, fermé ou illisible, avec une place et 10 $', () => {
  const at = (rest) => make({}, rest);
  const open = (r) => has(r.free, 'Codex par OpenCode') && has(r.allowed, 'openai/gpt-6.3-astra#medium');
  const plan = (used, reset = now + day) => ({ codex: { used, reset } });
  assert(!open(at(plan(85))) && has(at(plan(85)).refused, 'le forfait Codex d’abord'));
  assert(open(at(plan(85.01))) && has(at(plan(86)).allowed, 'développement passe par OpenCode'));
  assert(open(at(plan(100))) && open(at({ codex: null })));
  assert(!open(at(plan(100, now - min))), 'forfait renouvelé');
  const purse = (left) => ({ ...plan(90), purse: { to: now + day, limit: 35, spent: 35 - left, left } });
  assert(open(at(purse(10))) && !open(at(purse(9.99))) && has(at(purse(9.99)).refused, 'moins de 10 $'));
  for (const closed of [null, { to: now, limit: 35, closed: 'compte OpenCode illisible' }]) {
    const r = at({ ...plan(100), purse: closed });
    assert(!open(r) && has(r.refused, 'bourse OpenAI fermée') && has(r.refused, 'Images et voix par l\'API : bourse OpenAI fermée'));
    assert(!has(r.free, 'Images et voix'));
  }
  const busy = (opencode, held = 0) => ({ ...plan(90), running: { claude: 0, codex: 4, opencode, delivered: { opencode: held }, deepseek: 0, qwen: 0, gemini: 0 } });
  assert(open(at(busy(3))), 'une place Codex prise ne compte pas');
  assert(!open(at(busy(4))) && !open(at(busy(2, 2))));
});

test('images et voix : le reste annoncé est celui de la bourse, le repère dépassé est dit', () => {
  const at = (left, used) => make({}, { codex: { used: 95, reset: now + day }, media: { used, advice: 20 }, purse: { to: now + day, limit: 35, spent: 35 - left, left } });
  const said = 'Repère conseillé de 20 $ sur sept jours dépassé';
  assert(has(at(30, 3).free, "Images et voix par l'API : 30 $ libres dans la bourse OpenAI."));
  assert(!has(at(30, 20).free, said) && !has(at(30, 20).allowed, said));
  const over = at(30, 20.000001);
  for (const list of [over.free, over.allowed]) assert(has(list, `30 $ libres dans la bourse OpenAI. ${said} : 20.000001 $.`));
  assert(!has(over.refused, 'Images et voix') && !has([...over.free, ...over.allowed, ...over.refused], 'plafond des images'));
  assert(has(at(0, 25).refused, 'bourse OpenAI épuisée') && !has(at(-1, 25).free, 'Images et voix'));
});

test('lancé depuis un clone, le relevé lit le registre et les missions du projet', (t) => {
  assert.equal(projectRoot('/a/projet'), '/a/projet');
  assert.equal(projectRoot('/a/projet/.tmp/claude/essai-u/repo'), '/a/projet');
  assert.equal(projectRoot('/a/projet/.tmp/copie/.tmp/autre'), '/a/projet');

  const dir = realpathSync(mkdtempSync(join(tmpdir(), 'clone-')));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const clone = join(dir, '.tmp/claude/essai-u/repo'), empty = join(dir, 'vide');
  const register = (rows) => ['| Run | Script | Missions et unités | État |', '|---|---|---|---|', ...rows, ''].join('\n');
  for (const folder of [join(dir, 'docs'), join(clone, 'docs'), empty]) mkdirSync(folder, { recursive: true });
  writeFileSync(join(dir, 'docs/MISSIONS.md'), register(['| `scripts/mission`, `codex exec` | `.tmp/claude/vraie-u/MISSION.md` | `vraie` (O6.89) | livré, à intégrer |']));
  writeFileSync(join(clone, 'docs/MISSIONS.md'), register([]));
  cpSync(join(import.meta.dirname, '../../scripts'), join(clone, 'scripts'), { recursive: true });
  const out = execFileSync(process.execPath, [join(clone, 'scripts/ventilation.mjs'), '--json'], { cwd: clone, encoding: 'utf8', env: { HOME: empty, PATH: empty } });
  const { missions, running } = JSON.parse(out).input;
  assert.equal(missions.waiting, 1);
  assert.equal(running.delivered.codex, 1);
  // Le relevé écrit dit le repère, jamais un plafond.
  const printed = execFileSync(process.execPath, [join(clone, 'scripts/ventilation.mjs')], { cwd: clone, encoding: 'utf8', env: { HOME: empty, PATH: empty } });
  assert(printed.includes("Images et voix par l'API : 0.00 $ sur 20 $ conseillés sur sept jours"), printed);
});
