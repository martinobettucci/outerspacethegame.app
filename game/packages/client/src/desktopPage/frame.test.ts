/** @spec docs/BACKLOG.md#O1-126 | docs/DAT.md §14.228 | docs/DESIGN_SYSTEM.md §8 | docs/DESIGN_SYSTEM_APP.md §§7, 14.239 */
/** @verifies docs/BACKLOG.md#O1-126 | docs/DAT.md §14.228 | docs/DESIGN_SYSTEM.md §8 | docs/DESIGN_SYSTEM_APP.md §§7, 14.239 */
import { readdirSync, readFileSync } from 'node:fs';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { openDesktopPage } from './frame';
import { pictureDensity, pictureShare } from './density';
import { FRAME_ID, pageSize } from './rule';
import { lightWeather } from '../scenes/three/sky/wind';

const desk = 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36';

/** The few parts of a browser page that the frame touches. */
function phone({ agent = desk, screen = [915, 412], page = [980, 441], framed = false, href = 'http://atg.local/?a=1#here' } = {}) {
  const root = { clientWidth: page[0]!, clientHeight: page[1]! };
  const children: FakeFrame[] = [];
  class FakeFrame extends EventTarget {
    id = ''; title = ''; src = '';
    style: Record<string, string> = {};
    contentDocument: { getElementById: (id: string) => unknown; activeElement: unknown } | null =
      { getElementById: (id) => (id === 'root' ? {} : null), activeElement: null };
    focus = vi.fn();
    remove = () => { children.splice(children.indexOf(this), 1); };
  }
  const view = Object.assign(new EventTarget(), {
    self: null as unknown, top: null as unknown,
    navigator: { userAgent: agent },
    screen: { width: screen[0], height: screen[1] },
    matchMedia: (query: string) => ({ matches: query === '(pointer: coarse)' }),
    location: { href },
    scrollTo: vi.fn(),
    document: {
      title: 'ATG', documentElement: root,
      createElement: () => new FakeFrame(),
      body: { append: (frame: FakeFrame) => children.push(frame) },
    },
  });
  view.self = view;
  view.top = framed ? {} : view;
  const resize = (width: number, height: number) => {
    Object.assign(root, { clientWidth: width, clientHeight: height });
    view.dispatchEvent(new Event('resize'));
  };
  return { view: view as unknown as Window, children, resize };
}

