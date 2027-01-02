/** @spec docs/BACKLOG.md#O1-51 | docs/DAT.md §14.76 | docs/DESIGN_SYSTEM_APP.md §14.85 | docs/MANUAL_PLAN.md §5 */
/** @spec docs/BACKLOG.md#O4-10 | docs/COMBAT.md §21 | docs/DAT.md §14.48 | docs/DESIGN_SYSTEM_APP.md §14.69 | docs/MANUAL_PLAN.md §10.48 */
/** @spec docs/BACKLOG.md#O4-9 | docs/FLEET_INSTRUCTIONS.md §10 | docs/COMBAT.md §20 | docs/DAT.md §14.47 | docs/DESIGN_SYSTEM_APP.md §14.68 | docs/MANUAL_PLAN.md §10.47 */
import { useState } from 'react';
import { Crosshair, ChevronLeft, Layers3, SkipBack } from 'lucide-react';
import {
  strikeDetail,
  withdrawalPlan,
  type FleetRevision,
  type CombatBoard,
  type CombatShip,
  type RaidWorld,
  type ShipContact,
} from '@atg/shared';
import { useLanguage } from '../i18n/session';
import { useCombatText } from './copy';
import { commandLock, contactLocks, planetLocks } from './tactics';
import { Inactive } from './Instruments';
import type { Controls } from './useDefense';

function list(ships: Pick<CombatShip,'id'|'name'>[], ids: string[]) {
  const names = new Map(ships.map((s) => [s.id, s.name]));
  return ids
    .map((id) => names.get(id))
    .filter(Boolean)
    .join(', ');
}

// Keep an explicit revision, even when the formation disappears from a
// refreshed board. Only a deliberate change can restore local selection.
export function useStrikeWing(board: CombatBoard, ship: CombatShip, target: RaidWorld | ShipContact) {
  const fr = useLanguage() === 'fr';
  const t = (en: string, f: string) => (fr ? f : en);
  const { copy, format } = useCombatText();
  const [selected, select] = useState<FleetRevision>();
  const wing = board.wings?.find((w) => w.members.includes(ship.id));
  if (!wing && !selected) return null;
  const all=[...board.ships,...(board.wingSupport??[])];
  const roster = wing && strikeDetail(all, wing);
  const stale =
    !!selected &&
    (wing?.id !== selected.id || wing.revision !== selected.revision || !!roster?.missing.length);
  const firing = roster?.firing ?? [];
  const support = list(all, roster?.support ?? []);
  const names = list(board.ships, firing);
  const blocked = board.ships
    .filter((s) => firing.includes(s.id))
    .flatMap((s) => {
      const reason =
        'raidLock' in target
          ? (commandLock(s, { copy, format }) ??
            (s.status !== 'hovering' || s.bodyId !== target.id ? copy.noPlanet : planetLocks(target, fr ? 'fr' : 'en').raid))
          : contactLocks(s, target, { copy, format }).fire;
      return reason ? [{ name: s.name, id: s.id, reason }] : [];
    });
  const unavailable = stale || !!blocked.length || !firing.length;
  const menu = (
    <div className="def-stack">
      <div className="def-pills def-toggle" role="group" aria-label={t('Attack force', 'Force d’attaque')}>
        <button
          type="button"
          className="def-btn"
          aria-pressed={!selected}
          onClick={() => select(undefined)}
        >
          <ChevronLeft size={15} aria-hidden />
          {t('Local group', 'Groupe local')}
        </button>
        {wing && (
          <button
            type="button"
            className="def-btn"
            aria-pressed={!!selected && !stale}
            onClick={() => select({ id: wing.id, revision: wing.revision })}
          >
            <Layers3 size={15} aria-hidden />
            {wing.name}
          </button>
        )}
      </div>
      {selected &&
        (stale ? (
          <Inactive
            reason={t(
              'The formation changed. Choose your force again.',
              'La formation a changé. Sélectionnez de nouveau votre force.',
            )}
          />
        ) : (
          <>
            {!!firing.length ? (
              <div className="def-hint">
                <Crosshair size={13} aria-hidden /> {t('Firing ships', 'Tireurs')} · {firing.length} ·{' '}
                {names}
              </div>
            ) : (
              <Inactive reason={copy.combatOnly} />
            )}
            {support && (
              <small>
                {t('Staying back', 'En retrait')} · {support}
              </small>
            )}
            {blocked.map((k) => (
              <Inactive key={k.id} reason={k.name + ' · ' + k.reason} />
            ))}
          </>
        ))}
    </div>
  );
  return { menu, selected, names: wing?.name + ' · ' + names, shipIds: firing, unavailable };
}

export function Withdrawal({
  board,
  ship,
  battle,
  controls,
}: {
  board: CombatBoard;
  ship: CombatShip;
  battle: string;
  controls: Controls;
}) {
  const fr = useLanguage() === 'fr';
  const t = (en: string, f: string) => (fr ? f : en);
  const wing = board.wings?.find((w) => w.members.includes(ship.id));
  if (!wing || ship.engagement?.id !== battle) return null;
  const plan = withdrawalPlan(
    board.ships.map((s) => ({
      id: s.id,
      engaged: s.engagement?.id,
      mobile: s.engagement?.mobile === true,
      retreating: !!s.engagement?.retreating,
    })),
    wing,
    battle,
  );
  const names = (ids: string[]) => list(board.ships, ids);
  const details = [
    plan.locked.length ? t('Unable to move', 'Immobilisés') + ' · ' + names(plan.locked) : '',
    plan.leaving.length ? t('Already leaving', 'Déjà en repli') + ' · ' + names(plan.leaving) : '',
    t(
      'Each ship must break contact separately. A hit to its engines can delay escape.',
      'Chaque vaisseau doit rompre le contact séparément. Un tir dans les moteurs peut retarder sa fuite.',
    ),
  ]
    .filter(Boolean)
    .join(' — ');
  const heading = t('Withdraw formation', 'Repli de la formation');
  return (
    <button
      type="button"
      className="def-btn fw-withdraw"
      title={details}
      aria-label={heading + ' · ' + wing.name + ' · ' + plan.eligible.length}
      disabled={controls.busy || !plan.eligible.length}
      onClick={() =>
        controls.confirm({
          heading,
          target: wing.name + ' · ' + names(plan.eligible),
          detail: details,
          order: {
            action: 'retreat',
            shipId: ship.id,
            formation: {
              id: wing.id,
              revision: wing.revision,
              engagementId: battle,
              members: plan.eligible,
            },
          },
        })
      }
    >
      <SkipBack size={15} aria-hidden />
      {t('Withdraw', 'Replier')} <b>{wing.name}</b> · {plan.eligible.length}
    </button>
  );
}
