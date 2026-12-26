/** @spec docs/BACKLOG.md#O1-52 | docs/BACKLOG.md#O1-62 | docs/DESIGN_SYSTEM_APP.md §14.109 | docs/DAT.md §14.93 | docs/MANUAL_PLAN.md §10.93 */
/** @spec docs/BACKLOG.md#O1-33 | docs/OVERHAUL.md §O1.33 | docs/DESIGN_SYSTEM_APP.md §8/14.47 | docs/MANUAL_PLAN.md §10.25 | CLAUDE.md §22/23 */
import { motionSignal } from '../access/motionSignal';
/** @spec docs/BACKLOG.md#O5 | docs/CIVIL_ENGINEERING.md §1–3 | docs/GAME_BOOK.md §10/§18/§19.3 | docs/DESIGN_GUIDE.md §3.2/§5.1/§13 | docs/SCHEMA.md §076 | docs/DAT.md §14.8 | docs/DESIGN_SYSTEM_APP.md §14.23 | docs/MANUAL_PLAN.md §10.2 */
import { useLayoutEffect, useRef } from 'react';
import type { Quality } from '@atg/shared';
import { useLanguage } from '../i18n/session';
import type { Language } from '../i18n/terms';
import { climateIndex } from './climateIndex';
import { valveLock } from './valveLock';
import { habitability } from './habitability';
import { parcelMeter } from './parcelMeter';

type Face<T extends unknown[]> = (ctx: CanvasRenderingContext2D) => { tick: (...args: T) => void };
/** An individual, motion-aware physical readout. Its textual value is
 * always printed outside the drawing, including without canvas. */
function Dial<T extends unknown[]>({
  factory,
  args,
  w,
  h,
  fast = false,
}: {
  factory: Face<[number, ...T, boolean]>;
  args: T;
  w: number;
  h: number;
  fast?: boolean;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  const current = useRef(args);
  useLayoutEffect(() => {
    current.current = args;
  }, [...args]);
  useLayoutEffect(() => {
    const c = ref.current?.getContext('2d');
    if (!c) return;
    c.setTransform(2, 0, 0, 2, 0, 0);
    const face = factory(c);
    const reduce = motionSignal();
    const tick = () => {
      if (!document.hidden) face.tick(performance.now() / 1000, ...current.current, reduce.matches);
    };
    tick();
    const task = window.setInterval(tick, fast ? 40 : 140);
    return () => window.clearInterval(task);
  }, [factory, w, h, fast]);
  return (
    <canvas
      aria-hidden
      ref={ref}
      width={w * 2}
      height={h * 2}
      style={{ width: w, maxWidth: '100%', height: 'auto' }}
    />
  );
}
const gradeFace = (lang: Language) => (c: CanvasRenderingContext2D) => ({
  tick: (t: number, q: Quality, n: Quality | null, p: number, s: boolean) =>
    climateIndex(c, q, n, p, t, s, lang),
});
const capacityFace = (lang: Language) => (c: CanvasRenderingContext2D) => {
  const h = habitability(c, lang);
  return {
    tick: (t: number, people: number, now: number, goal: number, s: boolean) =>
      h.tick(t * 1000, people, now, goal, s),
  };
};
/** One face per language, built once: a new factory would restart the drawing. */
const gradeFaces = { en: gradeFace('en'), fr: gradeFace('fr') };
const capacityFaces = { en: capacityFace('en'), fr: capacityFace('fr') };
export function QualityMeter({
  quality,
  next,
  progress,
}: {
  quality: Quality;
  next: Quality | null;
  progress: number;
}) {
  return <Dial w={246} h={88} factory={gradeFaces[useLanguage()]} args={[quality, next, progress]} />;
}
export function CapacityMeter({ people, now, goal }: { people: number; now: number; goal: number }) {
  return <Dial w={260} h={80} factory={capacityFaces[useLanguage()]} args={[people, now, goal]} />;
}
export function PaymentMeter({ paid, offered, total }: { paid: number; offered: number; total: number }) {
  return <Dial w={274} h={22} factory={parcelMeter} args={[paid, offered, total]} />;
}
export function ConsentKey({ pressed, armed }: { pressed: boolean; armed: boolean }) {
  return <Dial w={56} h={50} fast factory={valveLock} args={[pressed, armed]} />;
}
