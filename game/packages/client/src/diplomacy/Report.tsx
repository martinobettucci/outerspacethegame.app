/** @spec docs/BACKLOG.md#O3-9 | docs/EXCHANGE.md §§11.4, 11.7, 12 | docs/DESIGN_GUIDE.md §3.5 | docs/DAT.md §14.162 | docs/MANUAL_PLAN.md §10.142 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.164 */
/** @spec docs/BACKLOG.md#O3-8 | docs/EXCHANGE.md §11.7 | docs/DESIGN_SYSTEM_APP.md §14.124 | docs/MANUAL_PLAN.md §10.106 */
/** @spec docs/BACKLOG.md#O1-52 | docs/BACKLOG.md#O1-62 | docs/DESIGN_SYSTEM_APP.md §14.109 | docs/DAT.md §14.93 | docs/MANUAL_PLAN.md §10.93 */
/** @spec docs/BACKLOG.md#O1-50 | docs/DESIGN_SYSTEM_APP.md §§5, 14.45, 14.55, 14.81 | docs/MANUAL_PLAN.md §5 */
/** @spec docs/BACKLOG.md#O1-49 | docs/DESIGN_SYSTEM_APP.md §14.85 | docs/DAT.md §14.65 */
/** @spec docs/BACKLOG.md#O1-40 | docs/DESIGN_SYSTEM_APP.md §§14.47/14.54 | docs/BROADCAST.md §7.4 | docs/OVERHAUL.md §O1.40 | docs/MANUAL_PLAN.md §10.32 */
/** @spec docs/BACKLOG.md#O3 | docs/DIPLOMACY.md §1–§6 | docs/DESIGN_GUIDE.md §4/§6/§15 | docs/DESIGN_SYSTEM.md §6/§9 | docs/DESIGN_SYSTEM_APP.md §5/§6 | docs/MANUAL_PLAN.md §5. */
import { localHull } from '../i18n/issuedNames';
import { tellCouncil } from './councilNotice.js';
import { askCouncil } from './councilDecision.js';
import { formatPeople } from '../i18n/displayUnits';
import { useLanguage as usePanelLanguage } from '../i18n/session';
import { diplomacyLabels } from '../i18n/diplomacyLabels';
import { useState } from 'react';
import { Archive, Box, Clock3, FileSearch, Orbit, Ship } from 'lucide-react';
import {  type PlanetIntel, type ScanCopy } from '@atg/shared';
import { ResourceIcon } from '../components/InventoryVisuals.js';
import { useAppState } from '../state.tsx';
import { surveyName } from '../i18n/surveyNames';
import { resourceName } from '../i18n/terms';
import { count, date, quantity, useCouncil } from './orders.js';
import { FuelTender } from '../payment/FuelTender';
import { paidWith, purseOf, useFuelTender } from '../payment/tender';

/** @spec docs/BACKLOG.md §P0.4 | docs/BACKLOG.md#O1-40 | docs/DESIGN_SYSTEM_APP.md §§14.47/14.54 | docs/MANUAL_PLAN.md §§5/10.32
 * A copy received from another Sovereign reads like the report on the chart. */
