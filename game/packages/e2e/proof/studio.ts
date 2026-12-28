/** @spec docs/BACKLOG.md#O1-96 | docs/AUDIO_PLAN.md §8.4 | docs/DAT.md §14.161 | docs/DESIGN_SYSTEM_APP.md §14.145 | docs/MANUAL_PLAN.md §10.125 */
/** @verifies docs/BACKLOG.md#O1-96 | docs/AUDIO_PLAN.md §8.4 | docs/DAT.md §14.161 | docs/DESIGN_SYSTEM_APP.md §14.145 | docs/MANUAL_PLAN.md §10.125 */
/** @spec docs/BACKLOG.md#O6-23 | docs/OVERHAUL.md §O6.1/13/23 | docs/DAT.md §14.26 */
/** @spec docs/BACKLOG.md#O6 | docs/OVERHAUL.md §O6.1/§O6.13 | docs/DAT.md §14.7 | CLAUDE.md §15/§16 */
/** @verifies docs/BACKLOG.md#O6 | docs/OVERHAUL.md §O6.1/§O6.13 | docs/DAT.md §14.7 | CLAUDE.md §15/§16 */
/** @spec docs/BACKLOG.md#O1 | docs/AUDIO_PLAN.md §8–10 | docs/DESIGN_SYSTEM_APP.md §14.19–14.20 | docs/ASSET_PIPELINE.md §10.7–10.8 | docs/DAT.md §14.3–14.4 | docs/MANUAL_PLAN.md §10 | docs/OVERHAUL.md §O6.11–O6.12 */
/** @verifies docs/BACKLOG.md#O1 | docs/AUDIO_PLAN.md §8–10 | docs/DESIGN_SYSTEM_APP.md §14.19–14.20 | docs/ASSET_PIPELINE.md §10.7–10.8 | docs/DAT.md §14.3–14.4 | docs/MANUAL_PLAN.md §10 | docs/OVERHAUL.md §O6.11–O6.12 */
/** @spec docs/BACKLOG.md#O1-78 | docs/AUDIO_PLAN.md §13.4 */
/** A local Linux proof, opt in only. A single browser is routed into its
 * own null sink and read with --monitor-stream. No system mix or mic. */
import {localRun} from '../localRun';
import { chromium, type BrowserContextOptions, type Page } from '@playwright/test';
import { execFileSync, spawn, type ChildProcess } from 'node:child_process';
import { once } from 'node:events';
import { setTimeout as wait } from 'node:timers/promises';
import { mkdirSync, writeFileSync } from 'node:fs';

export type Reading = {
  label: string;
  from: number;
  seconds: number;
  peak: number;
  rms: number;
  left: number;
  right: number;
};
export type Recording = (label: string, ms: number, action?: () => Promise<unknown>) => Promise<Reading>;
const ctl = (...args: string[]) => execFileSync('pactl', args, { encoding: 'utf8' }).trim();
const list = (
  entity: string,
): { index: number; sink: number; name: string; properties: Record<string, string> }[] =>
  JSON.parse(ctl('-f', 'json', 'list', entity));
const db = (n: number) => Math.round(200 * Math.log10(Math.max(1e-7, n))) / 10;
export function analyse(label: string, data: Buffer, start: number): Reading {
  const stop = data.byteLength - (data.byteLength % 8);
  let peak = 0,
    l = 0,
    r = 0;
  for (let i = start; i < stop; i += 8) {
    const a = data.readFloatLE(i),
      b = data.readFloatLE(i + 4);
    peak = Math.max(peak, Math.abs(a), Math.abs(b));
    l += a * a;
    r += b * b;
  }
  const frames = (stop - start) / 8;
  if (!frames || !Number.isFinite(peak)) throw Error('Missing stereo samples in ' + label);
  const rms = (sum: number) => db(Math.sqrt(sum / frames));
  return {
    label,
    from: start / 384000,
    seconds: frames / 48000,
    peak: db(peak),
    rms: rms(0.5 * (l + r)),
    left: rms(l),
    right: rms(r),
  };
}

