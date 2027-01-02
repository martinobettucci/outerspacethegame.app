#!/usr/bin/env node
// @spec docs/BACKLOG.md#O6-80 | docs/BACKLOG.md#O6-62 | docs/DAT.md §14.94, §14.75, §14.87 | CLAUDE_PROJECT.md
// Mène une mission jusqu'à sa vraie fin, limites du forfait comprises.
// S'appelle par scripts/mission. Ne touche ni à Git ni à un fichier suivi.
import { spawn, spawnSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { appendFileSync, closeSync, existsSync, fstatSync, openSync, readFileSync, readSync, renameSync, rmSync, statSync, writeFileSync, writeSync } from 'node:fs';
import { basename, join, resolve } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { pathToFileURL } from 'node:url';
import { alive, PLAN_LIMIT, readRegister, startOf, stopCause } from './dashboard.mjs';
import { LIMITS, memoryFits, parseMissions, readClaude, readMachine, readRunning, ways } from './ventilation.mjs';

export const ORDER = 'Reprise : la limite du forfait a coupé cette mission. Avant toute action, lis STATUS.md et l’état du clone, puis continue sans refaire ce qui est fait.';
const ROOT = resolve(import.meta.dirname, '..');
const UNITS = { '': 1, s: 1, m: 60, h: 3600, d: 86_400 };
const attempted = (read, fallback = null) => { try { return read(); } catch { return fallback; } };

/** Où sont `claude` et la durée de `timeout` dans la commande. `null` si elle n'est pas reprise. */
export function readCommand(argv) {
  let i = 0, timeoutAt = null;
  for (;;) {
    const name = basename(argv[i] ?? '');
    if (name === 'env') {
      for (i++; /^(-|[A-Za-z_]\w*=)/.test(argv[i] ?? ''); i++) if (argv[i] === '-u') i++;
    } else if (name === 'nice') {
      i += argv[i + 1] === '-n' ? 3 : 1;
    } else if (name === 'timeout') {
      for (i++; argv[i]?.startsWith('-'); i++) if (['-k', '-s', '--kill-after', '--signal'].includes(argv[i])) i++;
      timeoutAt = i++;
    } else break;
  }
  if (basename(argv[i] ?? '') === 'node' && basename(argv[i + 1] ?? '') === 'claude') i++;
  const printed = basename(argv[i] ?? '') === 'claude' && argv.slice(i + 1).some((a) => a === '-p' || a === '--print');
  return printed ? { at: i, timeoutAt } : null;
}

/** Durée maximale de la commande en secondes. 0 : aucune. */
export function limitOf(argv) {
  const at = readCommand(argv)?.timeoutAt;
  const m = /^(\d+(?:\.\d+)?)([smhd]?)$/.exec(argv[at] ?? '');
  return m ? Number(m[1]) * UNITS[m[2]] : 0;
}

/** La même commande pour une reprise : durée qui reste, et une session neuve. */
export function resumedCommand(argv, left) {
  const { at, timeoutAt } = readCommand(argv), next = [...argv];
  if (limitOf(argv)) next[timeoutAt] = `${Math.ceil(left)}s`;
  // Un identifiant de session déjà pris serait refusé.
  return next.filter((a, i) => i <= at || !(a.startsWith('--session-id') || next[i - 1] === '--session-id'));
}

/** Forfait fermé par les règles du §14.75 : jusqu'à quand. `null` s'il est ouvert. */
function closedPlan(claude, now, check) {
  if (ways({ now, claude, spent: null }).claude !== 'ferme') return null;
  const week = 100 - claude.usedWeek < LIMITS.stopWeekLeft, reset = week ? claude.resetWeek : claude.reset5h;
  return {
    reason: week ? 'Réserve de la semaine atteinte' : 'Fenêtre de cinq heures fermée',
    // Une heure de renouvellement illisible ou passée ne se devine pas.
    at: reset > now ? reset : now + check,
  };
}

// Une erreur de lecture ne prouve jamais que la mission a été retirée.
export function registration(text, name) {
  if (!parseMissions(text)) return null;
  const entry = readRegister(text).missions.get(name);
  return entry?.tool === 'claude' && !/^livré/i.test(entry.state);
}

const missing = 'Mission absente du registre ou déjà livrée';

/** Ce qui retient une reprise, et quand regarder à nouveau. `null` : partir. */
export function blocker({ claude, machine, running, registered = true }, now, check) {
  const later = (reason) => ({ reason, at: now + check });
  if (registered === false) return { reason: missing, final: true };
  if (registered === null) return later('Registre illisible');
  if (!claude) return later('Relevé du forfait impossible');
  const shut = closedPlan(claude, now, check);
  if (shut) return shut;
  if (!running) return later('Agents en cours illisibles');
  if (running.claude + (running.delivered?.claude ?? 0) >= LIMITS.agents.claude) return later('Aucune place libre');
  // La mémoire est la seule limite de la machine : la charge n'interdit rien.
  if (!memoryFits(machine)) return later('Mémoire insuffisante');
  return null;
}

/** Une sortie dont la dernière ligne non vide est la limite du forfait : « You've hit your … limit ». */
const endsAtLimit = (tail) => {
  const last = tail.split('\n').map((line) => line.trim()).filter(Boolean).at(-1) ?? '';
  return /^You[’']ve hit your /.test(last) && last.includes('limit');
};

/** Fin définitive d'une mission, ou `null` si la limite du forfait l'a coupée. */
function verdict({ code, signal, tails }, { stopped, resumptions, left }) {
  if (stopped) return { outcome: 'arrêtée volontairement', code: 143 };
  if (signal) return { outcome: `arrêtée par le signal ${signal}`, code: 1 };
  const limited = left !== null && left < 1;
  // Le code de sortie d'une vraie coupure peut valoir 0 : la sortie seule décide alors.
  const cut = code === 0 ? tails.some(endsAtLimit) : tails.some((tail) => stopCause(tail) === PLAN_LIMIT);
  if (code === 0 && !cut) return { outcome: 'réussie', code };
  if (code === 124 && left !== null) return { outcome: 'durée maximale atteinte', code };
  if (!cut) return { outcome: `échec, code ${code}`, code };
  return limited ? { outcome: 'durée maximale de travail atteinte', code } : null;
}

const hour = (at, now) => {
  const when = new Date(at), time = when.toLocaleTimeString('fr-FR', { timeStyle: 'short' });
  return when.toDateString() === new Date(now).toDateString() ? time : `${when.toLocaleDateString('fr-FR')} ${time}`;
};

/** Le déroulé d'une mission. Heure, relevés, attentes et lancements sont fournis.
 * `attempt(commande, reprise)` rend `{ code, signal, tails }` à la fin de l'agent. */
export async function drive(command, { attempt, read, now, sleep, stopped, lock, record, save, check, spacing }) {
  const limit = limitOf(command);
  let worked = 0, resumptions = 0, argv = command, release = null;
  const end = ({ outcome, code }) => {
    release?.();
    record('terminée', outcome);
    save({ state: 'terminee', resumptions, resumeAt: null, reason: null, outcome, code, agent: null });
    return { outcome, code, resumptions, worked };
  };
  const halted = () => end({ outcome: 'arrêtée volontairement', code: 143 });
  for (;;) {
    save({ state: 'cours', resumptions, resumeAt: null, reason: null });
    const begun = now(), ran = attempt(argv, resumptions);
    // Le verrou reste pris le temps que la reprise suivante voie cet agent.
    if (release) { await Promise.race([ran, sleep(spacing)]); release(); release = null; }
    const result = await ran;
    worked += now() - begun;
    const left = limit ? limit - worked / 1000 : null;
    const final = verdict(result, { stopped: stopped(), resumptions, left });
    if (final) return end(final);
    const first = await read(), seen = now();
    if (first.registered === false) {
      record('coupée', 'limite du forfait');
      return end({ outcome: missing, code: 1 });
    }
    let wait = (first.claude && closedPlan(first.claude, seen, check))
      ?? { at: seen + check, reason: first.claude ? null : 'Relevé du forfait impossible' };
    record('coupée', `limite du forfait, ${wait.reason ? `${wait.reason.toLowerCase()}, nouvel essai` : 'reprise prévue'} à ${hour(wait.at, seen)}`);
    for (;;) {
      save({ state: 'attente', resumptions, resumeAt: wait.at, reason: wait.reason, agent: null });
      await sleep(wait.at - now());
      if (stopped()) return halted();
      release = await lock();
      if (stopped()) return halted();
      const held = blocker(await read(), now(), check);
      if (stopped()) return halted();
      if (!held) break;
      if (held.final) return end({ outcome: held.reason, code: 1 });
      release(); release = null;
      wait = held;
    }
    resumptions++;
    record('reprise', `${resumptions}`);
    argv = resumedCommand(command, limit - worked / 1000);
  }
}

// ——— Fichiers du dossier de mission ———

const files = (folder) => ({
  state: join(folder, 'mission.json'), events: join(folder, 'EVENTS.log'), seen: join(folder, 'EVENTS.seen'),
  log: join(folder, 'run.log'), lock: join(folder, 'mission.lock'),
});
const stateOf = (folder) => attempted(() => JSON.parse(readFileSync(files(folder).state, 'utf8')));
const eventsOf = (folder) => attempted(() => readFileSync(files(folder).events, 'utf8').split('\n').slice(0, -1), []);
const sizeOf = (path) => attempted(() => statSync(path).size, 0);

function writeState(folder, state) {
  const file = files(folder).state;
  writeFileSync(`${file}.tmp`, JSON.stringify(state));
  renameSync(`${file}.tmp`, file);
}

const note = (folder, event, detail) => appendFileSync(files(folder).events, `${new Date().toLocaleString('sv-SE')} ${event} : ${detail}\n`);

/** Verrou entre processus. Celui d'un processus disparu se reprend. `null` si `give` rend vrai. */
async function acquire(path, give = () => false) {
  for (;;) {
    try {
      writeFileSync(path, JSON.stringify({ pid: process.pid, start: startOf(process.pid) }), { flag: 'wx' });
      return () => rmSync(path, { force: true });
    } catch (error) {
      if (error.code !== 'EEXIST') throw error;
      const owner = attempted(() => JSON.parse(readFileSync(path, 'utf8')));
      const old = Date.now() - attempted(() => statSync(path).mtimeMs, Date.now()) > 5000;
      if (owner ? !alive(owner) : old) rmSync(path, { force: true });
      else if (give()) return null;
      else await delay(200);
    }
  }
}

// ——— Le runner, détaché de qui l'a lancé ———

const setting = () => {
  const seconds = Number(process.env.ATG_MISSION_CHECK_S || 600);
  if (!(seconds > 0)) throw new Error('ATG_MISSION_CHECK_S doit être un nombre de secondes positif');
  return seconds * 1000;
};

/** Ce que l'agent vient d'écrire à la fin de ses sorties, qui sont des fichiers. */
function written(fd, before) {
  const size = fstatSync(fd).size, from = Math.max(size < before ? 0 : before, size - 4096);
  const buffer = Buffer.alloc(size - from), read = openSync(`/proc/self/fd/${fd}`, 'r');
  try { readSync(read, buffer, 0, buffer.length, from); } finally { closeSync(read); }
  return buffer.toString('utf8');
}

const killGroup = (agent, signal) => agent && alive(agent) && attempted(() => process.kill(-agent.pid, signal));

async function runner(folder, id, command) {
  const check = setting(), paths = files(folder);
  const stopping = new AbortController(), stopped = () => stopping.signal.aborted;
  let agent = null;
  const halt = () => {
    if (stopped()) return;
    stopping.abort();
    killGroup(agent, 'SIGTERM');
    setTimeout(() => killGroup(agent, 'SIGKILL'), 10_000).unref();
  };
  process.on('SIGTERM', halt); process.on('SIGINT', halt); process.on('SIGHUP', () => {});

  const release = await acquire(paths.lock, () => true);
  if (!release) throw new Error('une mission est déjà suivie dans ce dossier');
  const model = command[command.indexOf('--model') + 1];
  let state = { id, runner: { pid: process.pid, start: startOf(process.pid) }, model: command.includes('--model') ? model : null, state: 'cours', resumptions: 0, agent: null };
  // Un suivi ne voit que les événements de ce lancement.
  writeFileSync(paths.seen, String(eventsOf(folder).length));
  const save = (change) => { state = { ...state, ...change }; writeState(folder, state); };
  save({});
  try {
    const attempt = (argv, resumption) => new Promise((done) => {
      if (stopped()) return done({ code: null, signal: 'SIGTERM', tails: [] });
      if (resumption) writeSync(2, `[mission] reprise ${resumption}\n`);
      const before = [fstatSync(1).size, fstatSync(2).size];
      // À une reprise, l'ordre passe par l'entrée standard : claude l'ajoute à la mission.
      const child = spawn(argv[0], argv.slice(1), { cwd: folder, stdio: [resumption ? 'pipe' : 'ignore', 1, 2], detached: true });
      if (resumption) { child.stdin.on('error', () => {}); child.stdin.end(`${ORDER}\n`); }
      child.on('error', (error) => { writeSync(2, `[mission] lancement impossible : ${error.message}\n`); done({ code: 127, signal: null, tails: [] }); });
      child.on('exit', (code, signal) => { agent = null; done({ code, signal, tails: [written(1, before[0]), written(2, before[1])] }); });
      if (child.pid) { agent = { pid: child.pid, start: startOf(child.pid) }; save({ agent }); }
    });

    const registeredNow = () => attempted(() => registration(
      readFileSync(join(ROOT, 'docs/MISSIONS.md'), 'utf8'), basename(folder).replace(/-u$/, '')
    ));
    await drive(command, {
      attempt, save, check, spacing: Math.min(60_000, check),
      now: Date.now, stopped,
      record: (event, detail) => note(folder, event, detail),
      lock: () => acquire(join(ROOT, '.tmp/claude/.reprise.lock'), stopped).then((free) => free ?? (() => {})),
      read: async () => {
        const claude = await readClaude();
        const registered = registeredNow();
        return { claude, registered, machine: attempted(readMachine), running: attempted(readRunning) };
      },
      // Par tranches : une machine mise en veille ne retarde pas la reprise.
      sleep: async (ms) => {
        for (const until = Date.now() + ms; !stopped() && Date.now() < until;) {
          if (registeredNow() === false) return;
          await delay(Math.min(30_000, until - Date.now()), null, { signal: stopping.signal }).catch(() => {});
        }
      },
    });
  } catch (error) {
    killGroup(agent, 'SIGTERM');
    note(folder, 'terminée', `erreur du lancement : ${error.message}`);
    save({ state: 'terminee', code: 1, outcome: 'erreur du lancement', agent: null });
    throw error;
  } finally { release(); }
}

// ——— Ce que l'appelant lance ———

/** Lance le runner, puis le suit jusqu'au bout. Tuer ce suivi ne l'arrête pas. */
async function start(folder, command) {
  setting();
  const paths = files(folder), previous = stateOf(folder);
  if (limitOf(command)) throw new Error('Durée maximale interdite pour une mission');
  if (previous && previous.state !== 'terminee' && (alive(previous.runner) || alive(previous.agent))) {
    throw new Error(`une mission est déjà suivie ici : scripts/mission --follow ${folder}`);
  }
  // Le runner doit survivre à l'appelant : ses sorties vont dans des fichiers.
  const isFile = (fd) => attempted(() => fstatSync(fd).isFile(), false);
  const from = sizeOf(paths.log), log = isFile(1) ? null : openSync(paths.log, 'a');
  const out = log ?? 1, id = randomUUID();
  // Un processus intermédiaire : le runner n'est plus un descendant de l'appelant.
  spawnSync(process.execPath, [import.meta.filename, '--detach', folder, id, ...command], { stdio: ['ignore', out, isFile(2) ? 2 : out] });
  let shown = from, state = null;
  const relay = () => {
    const size = sizeOf(paths.log);
    if (log === null || size <= shown) return;
    const buffer = Buffer.alloc(size - shown), fd = openSync(paths.log, 'r');
    try { readSync(fd, buffer, 0, buffer.length, shown); } finally { closeSync(fd); }
    process.stdout.write(buffer); shown = size;
  };
  for (const began = Date.now(); ; await delay(200)) {
    const fresh = stateOf(folder);
    if (fresh?.id === id) state = fresh;
    relay();
    if (state?.state === 'terminee') return state.code;
    if (state && !alive(state.runner) && stateOf(folder)?.state !== 'terminee') throw new Error('le lancement de la mission a disparu');
    if (!state && Date.now() - began > 20_000) throw new Error(`la mission ne démarre pas : voir ${paths.log}`);
  }
}

/** Rend le prochain événement non encore vu : coupée, reprise ou terminée. */
export async function follow(folder, { grace = 5000, poll = 500 } = {}) {
  const paths = files(folder), began = Date.now();
  let ended = stateOf(folder)?.state === 'terminee' ? stateOf(folder).id : null;
  for (;; await delay(poll)) {
    const state = stateOf(folder), events = eventsOf(folder);
    const seen = existsSync(paths.seen) ? Number(readFileSync(paths.seen, 'utf8')) : 0;
    if (state && seen < events.length) { writeFileSync(paths.seen, String(seen + 1)); return events[seen]; }
    if (!state) {
      if (Date.now() - began > grace) throw new Error('aucune mission suivie dans ce dossier');
    } else if (state.state === 'terminee') {
      // Un lancement neuf met un instant à écrire son état : ne pas redire trop tôt la fin d'avant.
      if (state.id !== ended || Date.now() - began > grace) return events.at(-1);
    } else if (!alive(state.runner) && !alive(state.agent) && stateOf(folder).state !== 'terminee') {
      note(folder, 'terminée', 'le lancement a disparu, aucune reprise');
      writeState(folder, { ...state, state: 'terminee', code: 1, agent: null });
      ended = null;
    }
  }
}

/** Arrête une mission volontairement : elle ne sera pas reprise. */
async function halt(folder) {
  const state = stateOf(folder);
  if (!state) throw new Error('aucune mission suivie dans ce dossier');
  if (state.state === 'terminee') return `Mission déjà terminée : ${state.outcome ?? 'sans suite'}`;
  if (alive(state.runner)) process.kill(state.runner.pid, 'SIGTERM');
  else {
    killGroup(state.agent, 'SIGTERM');
    note(folder, 'terminée', 'arrêtée volontairement');
    writeState(folder, { ...state, state: 'terminee', code: 143, outcome: 'arrêtée volontairement', agent: null });
  }
  for (const began = Date.now(); Date.now() - began < 30_000; await delay(200)) {
    if (stateOf(folder)?.state === 'terminee') return eventsOf(folder).at(-1);
  }
  throw new Error('la mission ne s’arrête pas');
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [mode, folder, ...rest] = process.argv.slice(2);
  try {
    if (mode === '--resumable') process.exitCode = readCommand(process.argv.slice(3)) ? 0 : 1;
    else if (mode === '--start') process.exitCode = await start(folder, rest);
    else if (mode === '--follow') console.log(await follow(folder));
    else if (mode === '--stop') console.log(await halt(folder));
    else if (mode === '--detach') spawn(process.execPath, [import.meta.filename, '--runner', folder, ...rest], { cwd: ROOT, detached: true, stdio: ['ignore', 1, 2] }).unref();
    else if (mode === '--runner') { await runner(folder, rest[0], rest.slice(1)); process.exit(); }
    else throw new Error('usage : scripts/mission <dossier> <commande…> | --follow <dossier> | --stop <dossier>');
  } catch (error) { console.error(`[mission] ${error.message}`); process.exitCode = 2; }
}
