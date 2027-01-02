/** @spec docs/BACKLOG.md#O1-133 | docs/DAT.md §§14.246, 14.248 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.190 | docs/MANUAL_PLAN.md §10.168 */
/** @spec docs/BACKLOG.md#O5-51 | docs/DAT.md §14.229 | docs/DESIGN_SYSTEM_APP.md §14.240 | docs/MANUAL_PLAN.md §10.215 */
/** @spec docs/BACKLOG.md#O2-60 | docs/GAME_BOOK.md §10 | docs/DAT.md §14.217 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.228 | docs/MANUAL_PLAN.md §10.206 */
/** @spec docs/BACKLOG.md#O2-57 | docs/GAME_BOOK.md §10 | docs/DESIGN_GUIDE.md §§3.2-v2, 4.4 | docs/DAT.md §14.205 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.218 | docs/MANUAL_PLAN.md §10.196 */
/** @spec docs/BACKLOG.md#O1-108 | docs/DAT.md §14.180 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.190 | docs/MANUAL_PLAN.md §10.168 */
/** The Industry tab: one row for each building of the world, by kind, what holds
 * it back first. A row is a button that opens the panel of its building. */
import { ChevronRight, Factory, Package, Users } from 'lucide-react';
import {
  hasLivingResidents, depotStorageT, GENERIC_MINE, isService, MARKET_SLOTS_BY_LEVEL, probeStartsPerDay, roomCapacity, SERVICE_EFFECTS,
  runsAlone, spaceportDocks, telescopeRangePc, BASIC_RESOURCES, type ResourceId,
} from '@atg/shared';
import type { PlanetBuilding, PlanetDetail } from '../api';
import { levelMark, term } from '../i18n/catalogue';
import { colonyLabels } from '../i18n/colonyLabels';
import { formatMetric, formatPeople, weight } from '../i18n/displayUnits';
import { siteName } from '../i18n/genericMine';
import { ledgerLabels } from '../i18n/ledgerLabels';
import { powerLabels } from '../i18n/powerLabels';
import { resourceName } from '../i18n/terms';
import { outputPercent, outputText } from '../i18n/output';
import { workLabels, type Cause } from '../i18n/workLabels';
import { censusOf } from './colonyCensus';
import { ResourceIcon } from './InventoryVisuals';
import { CrewSupplies, Standby } from './Standby';
import { limitingText } from './ResourceLedger';
import { bestCrew, EMPLOYER_OF, EMPLOYERS, crewShares, isSite, missingInputs, serviceLevel, type Hold } from './serviceLevel';
import './industryReading.css';

type Lang = 'en' | 'fr';
const SIZES = ['s', 'm', 'l'] as const;
/** « 2 S · 2 M », without the sizes that have no place. */
const bySize = (count: (size: (typeof SIZES)[number]) => number) =>
  SIZES.filter((size) => count(size) > 0).map((size) => `${count(size)} ${size.toUpperCase()}`).join(' · ');

/** What a building without an output gives its world: a word, and its size where it has one. */
export function givesText(b: Pick<PlanetBuilding, 'key' | 'level' | 'service'>, lang: Lang, land?: PlanetDetail['land']): [string, string?] {
  const words = workLabels[lang].gives, level = b.level as 1 | 2 | 3, { rate = 1 } = b.service ?? {};
  switch (b.key) {
    case 'artificial_land': return [words.plots, String(land?.plots ?? '')];
    case 'casino': case 'faction_hq': return [words[b.key]];
    case 'spaceport': return [words.docks, bySize((size) => spaceportDocks(level)[size])];
    case 'warehouse': return [words.ships, bySize((size) => roomCapacity(size, level))];
    case 'market': return [words.slots, String(MARKET_SLOTS_BY_LEVEL[level])];
    case 'probe_pad': return [words.starts, String(probeStartsPerDay(level, rate))];
  }
  const effect = isService(b.key) ? SERVICE_EFFECTS[b.key] : 'none', name = colonyLabels[lang].servicePace[effect];
  return effect === 'range' ? [name, formatMetric(lang, telescopeRangePc(level, b.service?.effective ?? rate), 'pc', 0)]
    : effect === 'storage' ? [name, weight(lang, depotStorageT(level))] : [name];
}

const holdText = (lang: Lang, hold: Hold) =>
  hold.startsWith('input:') ? limitingText(lang, hold) : workLabels[lang].hold[hold as Cause];

/** The goods that one building makes or uses, in tonnes a day. */
function goodsOf(ledger: PlanetDetail['ledger'], side: 'made' | 'used', id: string): [ResourceId, number][] {
  return (Object.keys(ledger ?? {}) as ResourceId[]).flatMap((good) => {
    const lines = ledger![good]![side].filter(({ source }) => source.kind === 'building' && source.id === id);
    return lines.length ? [[good, lines.reduce((sum, line) => sum + line.tPerDay, 0)] as [ResourceId, number]] : [];
  });
}

