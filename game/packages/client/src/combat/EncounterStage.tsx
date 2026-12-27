/** @spec docs/BACKLOG.md#O1-80 | docs/DESIGN_SYSTEM_APP.md §14.137 */
/** @spec docs/BACKLOG.md#O4-11 | docs/COMBAT.md §22 | docs/ANIMATION.md §10 | docs/ASSET_PIPELINE.md §10.5 | docs/DESIGN_SYSTEM_APP.md §14.71 | docs/DAT.md §14.50 | docs/MANUAL_PLAN.md §10.50 */
/** @spec docs/BACKLOG.md#O1-40 | docs/DESIGN_SYSTEM_APP.md §§14.47/14.54 | docs/BROADCAST.md §7.4 | docs/OVERHAUL.md §O1.40 | docs/MANUAL_PLAN.md §10.32 */
/** @spec docs/BACKLOG.md#O1 | docs/AUDIO_PLAN.md §8–10 | docs/DESIGN_SYSTEM_APP.md §14.19–14.20 | docs/ASSET_PIPELINE.md §10.7–10.8 | docs/DAT.md §14.3–14.4 | docs/MANUAL_PLAN.md §10 | docs/OVERHAUL.md §O6.11–O6.12 */
import {Globe2} from 'lucide-react'
import { useAudio } from '../audio/useAudio'
import { MotionHold } from '../access/MotionHold'
import { useReducedMotion } from '../access/useReducedMotion'
import { useLanguage } from '../i18n/session'
/** @spec docs/BACKLOG.md#O4 | docs/COMBAT.md §2/§3/§4/§7/§8 | docs/OVERHAUL.md §O1 | docs/DESIGN_SYSTEM.md §6/§9 | docs/DESIGN_SYSTEM_APP.md §5/§6/§14 | docs/MANUAL_PLAN.md §6 */
import { useEffect, useId, useRef, useState, type KeyboardEvent, type RefObject } from 'react';
import { BadgeAlert, Building2, Camera, Maximize, Minimize, Pause, Play, RotateCcw, Scan, ZoomIn, ZoomOut, type LucideIcon } from 'lucide-react';
import { hullPortrait } from '../scenes/three/VesselStage';
import { useCombatText } from './copy';

import type { Actor, Encounter } from './encounter';
import { createEncounterStage } from './encounterRuntime';
import { UnitArt } from './Instruments';

function Still({ actor }: { actor: Actor }) {
  const shape=actor.figure;
  if (shape.kind==='ship') return <img alt="" className="def-art" src={hullPortrait(shape.model)} />;
  if (shape.kind==='unit') return <UnitArt kind={shape.key} level={shape.level} size={160} />;
  if(shape.kind==='planet')return <Globe2 size={54} aria-hidden />;
  return shape.kind==='screen' ? <BadgeAlert size={54} aria-hidden /> : <Building2 size={54} aria-hidden />;
}

function CameraControl({ label, icon:Icon, act, keyRef }: { label:string; icon:LucideIcon; act:()=>void; keyRef?:RefObject<HTMLButtonElement> }) {
  return <button ref={keyRef} type="button" className="def-btn def-icon" title={label} aria-label={label} onClick={act}>
    <Icon aria-hidden size={18} />
  </button>;
}

function Caption({ actor, damage, lost }: { actor:Actor; damage?:number; lost?:boolean }) {
  const {format, copy}=useCombatText();
  return <span className="def-camera-name">
    <strong title={actor.name}>{actor.name}</strong>
    {(!!damage||lost) && <span data-risk>{!!damage && format.damage(damage)} {lost && copy.lost}</span>}
  </span>;
}

/** Expansion keeps the same canvas, GPU resources, camera and focus
 * target. Incoming reports may update the figures without reopening it. */
