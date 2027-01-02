/** @spec docs/BACKLOG.md#O5-51 | docs/DAT.md §14.229 | docs/DESIGN_SYSTEM_APP.md §14.240 | docs/MANUAL_PLAN.md §10.215 */
/** @spec docs/BACKLOG.md#O1-118 | docs/DESIGN_SYSTEM_APP.md §§14.190, 14.209 */
/** @spec docs/BACKLOG.md#O1-110 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.196 | docs/MANUAL_PLAN.md §10.174 */
/** @spec docs/BACKLOG.md#O5-40 | docs/DESIGN_GUIDE.md §6.4 | docs/DAT.md §14.183 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.183 | docs/MANUAL_PLAN.md §10.160 */
/** @spec docs/BACKLOG.md#O1-85 | docs/DESIGN_SYSTEM_APP.md §14.139 | docs/MANUAL_PLAN.md §10.122 */
/** @spec docs/BACKLOG.md#O1-106 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.139 | docs/MANUAL_PLAN.md §10.122 */
/** The purpose of a thing before its price: one sentence, then its figures. A
 * building shows them at each level, in a table, with the limit that helps. */
import {
  ALL_HULL_KEYS, ALL_RESOURCE_IDS, BUILDING_LEVELS, BUILDINGS, foreignPlot, GEAR, isGenericMine, levelGains, levelLines, schemaLevel, gearEffect,
  gearHulls, gearPrior, hullFigures, purposeOf, unitFigures,
  type BuildingKey, type Figure, type HullKey, type LevelContext, type PurposeKind, type UnitKey,
} from '@atg/shared';
import { Info } from 'lucide-react';
import type { ReactNode } from 'react';
import type { PlanetDetail } from '../api';
import { useWorldReading } from '../hooks/useOreOutlook';
import { landLabels } from '../i18n/landLabels';
import { schemaLines, schemaRule } from '../plans/schemaHere';
import { levelFigure } from '../unlock/levelFigure';
import { spendCopy } from '../unlock/spendCopy';
import { tonnes } from '../unlock/unlockCopy';
import { levelMark, term, unitNote } from '../i18n/catalogue';
import { useLanguage } from '../i18n/session';
import { resourceName, type Language } from '../i18n/terms';
import { aboutCopy } from './aboutCopy';
import './about.css';

/** The sentence under a name in a list. */
export function PurposeLine({ kind, itemKey }: { kind: PurposeKind; itemKey: string }) {
  const lang = useLanguage();
  return <span className="purpose-line">{purposeOf(kind, itemKey, lang)}</span>;
}

function Figures({ rows, below }: { rows: Figure[]; below?: string }) {
  const copy = aboutCopy[useLanguage()];
  return (
    <dl className="about-figures">
      {rows.map((row) => (
        <div key={row.id}>
          <dt>{row.label}</dt>
          <dd>{row.value}{row.before !== undefined && below && <small>{copy.level(below, String(row.before))}</small>}</dd>
        </div>
      ))}
    </dl>
  );
}

function fitting(lang: Language, key: string, said: Said = {}): string[] {
  const copy = aboutCopy[lang];
  const def = GEAR[key];
  if (!def || def.design) return [];
  if (def.freightOnly) return [copy.freight];
  const hulls = gearHulls(key);
  const names = hulls.length === ALL_HULL_KEYS.length
    ? copy.everyHull
    : hulls.map((hull) => term(lang, hull)).join(', ');
  const cost = ALL_RESOURCE_IDS.flatMap((id) => {
    const tons = def.installCost[id as keyof typeof def.installCost];
    return tons ? [`${tonnes(tons, lang)} ${resourceName(lang, id).toLowerCase()}`] : [];
  }).join(', ');
  return [copy.fits(names), ...(said.fitted ? [] : [copy.fitted(cost)])];
}

type World = Pick<PlanetDetail, 'population' | 'tiles' | 'buildings'>;

/** A fact that the same window already states, so the limit leaves it out. */
export interface Said {
  /** The refusal « one per planet ». */
  one?: boolean;
  /** « No plot needed ». */
  plot?: boolean;
  /** The colonizers of an open research ledger. */
  cores?: boolean;
  /** The ship of a fitting and its price. */
  fitted?: boolean;
}