export function Observation({ report }: { report: PlanetIntel }) {
  const lang = usePanelLanguage();
  const legends = diplomacyLabels[lang];
  const level = lang === 'fr' ? 'N' : 'L';
  const nameOf = (key: string) => surveyName(lang, key).replace(/^./, (c) => c.toUpperCase());
  const strata = report.deposits ?? [];
  const buildings = report.buildings ?? [];
  const nodes = report.techDna?.available ?? [];
  const demo = report.demographicHistory;
  return (
    <section className="dip-stack">
      <h3 className="dip-eyebrow"><FileSearch size={16} aria-hidden /> {legends.recordedIntelTier} {report.tier}</h3>
      <dl className="dip-facts">
        <div><dt>Position</dt><dd>{count(report.x, lang)}, {count(report.y, lang)} pc</dd></div>
        <div><dt>{legends.world}</dt><dd>{report.size?.toUpperCase()} · {report.climate ? nameOf(report.climate) : '—'}</dd></div>
        <div><dt>{legends.ruler}</dt><dd>{report.ownerName ?? legends.unclaimed}</dd></div>
        <div><dt>{legends.quality}</dt><dd>{report.quality ?? '—'}</dd></div>
        <div><dt>{legends.populationEstimate}</dt><dd>{formatPeople(lang, report.populationEstimate ?? 0)}</dd></div>
        <div><dt>{legends.occupiedTiles}</dt><dd>{report.tilesUsed}/{report.tiles}</dd></div>
        <div><dt>{legends.poweredDefenses}</dt><dd>{report.defenseCount ?? '—'}</dd></div>
        <div><dt>{legends.spaceport}</dt><dd>{report.spaceportOpen === null ? legends.noPort :
          report.spaceportOpen ? legends.open : legends.restricted}</dd></div>
      </dl>
      <details className="dip-details" open>
        <summary>{legends.deposits} {strata.length}</summary>
        <div className="dip-list">
          {strata.map((d) => (
            <div className="dip-receipt" key={d.resource}>
              <span className="dip-line"><ResourceIcon resource={d.resource} size={25} />{resourceName(lang, d.resource)}</span>
              <span className="dip-contact"><strong>{count(d.remainingT, lang)} / {count(d.initialT, lang)} T</strong>
                {d.dryAt && <span>{legends.dryBy} {date(d.dryAt, lang)}</span>}</span>
            </div>
          ))}
          {!strata.length && <p>{legends.noDepositsRecorded}</p>}
        </div>
      </details>
      <details className="dip-details">
        <summary>{legends.buildings} {buildings.length}</summary>
        <div className="dip-list">
          {buildings.map((b, index) => (
            <div className="dip-receipt" key={index}><span>{nameOf(b.key)} · {level}{b.level}</span>
              <span>{nameOf(b.status)}</span></div>
          ))}
          {!buildings.length && <p>{legends.noBuildingsRecorded}</p>}
        </div>
      </details>
      <details className="dip-details">
        <summary>{legends.techTree} {nodes.length}</summary>
        <ul className="dip-tags">
          {nodes.map((id) => <li key={id}>{nameOf(id)} · {level}{report.techDna?.maxLevel[id] ?? 1}</li>)}
        </ul>
      </details>
      <details className="dip-details">
        <summary>{legends.tradeAndPopulation}</summary>
        <div className="dip-stack">
          <h4>{legends.marketPairs}</h4>
          {report.marketPairs?.length ? report.marketPairs.map((pair, i) => (
            <p key={i}>{resourceName(lang, pair.give)} → {resourceName(lang, pair.get)}</p>
          )) : <p>{legends.noPairsRecorded}</p>}
          <h4>{legends.hospitality}</h4>
          {report.innateOffers?.length ? report.innateOffers.map((item, i) => (
            <p key={i}>{resourceName(lang, item.sell)} → {count(item.price, lang)} {resourceName(lang, item.want)}</p>
          )) : <p>{legends.noOffersRecorded}</p>}
          {demo && <>
            <h4>{legends.recordedLossesByAge}</h4>
            <p>{legends.deaths} {formatPeople(lang, demo.deaths.children)} {legends.children} {formatPeople(lang, demo.deaths.actives)} {legends.active} {formatPeople(lang, demo.deaths.seniors)} seniors</p>
            <p>{legends.exodus} {formatPeople(lang, demo.exodus.children)} {legends.children} {formatPeople(lang, demo.exodus.actives)} {legends.active} {formatPeople(lang, demo.exodus.seniors)} seniors</p>
          </>}
        </div>
      </details>
    </section>
  );
}

