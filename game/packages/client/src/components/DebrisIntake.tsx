/** @spec docs/BACKLOG.md#O4-27 | docs/COMBAT.md §32 | docs/DAT.md §14.224 | docs/DESIGN_SYSTEM_APP.md §14.235 | docs/MANUAL_PLAN.md §10.212 */
import { useId, useRef, useState } from 'react';
import { Check } from 'lucide-react';
import { cargoIntake, type CargoPick, type ResourceId } from '@atg/shared';
import { api, type JunkFieldView, type ShipView } from '../api';
import { gameNow } from '../hooks/devClock';
import { cargoWords, debrisLabels } from '../i18n/debrisLabels';
import { textFor, useLanguage } from '../i18n/language';
import { decimal } from '../port/counter';
import { tellChart, type ChartNotice } from '../scenes/chartNotice';
import { FloatingGoods } from './FloatingGoods';
import { junkIntake } from './OutputForecast';
import { cargoMass } from './freight';
import { canScoopHere } from './orderRules';

/** One order for the field. The fragment scoop has no resource key, even
 * when intact boxes of junk are floating beside the fragments. */
export function DebrisIntake({ field, ship, viewer, feedback, refresh, scooped }: {
  field: JunkFieldView;
  ship: ShipView;
  viewer?: string;
  feedback: (notice: ChartNotice) => void;
  refresh: () => void;
  scooped: () => void;
}) {
  const lang = useLanguage();
  const t = textFor(lang).galaxy;
  const words = cargoWords[lang];
  const scrap = debrisLabels[lang];
  const description = useId();
  // The implicit order for a collector is its usual scoop. After a
  // pickup wait for a new choice, even if fragments remain.
  const [choice, select] = useState<ResourceId | 'fragments' | undefined>('fragments');
  const selected = choice === 'fragments' ? undefined : choice;
  const [maximum, write] = useState('');
  const [pending, setPending] = useState(false);
  const sending = useRef(false);
  const fragments = field.amountT > 0;
  const scoop = fragments && canScoopHere(ship);
  const busy = ship.mission || ship.claimingTargetId || ship.harvestingStarId ||
    ship.transfer || ship.anchoredProbeId || ship.custody || ship.meetingAway ||
    ship.noxWork || ship.morphingShield || ship.installingItem || ship.line ||
    Object.values(ship.conversions ?? {}).some(work => work.workId || (work.processEndsAtMs ?? 0) > gameNow());
  const stranded = ship.status === 'stranded';
  const canTake = !stranded && !busy;
  const tons = maximum.trim() ? decimal(maximum) : undefined;
  const invalid = tons !== undefined && (!Number.isFinite(tons) || tons <= 1e-9);
  // A new reading may remove a pile. Never replace a chosen order with
  // a different one under the captain's finger.
  const available = selected && field.floating?.[selected];
  const load = selected && available ? cargoIntake(selected, available, ship, tons) : 0;
  const takingFragments = scoop && choice === 'fragments';
  const intake = takingFragments ? junkIntake(ship, field.amountT, lang) : undefined;

  function choose(key?: ResourceId) {
    if (key !== selected) write('');
    select(key ?? 'fragments');
  }

  async function submit(pick?: CargoPick) {
    if (sending.current) return;
    sending.current = true;
    setPending(true);
    try {
      const result = await api.collectJunk(ship.id, pick, viewer);
      scooped();
      feedback(pick ? tellChart('cargoMoved', 'load', result.collected, pick.resource)
        : tellChart('line', 'junkCollected'));
      if (pick) {
        select(undefined);
        write('');
      }
    } catch (error) {
      feedback(tellChart('refused', 'collectRefused', error));
    } finally {
      sending.current = false;
      setPending(false);
      refresh();
    }
  }

  return <div className="gx-slip" data-use-target="scoop" aria-busy={pending}>
    {field.floating && <FloatingGoods goods={field.floating} selected={selected}
      choose={canTake ? choose : undefined} disabled={pending} />}
    {fragments && (scoop && (field.floating || !takingFragments) ?
      <button type="button" className="chart-key drift-fragments" data-use-key
        aria-pressed={takingFragments} disabled={pending} onClick={() => choose()}>
        {scrap.mass} · {scrap.tonnes(field.amountT)}
        {takingFragments && <Check size={16} aria-hidden />}
      </button> :
      <span className="gx-note gx-warm">
        {field.floating ? scrap.mass : t.junkFieldHere} — {scrap.tonnes(field.amountT)}
      </span>)}
    {stranded && (ship.junkCollector || field.floating) && <p>{t.strandedHint}</p>}
    {field.floating && !stranded && busy && <p>{words.busy}</p>}
    {field.floating && canTake && !takingFragments && !selected && <p>{words.choose}</p>}
    {selected && !available && <p role="status">{words.gone}</p>}
    {selected && available && canTake && <>
      <label className="gx-label drift-max">
        {words.ceiling}
        <input type="text" inputMode="decimal" className="gx-field" value={maximum}
          placeholder={words.most} aria-invalid={invalid} aria-describedby={description}
          disabled={pending} onChange={event => write(event.target.value)} />
      </label>
      <p className="gx-note" id={description} data-full={!load || undefined}>
        {invalid ? words.positive : load ? words.load + ' · ' + cargoMass(load, lang) + ' T' : words.full}
      </p>
      <button type="button" className="chart-key chart-key--hot gx-start" aria-describedby={description}
        disabled={pending || !load}
        onClick={() => void submit({ fieldId: field.id, resource: selected, tons })}>
        {words.take}
      </button>
    </>}
    {intake && <>
      <p id="junk-intake" data-full={intake.full || undefined}>{intake.text}</p>
      <button type="button" className="chart-key chart-key--hot gx-start" data-use-key={!field.floating || undefined}
        aria-describedby="junk-intake" disabled={intake.full || pending} onClick={() => void submit()}>
        {t.collectJunk}
      </button>
    </>}
  </div>;
}