/** A plan of a structure without a plot says so itself. */
export const planSaid = (design: BuildingKey): Said => ({ plot: !BUILDINGS[design].usesTile && !foreignPlot(design) });

const worldContext = (world: World, recipe?: string | null): LevelContext => ({
  population: world.population,
  tiles: world.tiles,
  recipe,
  otherDistrictLevels: world.buildings
    .filter((b) => b.key === 'military_district' && b.status === 'active')
    .reduce((sum, b) => sum + b.level, 0),
});

function limitLine(lang: Language, key: BuildingKey, said: Said = {}): string {
  const limit = aboutCopy[lang].limits[key];
  if (!limit) return '';
  const known = (['one', 'plot', 'cores'] as const).filter((fact) => said[fact] && limit[fact] !== undefined);
  // A line of two facts keeps nothing once both are said.
  return known.length > 1 ? '' : known.length ? limit[known[0]!]! : limit.full;
}

/** A building of which the figures, the openings or the limit say something. */
export function buildingSays(key: BuildingKey, world: World | undefined, recipe: string | null | undefined, lang: Language) {
  return levelLines(key, world && worldContext(world, recipe)).length > 0
    || ([2, 3] as const).some((level) => levelGains(key, level).some((gain) => gain.id !== 'makes' && gain.id !== 'sanctuary'))
    || !!limitLine(lang, key, { one: true });
}

/** One line for each figure of a building and one column for each level. A figure
 * that no level changes has one cell. */
