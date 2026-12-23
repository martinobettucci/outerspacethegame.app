/** @spec docs/BACKLOG.md#O5 | docs/ARTIFICIAL_WORLDS.md §1–5 | docs/GAME_BOOK.md §3/§6/§25 | docs/DESIGN_GUIDE.md §13 | docs/SCHEMA.md §077 | docs/DAT.md §14.10 | docs/DESIGN_SYSTEM_APP.md §14.25 | docs/MANUAL_PLAN.md §10.3 */
/** @spec docs/BACKLOG.md#O5 | docs/CIVIL_ENGINEERING.md §4 | docs/DAT.md §14.9 | docs/DESIGN_SYSTEM_APP.md §14.24 | docs/MANUAL_PLAN.md §10.2 */
/** @spec docs/BACKLOG.md#O5 | docs/CIVIL_ENGINEERING.md §1–3 | docs/GAME_BOOK.md §10/§18/§19.3 | docs/DESIGN_GUIDE.md §3.2/§5.1/§13 | docs/SCHEMA.md §076 | docs/DAT.md §14.8 | docs/DESIGN_SYSTEM_APP.md §14.23 | docs/MANUAL_PLAN.md §10.2 */
import { useState, useRef, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { Check, FlaskConical, X } from 'lucide-react';
import {
  blueprint,
  CIVIL_LINES,
  fullyFunded,
  reviewedPayment,
  type Contributions,
  type Programme,
} from '@atg/shared';
import { api, type PlanetDetail } from '../api';
import { Analog } from '../components/Hardware';
import { useDialogFocus } from '../components/useDialogFocus';
import { programmeTitle, lineUnit, projectData } from './projects';
import { ConsentKey, PaymentMeter } from './Gauges';

const quantity = (n: number) => n.toLocaleString('en-US');
export function Ledger({ world, node }: { world: PlanetDetail; node: Programme }) {
  const { lines, labels, project, need, stock, blocked } = projectData(world, node);
  return (
    <section className="tech-dossier__section">
      <span className="tech-dossier__label">Research · Stored / still due</span>
      <div className="tech-dossier__costs">
        {lines.map((k) => (
          <div key={k} data-enough={stock[k] >= need[k] || undefined}>
            <span>{labels[k]}</span>
            <strong>
              {quantity(stock[k])} / {quantity(need[k])}
              {lineUnit(k)}
            </strong>
            {need[k] === 0 && <Check size={12} />}
          </div>
        ))}
      </div>
      {blocked ? (
        <p>This world cannot gain a further grade.</p>
      ) : (
        <p>
          {project.revision ? 'Earlier deliveries credited.' : 'Part payments accepted.'} Research stays
          with the planet.
        </p>
      )}
    </section>
  );
}

type Line = keyof Contributions;
export function ResearchDelivery({
  world,
  node,
  hullSite,
  close,
  complete,
}: {
  world: PlanetDetail;
  node: Programme;
  hullSite?: string;
  close: () => void;
  complete: (unlocked: boolean) => Promise<void>;
}) {
  // Registration, amount and price are frozen at opening. Polls can only
  // block approval or lower what may be committed, never raise it.
  const openedBy = useRef<HTMLElement | null>(null);
  useEffect(() => {
    const el = document.activeElement;
    if (el instanceof HTMLElement)
      openedBy.current = el.closest<HTMLElement>('article[data-plan]') ?? el.closest('[role=dialog]');
    const owner = openedBy.current;
    return () => {
      // When the last tranche changes a card from Fund to Place or
      // disables the research button, restore focus to the same entry.
      if (!owner) return;
      queueMicrotask(() => {
        if (!owner.isConnected || document.activeElement !== document.body) return;
        const next = owner.matches('article')
          ? owner
          : owner.querySelector<HTMLElement>('button[aria-pressed=true], button:not([disabled])');
        next?.focus({ preventScroll: true });
      });
    };
  }, []);
  const hull = hullSite ? world.orbital?.hull : undefined;
  const current = projectData(world, node, hull);
  const title = hullSite ? 'Habitat assembly' : programmeTitle(node);
  const [reservation] = useState(hull?.id);
  const [quote] = useState(current);
  const { project, labels, lines, payable, need } = quote;
  const [values, set] = useState<Record<Line, string>>({
    steel: String(payable.steel),
    cells: String(payable.cells),
    crystal: String(payable.crystal),
    cores: String(payable.cores),
  });
  const [review, check] = useState(false);
  const [busy, lock] = useState(false);
  const [error, warn] = useState('');
  const change = (line: Line, amount: string) => {
    set({ ...values, [line]: amount });
    warn('');
  };
  const delivery: Contributions = {
    steel: Number(values.steel),
    cells: Number(values.cells),
    crystal: Number(values.crystal),
    cores: Number(values.cores),
  };
  const closeOrBack = () => {
    if (!busy) {
      if (review) check(false);
      else close();
    }
  };
  const ref = useDialogFocus(closeOrBack);
  const stale =
    (!!hullSite &&
      (!hull ||
        !!hull.readyAt ||
        reservation !== hull.id ||
        !world.buildings.some((b) => b.id === hullSite && b.status === 'active'))) ||
    current.project.revision !== project.revision ||
    CIVIL_LINES.some((k) => current.project.total[k] !== project.total[k]);
  const invalid = lines.some(
    (k) =>
      !values[k].trim() ||
      !Number.isSafeInteger(delivery[k]) ||
      delivery[k] < 0 ||
      delivery[k] > Math.min(current.payable[k], payable[k]),
  );
  const proposal = { node, total: project.total, revision: project.revision, delivery };
  const next = reviewedPayment(project, proposal);
  const final = !!next && fullyFunded(next);
  const original = blueprint(node, 1).total;
  const discount = hullSite ? 0 : Math.round((1 - project.total.steel / original.steel) * 100);
  const reason =
    stale || (!hullSite && world.tech.unlocked.includes(node))
      ? 'The bill changed. Close and reopen for a fresh quote.'
      : current.blocked
        ? 'No environmental improvement is possible on this world.'
        : !world.tech.maskAllowed.includes(node)
          ? 'The current government cannot authorize this project.'
          : invalid
            ? 'Use whole units within your stores and the remaining bill.'
            : !next
              ? 'A contribution needs at least one tonne or a stored colonizer.'
              : '';
  const pay = async () => {
    if (!next || busy || reason || !review) return;
    lock(true);
    warn('');
    try {
      if (hullSite) {
        const result = await api.orbitalDelivery(world.id, {
          buildingId: hullSite,
          id: reservation ?? null,
          revision: project.revision,
          total: project.total,
          delivery,
        });
        await complete(!!result.readyAt);
      } else {
        const result = await api.delivery(world.id, proposal);
        await complete(result.unlocked);
      }
      close();
    } catch (e) {
      warn(e instanceof Error ? e.message : 'Delivery interrupted. Check the latest balance.');
      lock(false);
    }
  };
  return createPortal(
    <div className="project-volume">
      <div
        className="project-ledger"
        ref={ref}
        role="dialog"
        aria-modal="true"
        tabIndex={-1}
        aria-label={(hullSite ? 'Yard delivery · ' : 'Research delivery · ') + title}
      >
        <header>
          <FlaskConical size={28} aria-hidden />
          <div>
            <small>
              {world.name} · {hullSite ? 'Orbital yard' : 'Research'} /{' '}
              {node === 'terraformer' ? 'Civic' : 'Industrialist'}
            </small>
            <h2>{title}</h2>
          </div>
          <button
            className="project-btn"
            type="button"
            aria-label="Close delivery"
            disabled={busy}
            onClick={close}
          >
            <X size={20} />
          </button>
        </header>
        <div className="project-lights">
          <span>
            <i />
            Invested
          </span>
          <span>
            <i />
            This delivery
          </span>
          <b>
            {discount ? discount + '% research saving' : 'Standard rate'}
            {project.revision ? ' · Price fixed' : ''}
          </b>
        </div>
        {lines.map((k) => {
          const v =
            invalid && (!Number.isSafeInteger(delivery[k]) || delivery[k] < 0 || delivery[k] > payable[k])
              ? 0
              : delivery[k];
          const unit = lineUnit(k);
          const max = payable[k];
          const name = labels[k];
          return (
            <section className="project-material" key={k}>
              <div>
                <div className="project-track">
                  <strong>{name}</strong>
                  <span>
                    {quantity(project.paid[k])} / {quantity(project.total[k])}
                    {unit}
                  </span>
                </div>
                {original[k] !== project.total[k] && (
                  <div className="project-track">
                    <span>
                      Base {quantity(original[k])}
                      {unit}
                    </span>
                    <b>
                      Agreed {quantity(project.total[k])}
                      {unit}
                    </b>
                  </div>
                )}
                <PaymentMeter paid={project.paid[k]} offered={v} total={project.total[k]} />
                <div className="project-track">
                  <span>
                    In store {quantity(current.stock[k])}
                    {unit}
                  </span>
                  <b>
                    Due after {quantity(need[k] - v)}
                    {unit}
                  </b>
                </div>
              </div>
              <div className="project-charge">
                {review ? (
                  <strong>{v ? 'Deliver ' + quantity(v) + unit : 'No transfer'}</strong>
                ) : (
                  <>
                    <Analog
                      kind="horizontal"
                      min={0}
                      max={max || 1}
                      step={1}
                      value={v}
                      onValue={(value) => change(k, String(value))}
                      name={'Adjust ' + name}
                      disabled={!max || busy}
                    />
                    <label>
                      <input
                        type="number"
                        step={1}
                        min={0}
                        max={max}
                        aria-label={'Deliver ' + name}
                        value={values[k]}
                        disabled={!max || busy}
                        onChange={(event) => change(k, event.currentTarget.value)}
                      />
                      {unit}
                    </label>
                  </>
                )}
              </div>
            </section>
          );
        })}
        <div className="project-terms" aria-live="polite">
          <b>
            {hullSite
              ? final
                ? 'This delivery starts assembly.'
                : 'Part payment · the hull stays on hold.'
              : final
                ? 'This delivery unlocks the protocol.'
                : 'Part payment · the protocol stays locked.'}
          </b>
          <span>
            Goods are spent permanently on {world.name}.{' '}
            {hullSite
              ? 'The hull stays here if the colony changes hands. Reserve supplies separately for departure.'
              : 'Research passes to its next owner. The building is paid for separately.'}
          </span>
          {(hullSite || node === 'terraformer') && (
            <span>Only completed colonizers stored here count. Make more at the spaceport.</span>
          )}
          {(error || reason) && <span role="alert">{error || reason}</span>}
        </div>
        <footer>
          <button type="button" disabled={busy} className="project-btn" onClick={closeOrBack}>
            {review ? 'Back' : 'Cancel'}
          </button>
          <button
            type="button"
            className="project-btn project-confirm"
            disabled={busy || !!reason}
            onClick={() => {
              if (review) void pay();
              else {
                check(true);
                ref.current?.querySelector<HTMLButtonElement>('footer button')?.focus();
              }
            }}
          >
            <ConsentKey armed={review} pressed={busy} />
            {busy ? 'Transferring…' : review ? 'Confirm delivery' : 'Review delivery'}
          </button>
        </footer>
      </div>
    </div>,
    document.body,
  );
}
