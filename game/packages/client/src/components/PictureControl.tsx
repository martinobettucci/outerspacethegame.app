/** @spec docs/BACKLOG.md#O1 | docs/GAME_BOOK.md §17/26 | docs/ASSET_PIPELINE.md §10 | docs/DAT.md §12 | docs/DESIGN_SYSTEM.md §7/9 | docs/DESIGN_SYSTEM_APP.md §14 | docs/MANUAL_PLAN.md §10 */
import { useState } from 'react';
import { Lever } from './Hardware';
import { changeSignal, directSignal } from '../scenes/three/pictureSignal';

/** The signal switch changes the picture only. All controls stay outside. */
export function PictureControl() {
  const [direct,setDirect]=useState(directSignal);
  return (
    <button type="button" className="atg-signal"
      aria-label="CRT picture" aria-pressed={!direct}
      title={direct?'Show the CRT picture':'Turn off CRT effects'}
      onClick={()=>{changeSignal(!direct);setDirect(!direct);}}>
      <Lever on={!direct}/>
      <span>{direct?'Direct':'CRT'}</span>
    </button>
  );
}
