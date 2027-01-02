/** @spec docs/BACKLOG.md#O5-30 | docs/BACKLOG.md#O5-31 | docs/DESIGN_GUIDE.md §§6.1–6.3 */
/** @verifies docs/BACKLOG.md#O5-30 | docs/BACKLOG.md#O5-31 | docs/DESIGN_GUIDE.md §§6.1–6.3 */
/** @spec docs/BACKLOG.md#O1-79 | docs/AUDIO_PLAN.md §12.8 */
/** @verifies docs/BACKLOG.md#O1-79 | docs/AUDIO_PLAN.md §12.8 */
import { execFileSync } from 'node:child_process';
import { chmodSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { availableParallelism, tmpdir } from 'node:os';
import { delimiter, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

/*
 * checkAudio.mjs on a small folder. ffmpeg is replaced by a stub on PATH that
 * logs when each decode starts and ends and refuses the files named broken.*.
 */
const script = fileURLToPath(new URL('../../../../scripts/checkAudio.mjs', import.meta.url));
const FAMILIES = ['bgm', 'ambience', 'select', 'effects', 'environment', 'program', 'machine', 'radio', 'relay', 'exchange'];
const IDS = ['broken', 'take-1'];
const EXTENSIONS = ['ogg', 'mp3'];

let folder: string;
let stub: string;
let log: string;

beforeAll(() => {
  folder = mkdtempSync(join(tmpdir(), 'check-audio-'));
  stub = join(folder, 'bin');
  log = join(folder, 'decodes.log');
  mkdirSync(stub);
  writeFileSync(join(stub, 'ffmpeg'), [
    '#!/bin/sh',
    'echo "start $(date +%s%N)" >> "$CHECK_AUDIO_LOG"',
    'sleep 0.2',
    'echo "end $(date +%s%N)" >> "$CHECK_AUDIO_LOG"',
    'case "$*" in *broken.*) echo "Invalid data found" >&2; exit 1;; esac',
    'exit 0',
    '',
  ].join('\n'));
  chmodSync(join(stub, 'ffmpeg'), 0o755);
  for (const family of FAMILIES) {
    mkdirSync(join(folder, family));
    for (const id of IDS) for (const ext of EXTENSIONS) writeFileSync(join(folder, family, `${id}.${ext}`), 'not audio');
  }
});
afterAll(() => {
  rmSync(folder, { recursive: true, force: true });
});

function check() {
  rmSync(log, { force: true });
  const options = {
    encoding: 'utf8' as const,
    env: { ...process.env, PATH: stub + delimiter + process.env.PATH, CHECK_AUDIO_LOG: log },
  };
  try {
    return { status: 0, report: JSON.parse(execFileSync(process.execPath, [script, folder], options)) };
  } catch (error) {
    const failed = error as { status: number; stdout: string };
    return { status: failed.status, report: JSON.parse(failed.stdout) };
  }
}

/** Largest number of decodes running at the same moment, read from the stub's log. */
function widest(): number {
  let running = 0, most = 0;
  for (const line of readFileSync(log, 'utf8').trim().split('\n')) {
    running += line.startsWith('start ') ? 1 : -1;
    most = Math.max(most, running);
  }
  return most;
}

describe('checkAudio.mjs on a folder', () => {
  it('exits with a failure and names the file that cannot be decoded', () => {
    const { status, report } = check();
    expect(status).not.toBe(0);
    expect(report.failures).toContain('ambience/broken.ogg cannot be decoded');
    expect(report.failures).toContain('ambience/solar_field.ogg missing');
    expect(report.failures).toContain('ambience/wind_turbine.mp3 missing');
  }, 60_000);

  it('reports the files in the order of the catalogue, whatever the decoding order', () => {
    const { report } = check();
    const decoded = report.failures.filter((line: string) => line.endsWith('cannot be decoded'));
    const expected = FAMILIES.flatMap((family) => [...IDS].sort().flatMap((id) =>
      EXTENSIONS.map((ext) => `${family}/${id}.${ext} cannot be decoded`)));
    expect(decoded).toEqual(expected);
  }, 60_000);

  it('decodes several files at once, as many as the machine has, eight at most', () => {
    check();
    expect(widest()).toBe(Math.min(8, availableParallelism()));
  }, 60_000);
});