export function IndustryReading({ planet, lang, onBuilding }: {
  planet: PlanetDetail; lang: Lang; /** Leaves the window for the panel of a building. */ onBuilding?: (id: string) => void;
}) {
  const words = workLabels[lang], { columns } = words, team = crewShares(planet);
  const living = !planet.peoples?.counts || hasLivingResidents(censusOf(planet));
  const goods = (list: [ResourceId, number][], short: readonly ResourceId[] = []) => list.map(([good, t]) => (
    <span key={good} className="industry-good" data-short={short.includes(good) || undefined}>
      <ResourceIcon resource={good} size={20} decorative /> <span className="industry-hidden">{resourceName(lang, good)}</span> <b>{weight(lang, t)}</b>
    </span>
  ));
  const rows = planet.buildings.filter((b) => !isSite(b)).map((b) => {
    const { share, hold } = serviceLevel(b, planet, team), name = siteName(lang, b);
    return { b, name, hold, share, level: outputPercent(share) };
  });
  const row = ({ b, name, hold, share, level }: (typeof rows)[number]) => {
    const missing = missingInputs(b), used = goodsOf(planet.ledger, 'used', b.id), made = goodsOf(planet.ledger, 'made', b.id);
    const best = bestCrew(b, planet.population), posts = b.status === 'active' ? b.workforce : 0;
    const sleeping = posts * team.standby, now = posts * team.hands + sleeping;
    const supply = sleeping > 0 && hold === `input:${team.lacks[0]}` && !missing.length;
    const twin = rows.some((r) => r.b.id !== b.id && r.name === name && r.b.level === b.level);
    const service = b.key in SERVICE_EFFECTS || b.key === 'artificial_land';
    const relevant = living || (b.key !== 'residential' && b.key !== 'clinic');
    const [gift, size] = service && relevant ? givesText(b, lang, planet.land) : [];
    return (
      <li key={b.id} data-site={b.id} data-building={b.key}>
        <button type="button" className="industry-row" onClick={() => onBuilding?.(b.id)}>
          <span className="industry-name">
            <img src={b.recipe === GENERIC_MINE.recipe ? '/generated/models/generic-mine-3.webp' : `/generated/models/building-${b.key}-${b.level}.webp`} alt="" width={36} height={36} loading="lazy" decoding="async" />
            <span>{name} <small><span className="industry-mark">{levelMark(lang, b.level)}{b.upgradeTo ? ` → ${levelMark(lang, b.upgradeTo)}` : ''}</span>
              {twin && b.tileIndex !== null ? ` · ${ledgerLabels[lang].plot(b.tileIndex + 1)}` : ''}</small>
            {b.status !== 'active' && <> <em>{term(lang, b.status)}</em></>}</span>
          </span>
          <span className="industry-flow">
            <span className="industry-takes"><small>{columns.takes} </small>
              {goods([...missing.filter((good) => !used.some(([g]) => g === good)).map((good): [ResourceId, number] => [good, 0]), ...used], missing)}
            </span>
            <span className="industry-gives"><small>{columns.gives} </small>
              {b.recipe === GENERIC_MINE.recipe ? <span className="industry-good"><Package size={18} aria-hidden /> {words.basics(BASIC_RESOURCES.length)}{' '}
                <b>{weight(lang, made.reduce((sum, [, t]) => sum + t, 0))}</b></span>
                : gift ? <span className="industry-good">{gift} {size && <b>{size}</b>}</span> : goods(made)}
            </span>
            <span className="industry-crew"><small>{columns.crew} </small>
              {runsAlone(b.key, b.recipe) ? <span>{powerLabels[lang].alone}</span>
                : <><Users size={14} aria-hidden /> <b>{formatPeople(lang, now)}{best !== null && ` / ${formatPeople(lang, best)}`}</b>
                  {sleeping > 0 && <Standby count={sleeping} whole={team.hands === 0} lang={lang} />}</>}
            </span>
          </span>
          <span className="industry-level" data-tone={!hold ? undefined : share === 0 ? 'danger' : 'warning'}><small>{columns.level} </small>
            <span className="hw-gauge" aria-hidden="true"><span style={{ width: `${level}%` }} /></span>
            <b data-trickle={share > 0 && share < 0.01 || undefined}>{outputText(lang, share)}</b> {level < 100 && hold && (supply
              ? <CrewSupplies lacks={team.lacks} living={living} lang={lang} /> : <span>{holdText(lang, hold)}</span>)}
          </span>
          <ChevronRight size={16} aria-hidden />
        </button>
      </li>
    );
  };
  return (
    <section className="hw-block industry" data-testid="industry">
      <h4 className="hw-block__title"><Factory size={14} aria-hidden /> {words.buildings}</h4>
      {rows.length === 0 ? <p className="ls-window-note">{words.none}</p> : <div className="industry-head" aria-hidden="true">
        <span /><span>{columns.takes}</span><span>{columns.gives}</span><span>{columns.crew}</span><span>{columns.level}</span>
      </div>}
      {EMPLOYERS.map((kind) => {
        const own = rows.filter(({ b }) => EMPLOYER_OF[b.key] === kind)
          .sort((a, b) => Number(b.level < 100) - Number(a.level < 100) || a.name.localeCompare(b.name, lang) || b.b.level - a.b.level);
        return own.length > 0 && <div key={kind} className="industry-kind" data-employer={kind}>
          <h5>{words.employers[kind]}</h5>
          <ul>{own.map(row)}</ul>
        </div>;
      })}
    </section>
  );
}