export function Report({ copy }: { copy: ScanCopy }) {
  const lang = usePanelLanguage();
  const legends = diplomacyLabels[lang];
  const { busy, issue } = useCouncil();
  const { setView } = useAppState();
  const [picked, setPicked] = useState('');
  const chosen = copy.ships.find((s) => s.id === picked)
    ?? copy.ships.find((s) => s.held >= copy.tons) ?? copy.ships[0];
  const resource = copy.resource ? resourceName(lang, copy.resource) : '';
  const price = `${quantity(copy.tons, lang)} T ${resource}`;
  const tender = useFuelTender({ bodyId: copy.portId ?? '', resource: copy.resource ?? 'ore', dueT: copy.tons,
    service: true, purse: chosen && purseOf(chosen) });
  const { signature } = tender;
  return (
    <section className="dip-sheet">
      <header className="dip-art dip-art--science">
        <span className="dip-eyebrow"><Archive size={16} aria-hidden />
          {copy.offered ? legends.sealedOffer : legends.deliveredReport}</span>
        <h2>{copy.targetName}</h2>
        <p>{copy.outgoing ? legends.toTitle : legends.from} {copy.otherName}</p>
        <time dateTime={copy.createdAt}><Clock3 size={14} aria-hidden /> {date(copy.createdAt, lang)}</time>
      </header>
      <div className="dip-form">
        {copy.resource && (
          <div className="dip-receipt">
            <span className="dip-line"><ResourceIcon resource={copy.resource} size={26} />
              <strong>{price}</strong></span>
            <span className="dip-line"><Orbit size={16} aria-hidden /> {copy.portName ?? legends.portLost}</span>
          </div>
        )}
        {copy.offered && (copy.outgoing ? (
          <div className="dip-receipt">
            <p>{legends.onlyYouCanReadThe}</p>
            <button type="button" className="dip-button" disabled={busy} onClick={() =>
              void issue({ kind: 'settle', id: copy.id, action: 'withdraw' }, tellCouncil('reportWithdrawn'), {
                ask: askCouncil('withdrawOffer', copy.otherName),
              })}>{legends.withdrawOffer}</button>
          </div>
        ) : (
          <section className="dip-stack">
            <h3 className="dip-eyebrow"><Box size={15} aria-hidden /> {legends.localPayment}</h3>
            <p>{legends.aDatedCopyRevealsThe}</p>
            {chosen ? <>
              <label className="dip-field">
                <span>{legends.payFromADockedHold}</span>
                <select value={chosen.id} onChange={(e) => setPicked(e.target.value)}>
                  {copy.ships.map((s) => (
                    <option key={s.id} value={s.id}>{localHull(s, lang).name} · {quantity(s.held, lang)} T {resource}</option>
                  ))}
                </select>
              </label>
              {chosen.held < copy.tons && !signature && <p className="dip-warning">
                {legends.load} {quantity(copy.tons - chosen.held, lang)} {legends.tMore} {resource} {legends.orChooseAnotherShip}
              </p>}
              <FuelTender tender={tender} />
              {!!tender.reason && <p role="status">{tender.reason}</p>}
              <p className="dip-warning">{legends.paymentEndsStarterProtectionForBoth}</p>
            </> : <div className="dip-receipt">
              <p>{legends.dockACargoOrCivil} {copy.portName} {legends.withThePaymentOnboard}</p>
              <button type="button" className="dip-button" onClick={() => setView({ kind: 'galaxy', fleet: true })}>
                <Ship size={15} aria-hidden /> {legends.openFleet}
              </button>
            </div>}
            <div className="dip-actions">
              <button type="button" className="dip-button" data-tone="primary"
                disabled={!chosen || !!tender.reason || busy}
                onClick={() => chosen && void issue({ kind: 'settle', id: copy.id, action: 'buy', shipId: chosen.id, ...(signature && { fuel: signature }) },
                  tellCouncil('reportBought'), {
                    ask: askCouncil('buyReport', paidWith({ resource: copy.resource!, tons: tender.goodT }, signature), chosen.name, copy.portName, copy.createdAt),
                  }).then((done) => { if (!done) tender.reload(); })}>{legends.buyReport}</button>
              <button type="button" className="dip-button" disabled={busy}
                onClick={() => void issue({ kind: 'settle', id: copy.id, action: 'decline' },
                  tellCouncil('reportDeclined'), { ask: askCouncil('declineReport') })}>
                {legends.decline}
              </button>
            </div>
          </section>
        ))}
        {copy.report && <Observation report={copy.report} />}
      </div>
    </section>
  );
}
