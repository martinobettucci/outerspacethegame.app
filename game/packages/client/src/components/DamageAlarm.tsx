/** @spec docs/BACKLOG.md#O5-51 | docs/DAT.md §14.229 | docs/DESIGN_SYSTEM_APP.md §14.240 | docs/MANUAL_PLAN.md §10.215 */
/** @spec docs/BACKLOG.md#O1-47 | docs/DESIGN_SYSTEM_APP.md §§14.51, 14.81 | docs/DAT.md §14.61 | docs/MANUAL_PLAN.md §10.62 */
/** @spec docs/BACKLOG.md#O1-40 | docs/DESIGN_SYSTEM_APP.md §§14.47/14.54 | docs/BROADCAST.md §7.4 | docs/OVERHAUL.md §O1.40 | docs/MANUAL_PLAN.md §10.32 */
/** @spec docs/BACKLOG.md#O1 | docs/AUDIO_PLAN.md §8–10 | docs/DESIGN_SYSTEM_APP.md §14.19–14.20 | docs/ASSET_PIPELINE.md §10.7–10.8 | docs/DAT.md §14.3–14.4 | docs/MANUAL_PLAN.md §10 | docs/OVERHAUL.md §O6.11–O6.12 */
import { OperationTimer } from './OperationTimer';
import { localeFor } from '../i18n/catalogue';
import { siteName } from '../i18n/genericMine';
import { useLanguage as usePanelLanguage } from '../i18n/session';
import { colonyLabels } from '../i18n/colonyLabels';
import { useAudio } from '../audio/useAudio';
/** @spec docs/BACKLOG.md#O4 | docs/COMBAT.md §10–10.1 | docs/SCHEMA.md §073 | docs/ANIMATION.md §3 | docs/DESIGN_SYSTEM_APP.md §14.17–14.18 | docs/MANUAL_PLAN.md §10 */
import { conditionAt } from '@atg/shared';
import { useEffect, useRef } from 'react';
import { ScanLine, Wrench, Flame, TriangleAlert } from 'lucide-react';
import type { PlanetBuilding, PlanetDetail } from '../api';
import { useGameClock } from '../hooks/useGameClock';
import { sound } from '../audio/effects';

export function warning(previous: PlanetDetail | null, current: PlanetDetail, now: number, scale: number) {
  if (previous?.id !== current.id) return null;
  let delivered = false;
  for (const building of current.buildings) {
    const c = building.condition;
    if (!c) continue;
    const before = previous.buildings.find((o) => o.id === building.id)?.condition;
    if (!before || before.revision >= c.revision) continue;
    if (
      c.incidentAt !== null &&
      c.incidentAt !== (before.incidentAt ?? null) &&
      conditionAt(c, now, scale).hot > 0
    )
      return 'strike';
    if (before.repairDueAt !== null && c.repairOre === 0) delivered = true;
  }
  return delivered ? 'accept' : null;
}
export function useSiteSound(planet: PlanetDetail | null, scale: number) {
  const { manager } = useAudio();
  const prev = useRef<PlanetDetail | null>(null);
  const silenceUntil = useRef(0);
  useEffect(() => {
    if (planet && !document.hidden) {
      const now = Date.now();
      const effect = warning(prev.current, planet, now, scale);
      if (effect === 'accept' || (effect === 'strike' && now >= silenceUntil.current)) {
        sound(effect);
        if (effect === 'strike') manager.action.pulse('battle');
        if (effect === 'strike') silenceUntil.current = now + 9500;
      }
    }
    prev.current = planet;
  }, [planet, scale, manager]);
}

export function DamageAlarm({
  code,
  b,
  scale,
  onLocate,
}: {
  code?: string;
  b: PlanetBuilding;
  scale: number;
  onLocate: () => void;
}) {
  const lang = usePanelLanguage();
  const legends = colonyLabels[lang];
  const now = useGameClock(),
    site = b.condition;
  if (!site?.repairOre) return null;
  const fire = conditionAt(site, now, scale).hot > 0;
  const state =
    site.repairDueAt !== null ? 'Repair' : fire ? 'Fire' : site.abandoned ? 'Abandoned' : 'Damage';
  const Label = site.repairDueAt !== null ? Wrench : fire ? Flame : TriangleAlert;
  const name = siteName(lang, b);
  const label =
    lang === 'fr'
      ? { Repair: 'Réparation', Fire: 'Incendie', Abandoned: 'Abandonné', Damage: 'Dégâts' }[state]
      : state;
  const location = code ?? (b.tileIndex === null ? legends.pier : 'T' + (b.tileIndex + 1));
  return (
    <button
      type="button"
      className="site-alarm"
      data-state={state}
      onClick={onLocate}
      aria-label={`${legends.locate} ` + name + ' · ' + location + ' · ' + label}
    >
      <Label size={17} aria-hidden />
      <span>
        <strong>
          {location} / {name}
        </strong>
        <span>
          {label} · {Math.ceil(site.hp).toLocaleString(localeFor(lang))} {legends.hp}
        </span>
        {site.repairDueAt != null && (
          <OperationTimer
            label={label}
            completesAt={new Date(site.repairDueAt).toISOString()}
            tone="violet"
            compact
          />
        )}
      </span>
      <ScanLine size={17} aria-hidden />
    </button>
  );
}
