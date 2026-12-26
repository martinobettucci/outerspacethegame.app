// @spec docs/BACKLOG.md#O6-69 | docs/BACKLOG.md#O6-70 | docs/BACKLOG.md#O6-55 | docs/BACKLOG.md#O6-57 | docs/BACKLOG.md#O6-63 | docs/BACKLOG.md#O6-67 | docs/DAT.md §14.75
// @verifies docs/BACKLOG.md#O6-69 | docs/BACKLOG.md#O6-70 | docs/BACKLOG.md#O6-55 | docs/BACKLOG.md#O6-57 | docs/BACKLOG.md#O6-63 | docs/BACKLOG.md#O6-67 | docs/DAT.md §14.75 | CLAUDE_PROJECT.md
// Lancer : node --test tests/ventilation/test-ventilation.mjs
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { test } from 'node:test';
import { decide, parseClaude, parseFreeLimit, parseGeminiDay, parseMissions, parseReset, tail, ways } from '../../scripts/ventilation.mjs';

const now = new Date(2026, 11, 25, 17, 0).getTime(), min = 60_000, day = 1440 * min;
const make = (claude = {}, rest = {}) => decide({
  now, claude: { used5h: 40, reset5h: now + 120 * min, usedWeek: 50, resetWeek: now + 3.5 * day, ...claude },
  codex: { used: 50, reset: now + day }, spent: 3, machine: { load: 5, cores: 16, freeGb: 20 }, missions: { waiting: 0, running: 2 }, running: { claude: 2, codex: 0, opencode: 1, deepseek: 0, qwen: 0, gemini: 0 }, ...rest,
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
test('douze Claude, quatre Codex, quatre OpenCode, vingt en tout', () => {
  const at = (claude, codex, opencode) => make({}, { running: { claude, codex, opencode, deepseek: 0, qwen: 0, gemini: 0 } });
  assert(!has(at(11, 3, 3).refused, 'au plus') && has(at(11, 3, 3).notes, 'Claude 1, Codex 1, OpenCode 1'));
  const full = at(12, 0, 0);
  assert(full.launch && has(full.refused, 'Claude : 12 agents') && has(full.notes, 'Codex 4, OpenCode 4'));
  assert(has(at(0, 4, 0).refused, 'Codex : 4 agents') && has(at(0, 0, 4).refused, 'OpenCode : 4 agents'));
  assert.equal(at(12, 4, 4).launch, false);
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
