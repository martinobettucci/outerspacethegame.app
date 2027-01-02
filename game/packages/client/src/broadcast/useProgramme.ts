/** @spec docs/BACKLOG.md#O6-91 | docs/DAT.md §14.174 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.175 */
/** @spec docs/BACKLOG.md#O1-40 | docs/DESIGN_SYSTEM_APP.md §§14.47/14.54 | docs/BROADCAST.md §7.4 | docs/OVERHAUL.md §O1.40 | docs/MANUAL_PLAN.md §10.32 */
/** @spec docs/BACKLOG.md#O1-33 | docs/OVERHAUL.md §O1.33 | docs/DESIGN_SYSTEM_APP.md §8/14.47 | docs/MANUAL_PLAN.md §10.25 | CLAUDE.md §22/23 */
import { gameNow, useClockSetting } from '../hooks/devClock';
import { motionSignal } from '../access/motionSignal';
/** @spec docs/BACKLOG.md#O1 | docs/BACKLOG.md#O3 | docs/BROADCAST.md §1–§7 | docs/SCHEMA.md §074 | docs/DAT.md §14.5 | docs/DESIGN_SYSTEM_APP.md §14.15/§14.21 | docs/MANUAL_PLAN.md §5/§10.1 | docs/OVERHAUL.md §O6.9 */
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { type Broadcast, RELAY_CAPACITY } from '@atg/shared';
import { AirQueue, type Command } from './airQueue';
import type { Language } from '../i18n/terms';
import { prepareCopy, type Edition } from './copy';
import { directSignal } from '../scenes/three/pictureSignal';

type Signal = 'tuning' | 'connected' | 'lost';
interface Feed {
  items: readonly Edition[];
  state: Signal;
  asOf: number;
  timeScale: number;
  received: number;
}
const clock = () => performance.now() / 1000;
const empty = (state: Signal): Feed => ({ items: [], state, asOf: 0, timeScale: 1, received: 0 });

/** No application query cache. A new complete, authorized edition supplants
 * the previous one even if the viewer paused a headline. */
function useFeed(viewer: string, lang: Language) {
  const [feed, setFeed] = useState<Feed>(() => empty('tuning'));
  useEffect(() => {
    let stopped = false,
      request: AbortController | undefined,
      retry: number | undefined;
    const meter = document.createElement('canvas').getContext('2d');
    const measure = (s: string) => (meter ? meter.measureText(s).width : Array.from(s).length * 9);
    const cancel = () => {
      window.clearTimeout(retry);
      request?.abort();
      request = undefined;
    };
    let previous: Edition[] = [];
    const silence = (status: Signal) => {
      previous = [];
      setFeed(empty(status));
    };
    const poll = async () => {
      if (stopped || document.hidden) return;
      const next = new AbortController();
      request = next;
      const deadline = window.setTimeout(() => next.abort(), 5500);
      try {
        const r = await fetch('/api/news', {
          credentials: 'include',
          headers: { 'X-ATG-Viewer': viewer },
          cache: 'no-store',
          signal: next.signal,
        });
        if (!r.ok) throw Error('Station unavailable');
        const data = (await r.json()) as Broadcast;
        if (request !== next || stopped || document.hidden) return;
        if (
          next.signal.aborted ||
          !Array.isArray(data.items) ||
          !Number.isFinite(data.asOf) ||
          !Number.isFinite(data.timeScale) ||
          data.timeScale <= 0
        )
          throw Error('Invalid header');
        if (meter) meter.font = '500 14px "JetBrains Mono", monospace';
        const items = data.items.slice(0, RELAY_CAPACITY).map((event) => {
          const old = previous.find((p) => p.id === event.id);
          return old && old.edition === JSON.stringify(event) ? old : prepareCopy(event, measure, lang);
        });
        previous = items;
        setFeed({
          items,
          state: 'connected',
          asOf: data.asOf,
          timeScale: data.timeScale,
          received: performance.now(),
        });
      } catch {
        if (request === next && !stopped) silence('lost');
      } finally {
        window.clearTimeout(deadline);
        if (request === next && !stopped) retry = window.setTimeout(poll, 3300);
      }
    };
    const wake = () => {
      cancel();
      silence('tuning');
      if (!document.hidden) void poll();
    };
    document.addEventListener('visibilitychange', wake);
    window.addEventListener('online', wake);
    const offline = () => {
      cancel();
      silence('lost');
    };
    window.addEventListener('offline', offline);
    void poll();
    return () => {
      stopped = true;
      cancel();
      window.removeEventListener('offline', offline);
      window.removeEventListener('online', wake);
      document.removeEventListener('visibilitychange', wake);
    };
  }, [viewer, lang]);
  return feed;
}
export function useProgramme(viewer: string, channel: number, lang: Language) {
  const feed = useFeed(viewer, lang);
  const [crt, setCrt] = useState(() => !directSignal());
  const [motion] = useState(() => motionSignal());
  const [still, setStill] = useState(motion.matches);
  const [queue] = useState(() => new AirQueue());
  const [time, setTime] = useState(clock);
  const [view, setView] = useState(() => queue.tick(time));
  const [copy, setCopy] = useState(false);
  const tuned = useRef(time);
  const ident = still ? 0 : 1.55;
  const since = Math.max(0, time - tuned.current);
  const transmit = () => Math.max(clock(), tuned.current + ident);
  useLayoutEffect(() => {
    const now = clock();
    tuned.current = now;
    setTime(now);
    setView(queue.command('replay', now + ident));
  }, [channel, queue, ident]);
  useLayoutEffect(() => {
    setView(queue.replace(feed.items, transmit()));
  }, [queue, feed]);
  useEffect(() => {
    const signal = (event: Event) => setCrt(!(event as CustomEvent<boolean>).detail);
    const reduce = () => setStill(motion.matches);
    motion.addEventListener('change', reduce);
    window.addEventListener('atg-picture', signal);
    const timer = window.setInterval(
      () => {
        if (document.hidden) return;
        const now = clock();
        setTime(now);
        setView(queue.tick(now));
      },
      still ? 250 : 68,
    );
    return () => {
      window.clearInterval(timer);
      motion.removeEventListener('change', reduce);
      window.removeEventListener('atg-picture', signal);
    };
  }, [queue, motion, still]);
  const current = feed.items.find((i) => i.id === view.id);
  const page = (cmd: Command) => {
    setView(queue.command(cmd, transmit()));
    if (cmd === 'resume') setCopy(false);
  };
  const showCopy = () => {
    if (!copy) page('pause');
    setCopy(!copy);
  };
  return {
    signal: feed.state,
    asOf: useClockSetting() ? gameNow() : feed.asOf + Math.max(0, time * 1000 - feed.received),
    scale: feed.timeScale,
    current,
    view,
    page,
    copy,
    showCopy,
    still,
    crt,
    time,
    since,
    ident: since < ident,
  };
}
