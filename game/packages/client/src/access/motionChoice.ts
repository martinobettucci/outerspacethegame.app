/** @spec docs/BACKLOG.md#O1-80 | docs/DESIGN_SYSTEM_APP.md §14.137 | docs/DESIGN_SYSTEM.md §7/9 */
/**
 * Puts the motion decision on the page and keeps the player's choice.
 *
 * `startMotion` runs before the first picture, so style sheets never draw a
 * frame that the player refused. It serves the sign-in page as well as the bridge.
 */
import { ACCESS_STORAGE_KEY, loadAccess, saveAccess } from './accessProfile';
import { motionSignal, setMotion, type MotionPreference } from './motionSignal';

type Store = Pick<Storage, 'getItem' | 'setItem'>;

export function deviceStorage(): Store | null {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

export function startMotion(
  root: Pick<Element, 'setAttribute'>,
  view: Pick<Window, 'addEventListener'>,
  storage: Store | null = deviceStorage(),
): void {
  setMotion(loadAccess(storage).motion);
  const signal = motionSignal();
  const write = () => root.setAttribute('data-motion', signal.matches ? 'reduce' : 'full');
  // Registered first: the page already reads the new value when screens are told.
  signal.addEventListener('change', write);
  write();
  view.addEventListener('storage', (event) => {
    const { key } = event as StorageEvent;
    if (!key || key === ACCESS_STORAGE_KEY) setMotion(loadAccess(storage).motion);
  });
}

/** A choice made outside the settings, such as the key of a held picture. */
export function chooseMotion(motion: MotionPreference, storage: Store | null = deviceStorage()): void {
  // Without storage the choice still holds until the page is left.
  saveAccess(storage, { ...loadAccess(storage), motion });
  setMotion(motion);
}
