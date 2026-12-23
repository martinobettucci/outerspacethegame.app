/** @spec docs/BACKLOG.md#O3 | docs/DIPLOMACY.md §1–§6 | docs/DESIGN_GUIDE.md §4/§6/§15 | docs/DESIGN_SYSTEM.md §6/§9 | docs/DESIGN_SYSTEM_APP.md §5/§6 | docs/MANUAL_PLAN.md §5. */
import { useState } from 'react';
import { Archive, Box, Clock3, FileSearch, Orbit, Ship } from 'lucide-react';
import { RESOURCES, type PlanetIntel, type ScanCopy } from '@atg/shared';
import { ResourceIcon } from '../components/InventoryVisuals.js';
import { useAppState } from '../state.tsx';
import { count, date, labelOf, quantity, useCouncil } from './orders.js';

export function Observation({ report }: { report: PlanetIntel }) {
  const strata = report.deposits ?? [];
  const buildings = report.buildings ?? [];
  const nodes = report.techDna?.available ?? [];
  const demo = report.demographicHistory;
  return (
    <section className="dip-stack">
      <h3 className="dip-eyebrow"><FileSearch size={16} aria-hidden /> Recorded intel · Tier {report.tier}</h3>
      <dl className="dip-facts">
        <div><dt>Position</dt><dd>{count(report.x)}, {count(report.y)} pc</dd></div>
        <div><dt>World</dt><dd>{report.size?.toUpperCase()} · {labelOf(report.climate ?? 'unknown')}</dd></div>
        <div><dt>Ruler</dt><dd>{report.ownerName ?? 'Unclaimed'}</dd></div>
        <div><dt>Quality</dt><dd>{report.quality ?? '—'}</dd></div>
        <div><dt>Population estimate</dt><dd>{count(report.populationEstimate ?? 0)}</dd></div>
        <div><dt>Occupied tiles</dt><dd>{report.tilesUsed}/{report.tiles}</dd></div>
        <div><dt>Powered defenses</dt><dd>{report.defenseCount ?? '—'}</dd></div>
        <div><dt>Spaceport</dt><dd>{report.spaceportOpen === null ? 'No port' :
          report.spaceportOpen ? 'Open' : 'Restricted'}</dd></div>
      </dl>
      <details className="dip-details" open>
        <summary>Deposits · {strata.length}</summary>
        <div className="dip-list">
          {strata.map((d) => (
            <div className="dip-receipt" key={d.resource}>
              <span className="dip-line"><ResourceIcon resource={d.resource} size={25} />{labelOf(d.resource)}</span>
              <span className="dip-contact"><strong>{count(d.remainingT)} / {count(d.initialT)} T</strong>
                {d.dryAt && <span>Dry by {date(d.dryAt)}</span>}</span>
            </div>
          ))}
          {!strata.length && <p>No deposits recorded.</p>}
        </div>
      </details>
      <details className="dip-details">
        <summary>Buildings · {buildings.length}</summary>
        <div className="dip-list">
          {buildings.map((b, index) => (
            <div className="dip-receipt" key={index}><span>{labelOf(b.key)} · L{b.level}</span>
              <span>{labelOf(b.status)}</span></div>
          ))}
          {!buildings.length && <p>No buildings recorded.</p>}
        </div>
      </details>
      <details className="dip-details">
        <summary>Tech tree · {nodes.length}</summary>
        <ul className="dip-tags">
          {nodes.map((id) => <li key={id}>{labelOf(id)} · L{report.techDna?.maxLevel[id] ?? 1}</li>)}
        </ul>
      </details>
      <details className="dip-details">
        <summary>Trade and population</summary>
        <div className="dip-stack">
          <h4>Market pairs</h4>
          {report.marketPairs?.length ? report.marketPairs.map((pair, i) => (
            <p key={i}>{labelOf(pair.give)} → {labelOf(pair.get)}</p>
          )) : <p>No pairs recorded.</p>}
          <h4>Hospitality</h4>
          {report.innateOffers?.length ? report.innateOffers.map((item, i) => (
            <p key={i}>{labelOf(item.sell)} → {count(item.price)} {labelOf(item.want)}</p>
          )) : <p>No offers recorded.</p>}
          {demo && <>
            <h4>Recorded losses by age</h4>
            <p>Deaths · {count(demo.deaths.children)} children · {count(demo.deaths.actives)} active
              · {count(demo.deaths.seniors)} seniors</p>
            <p>Exodus · {count(demo.exodus.children)} children · {count(demo.exodus.actives)} active
              · {count(demo.exodus.seniors)} seniors</p>
          </>}
        </div>
      </details>
    </section>
  );
}