export function EncounterStage({ shot, compact=false }: { shot:Encounter; compact?:boolean }) {
  const {copy, format}=useCombatText();
  const lang=useLanguage();
  const {manager}=useAudio()
  const canvas=useRef<HTMLCanvasElement>(null);
  const runtime=useRef<ReturnType<typeof createEncounterStage>|null>(null);
  const [unavailable,fail]=useState(false);
  const [paused,pause]=useState(false);
  const held=useReducedMotion();
  const pauseKey=useRef<HTMLButtonElement>(null);
  const [expanded,enlarge]=useState(false);
  const captions=useId(), description=useId();
  useEffect(()=>{
    const element=canvas.current;
    if (unavailable) { enlarge(false);return; }
    if (!element) return;
    try {
      runtime.current=createEncounterStage(element,()=>fail(true),pause,manager.listener);
    } catch { fail(true); }
    return ()=>{ runtime.current?.dispose(); runtime.current=null; };
  },[unavailable]);
  useEffect(()=>{
    try { runtime.current?.update(shot); }
    catch { fail(true); }
  },[shot]);
  function expandedKeys(event:KeyboardEvent<HTMLDivElement>) {
    if (!expanded) return;
    if (event.key==='Escape') {
      event.preventDefault();
      event.stopPropagation();
      enlarge(false);
      event.currentTarget.querySelector<HTMLButtonElement>('.def-expand button')?.focus();
    } else if (event.key==='Tab') {
      const items=event.currentTarget.querySelectorAll<HTMLElement>('button,[tabindex="0"]');
      const first=items[0],last=items[items.length-1];
      if (first && last && (event.shiftKey ? document.activeElement===first : document.activeElement===last)) {
        event.preventDefault();
        (event.shiftKey?last:first).focus();
      }
    }
  }
  const flash=shot.flash;
  return <div className="def-theater" role={expanded?'dialog':'group'}
    aria-modal={expanded||undefined} aria-label={shot.right?copy.encounter:copy.inspector}
    data-compact={compact||undefined} data-expanded={expanded||undefined} data-unit={shot.left.figure.kind==='unit'||undefined}
    onKeyDown={expandedKeys}>
    <div className="def-camera">
      {unavailable ? <div className="def-camera-still">
        <Still actor={shot.left} />
        {shot.right && <Still actor={shot.right} />}
      </div> : <canvas ref={canvas} role="img" aria-label={copy.camera} aria-describedby={captions+' '+description}
        tabIndex={0} title={copy.cameraKeys} />}
      <div className="def-camera-type">
        <span><Camera size={14} aria-hidden />{shot.historical?copy.reconstructed:shot.right?copy.staged:copy.inspector}</span>
        {flash ? <b>{copy.round} {format.ordinal(flash.round)}</b> :
          shot.distance!==undefined && <b>{format.distance(shot.distance)}</b>}
      </div>
      <div className="def-camera-captions" id={captions}>
        <Caption actor={shot.left} damage={flash?.counter} lost={flash?.leftLost} />
        {shot.right && <Caption actor={shot.right} damage={flash?.damage} lost={flash?.rightLost} />}
      </div>
    </div>
    {!unavailable && <div className="def-camera-tools" role="group" aria-label={copy.cameraTools}>
      <CameraControl label={copy.zoomOut} icon={ZoomOut} act={()=>runtime.current?.key('-')} />
      <CameraControl label={copy.zoomIn} icon={ZoomIn} act={()=>runtime.current?.key('+')} />
      <CameraControl label={copy.reset} icon={Scan} act={()=>runtime.current?.key('Home')} />
      {(!held || !paused) && <CameraControl keyRef={pauseKey} label={paused?copy.play:copy.pause} icon={paused?Play:Pause} act={()=>runtime.current?.pause(!paused)} />}
      {flash && <CameraControl label={copy.replay} icon={RotateCcw} act={()=>runtime.current?.replay()} />}
      <span className="def-expand"><CameraControl label={expanded?copy.collapse:copy.expand}
        icon={expanded?Minimize:Maximize} act={()=>enlarge(!expanded)} /></span>
      {/* A held picture says why on its own line, under the camera keys. */}
      <MotionHold lang={lang} label={copy.play} playing={!paused} focusTo={pauseKey} />
    </div>}
    <small className="def-camera-help" id={description}>
      {unavailable ? copy.noCamera : <>
        {paused && <strong>{copy.frozen} · </strong>}
        {expanded ? copy.cameraKeys : <><span aria-hidden>{copy.cameraShort}</span>
          <span className="def-camera-a11y">{copy.cameraKeys}</span></>}
      </>}
    </small>
  </div>;
}