function BuildingFigures({ building, world, recipe, said }: {
  building: BuildingKey; world?: World; recipe?: string | null; said?: Said;
}) {
  const lang = useLanguage(), copy = aboutCopy[lang], spend = spendCopy[lang];
  const separator = isGenericMine(building, recipe);
  const lines = separator ? [] : levelLines(building, world && worldContext(world, recipe));
  const limit = separator ? '' : limitLine(lang, building, said);
  // The accessories have their own list, and the limit speaks of the sanctuary.
  const opens = ([2, 3] as const).map((level) => ({
    level, texts: levelGains(building, level).flatMap((gain) =>
      gain.id === 'makes' || gain.id === 'sanctuary' ? [] : [spend.gain[gain.id]]),
  })).filter(({ texts }) => texts.length);
  return (
    <>
      {lines.length > 0 && (
        <div className="about-levels-box">
          {/* The roles keep it a table where a narrow box lays its rows out as grids. */}
          <table className="about-levels" role="table">
            <thead role="rowgroup">
              <tr role="row">
                <th scope="col" role="columnheader">{spend.level.figure}</th>
                {BUILDING_LEVELS.map((level) => <th key={level} scope="col" role="columnheader">{copy.column(level)}</th>)}
              </tr>
            </thead>
            <tbody role="rowgroup">
              {lines.map(({ id, values }) => {
                const cells = values.map((value) => (value ? levelFigure(value, id, lang) : null));
                return (
                  <tr key={id} role="row">
                    <th scope="row" role="rowheader">{spend.rows[id]}</th>
                    {cells.every((cell) => cell === cells[0])
                      ? <td role="cell" colSpan={cells.length} data-same>{cells[0]}</td>
                      : cells.map((cell, at) => (
                        <td key={at} role="cell" aria-label={cell === null ? copy.none : undefined}>{cell ?? '—'}</td>
                      ))}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
      {opens.map(({ level, texts }) => (
        <p key={level} className="about-line about-opens"><b>{copy.column(level)}</b> {texts.join(' ')}</p>
      ))}
      {limit && <p className="about-line about-limit">{limit}</p>}
    </>
  );
}

function changes(lang: Language, kind: PurposeKind, key: string, level: number, said?: Said) {
  const copy = aboutCopy[lang];
  if (kind === 'building') return { lines: [] };
  if (kind === 'unit') return {
    lines: [unitNote(lang, key as UnitKey)],
    rows: unitFigures(key as UnitKey, level, lang),
    below: level > 1 ? levelMark(lang, level - 1) : undefined,
  };
  if (kind === 'hull') return { lines: [], rows: hullFigures(key as HullKey, lang) };
  const effect = gearEffect(key, lang);
  const prior = gearPrior(key, lang);
  return {
    lines: [
      ...(effect ? [effect] : []),
      ...(prior ? [prior.grade === 'standard'
        ? copy.standard(prior.effect)
        : copy.level(levelMark(lang, prior.level), prior.effect)] : []),
      ...fitting(lang, key, said),
    ],
  };
}

interface Thing {
  kind: PurposeKind;
  itemKey: string;
  /** Level of a unit under review. */
  level?: number;
  /** The world that a building would stand on, for the figures that depend on it. */
  world?: World;
  /** Chosen recipe of a building under review. */
  recipe?: string | null;
  said?: Said;
}

/** The same, as the first part of a review window. */
export function AboutSection({ children, ...thing }: Thing & { children?: ReactNode }) {
  const lang = useLanguage();
  return (
    <section className="unlock-block" data-part="about" data-wide>
      <h3><Info size={15} aria-hidden /> {spendCopy[lang].about}</h3>
      <About {...thing} />
      {children}
    </section>
  );
}

/** Under a name in a list: the sentence, then the figures on demand. A closed
 * order still lets the player read them, with a click, a finger or the keyboard. */
export function ListAbout(thing: Thing) {
  const lang = useLanguage();
  return (
    <div className="list-about">
      <PurposeLine kind={thing.kind} itemKey={thing.itemKey} />
      <details className="about-more">
        <summary>{aboutCopy[lang].changes}</summary>
        <About {...thing} bare />
      </details>
    </div>
  );
}

/** A freight article: what it is, and for a printed plan what it builds. */
export function GearAbout({ itemKey, world, worldId, printed, said }: {
  itemKey: string;
  /** The world that would read a plan, or the id of one of the player's worlds. */
  world?: PlanetDetail; worldId?: string | null;
  /** Shown beside the press: the plan does not exist yet. */
  printed?: boolean;
  said?: Said;
}) {
  const design = GEAR[itemKey]?.design;
  return <>
    <About kind="gear" itemKey={itemKey} said={said} />
    {design && <About kind="building" itemKey={design} world={world} said={planSaid(design)} />}
    {design && <SchemaNote itemKey={itemKey} world={world} worldId={worldId} printed={printed} />}
  </>;
}

/** The level that a plan carries and, before it is bought or read, what it
 * would bring to the world where the player stands. */
export function SchemaNote({ itemKey, world, worldId, printed }: Parameters<typeof GearAbout>[0]) {
  const lang = useLanguage(), copy = landLabels[lang].schema;
  const remote = useWorldReading(world || printed ? null : worldId);
  const design = GEAR[itemKey]?.design, level = schemaLevel(itemKey);
  if (!design || !level) return null;
  const here = world ?? remote;
  return (
    <div className="about schema-note" data-testid="schema-note">
      <p className="about-changes">{copy.carries(levelMark(lang, level))}</p>
      <p className="about-line">{printed ? copy.printed(levelMark(lang, level)) + ' ' : ''}{schemaRule(design, level, lang)}</p>
      {here && !printed && <>
        <p className="about-changes">{copy.here(here.name)}</p>
        {schemaLines(here, design, level, lang).map((line) => <p key={line} className="about-line">{line}</p>)}
      </>}
    </div>
  );
}

export function About({ kind, itemKey, level = 1, bare, world, recipe, said }: Thing & { bare?: boolean }) {
  const lang = useLanguage();
  const { lines, rows, below } = changes(lang, kind, itemKey, level, said);
  return (
    <div className="about">
      {!bare && <p className="about-purpose">{purposeOf(kind, itemKey, lang)}</p>}
      {!bare && (lines.length > 0 || rows || kind === 'building') && <p className="about-changes">{aboutCopy[lang].changes}</p>}
      {kind === 'building' && <BuildingFigures building={itemKey as BuildingKey} world={world} recipe={recipe} said={said} />}
      {rows && <Figures rows={rows} below={below} />}
      {lines.map((line) => <p key={line} className="about-line">{line}</p>)}
    </div>
  );
}
