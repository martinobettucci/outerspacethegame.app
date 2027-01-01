/** @spec docs/BACKLOG.md#O1-128 | docs/DAT.md §§14.228, 14.240 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.239, 14.244 | docs/MANUAL_PLAN.md §10.218 */
/** @spec docs/BACKLOG.md#O1-126 | docs/DAT.md §14.228 | docs/DESIGN_SYSTEM.md §8 | docs/DESIGN_SYSTEM_APP.md §§7, 14.239 */
import { asksForDesktop, FRAME_ID, pageSize, type Size } from './rule';

const TEXT_FIELD = 'input, textarea, select, [contenteditable]';

/** Opens the game in a frame laid out as on a computer and scaled to the phone.
 * Returns false when this device keeps its page. `start` runs the game here if the frame cannot. */
export function openDesktopPage(view: Window, start: () => void): boolean {
  const { document: page, navigator, screen } = view;
  const root = page.documentElement;
  if (!asksForDesktop({
    agent: navigator.userAgent,
    screen,
    applied: root.clientWidth,
    finger: view.matchMedia?.('(pointer: coarse)').matches ?? false,
    framed: view.top !== view.self,
  })) return false;

  const frame = page.createElement('iframe');
  frame.id = FRAME_ID;
  frame.title = page.title;
  // Browsers may refuse a frame that has the address of its parent.
  const address = new URL(view.location.href);
  address.searchParams.set('desktop', '');
  frame.src = address.href;
  Object.assign(frame.style, { position: 'absolute', top: '0', left: '0', border: '0', transformOrigin: '0 0' });

  let last: Size & { way: string } | undefined;
  const fit = () => {
    // Android gives the same width both ways up. The screen tells a turn, by its sides or its orientation.
    const way = [screen.width, screen.height, screen.orientation?.type, !!page.fullscreenElement].join();
    // The empty game mount occupies the safe area of the top page.
    const area = page.getElementById('root') ?? root;
    const now = { width: area.clientWidth, height: area.clientHeight, way };
    if (!now.width || !now.height) return;
    // Shorter the same way up while a text is typed: that is the keyboard of the phone.
    const typing = frame.contentDocument?.activeElement?.matches(TEXT_FIELD);
    if (last && typing && way === last.way && now.width === last.width && now.height < last.height) return;
    last = now;
    const { width, height, scale } = pageSize(now);
    Object.assign(frame.style, {
      left: area.offsetLeft + 'px', top: area.offsetTop + 'px',
      width: width + 'px', height: height + 'px', transform: 'scale(' + scale + ')',
    });
    // The browser may have moved the page to show the field.
    view.scrollTo(0, 0);
  };
  fit();
  view.addEventListener('resize', fit);
  frame.addEventListener('load', () => {
    if (frame.contentDocument?.getElementById('root')) return frame.focus();
    view.removeEventListener('resize', fit);
    frame.remove();
    start();
  }, { once: true });
  page.body.append(frame);
  return true;
}
