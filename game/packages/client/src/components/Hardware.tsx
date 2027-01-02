/** @spec docs/BACKLOG.md#O2-17 | docs/FLEET_INSTRUCTIONS.md §1–7 | docs/SCHEMA.md §078 | docs/GAME_BOOK.md §15 | docs/DESIGN_GUIDE.md §17 | docs/DAT.md §14.14 | docs/DESIGN_SYSTEM_APP.md §14.30/14.33 | docs/MANUAL_PLAN.md §10.8/10.11 */
/** @spec docs/BACKLOG.md#O1 | docs/AUDIO_PLAN.md §4–8 | docs/DESIGN_SYSTEM_APP.md §13/14.4 | docs/ASSET_PIPELINE.md §10.4 | docs/DAT.md §14.2 */
/** @spec docs/BACKLOG.md#O5-43 | docs/DESIGN_SYSTEM_APP.md §14.191 */
/** @spec docs/BACKLOG.md#O1 | docs/GAME_BOOK.md §17/26 | docs/ASSET_PIPELINE.md §10 | docs/DAT.md §12 | docs/DESIGN_SYSTEM.md §7/9 | docs/DESIGN_SYSTEM_APP.md §14 | docs/MANUAL_PLAN.md §10 */
import {
  type CSSProperties, type InputHTMLAttributes, type PointerEvent,
  useEffect, useRef,
} from 'react';
import type { Mechanism, mountPart } from '../scenes/three/panelHardware';

import { sound } from '../audio/effects';

// The rendered mechanism is a finish over a working control, and brings
// three.js with it. Once it has arrived every later part mounts immediately.
type Workshop = { mountPart: typeof mountPart };
let workshop: Workshop | undefined;
let delivery: Promise<Workshop> | undefined;
function openWorkshop() {
  delivery ??= import('../scenes/three/panelHardware').then(
    (parts) => (workshop = parts),
    (cause: unknown) => {
      delivery = undefined;
      throw cause;
    },
  );
  return delivery;
}

function HardwarePart({ kind, value }: { kind: Mechanism; value: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const control = useRef<ReturnType<typeof mountPart> | null>(null);
  const position = useRef(value);
  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    let live = true;
    function fit(parts: Workshop) {
      if (!live || !canvas) return;
      control.current = parts.mountPart(canvas, kind);
      control.current.set(position.current);
    }
    if (workshop) fit(workshop);
    // Without it the CSS drawing of the control stays in place.
    else void openWorkshop().then(fit, () => undefined);
    return () => {
      live = false;
      control.current?.unmount();
      control.current = null;
    };
  }, [kind]);
  useEffect(() => {
    position.current = value;
    control.current?.set(value);
  }, [kind, value]);
  return <canvas aria-hidden="true" ref={ref} className="hw-component" />;
}

export function Indicator({ on }: { on:boolean }) {
  return <i className="hw-led" aria-hidden="true" data-on={on}/>;
}

export function Lever({ on }: { on:boolean }) {
  return (
    <span className="hw-flight" aria-hidden="true" data-on={on}>
      <HardwarePart kind="toggle" value={Number(on)}/>
      <Indicator on={on}/>
    </span>
  );
}

export function Switch(props: InputHTMLAttributes<HTMLInputElement>) {
  return (
    <span className="hw-switch">
      <input {...props} type="checkbox"/>
      <Lever on={!!props.checked}/>
    </span>
  );
}

type Travel = { id:number; x:number; y:number; angle:number; current:number };
export function angularStep(current:number, previous:number) {
  return Math.atan2(Math.sin(current-previous),Math.cos(current-previous));
}

