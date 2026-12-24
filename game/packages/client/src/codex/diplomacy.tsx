/** @spec docs/BACKLOG.md#O2-36 | docs/FLIGHT.md §28 | docs/ANIMATION.md §15 | docs/DESIGN_SYSTEM_APP.md §14.78 | docs/MANUAL_PLAN.md §10.58 | docs/DAT.md §14.59 */
/** @spec docs/BACKLOG.md#O1-40 | docs/DESIGN_SYSTEM_APP.md §§14.47/14.54 | docs/BROADCAST.md §7.4 | docs/OVERHAUL.md §O1.40 | docs/MANUAL_PLAN.md §10.32 */
/** @spec docs/BACKLOG.md#O3 | docs/DIPLOMACY.md §1–§6 | docs/DESIGN_GUIDE.md §4/§6/§15 | docs/DESIGN_SYSTEM.md §6/§9 | docs/DESIGN_SYSTEM_APP.md §5/§6 | docs/MANUAL_PLAN.md §5. */
import {STARGATE_EXIT_SCATTER_MAX_PC} from '@atg/shared';
import { useState } from 'react';
import { Antenna } from 'lucide-react';
import type { CodexSection } from './sections.tsx';
import { useBook } from './language';
import { CODEX_FACTS } from './facts.ts';
import { codexEn as c } from './strings.ts';
import './diplomacy.css';

const f = CODEX_FACTS.diplomacy;
type Fact = [string, string | number];
function diplomaticRules({ c, pct, count }: ReturnType<typeof useBook>) {
  const text = c.diplomacy;
  const labels = text.exact;
  const unit = text.units;

  const sized = (values: Record<'s' | 'm' | 'l', number>) => [values.s, values.m, values.l].join(' / ');
  const tiers = (get: (branch: (typeof f.branches)[number]) => string | number) =>
    f.branches.map(get).join(' / ');
  const facts: Fact[] = [
    [labels.window, `${f.windowHours} ${unit.real}`],
    [labels.baseHails, f.hails],
    [labels.baseGrants, f.slots],
    [labels.increment, `+${f.addHails} / +${f.addSlots}`],
    [labels.messages, count(f.messages)],
    [labels.lengths, `${count(f.messageLength)} ${unit.chars}`],
    [labels.tableLength, `${f.tableLength} ${unit.chars}`],
    [labels.name, `${f.titleLength.join('–')} ${unit.chars}`],
    [labels.tag, `${f.tagLength.join('–')} ${unit.chars}`],
    [labels.founders, f.founders],
    [labels.mint, `${count(f.cells)} ${unit.tonnes}`],
    [labels.grace, `${f.bannerHours} ${unit.real}`],
    [labels.tier, f.strategic],
    [labels.deep, f.deep],
    [labels.report, `${f.reportPrice.join('–')} ${unit.tonnes}`],
    [labels.science, `+${f.extraTier}`],
    [labels.age, `${f.earlyDays} ${unit.days}`],
    [labels.young, `${count(f.receiptT)} ${unit.tonnes}`],
    [labels.distance, `${count(f.distance)} ${unit.pcs}`],
    [labels.docks, f.reserveLimit],
    [labels.defaultStay, `${f.stayDefault} ${unit.hours}`],
    [labels.limits, `${f.stayLimits.join('–')} ${unit.hours}`],
    [labels.wear, pct(f.wear)],
    [`${labels.guestCrew} · ${unit.sizes}`, sized(f.crew)],
    [`${labels.retrieval} · ${unit.sizes}`, `${sized(f.retrieveHours)} ${unit.hours}`],
    [labels.impound, `${f.impoundHours} ${unit.hours}`],
    [labels.centre, pct(f.scienceCentreRate)],
    [labels.scientist, pct(f.scienceTierRate)],
    [labels.cap, pct(f.scienceLimit)],
    [labels.retool, `${f.retoolWindowHours} ${unit.hours}`],
  ];

  const branches: Fact[] = [
    [labels.industrial, tiers((row) => pct(row.buildTime))],
    [labels.military, tiers((row) => pct(row.armyInterval))],
    [labels.civicRisk, tiers((row) => `÷${row.riskDivisor}`)],
    [labels.civicDecay, tiers((row) => `×${row.illnessRate}`)],
    [labels.mercantile, tiers((row) => `×${row.tradeLimit}`)],
    [labels.research, tiers((row) => pct(row.research))],
    [labels.diplomatic, tiers((row) => `+${row.extraHails}`)],
    [labels.slots, tiers((row) => `+${row.extraSlots}`)],
  ];

  return { text, labels, unit, facts, branches, tiers };
}
function Values({ rows }: { rows: Fact[] }) {
  return (
    <ul className="ls-codex-facts">
      {rows.map(([label, amount]) => (
        <li className="ls-codex-fact" key={label}>
          <span>{label}</span>
          <strong>{amount}</strong>
        </li>
      ))}
    </ul>
  );
}

