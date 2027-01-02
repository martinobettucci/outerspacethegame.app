/** @spec docs/BACKLOG.md#O1-128 | docs/DAT.md §§14.228, 14.240 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.239, 14.244 | docs/MANUAL_PLAN.md §10.218 */
/** @verifies docs/BACKLOG.md#O1-128 | docs/DAT.md §§14.228, 14.240 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.239, 14.244 | docs/MANUAL_PLAN.md §10.218 */
/** @spec docs/BACKLOG.md#O1-126 | docs/DAT.md §14.228 | docs/DESIGN_SYSTEM.md §8 | docs/DESIGN_SYSTEM_APP.md §§7, 14.239 */
/** @verifies docs/BACKLOG.md#O1-126 | docs/DAT.md §14.228 | docs/DESIGN_SYSTEM.md §8 | docs/DESIGN_SYSTEM_APP.md §§7, 14.239 */
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { LOW_SCREEN } from '../hooks/useLowScreen';
import { asksForDesktop, pageSize, PHONE_WIDTH, type Device } from './rule';

const X11 = 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36';
const chrome = 'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Mobile Safari/537.36';
const smallTablet = 'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36';
const firefoxDesk = 'Mozilla/5.0 (X11; Linux x86_64; rv:145.0) Gecko/20100101 Firefox/145.0';
const firefox = 'Mozilla/5.0 (Android 15; Mobile; rv:145.0) Gecko/145.0 Firefox/145.0';
const mac = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.0 Safari/605.1.15';
const iphone = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.0 Mobile/15E148 Safari/604.1';
const windows = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36';

const device = (agent: string, screen: [number, number], applied: number, more: Partial<Device> = {}): Device =>
  ({ agent, screen: { width: screen[0], height: screen[1] }, applied, finger: true, framed: false, ...more });

describe('a phone in desktop mode', () => {
  it.each([
    ['Chrome upright', device(X11, [412, 915], 980)],
    ['Chrome sideways', device(X11, [915, 412], 980)],
    ['Chrome sideways on a phone longer than 980 px', device(X11, [997, 448], 997)],
    ['Firefox upright', device(firefoxDesk, [412, 915], 980)],
    ['Firefox sideways', device(firefoxDesk, [915, 412], 980)],
    ['iPhone upright, which obeys the tag', device(mac, [402, 874], PHONE_WIDTH)],
    ['iPhone sideways, whose screen never turns', device(mac, [402, 874], PHONE_WIDTH)],
    ['an old short phone', device(mac, [375, 667], PHONE_WIDTH)],
  ])('%s gets the page of a computer', (_, it) => expect(asksForDesktop(it)).toBe(true));
});

describe('every other device keeps its page', () => {
  it.each([
    ['Chrome upright', device(chrome, [412, 915], PHONE_WIDTH)],
    ['Chrome sideways', device(chrome, [915, 412], PHONE_WIDTH)],
    ['Firefox', device(firefox, [412, 915], PHONE_WIDTH)],
    ['iPhone', device(iphone, [402, 874], PHONE_WIDTH)],
    ['a phone whose page is zoomed', device(chrome, [412, 915], 853)],
    ['a small Android tablet, which says no Mobile', device(smallTablet, [600, 960], PHONE_WIDTH)],
    ['an iPad upright', device(mac, [820, 1180], 820)],
    ['an iPad sideways', device(mac, [820, 1180], 1180)],
    ['a large tablet', device(X11, [1280, 800], 1280)],
    ['a computer', device(windows, [1440, 900], 1440, { finger: false })],
    ['a small window of a computer', device(windows, [1440, 900], 390, { finger: false })],
    ['a small laptop zoomed out', device(windows, [1092, 614], 1820, { finger: false })],
    ['a narrow touch window', device(X11, [390, 844], 390)],
    ['a short touch window', device(X11, [844, 390], 844)],
    ['a touch desk of 1152 × 720', device(X11, [1152, 720], 1152)],
  ])('%s', (_, it) => expect(asksForDesktop(it)).toBe(false));

  it('never frames a page twice', () => {
    expect(asksForDesktop(device(X11, [412, 915], 980, { framed: true }))).toBe(false);
  });
});

describe('the size of the page', () => {
  it('is the one of a computer, sideways', () => {
    expect(pageSize({ width: 980, height: 441 })).toMatchObject({ width: 1778, height: 800 });
    expect(pageSize({ width: PHONE_WIDTH, height: 577 })).toMatchObject({ height: 800 });
  });
  it('is 1440 px wide, upright', () => {
    expect(pageSize({ width: 980, height: 2177 })).toMatchObject({ width: 1440, height: 3199 });
  });
  it.each([
    [980, 441], [980, 412], [980, 520], [997, 448], [1280, 577], [1280, 640], [980, 551], [980, 1500], [980, 2200], [1280, 2800],
  ])('fills a page of %i × %i, wide and high enough for no narrow layout', (w, h) => {
    const { width, height, scale } = pageSize({ width: w, height: h });
    expect(width).toBeGreaterThanOrEqual(1440);
    expect(height).toBeGreaterThanOrEqual(800);
    expect(height).toBeGreaterThan(Number(/(\d+)px/.exec(LOW_SCREEN)![1]));
    expect(Math.abs(width * scale - w)).toBeLessThan(1);
    expect(Math.abs(height * scale - h)).toBeLessThan(1);
  });
});

it('the page asks an ordinary phone for the width that the rule knows', () => {
  const html = readFileSync(new URL('../../index.html', import.meta.url), 'utf8');
  expect(html).toContain("'width=" + PHONE_WIDTH + ", viewport-fit=contain'");
  expect(html).toContain('Math.min(screen.width, screen.height) < 768');
});
