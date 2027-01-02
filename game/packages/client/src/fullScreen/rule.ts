/** @spec docs/BACKLOG.md#O1-128 | docs/DAT.md §§14.228, 14.240 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.239, 14.244 | docs/MANUAL_PLAN.md §10.218 */
/** The desktop page and its same-origin frame share browser controls. */
export function topPage(view: Window) {
  try {
    const top = view.top ?? view;
    return top.document ? top : null;
  } catch {
    // An unrelated embedding page may be inaccessible.
    return null;
  }
}

function homeScreen(view: Window) {
  return (view.navigator as Navigator & { standalone?: boolean })?.standalone
    || view.matchMedia?.('(display-mode: standalone)').matches
    || view.matchMedia?.('(display-mode: fullscreen)').matches;
}

export function screenAction(view: Window) {
  const top = topPage(view);
  if (!top) return 'unavailable';
  const page = top.document;
  // The display mode also changes during an ordinary full screen request.
  if (page.fullscreenElement) return 'leave';
  if (homeScreen(top)) return 'hidden';
  const agent = top.navigator?.userAgent ?? '';
  if (/iPhone/.test(agent)) return 'share';
  if (page.fullscreenEnabled !== false && typeof page.documentElement.requestFullscreen === 'function')
    return 'enter';
  // A phone requesting a desktop page can identify itself as a Mac.
  if (/Macintosh/.test(agent) && top.navigator.maxTouchPoints > 1
    && Math.min(top.screen.width, top.screen.height) < 768) return 'share';
  return 'unavailable';
}

export async function toggleScreen(view: Window): Promise<boolean> {
  const page = topPage(view)?.document;
  if (!page) return false;
  try {
    switch (screenAction(view)) {
      case 'enter': await page.documentElement.requestFullscreen(); return true;
      case 'leave': await page.exitFullscreen(); return true;
      default: return false;
    }
  } catch {
    return false;
  }
}

interface Offer extends Event { prompt(): Promise<void> }

function listenForInstall(view: Window) {
  let installed = !view.document.fullscreenElement && homeScreen(view);
  let offer: Offer | undefined;
  const listeners = new Set<() => void>();
  function update(next?: Offer) {
    offer = next;
    listeners.forEach((notify) => notify());
  }
  view.addEventListener('beforeinstallprompt', (event) => {
    if (installed || typeof (event as Offer).prompt !== 'function') return;
    event.preventDefault();
    update(event as Offer);
  });
  view.addEventListener('appinstalled', () => {
    installed = true;
    update();
  });
  return {
    available: () => !!offer,
    subscribe(notify: () => void) {
      listeners.add(notify);
      return () => { listeners.delete(notify); };
    },
    async prompt() {
      const current = offer;
      if (!current) return;
      update();
      await current.prompt();
    },
  };
}

/** Capture the single-use event before login loads. Both copies of the game
 * read it on the top window, even if the frame is mounted later. */
export function installOffer(view: Window) {
  const owner = (topPage(view) ?? view) as Window & { atgInstall?: ReturnType<typeof listenForInstall> };
  return owner.atgInstall ??= listenForInstall(owner);
}
