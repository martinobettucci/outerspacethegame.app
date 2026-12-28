/** @spec docs/BACKLOG.md#O1-91 | docs/MOVEMENTS.md §01 | docs/ANIMATION.md §21 | docs/DAT.md §14.165 | docs/DESIGN_SYSTEM_APP.md §§14.143, 14.144, 14.167 | docs/MANUAL_PLAN.md §10.145 */
import { useEffect, useId, useRef, useState } from 'react';
import { X } from 'lucide-react';
import type { Language } from '../i18n/terms';
import { waterPlant, type WaterPart } from '../i18n/waterPlant';

interface Props {
  lang: Language;
  level: number;
  recipe: string | null;
  selected?: WaterPart;
  choose(part?: WaterPart): void;
}

/** The same names for a tap on a face and a selection with the keyboard.
 * The list occupies only one corner, leaving the camera controls free. */
export function WaterTools({ lang, level, recipe, selected, choose }: Props) {
  const button = useRef<HTMLButtonElement>(null);
  const [open, show] = useState(false);
  const list = useId();
  // A hit on the equipment can arrive while the list is still showing.
  useEffect(() => show(false), [selected]);
  const words = waterPlant[lang];
  const parts: WaterPart[] = ['feed', 'pump'];
  if (level >= 2) parts.push('second');
  parts.push('fans', 'bridge');
  if (level >= 3) parts.push('meter');
  if (recipe === 'heavy_water') parts.push('bend');
  function select(part?: WaterPart) {
    choose(part);
    show(false);
    button.current?.focus({ preventScroll: true });
  }
  return (
    <div className="work-tools">
      <button ref={button} type="button" aria-expanded={open} aria-controls={open ? list : undefined}
        onClick={() => show(!open)}>{words.key}</button>
      {open && (
        <div className="work-tools-list" id={list} role="group" aria-label={words.parts}>
          {parts.map(part => (
            <button key={part} type="button" aria-pressed={selected === part}
              onClick={() => select(part)}>{words[part][0]}</button>
          ))}
        </div>
      )}
      {!open && selected && parts.includes(selected) && (
        <div className="work-tool">
          <div role="status"><strong>{words[selected][0]}</strong>{words[selected][1]}</div>
          <button type="button" onClick={() => select()} aria-label={words.clear}><X size={16} aria-hidden /></button>
        </div>
      )}
    </div>
  );
}
