/** @spec docs/BACKLOG.md#O1-99 | docs/DESIGN_SYSTEM_APP.md §§14.145, 14.151 | docs/ANIMATION.md §20 | docs/DAT.md §14.146 */
import { useEffect } from 'react';
import { api } from '../api';
import type { View } from '../state';
import { receiveSkies, skyPollMs } from './three/sky/skyClock';

/** One request for the chart or battle, one world on a surface. Hidden tabs
 * stop polling. A late reply cannot reach another station or another captain. */
export function useSkyFeed(view: View, viewer: string, speed: number) {
  const scope = view.kind === 'planet' ? view.planetId : view.kind === 'ruins' ? view.bodyId
    : view.kind === 'combat' || (view.kind === 'galaxy' && !view.fleet) ? '*' : null;
  useEffect(() => {
    if (!scope) return;
    let closed = false, busy = false;
    const read = async () => {
      if (document.hidden || busy) return;
      busy = true;
      try {
        const frame = await api.skies(viewer, scope === '*' ? undefined : scope);
        if (!closed && !document.hidden) receiveSkies(frame, speed);
      } catch {
        if (!closed) receiveSkies(null);
      } finally {
        busy = false;
      }
    };
    void read();
    const timer = window.setInterval(read, skyPollMs(speed));
    document.addEventListener('visibilitychange', read);
    return () => {
      closed = true;
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', read);
      receiveSkies(null);
    };
  }, [scope, viewer, speed]);
}
