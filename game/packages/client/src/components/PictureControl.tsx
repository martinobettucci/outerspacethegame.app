/** @spec docs/BACKLOG.md#O1-40 | docs/DESIGN_SYSTEM_APP.md §§14.47/14.54 | docs/BROADCAST.md §7.4 | docs/OVERHAUL.md §O1.40 | docs/MANUAL_PLAN.md §10.32 */
/** @spec docs/BACKLOG.md#O1 | docs/GAME_BOOK.md §17/26 | docs/ASSET_PIPELINE.md §10 | docs/DAT.md §12 | docs/DESIGN_SYSTEM.md §7/9 | docs/DESIGN_SYSTEM_APP.md §14 | docs/MANUAL_PLAN.md §10 */
import { useLanguage as usePanelLanguage } from '../i18n/session';
import { signLabels } from '../i18n/signLabels';
import { useState } from 'react';
import { Lever } from './Hardware';
import { changeSignal, directSignal } from '../scenes/three/pictureSignal';

/** The signal switch changes the picture only. All controls stay outside. */
export function PictureControl() {
  const legends = signLabels[usePanelLanguage()];
  const [direct,setDirect]=useState(directSignal);
  return (
    <button type="button" className="atg-signal"
      aria-label={legends.crtPicture} aria-pressed={!direct}
      title={direct?legends.showTheCrtPicture:legends.turnOffCrtEffects}
      onClick={()=>{changeSignal(!direct);setDirect(!direct);}}>
      <Lever on={!direct}/>
      <span>{direct?'Direct':'CRT'}</span>
    </button>
  );
}
