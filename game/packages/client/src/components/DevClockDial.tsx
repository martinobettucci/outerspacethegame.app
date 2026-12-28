/** @spec docs/BACKLOG.md#O6-91 | docs/DAT.md §14.174 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.175 */
import { useEffect, useRef, useState, type CSSProperties, type PointerEvent } from 'react';
import { RotateCcw } from 'lucide-react';
import { devClockStops, type DevClockReading } from '@atg/shared';
import { call, type ApiError } from '../api';
import { acceptReading, clockSetting } from '../hooks/devClock';
import { dialWords, factor } from '../i18n/devClock';
import { Analog } from './Hardware';
import '../styles/dev-clock.css';

interface Props {
  lang: 'en' | 'fr';
  viewer: string;
  reading: DevClockReading;
}
type Refusal = 'stale' | 'invalid' | 'session' | 'forbidden' | 'failed';
const refusal = (status: number): Refusal =>
  status === 409 ? 'stale' : status === 400 ? 'invalid' : status === 401 ? 'session'
    : status === 403 ? 'forbidden' : 'failed';

export default function DevClockDial({ lang, viewer, reading }: Props) {
  const copy = dialWords[lang];
  const stops = devClockStops(reading.base);
  const position = stops.indexOf(reading.speed);
  const ring = useRef<HTMLDivElement>(null);
  const grip = useRef<{ id: number; index: number; from: DevClockReading } | null>(null);
  const sending = useRef(false);
  const [preview, show] = useState<number>();
  const [pending, wait] = useState(false);
  const [error, report] = useState<Refusal>();
  const index = preview ?? position;
  const number = stops[index]!;
  const label = number === 0 ? copy.pause + ' · ' + factor(number) : factor(number);

  async function turn(next: number, from = reading) {
    if (sending.current) return;
    show(undefined);
    if (from !== clockSetting()) return report('stale');
    const speed = stops[next];
    if (speed === undefined || speed === from.speed) return;
    sending.current = true;
    report(undefined);
    wait(true);
    show(next);
    try {
      const confirmed = await call<DevClockReading>('POST', '/dev-clock', { speed, revision: from.revision }, viewer);
      acceptReading(viewer, confirmed, from);
    } catch (reason) {
      const problem = reason as ApiError;
      if (problem.devClock) acceptReading(viewer, problem.devClock, from);
      report(problem.error === 'session_changed' ? 'session' : refusal(problem.status));
    } finally {
      sending.current = false;
      wait(false);
      show(undefined);
    }
  }

  // The range owns native keyboard steps and pointer capture. Preview a
  // continuous drag locally, then send only the last stop on release.
  function begin(e: PointerEvent<HTMLDivElement>) {
    if (!sending.current && e.button === 0 && e.isPrimary && !grip.current && e.target instanceof HTMLInputElement) {
      grip.current = { id: e.pointerId, index: position, from: reading };
    }
  }
  function change(next: number) {
    if (sending.current) return;
    if (!grip.current) return void turn(next);
    grip.current.index = next;
    show(next);
  }
  function release(e: PointerEvent<HTMLDivElement>) {
    const held = grip.current;
    if (!held || held.id !== e.pointerId) return;
    grip.current = null;
    if (e.type === 'pointerup') void turn(held.index, held.from);
    else show(undefined);
  }
  useEffect(() => {
    const node = ring.current!;
    const wheel = (e: WheelEvent) => {
      if (e.ctrlKey || e.metaKey || !e.deltaY) return;
      e.preventDefault();
      e.stopPropagation();
      if (!grip.current) void turn(position - Math.sign(e.deltaY));
    };
    node.addEventListener('wheel', wheel, { passive: false });
    return () => node.removeEventListener('wheel', wheel);
  }, [reading, viewer]);

  return (
    <section className="dev-dial" aria-label={copy.name} aria-busy={pending}>
      <div className="dev-dial__ring" ref={ring}
        onPointerDownCapture={begin} onPointerUpCapture={release}
        onPointerCancelCapture={release} onLostPointerCaptureCapture={release}>
        {stops.map((n, i) => <i key={n} aria-hidden="true" data-on={i === index}
          style={{ '--cut': (i / (stops.length - 1) - .5) * 270 + 'deg' } as CSSProperties} />)}
        <Analog kind="rotary" value={index} max={stops.length - 1} onValue={change}
          name={copy.name} formatted={label} describedBy="dev-dial-use" id="dev-dial-input" />
      </div>
      <div className="dev-dial__plate">
        <label htmlFor="dev-dial-input">{copy.name}</label>
        <output htmlFor="dev-dial-input" aria-live="polite">
          {label}{pending && <small>{copy.pending}</small>}
        </output>
        <button type="button" className="hw-key" aria-disabled={pending || reading.speed === reading.base}
          onClick={() => void turn(stops.indexOf(reading.base))}>
          <RotateCcw size={15} aria-hidden="true" />{copy.reset} {factor(reading.base)}
        </button>
      </div>
      <p id="dev-dial-use">{copy.shared} {copy.control}</p>
      {error && <p role="alert">{copy[error]}</p>}
    </section>
  );
}
