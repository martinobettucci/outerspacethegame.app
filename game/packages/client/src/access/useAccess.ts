/** @spec docs/BACKLOG.md#O1-33 | docs/OVERHAUL.md §O1.33 | docs/DESIGN_SYSTEM_APP.md §8/14.47 | docs/MANUAL_PLAN.md §10.25 | CLAUDE.md §22/23 */
/** @spec docs/BACKLOG.md#O1-80 | docs/DESIGN_SYSTEM_APP.md §14.137 */
import { useCallback, useLayoutEffect, useState } from 'react';
import {
  ACCESS_STORAGE_KEY,
  accessAttributes,
  loadAccess,
  saveAccess,
  type AccessProfile,
} from './accessProfile';
import { deviceStorage as device } from './motionChoice';
import { motionPreference, setMotion, subscribeMotion } from './motionSignal';
import './accessMask.css';
import './optics.css';

export function useAccess() {
  const [profile, apply] = useState(() => loadAccess(device()));
  const [stored, persisted] = useState(true);
  const change = useCallback((value: AccessProfile) => {
    apply(value);
    setMotion(value.motion);
    persisted(saveAccess(device(), value));
  }, []);
  useLayoutEffect(() => {
    const html = document.documentElement;
    const attributes = accessAttributes(profile);
    for (const [key, value] of Object.entries(attributes)) html.setAttribute(key, value);
  }, [profile]);
  // The signal owns the choice: a key on a held picture changes it too, and a
  // later change of another setting must not write the former one back.
  useLayoutEffect(() => {
    setMotion(loadAccess(device()).motion);
    return subscribeMotion(() => {
      const motion = motionPreference();
      apply((current) => (current.motion === motion ? current : { ...current, motion }));
    });
  }, []);
  useLayoutEffect(() => {
    function refresh(e: StorageEvent) {
      if ((!e.key || e.key === ACCESS_STORAGE_KEY) && e.storageArea === device()) {
        const stored = loadAccess(device());
        apply(stored);
        setMotion(stored.motion);
        persisted(true);
      }
    }
    window.addEventListener('storage', refresh);
    return () => {
      window.removeEventListener('storage', refresh);
      for (const key of Object.keys(accessAttributes(loadAccess(null))))
        document.documentElement.removeAttribute(key);
    };
  }, []);
  return { profile, change, stored };
}