export async function studio(
  path: string,
  run: (page: Page, capture: () => Promise<Recording>) => Promise<void>,
  /** Also films the page. `film.json` says how long the film was running when the sound began. */
  film = false,
  options: BrowserContextOptions = {},
) {
  const local=localRun('played')
  mkdirSync(path, { recursive: true });
  const sink = 'atg_ear_' + process.pid;
  const events: Reading[] = [],
    frames: Buffer[] = [];
  const errors: string[] = [];
  let browser: Awaited<ReturnType<typeof chromium.launch>> | undefined,
    recorder: ChildProcess | undefined,
    offset = 0;
  const moduleId = ctl(
    'load-module',
    'module-null-sink',
    'sink_name=' + sink,
    'rate=48000',
    'channels=2',
    'sink_properties=device.description=' + sink + ' priority.session=0',
  );
  try {
    const target = list('sinks').find((s) => s.name === sink);
    if (!target || list('sink-inputs').some((s) => s.sink === target.index))
      throw Error('Sound sink busy');
    browser = await chromium.launch({
      executablePath:local.executablePath,
      env: { ...process.env, PULSE_SINK: sink },
      ignoreDefaultArgs: ['--mute-audio'],
      args: ['--enable-unsafe-swiftshader'],
    });
    const size = options.viewport ?? { width: 1440, height: 900 }, opened = Date.now();
    const page = await browser.newPage({ ...options, viewport: size, ...(film ? { recordVideo: { dir: path, size } } : {}) });
    page.setDefaultTimeout(18000);
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('response', (r) => {
      if (r.url().includes('/audio/') && !r.ok() && r.status() !== 304) errors.push('Sound ' + r.status());
    });
    await page.goto(local.baseURL+'/');
    await run(page, async () => {
      if (recorder) throw Error('Capture already in progress');
      let stream: number | undefined;
      for (let i = 0; i < 36; i++) {
        await wait(180);
        const hits = list('sink-inputs').filter((s) => s.sink === target.index);
        if (hits.length === 1 && /chrom(e|ium)/i.test(JSON.stringify(hits[0]!.properties))) {
          stream = hits[0]!.index;
          break;
        }
      }
      if (stream === undefined) throw Error('No isolated browser playback');
      recorder = spawn(
        'parec',
        [
          '--monitor-stream=' + stream,
          '--device=' + sink + '.monitor',
          '--latency-msec=35',
          '--channels=2',
          '--rate=48000',
          '--format=float32le',
          '--raw',
        ],
        { stdio: ['ignore', 'pipe', 'inherit'] },
      );
      recorder.stdout!.on('data', (d: Buffer) => {
        frames.push(d);
        offset += d.length;
      });
      await once(recorder.stdout!, 'data');
      if (film) writeFileSync(path + '/film.json', JSON.stringify({ film: await page.video()!.path(), soundAfterMs: Date.now() - opened }));
      return async (label, ms, action) => {
        const start = offset - (offset % 8);
        if (action) await action();
        await wait(ms);
        const value = analyse(label, Buffer.concat(frames), start);
        events.push(value);
        console.log('ATG', label, value.left, value.right, value.rms, value.peak);
        return value;
      };
    });
    if (errors.length) throw Error(errors.join(', '));
    if (!events.length || events.some((value) => value.peak >= 0 || value.seconds < 0.15))
      throw Error('Clipped or empty signal');
  } finally {
    try {
      if (recorder && recorder.exitCode === null && recorder.kill('SIGINT')) await once(recorder, 'close');
    } finally {
      if (browser) await browser.close().catch(() => {});
      if (/^\d+$/.test(moduleId)) ctl('unload-module', moduleId);
      writeFileSync(path + '/parameters.json', JSON.stringify(events, null, 2));
      writeFileSync(path + '/stream.f32le', Buffer.concat(frames));
    }
  }
}