export function Report({ copy }: { copy: ScanCopy }) {
  const { busy, issue } = useCouncil();
  const { setView } = useAppState();
  const [picked, setPicked] = useState('');
  const chosen = copy.ships.find((s) => s.id === picked)
    ?? copy.ships.find((s) => s.held >= copy.tons) ?? copy.ships[0];
  const resource = copy.resource ? RESOURCES[copy.resource].name : '';
  const price = `${quantity(copy.tons)} T ${resource}`;
  return (
    <section className="dip-sheet">
      <header className="dip-art dip-art--science">
        <span className="dip-eyebrow"><Archive size={16} aria-hidden />
          {copy.offered ? 'Sealed offer' : 'Delivered report'}</span>
        <h2>{copy.targetName}</h2>
        <p>{copy.outgoing ? 'To' : 'From'} {copy.otherName}</p>
        <time dateTime={copy.createdAt}><Clock3 size={14} aria-hidden /> {date(copy.createdAt)}</time>
      </header>
      <div className="dip-form">
        {copy.resource && (
          <div className="dip-receipt">
            <span className="dip-line"><ResourceIcon resource={copy.resource} size={26} />
              <strong>{price}</strong></span>
            <span className="dip-line"><Orbit size={16} aria-hidden /> {copy.portName ?? 'Port lost'}</span>
          </div>
        )}
        {copy.offered && (copy.outgoing ? (
          <div className="dip-receipt">
            <p>Only you can read the report until the buyer pays.</p>
            <button type="button" className="dip-button" disabled={busy} onClick={() =>
              void issue({ kind: 'settle', id: copy.id, action: 'withdraw' }, 'Report withdrawn.', {
                title: 'Withdraw offer?', detail: `${copy.otherName} will lose the option to buy this copy.`,
                accept: 'Withdraw offer',
              })}>Withdraw offer</button>
          </div>
        ) : (
          <section className="dip-stack">
            <h3 className="dip-eyebrow"><Box size={15} aria-hidden /> Local payment</h3>
            <p>A dated copy reveals the surveyed world, deposits, defenses and technology.
              New observations stay private.</p>
            {chosen ? <>
              <label className="dip-field">
                <span>Pay from a docked hold</span>
                <select value={chosen.id} onChange={(e) => setPicked(e.target.value)}>
                  {copy.ships.map((s) => (
                    <option key={s.id} value={s.id}>{s.name} · {quantity(s.held)} T {resource}</option>
                  ))}
                </select>
              </label>
              {chosen.held < copy.tons && <p className="dip-warning">
                Load {quantity(copy.tons - chosen.held)} T more {resource} or choose another ship.
              </p>}
              <p className="dip-warning">Payment ends starter protection for both players.</p>
            </> : <div className="dip-receipt">
              <p>Dock a cargo or civil ship at {copy.portName} with the payment onboard.</p>
              <button type="button" className="dip-button" onClick={() => setView({ kind: 'galaxy', fleet: true })}>
                <Ship size={15} aria-hidden /> Open fleet
              </button>
            </div>}
            <div className="dip-actions">
              <button type="button" className="dip-button" data-tone="primary"
                disabled={!chosen || chosen.held < copy.tons || busy}
                onClick={() => chosen && void issue({ kind: 'settle', id: copy.id, action: 'buy', shipId: chosen.id },
                  'Payment received. The report is open.', {
                    title: 'Buy this report?',
                    detail: `Move ${price} from ${chosen.name} into ${copy.portName} stock. Both players lose starter protection. Your copy records the scan taken ${date(copy.createdAt)}.`,
                    accept: 'Pay and open',
                  })}>Buy report</button>
              <button type="button" className="dip-button" disabled={busy}
                onClick={() => void issue({ kind: 'settle', id: copy.id, action: 'decline' },
                  'Report declined.', { title: 'Decline this report?',
                    detail: 'The offer will close. No resources will change hands.', accept: 'Decline offer' })}>
                Decline
              </button>
            </div>
          </section>
        ))}
        {copy.report && <Observation report={copy.report} />}
      </div>
    </section>
  );
}
