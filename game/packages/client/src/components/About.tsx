/** @spec docs/BACKLOG.md#O1-85 | docs/DESIGN_SYSTEM_APP.md §14.139 | docs/MANUAL_PLAN.md §10.122 */
/** The purpose of a thing before its price: one sentence, then its figures. */
import {
  ALL_HULL_KEYS, ALL_RESOURCE_IDS, GEAR, gearEffect, gearHulls, gearPrior, hullFigures, purposeOf, unitFigures,
  type BuildingKey, type Figure, type HullKey, type PurposeKind, type UnitKey,
} from '@atg/shared';
import { Info } from 'lucide-react';
import type { ReactNode } from 'react';
import { spendCopy } from '../unlock/spendCopy';
import { tonnes } from '../unlock/unlockCopy';
import { buildingEffect, levelMark, term, unitNote } from '../i18n/catalogue';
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

function fitting(lang: Language, key: string): string[] {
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
  return [copy.fits(names), copy.fitted(cost)];
}

function changes(lang: Language, kind: PurposeKind, key: string, level: number) {
  const copy = aboutCopy[lang];
  if (kind === 'building') return { lines: [buildingEffect(lang, key as BuildingKey)] };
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
      ...fitting(lang, key),
    ],
  };
}

interface Thing {
  kind: PurposeKind;
  itemKey: string;
  /** Level of a unit under review. */
  level?: number;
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
export function GearAbout({ itemKey }: { itemKey: string }) {
  const design = GEAR[itemKey]?.design;
  return <><About kind="gear" itemKey={itemKey} />{design && <About kind="building" itemKey={design} />}</>;
}

export function About({ kind, itemKey, level = 1, bare }: Thing & { bare?: boolean }) {
  const lang = useLanguage();
  const { lines, rows, below } = changes(lang, kind, itemKey, level);
  return (
    <div className="about">
      {!bare && <p className="about-purpose">{purposeOf(kind, itemKey, lang)}</p>}
      {!bare && (lines.length > 0 || rows) && <p className="about-changes">{aboutCopy[lang].changes}</p>}
      {rows && <Figures rows={rows} below={below} />}
      {lines.map((line) => <p key={line} className="about-line">{line}</p>)}
    </div>
  );
}
