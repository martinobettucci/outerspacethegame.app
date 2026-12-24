/** @spec docs/BACKLOG.md#O1-33 | docs/OVERHAUL.md §O1.33 | docs/DESIGN_SYSTEM_APP.md §8/14.47 | docs/MANUAL_PLAN.md §10.25 | CLAUDE.md §22/23 */
import { useCallback, useLayoutEffect, useState } from 'react';
import {
  ACCESS_STORAGE_KEY,
  accessAttributes,
  loadAccess,
  saveAccess,
  type AccessProfile,
} from './accessProfile';
import { setMotion } from './motionSignal';
import './accessMask.css';
import './optics.css';

function device() {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

export function useAccess() {
  const [profile, apply] = useState(() => loadAccess(device()));
  const [stored, persisted] = useState(true);
  const change = useCallback((value: AccessProfile) => {
    apply(value);
    persisted(saveAccess(device(), value));
  }, []);
  useLayoutEffect(() => {
    const html = document.documentElement;
    const attributes = accessAttributes(profile);
    for (const [key, value] of Object.entries(attributes)) html.setAttribute(key, value);
    setMotion(profile.motion);
  }, [profile]);
  useLayoutEffect(() => {
    function refresh(e: StorageEvent) {
      if ((!e.key || e.key === ACCESS_STORAGE_KEY) && e.storageArea === device()) {
        apply(loadAccess(device()));
        persisted(true);
      }
    }
    window.addEventListener('storage', refresh);
    return () => {
      window.removeEventListener('storage', refresh);
      for (const key of Object.keys(accessAttributes(loadAccess(null))))
        document.documentElement.removeAttribute(key);
      setMotion('system');
    };
  }, []);
  return { profile, change, stored };
}