/** Calculate the example directly from the live service rule. */
function Allowance() {
  const {
    c: { diplomacy: text },
  } = useBook();
  const [district, setDistrict] = useState(0);
  const [voices, setVoices] = useState(0);
  const limits = f.allowance(district, Math.max(0, voices - 1));
  return (
    <fieldset className="ls-book-allowance">
      <legend>{text.illustrate}</legend>
      <p>{text.preview}</p>
      <div>
        <label>
          {text.district}
          <select value={district} onChange={(e) => setDistrict(Number(e.target.value))}>
            {Array.from({ length: f.levels + 1 }, (_v, i) => (
              <option key={i} value={i}>
                {i}
              </option>
            ))}
          </select>
        </label>
        <label>
          {text.voices}
          <select value={voices} onChange={(e) => setVoices(Number(e.target.value))}>
            {Array.from({ length: f.maxVoices + 1 }, (_v, i) => (
              <option key={i} value={i}>
                {i}
              </option>
            ))}
          </select>
        </label>
      </div>
      <output aria-live="polite">
        <span>
          {text.hails} <strong>{limits.maxPings}</strong>
        </span>
        <span>
          {text.slots} <strong>{limits.maxShares}</strong>
        </span>
      </output>
    </fieldset>
  );
}

export function DiplomacyBody() {
  const book = useBook(),
    { c, count } = book;
  const { text, labels, unit, facts, branches, tiers } = diplomaticRules(book);
  return (
    <div className="ls-book-diplomacy">
      <p>{text.lead}</p>
      <p>{text.signals}</p>
      <p>{text.typing}</p>
      <h4>{text.tableTitle}</h4>
      <p>{text.tables}</p>
      <p>{text.neutral}</p>
      <h4>{text.factionTitle}</h4>
      <p>{text.found}</p>
      <Values
        rows={[
          [labels.founders, f.founders],
          [labels.mint, `${count(f.cells)} ${unit.tonnes}`],
        ]}
      />
      <p>{text.members}</p>
      <h4>{text.chartTitle}</h4>
      <p>{text.charts}</p>
      <p>{text.copies}</p>
      <p className="ls-codex-warn">{text.caveat}</p>
      <h4>{text.grantsTitle}</h4>
      <p>{text.grants}</p>
      <Allowance />
      <h4>{text.accessTitle}</h4>
      <p>{text.access}</p>
      <p>{text.visit}</p>
      <p>{text.facilities}</p>
      <p>{text.guest}</p>
      <p>{text.gates}</p>
      <p>{book.lang==='fr'?
        'Un monde inhabité peut rouvrir sa porte une fois recolonisé. Si le monde distant disparaît, le portail survivant porte des chevrons clairs et une couronne ambrée. « Examiner la dispersion » indique la zone de sortie autour de l’ancien monde, dans un rayon de '+count(STARGATE_EXIT_SCATTER_MAX_PC)+' pc.':
        'An uninhabited world can reopen its gate when settled again. If the far world is lost, the surviving portal carries pale chevrons and an amber rim. Inspect scatter shows the exit area around the former world, within '+count(STARGATE_EXIT_SCATTER_MAX_PC)+' pc.'}</p>
      <h4>{text.warTitle}</h4>
      <p>{text.war}</p>
      <p>{text.peace}</p>
      <h4>{text.council}</h4>
      <p>{text.mask}</p>
      <p>{text.branches}</p>
      <p>{text.science}</p>
      <details className="ls-codex-exact">
        <summary>{c.exactRuleToggle}</summary>
        <div className="ls-codex-exact__body">
          <Values rows={facts} />
          <p>
            {text.byVoices} · {tiers((row) => row.voices)}
          </p>
          <Values rows={branches} />
        </div>
      </details>
    </div>
  );
}

export const diplomacySection: CodexSection = {
  id: 'diplomacy',
  translated: true,
  title: c.diplomacy.title,
  icon: <Antenna size={17} aria-hidden />,
  Body: DiplomacyBody,
};