type Props = {
  kind: 'rotary' | 'vertical' | 'horizontal';
  min?: number; max?: number; step?: number; value: number;
  disabled?: boolean;
  onValue: (value: number) => void;
  name: string;
  formatted?: string;
  testId?: string;
  id?:string;
  describedBy?:string;
  onBlur?:()=>void;
  /** A tick on a horizontal track, as a share of its length. */
  mark?: number;
  /** A finger that starts beside the grip leaves the page its vertical
   * scroll. A tap or a sideways drag still sets the value (§14.191). */
  pans?: boolean;
};

/** How far a finger may move and still count as a tap. */
const TAP_PX = 8;

/** A real range input owns focus and keyboard navigation. Direct manipulation
 * uses pointer capture so a fine adjustment can finish outside the panel. */
export function Analog({ kind, min=0, max=100, step=1, value, disabled, onValue, name, formatted, testId, id, describedBy, onBlur, mark, pans }: Props) {
  const grip = useRef<Travel|null>(null);
  const range = useRef<HTMLInputElement>(null);
  /** A finger beside the grip that has neither tapped nor gone sideways yet. */
  const waiting = useRef<{id:number; x:number; y:number}|null>(null);
  /** While it lasts, the browser's own reading of that finger is refused. */
  const scrolling = useRef(false);
  const dial = kind==='rotary';
  const vertical = kind==='vertical';
  const span = max-min;
  const fraction = Math.min(1,Math.max(0,(value-min)/(span||1)));
  const place = useRef(fraction);
  place.current = fraction;
  /** The 44 px grip travels 16 px inside each end of a horizontal track. */
  function onGrip(input: HTMLInputElement, x: number) {
    const box = input.getBoundingClientRect();
    return Math.abs(x - box.left - 16 - (box.width-32)*place.current) <= 22;
  }
  function adjust(v:number) {
    if(v===value) return;
    onValue(v);
    sound(dial?'detent':'fader');
  }
  const commit=(f:number)=>{
    const bounded=Math.min(1,Math.max(0,f));
    const adjusted = min + Math.round(bounded*span/step)*step;
    const output=Number(Math.min(max,Math.max(min,adjusted)).toFixed(6));
    adjust(output);
    return bounded;
  };
  function coordinates(e:PointerEvent<HTMLInputElement>) {
    const box=e.currentTarget.getBoundingClientRect();
    const x=e.clientX-box.x-box.width/2;
    const y=e.clientY-box.y-box.height/2;
    return { angle:Math.atan2(x,-y), x,y, length:(vertical?box.height:box.width)-32 };
  }
  function pointerDown(e:PointerEvent<HTMLInputElement>) {
    if (disabled || e.button !== 0 || !e.isPrimary || grip.current) return;
    if (pans && e.pointerType === 'touch' && !onGrip(e.currentTarget, e.clientX)) {
      waiting.current = {id:e.pointerId, x:e.clientX, y:e.clientY};
      return;
    }
    e.preventDefault();
    e.stopPropagation();
    e.currentTarget.focus({preventScroll:true});
    e.currentTarget.setPointerCapture(e.pointerId);
    const {angle,x,y,length}=coordinates(e);
    let initial=fraction;
    // The graduation arc is an absolute control. On the grip itself
    // use relative motion to prevent the indicator jumping to the cursor.
    if (!e.shiftKey && dial && Math.hypot(x,y) > e.currentTarget.offsetWidth*.32) {
      initial=commit(.5+angle/(Math.PI*1.5));
    } else if (!e.shiftKey && !dial && Math.abs((vertical?-y:x)-length*(fraction-.5))>15) {
      initial=commit(.5+(vertical?-y:x)/length);
    }
    grip.current={id:e.pointerId,x,y,angle,current:initial};
  }
  /** The finger beside the grip has gone sideways: it now holds the value. */
  function take(e:PointerEvent<HTMLInputElement>) {
    const w=waiting.current!;
    const dx=Math.abs(e.clientX-w.x), dy=Math.abs(e.clientY-w.y);
    if (Math.max(dx,dy) <= TAP_PX) return;
    waiting.current=null;
    if (dy >= dx) return;
    e.preventDefault();
    e.stopPropagation();
    e.currentTarget.focus({preventScroll:true});
    e.currentTarget.setPointerCapture(e.pointerId);
    const {angle,x,y,length}=coordinates(e);
    grip.current={id:e.pointerId,x,y,angle,current:commit(.5+x/length)};
  }
  function pointerUp(e:PointerEvent<HTMLInputElement>) {
    const w=waiting.current;
    if (w?.id===e.pointerId) {
      waiting.current=null;
      if (!disabled && Math.max(Math.abs(e.clientX-w.x), Math.abs(e.clientY-w.y)) <= TAP_PX) {
        const {x,length}=coordinates(e);
        e.currentTarget.focus({preventScroll:true});
        commit(.5+x/length);
      }
    }
    release(e);
  }
  function pointerCancel(e:PointerEvent<HTMLInputElement>) {
    if (waiting.current?.id===e.pointerId) waiting.current=null;
    release(e);
  }
  function pointerMove(e:PointerEvent<HTMLInputElement>){
    if (waiting.current?.id===e.pointerId) { take(e); return; }
    const g=grip.current;
    if (disabled || !g || g.id!==e.pointerId) return;
    e.preventDefault();
    e.stopPropagation();
    const {angle,x,y,length}=coordinates(e);
    const delta=dial
      ? (Math.hypot(x,y)>6 && Math.hypot(g.x,g.y)>6 ? angularStep(angle,g.angle)/(1.5*Math.PI):0)
      : (vertical?g.y-y:x-g.x)/length;
    g.x=x; g.y=y; g.angle=angle;
    g.current=commit(g.current+delta*(e.shiftKey ? .15 : 1));
  }
  const release=(e:PointerEvent<HTMLInputElement>)=>{
    if(grip.current?.id!==e.pointerId) return;
    grip.current=null;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) e.currentTarget.releasePointerCapture(e.pointerId);
    e.stopPropagation();
  };
  // On a phone the native range also moves by the finger's horizontal position
  // and overrides the travel read above. React listens passively, so refuse here.
  useEffect(()=>{
    const input=range.current!;
    const hold=(e:TouchEvent)=>{
      if (pans && !onGrip(input, e.touches[0]!.clientX)) scrolling.current=true;
      else e.preventDefault();
    };
    const lift=()=>{ scrolling.current=false; };
    input.addEventListener('touchstart',hold,{passive:false});
    input.addEventListener('touchend',lift);
    input.addEventListener('touchcancel',lift);
    return ()=>{
      input.removeEventListener('touchstart',hold);
      input.removeEventListener('touchend',lift);
      input.removeEventListener('touchcancel',lift);
    };
  },[pans]);
  const style = {
    '--travel':fraction,
    '--hw-angle':(fraction-.5)*270+'deg',
  } as CSSProperties;
  return (
    <span className={`hw-range hw-${kind}`} style={style}>
      <input ref={range} type="range" min={min} max={max} value={value} step={step} disabled={disabled}
        id={id} aria-describedby={describedBy} onBlur={onBlur} data-testid={testId} aria-label={name} aria-valuetext={formatted}
        aria-orientation={vertical?'vertical':'horizontal'}
        onChange={e=>{ if (!scrolling.current) adjust(Number(e.target.value)); }}
        onPointerDown={pointerDown} onPointerMove={pointerMove}
        onLostPointerCapture={release} onPointerCancel={pointerCancel} onPointerUp={pointerUp}
        onDragStart={e=>e.preventDefault()} />
      {!dial && <span className="hw-slot" aria-hidden="true"/>}
      {mark !== undefined && <span className="hw-mark" aria-hidden="true" style={{'--at':mark} as CSSProperties}/>}
      <span className="hw-grip" aria-hidden="true">
        <HardwarePart kind={dial?'rotary':'fader'} value={fraction}/>
      </span>
    </span>
  );
}
