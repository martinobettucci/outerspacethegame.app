/** @spec docs/BACKLOG.md#O1-110 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.196 | docs/MANUAL_PLAN.md §10.174 */
/** Who may land at this port, for how long, and the way to the chart. */
import { useState } from 'react';
import { Anchor, Orbit } from 'lucide-react';
import type { PlanetBuilding, PlanetDocks } from '../../api';
import { colonyLabels } from '../../i18n/colonyLabels';
import { textFor } from '../../i18n/language';
import type { Language } from '../../i18n/terms';
import { PanelBlock } from './PanelBlock';
import type { PanelProps } from './panelProps';

export function LandingBlock({ building, docks, lang, onApply, openChart }: {
  building: PlanetBuilding; docks?: PlanetDocks | null; lang: Language; onApply: PanelProps['onApply']; openChart?: () => void;
}) {
  const words = textFor(lang).planet, legends = colonyLabels[lang];
  const [dwellHours, setDwellHours] = useState(String(building.dwellHours ?? 24));
  const [reservedForSelf, setReservedForSelf] = useState(building.reservedForSelf ?? 0);
  const names = { self: words.landingSelf, friends: legends.friendsAllies, neighbours: legends.neighboursDirectFlight, everyone: words.landingEveryone };
  return (
    <PanelBlock id="landing" icon={Anchor} figure={names[building.landing as keyof typeof names]}>
      {docks && (
        <p className="ls-mono-line" data-testid="docks-usage">
          {(['s', 'm', 'l'] as const).filter((size) => docks.total[size] > 0)
            .map((size) => size.toUpperCase() + ' ' + docks.occupied[size] + '/' + docks.total[size]).join(' · ')}{' '}
          · {docks.visitors} {words.docksVisitors}
        </p>
      )}
      <div data-room-desk="landing" className="panel-fields">
      <label className="ls-field">
        <span>{words.landingPolicy}</span>
        <select
          className="ls-select"
          value={building.landing ?? undefined}
          onChange={(event) =>
            onApply({
              landing: event.target.value as 'self' | 'friends' | 'neighbours' | 'everyone',
            })
          }
        >
          <option value="self">{words.landingSelf}</option>
          <option value="friends">{legends.friendsAllies}</option>
          <option value="neighbours">{legends.neighboursDirectFlight}</option>
          <option value="everyone">{words.landingEveryone}</option>
        </select>
      </label>
      <div className="ls-inline-fields">
        <label className="ls-field">
          <span>{words.dwellHoursLabel}</span>
          <input
            className="ls-input"
            type="number"
            min={1}
            max={720}
            step={1}
            value={dwellHours}
            onChange={(event) => setDwellHours(event.target.value)}
          />
        </label>
        <label className="ls-field">
          <span>{words.reservedForSelfLabel}</span>
          <select
            aria-label={words.reservedForSelfLabel}
            className="ls-select"
            value={String(reservedForSelf)}
            onChange={(event) =>
              setReservedForSelf(Number(event.target.value))
            }
          >
            {[0, 1, 2].map((n) => (
              <option key={n} value={String(n)}>
                {n}
              </option>
            ))}
          </select>
        </label>
      </div>
      <button
        type="button"
        className="ls-button ls-button--block"
        onClick={() =>
          onApply({
            dwellHours: Math.round(Number(dwellHours)),
            reservedForSelf,
          })
        }
      >
        {words.apply}
      </button>
      </div>
      {openChart && <button className="ls-button" type="button" onClick={openChart}><Orbit size={14} aria-hidden /> {legends.openOrbitalChart}</button>}
    </PanelBlock>
  );
}
