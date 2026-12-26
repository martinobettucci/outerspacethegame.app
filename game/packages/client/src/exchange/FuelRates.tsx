/** @spec docs/BACKLOG.md#O3-8 | docs/EXCHANGE.md §§11.1, 11.5, 11.7 | docs/DESIGN_SYSTEM.md §6–§9 | docs/DESIGN_SYSTEM_APP.md §14.124 | docs/MANUAL_PLAN.md §10.106 */
import { useCallback, useEffect, useState } from 'react';
import { Fuel, RotateCw, Undo2 } from 'lucide-react';
import {
  ALL_RESOURCE_IDS, FUEL_RATE_MAX, FUEL_RATE_MIN, STAR_FUELS, validFuelRate,
  type FuelTerms, type ResourceId, type StarFuel,
} from '@atg/shared';
import { api } from '../api';
import { fuelLabels } from '../i18n/fuelLabels';
import { Empty, Form, Heading, Quantity, Resource, ResourceSelect } from './controls';
import { usePortText } from './portText';
import { useDesk, type ReviewRow } from './desk';
import '../payment/fuel.css';

/** The rates of the world on the desk: its owner edits them, a captain on site reads them. */
export function FuelRates() {
  const { exchangeText: t, lang, exchangeError } = usePortText();
  const words = fuelLabels[lang];
  const { port, ship } = useDesk();
  const [reading, setReading] = useState<{ bodyId: string; terms?: FuelTerms; failed?: unknown } | null>(null);
  const [resource, setResource] = useState<ResourceId>('ore');
  const [attempt, again] = useState(0);
  // The answer depends on who is there: a ship that arrives opens the rates.
  const present = port.own || !!ship;
  useEffect(() => {
    if (!present) return;
    let current = true;
    api.fuelRates(port.id).then(
      (terms) => { if (current) setReading({ bodyId: port.id, terms }); },
      (failed: unknown) => { if (current) setReading({ bodyId: port.id, failed: failed ?? true }); },
    );
    return () => { current = false; };
  }, [port.id, present, attempt]);
  const reload = useCallback(() => { setReading(null); again((n) => n + 1); }, []);
  if (!present) return <Empty icon={Fuel} title={words.rates} message={words.noShip} />;
  const here = reading?.bodyId === port.id ? reading : null;
  const terms = here?.terms;
  return <>
    <Heading icon={Fuel} title={words.rates}>{port.own ? words.ratesOwner : words.ratesVisitor}</Heading>
    {!terms && (here?.failed
      ? <div className="ex-error" role="alert">
        <span>{exchangeError(here.failed)}</span>
        <button type="button" className="ex-action" onClick={reload}><RotateCw size={16} aria-hidden />{t.retry}</button>
      </div>
      : <p role="status" className="ex-loading">{words.reading}</p>)}
    {terms && <section className="ex-card fuel-rates">
      {port.own && terms.proposed
        ? <RateEditor key={resource} terms={terms} resource={resource} choose={setResource} saved={reload} />
        : <>
          <ResourceSelect label={words.good} value={resource} onChange={setResource} />
          <div className="fuel-rates__types" aria-live="polite">
            {STAR_FUELS.map((fuel) => <div key={fuel}>
              <Resource id={fuel} />
              <RateReading rate={terms.rates[resource][fuel]} />
              {fuel === resource && <small>{words.itself}</small>}
            </div>)}
          </div>
        </>}
    </section>}
  </>;
}

function RateReading({ rate }: { rate: number }) {
  const { tonnes } = usePortText();
  return <output>{tonnes(rate)}</output>;
}

/** An empty change means: keep. Null means: back to the proposal. */
type Draft = Partial<Record<StarFuel, string | null>>;

function RateEditor({ terms, resource, choose, saved }: {
  terms: FuelTerms; resource: ResourceId; choose: (id: ResourceId) => void; saved: () => void;
}) {
  const { tonnes, number, resourceName, lang } = usePortText();
  const words = fuelLabels[lang];
  const { port, review } = useDesk();
  const [draft, setDraft] = useState<Draft>({});
  const chosen = terms.chosen?.[resource] ?? [];
  const edited = STAR_FUELS.filter((fuel) => {
    const next = draft[fuel];
    return fuel !== resource && next !== undefined &&
      (next === null ? chosen.includes(fuel) : Number(next) !== terms.rates[resource][fuel] || !chosen.includes(fuel));
  });
  const reason = edited.some((fuel) => draft[fuel] !== null && !validFuelRate(Number(draft[fuel])))
    ? words.range(number(FUEL_RATE_MIN), number(FUEL_RATE_MAX))
    : edited.length ? '' : words.unchanged;
  const mine = ALL_RESOURCE_IDS.filter((id) => terms.chosen?.[id]?.length);
  const submit = () => {
    const rates = Object.fromEntries(edited.map((fuel) => [fuel, draft[fuel] === null ? null : Number(draft[fuel])]));
    const rows: ReviewRow[] = [[words.good, <Resource id={resource} amount={1} />], ...edited.map((fuel): ReviewRow =>
      [resourceName(fuel), draft[fuel] === null
        ? words.proposed(number(terms.proposed![resource][fuel])) : tonnes(Number(draft[fuel]))])];
    review({
      title: words.rates, rows, confirm: words.save, note: words.saveNote, done: 'ratesSaved',
      execute: () => api.setFuelRates(port.id, resource, rates), after: saved,
    });
  };
  return <Form onSubmit={submit} label={words.review} reason={reason}>
    <ResourceSelect label={words.good} value={resource} onChange={choose} />
    <div className="fuel-rates__types">
      {STAR_FUELS.map((fuel) => {
        if (fuel === resource) return <div key={fuel}>
          <Resource id={fuel} /><RateReading rate={1} /><small>{words.itself}</small>
        </div>;
        const proposal = terms.proposed![resource][fuel];
        const next = draft[fuel];
        const own = next === undefined ? chosen.includes(fuel) : next !== null;
        const value = next === null ? String(proposal) : next ?? String(terms.rates[resource][fuel]);
        return <div key={fuel}>
          <Resource id={fuel} />
          <Quantity label={words.perTonne(resourceName(fuel))} value={value} min={FUEL_RATE_MIN} max={FUEL_RATE_MAX}
            onChange={(typed) => setDraft({ ...draft, [fuel]: typed })} hint={words.proposed(number(proposal))} />
          <div className="fuel-rates__set">
            <span className="ex-chip" data-highlight={own || undefined}>{own ? words.set : words.follows}</span>
            {own && <button type="button" className="ex-action" aria-label={`${words.back} · ${resourceName(fuel)}`}
              onClick={() => setDraft({ ...draft, [fuel]: null })}>
              <Undo2 size={16} aria-hidden />{words.back}
            </button>}
          </div>
        </div>;
      })}
    </div>
    <div className="fuel-rates__set">
      <span>{mine.length ? words.setGoods : !edited.length && words.noneSet}</span>
      {mine.map((id) => <button key={id} type="button" className="ex-action" aria-pressed={id === resource}
        onClick={() => choose(id)}><Resource id={id} /></button>)}
    </div>
  </Form>;
}
