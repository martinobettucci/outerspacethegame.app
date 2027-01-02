/** @spec docs/BACKLOG.md#O3-17 | docs/EXCHANGE.md §13.3 | docs/COMBAT.md §31 | docs/DAT.md §14.189 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.189 | docs/MANUAL_PLAN.md §10.167 */
/** @spec docs/BACKLOG.md#O3-16 | docs/EXCHANGE.md §13.2 | docs/DAT.md §14.186 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.186 | docs/MANUAL_PLAN.md §10.165 */
/** @spec docs/BACKLOG.md#O3-15 | docs/EXCHANGE.md §13.1 | docs/GAME_BOOK.md §§4–5, 13, 21 | docs/DAT.md §14.182 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.182 | docs/MANUAL_PLAN.md §10.159 */
/** @spec docs/BACKLOG.md#O3-9 | docs/EXCHANGE.md §§11.4, 11.7, 12 | docs/DESIGN_GUIDE.md §3.5 | docs/DAT.md §14.162 | docs/MANUAL_PLAN.md §10.142 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.164 */
/** @spec docs/BACKLOG.md#O2-47 | docs/FLIGHT.md §29 | docs/DESIGN_SYSTEM.md §§6,9 | docs/DESIGN_SYSTEM_APP.md §14.165 | docs/MANUAL_PLAN.md §10.143 */
/** @spec docs/BACKLOG.md#O1-74 | docs/DAT.md §14.110 | docs/DESIGN_SYSTEM_APP.md §14.128 | docs/MANUAL_PLAN.md §10.110 */
/** @spec docs/BACKLOG.md#O1-53 | docs/MANUAL_PLAN.md §§5/6/10.89 | docs/DESIGN_SYSTEM_APP.md §14.105 */
/** @spec docs/BACKLOG.md#O2-40 | docs/DESIGN_GUIDE.md §§4.2, 6, 11.4 | docs/MANUAL_PLAN.md §§5, 10.97 */
/** @spec docs/BACKLOG.md#O2-36 | docs/FLIGHT.md §28 | docs/ANIMATION.md §15 | docs/DESIGN_SYSTEM_APP.md §14.78 | docs/MANUAL_PLAN.md §10.58 | docs/DAT.md §14.59 */
/** @spec docs/BACKLOG.md#O1-40 | docs/DESIGN_SYSTEM_APP.md §§14.47/14.54 | docs/BROADCAST.md §7.4 | docs/OVERHAUL.md §O1.40 | docs/MANUAL_PLAN.md §10.32 */
/** @spec docs/BACKLOG.md#O3 | docs/DIPLOMACY.md §1–§6 | docs/DESIGN_GUIDE.md §4/§6/§15 | docs/DESIGN_SYSTEM.md §6/§9 | docs/DESIGN_SYSTEM_APP.md §5/§6 | docs/MANUAL_PLAN.md §5. */
import { meetingGuide } from '../i18n/meetingGuide';
import { attackGuide } from '../i18n/attackGuide';
import { tableGuide } from '../i18n/tableGuide';
import { Passage } from './help';
import { lineGuide } from '../i18n/lineStops';
import {STARGATE_EXIT_SCATTER_MAX_PC} from '@atg/shared';
import { useState } from 'react';
import { fuelGuide } from '../i18n/fuelLimitLabels';
import { Antenna } from 'lucide-react';
import type { CodexSection } from './sections.tsx';
import { useBook } from './language';
import { CODEX_FACTS } from './facts.ts';
import { codexEn as c } from './strings.ts';
import './diplomacy.css';
import { routeValue } from '../i18n/issuedNames';

const f = CODEX_FACTS.diplomacy;
type Fact = [string, string | number];
function diplomaticRules({ c, pct, count, lang }: ReturnType<typeof useBook>) {
  const text = c.diplomacy;
  const labels = text.exact;
  const unit = text.units;

  const sized = (values: Record<'s' | 'm' | 'l', number>) => [values.s, values.m, values.l].join(' / ');
  const facts: Fact[] = [
    [labels.window, `${f.windowHours} ${unit.real}`],
    [labels.baseHails, f.hails],
    [labels.baseGrants, f.slots],
    [labels.diplomat, `+${f.diplomatHails}`],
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
    [labels.report, `${f.reportPrice.map((v) => routeValue(v, lang)).join('–')} ${unit.tonnes}`],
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
  ];

  return { text, labels, unit, facts };
}
function Values({ rows }: { rows: Fact[] }) {
  const { lang } = useBook();
  return (
    <ul className="ls-codex-facts">
      {rows.map(([label, amount]) => (
        <li className="ls-codex-fact" key={label}>
          <span>{label}</span>
          <strong>{typeof amount === 'number' ? routeValue(amount, lang) : amount}</strong>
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
  const { text, labels, unit, facts } = diplomaticRules(book);
  return (
    <div className="ls-book-diplomacy">
      <p>{text.lead}</p>
      <p>{lineGuide[book.lang].visit}</p>
      <p>{text.signals}</p>
      <p>{text.typing}</p>
      <Passage topic="meetings" />
      <p>{meetingGuide[book.lang].agree}</p>
      <p>{meetingGuide[book.lang].plot}</p>
      <p>{meetingGuide[book.lang].date}</p>
      <p>{meetingGuide[book.lang].fleet}</p>
      <p>{meetingGuide[book.lang].stores}</p>
      <p>{meetingGuide[book.lang].home}</p>
      <p>{attackGuide[book.lang].shield}</p>
      <Passage topic="table" />
      <p>{tableGuide[book.lang].sit}</p>
      <p>{tableGuide[book.lang].offer}</p>
      <p>{tableGuide[book.lang].goods}</p>
      <p>{tableGuide[book.lang].room}</p>
      <p>{tableGuide[book.lang].agree}</p>
      <p>{tableGuide[book.lang].value}</p>
      <Passage topic="attack" />
      <p>{attackGuide[book.lang].strike}</p>
      <p>{attackGuide[book.lang].fight}</p>
      <p>{attackGuide[book.lang].stake}</p>
      <p>{attackGuide[book.lang].told}</p>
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
      <p>{fuelGuide[book.lang].now}</p>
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
      <p>{fuelGuide[book.lang].gate}</p>
      <p>{fuelGuide[book.lang].set}</p>
      <p>{book.lang==='fr'?
        'Un monde inhabité peut rouvrir sa porte une fois recolonisé. Si le monde distant disparaît, le portail survivant porte des chevrons clairs et une couronne ambrée. « Examiner la dispersion » indique la zone de sortie autour de l’ancien monde, dans un rayon de '+count(STARGATE_EXIT_SCATTER_MAX_PC)+' pc.':
        'An uninhabited world can reopen its gate when settled again. If the far world is lost, the surviving portal carries pale chevrons and an amber rim. Inspect scatter shows the exit area around the former world, within '+count(STARGATE_EXIT_SCATTER_MAX_PC)+' pc.'}</p>
      <h4>{text.warTitle}</h4>
      <p>{text.war}</p>
      <p>{text.peace}</p>
      <details className="ls-codex-exact">
        <summary>{c.exactRuleToggle}</summary>
        <div className="ls-codex-exact__body">
          <Values rows={facts} />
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