describe('the frame of a phone in desktop mode', () => {
  it('opens the same address, at the size of a computer', () => {
    const { view, children } = phone();
    expect(openDesktopPage(view, () => {})).toBe(true);
    expect(children).toHaveLength(1);
    const [frame] = children;
    expect(frame).toMatchObject({ id: FRAME_ID, title: 'ATG' });
    // Another address than the page that holds it: browsers refuse a page inside itself.
    expect(frame!.src).toBe('http://atg.local/?a=1&desktop=#here');
    expect(frame!.style).toMatchObject({ width: '1778px', height: '800px', transformOrigin: '0 0' });
    expect(Number(/scale\((.+)\)/.exec(frame!.style.transform!)![1])).toBeCloseTo(441 / 800, 3);
  });

  it('opens nothing on an ordinary phone, nor inside a frame', () => {
    for (const other of [phone({ agent: desk.replace('X11; Linux x86_64', 'Linux; Android 10; K') + ' Mobile', page: [1280, 577] }), phone({ framed: true })]) {
      expect(openDesktopPage(other.view, () => {})).toBe(false);
      expect(other.children).toHaveLength(0);
    }
  });

  it('follows the phone when it turns, with the same page', () => {
    const { view, children, resize } = phone();
    openDesktopPage(view, () => {});
    const frame = children[0]!, src = frame.src;
    resize(980, 2177);
    expect(children).toEqual([frame]);
    expect(frame.src).toBe(src);
    expect(frame.style).toMatchObject({ width: '1440px', height: '3199px' });
    resize(980, 441);
    expect(frame.style).toMatchObject({ width: '1778px', height: '800px' });
  });

  it('keeps its size while the keyboard of the phone is open', () => {
    const { view, children, resize } = phone({ screen: [412, 915], page: [980, 2177] });
    openDesktopPage(view, () => {});
    const frame = children[0]!;
    const field = { matches: (selector: string) => selector.includes('input') };
    frame.contentDocument!.activeElement = field;
    resize(980, 1200);
    expect(frame.style.height).toBe('3199px');
    resize(980, 2177);
    expect(frame.style.height).toBe('3199px');
    // Turned while the field is open: the width changes with it.
    resize(1067, 480);
    expect(frame.style.height).toBe('800px');
    frame.contentDocument!.activeElement = { matches: () => false };
    resize(1067, 460);
    expect(frame.style.width).toBe(pageSize({ width: 1067, height: 460 }).width + 'px');
  });

  it.each([
    ['Chrome, whose screen turns with the phone', { width: 915, height: 412 }],
    ['an iPhone, whose screen keeps its sides', { orientation: { type: 'landscape-primary' } }],
  ])('takes no turn of the phone for a keyboard, even while a text is typed: %s', (_, turned) => {
    const { view, children, resize } = phone({ screen: [412, 915], page: [980, 2177] });
    Object.assign(view.screen, { orientation: { type: 'portrait-primary' } });
    openDesktopPage(view, () => {});
    const frame = children[0]!;
    frame.contentDocument!.activeElement = { matches: () => true };
    expect(frame.style).toMatchObject({ width: '1440px', height: '3199px' });
    // The width of the page is the same both ways up.
    Object.assign(view.screen, turned);
    resize(980, 441);
    expect(frame.style).toMatchObject({ width: '1778px', height: '800px' });
  });

  it('starts the game by itself when the frame cannot open it', () => {
    const { view, children, resize } = phone();
    const start = vi.fn();
    openDesktopPage(view, start);
    const frame = children[0]!;
    frame.contentDocument = null;
    frame.dispatchEvent(new Event('load'));
    expect(children).toHaveLength(0);
    expect(start).toHaveBeenCalledTimes(1);
    resize(980, 2177);
    expect(start).toHaveBeenCalledTimes(1);
  });

  it('gives the keyboard to the game once it is open', () => {
    const { view, children } = phone();
    const start = vi.fn();
    openDesktopPage(view, start);
    const frame = children[0]!;
    frame.dispatchEvent(new Event('load'));
    expect(frame.focus).toHaveBeenCalledTimes(1);
    // A later reload of the bridge that fails is the business of the bridge.
    frame.contentDocument = null;
    frame.dispatchEvent(new Event('load'));
    expect(children).toHaveLength(1);
    expect(start).not.toHaveBeenCalled();
  });
});

describe('the pixels of a scene', () => {
  afterEach(() => vi.unstubAllGlobals());
  const inside = (width: number, density: number, framed: boolean) =>
    vi.stubGlobal('window', { devicePixelRatio: density, innerWidth: width, frameElement: framed ? { id: FRAME_ID } : null });

  it('are those of before outside the frame', () => {
    for (const density of [1, 1.25, 2, 2.625, 3]) for (const limit of [1.25, 1.6, 1.75, 2]) {
      inside(1280, density, false);
      expect(pictureDensity(limit)).toBe(Math.min(limit, density));
    }
    vi.stubGlobal('window', { devicePixelRatio: 2 });
    expect(pictureShare()).toBe(1);
  });

  it.each([[980, 441], [980, 2177], [1280, 577]])('are as many as in the ordinary view for a page of %i × %i', (w, h) => {
    const page = pageSize({ width: w, height: h });
    const ordinary = { width: 1280, height: (1280 * h) / w };
    for (const density of [2, 2.625, 3]) for (const limit of [1.25, 1.6, 1.75, 2]) {
      inside(page.width, density, true);
      const now = pictureDensity(limit) ** 2 * page.width * page.height;
      const before = Math.min(limit, density) ** 2 * ordinary.width * ordinary.height;
      expect(now / before).toBeGreaterThan(0.99);
      expect(now / before).toBeLessThan(1.01);
    }
  });

  it('leave the weather in its light form in the frame only', () => {
    for (const framed of [true, false]) {
      inside(1778, 2.625, framed);
      expect(lightWeather(1546, 742, 8)).toBe(framed);
    }
  });

  it('are asked through one function by every scene', () => {
    const src = new URL('..', import.meta.url);
    const alone = (readdirSync(src, { recursive: true }) as string[])
      .filter((path) => /\.tsx?$/.test(path) && !/\.test\.tsx?$/.test(path) && !/^(testkit|desktopPage)\//.test(path))
      .filter((path) => /devicePixelRatio/.test(readFileSync(new URL(path, src), 'utf8')));
    expect(alone).toEqual([]);
  });
});
