/** @spec docs/BACKLOG.md#O3-8 | docs/EXCHANGE.md §11.7 | docs/DESIGN_SYSTEM_APP.md §14.132 | docs/DAT.md §14.133 */
/** @spec docs/BACKLOG.md#O3-2e | docs/BOURSE.md §§1–13 | docs/SCHEMA.md §088 | docs/DAT.md §14.32 | docs/DESIGN_SYSTEM_APP.md §14.53 | docs/MANUAL_PLAN.md §10.31 */
import { useState, useCallback, useRef } from 'react';
import { Archive, FileSignature, RadioTower } from 'lucide-react';
import { ALL_RESOURCE_IDS, BOURSE_TERM_DAYS, type BourseOptionRow } from '@atg/shared';
import { useReading } from './feed';
import { acting, optionCopy, usableTitles, writing, type OptionDraft } from './options';
import { ResourceField, Signal, useMarket, useServerTime, worldName } from './instruments';
import { pair, placeLabel, tradable } from './market';
import { PledgeEditor } from './PledgeEditor';
import { OfferSlip } from './OfferSlip';
import { OptionReview } from './OptionReview';
import { selectPlace, type Editor } from './Book';

type Mode = 'listings' | 'write' | 'owned';
const modes = { listings: RadioTower, write: FileSignature, owned: Archive };

function useCover(bodyId: string, writing: boolean) {
  const { desk, t, f } = useMarket();
  const worlds = desk.depots.map((d) => ({
    id: d.bodyId,
    label: worldName(desk, d.bodyId, t) + (d.bodyId === bodyId ? ' · ' + t.here : ''),
  }));
  const titles = usableTitles(desk, bodyId, writing);
  if (titles.length)
    worlds.push({
      id: 'title',
      label: t.giveTitle + ' · ' + titles.map((p) => f.resource(p.resource)).join(', '),
    });
  return worlds;
}
function Right({ entry, review }: { entry: BourseOptionRow; review: (d: OptionDraft) => void }) {
  const { desk, f, t, lang } = useMarket();
  const place = desk.places.find((p) => p.bodyId === entry.bodyId);
  const words = optionCopy(lang);
  const sites = useCover(entry.bodyId, false);
  const now = useServerTime();
  const cover = entry.cover;
  const name = worldName(desk, entry.bodyId, t);
  const open = !!place && tradable(place);
  return (
    <article className="b4-option-cell">
      <header>
        <strong dir="auto">{name}</strong>
        <small>
          {words.ref} · {entry.id.slice(0, 8)}
        </small>
      </header>
      {cover && (
        <div className="b4-collateral">
          {cover.lockedMt > 0 && <span>
            {words.cover} · {f.material(cover.lockedMt, cover.resource)}
          </span>}
          <span>
            {words.deposit} ·{' '}
            {cover.depot.kind === 'world' ? worldName(desk, cover.depot.bodyId, t) : t.giveTitle}
          </span>
          {cover.bondMt > 0 && (
            <span>
              {words.bond} · {f.material(cover.bondMt, cover.resource)}
            </span>
          )}
          {cover.fuel && (
            <span>
              {words.cover} · {f.material(cover.fuel.principalMt, cover.fuel.resource)}
              {cover.fuel.bondMt > 0 && ` · ${words.bond} · ${f.material(cover.fuel.bondMt, cover.fuel.resource)}`}
            </span>
          )}
        </div>
      )}
      {!open && entry.holder && <small>{words.market}</small>}
      <OfferSlip
        lang={lang}
        entry={entry}
        named={f.resource}
        depots={sites}
        nowMs={now}
        canTrade={open}
        busy={false}
        onReview={(step) => review(acting(entry, place?.name ?? name, step))}
      />
    </article>
  );
}

export function Options({ selection: s, set }: Editor) {
  const { desk, t, lang, api, f, revision, refresh } = useMarket();
  const words = optionCopy(lang);
  const [mode, turn] = useState<Mode>('listings');
  const [draft, review] = useState<OptionDraft | null>(null);
  const focus = useRef<HTMLButtonElement>(null);
  const place = desk.places.find((p) => p.bodyId === s.bodyId);
  const active = place && tradable(place) ? place : undefined;
  const { base, quote } = pair(s.give, s.get);
  const request = useCallback(
    (signal: AbortSignal) => api.book(s.bodyId, base, quote, signal),
    [api, s.bodyId, base, quote],
  );
  const book = useReading(mode === 'listings' && active ? request : null, revision);
  const sites = useCover(s.bodyId, true);
  const pairChange = (give: string, get: string) =>
    set({ ...s, give, get, limit: '', depot: '', selectedMaturity: undefined });
  const lines = mode === 'owned' ? desk.options : book.state === 'ready' ? book.data.options : [];
  const owned = mode === 'owned';
  return (
    <section className="b4-options b4-well" aria-label={t.options}>
      <div className="b4-shelves" role="group" aria-label={t.options}>
        {(Object.keys(modes) as Mode[]).map((id) => {
          const Icon = modes[id];
          return (
            <button
              type="button"
              ref={mode === id ? focus : null}
              key={id}
              onClick={() => turn(id)}
              aria-pressed={mode === id}
            >
              <Icon aria-hidden />
              {words[id]}
              {id === 'owned' && <small>{desk.options.length}</small>}
            </button>
          );
        })}
      </div>
      {!owned && (
        <div className="b4-option-pair">
          <label className="b4-field">
            <span>{words.world}</span>
            <select
              data-ls-focus="inset"
              value={place?.bodyId ?? ''}
              onChange={(e) => {
                const next = desk.places.find((p) => p.bodyId === e.target.value);
                if (next) set(selectPlace(next, s));
              }}
            >
              {!place && <option value="">{t.pick}</option>}
              {desk.places.map((p) => (
                <option key={p.bodyId} value={p.bodyId}>
                  {placeLabel(p, desk.places)}
                  {tradable(p) ? '' : ' · ' + t.suspended}
                </option>
              ))}
            </select>
          </label>
          <ResourceField
            value={s.give}
            label={lang === 'fr' ? 'Première ressource' : 'First resource'}
            change={(id) => pairChange(id, id === s.get ? s.give : s.get)}
          />
          <ResourceField
            value={s.get}
            label={lang === 'fr' ? 'Deuxième ressource' : 'Second resource'}
            change={(id) => pairChange(id === s.give ? s.get : s.give, id)}
          />
          <div>
            <small>
              {words.base} · {f.resource(base)}
            </small>
            <small>
              {words.quote} · {f.resource(quote)}
            </small>
          </div>
        </div>
      )}
      <div
        className="b4-option-list b4-scroll"
        key={mode}
        tabIndex={0}
        role="region"
        aria-label={owned ? words.owned : words.book}
      >
        {!owned && !active ? (
          <p>{place ? t.suspendedHint : t.noPlaces}</p>
        ) : mode === 'write' && active ? (
          <div className="b4-option-writing">
            <p>
              {words.reserve} {words.pledged}
            </p>
            <PledgeEditor
              key={[active.bodyId, base, quote].join('/')}
              base={base}
              quote={quote}
              label={f.resource}
              lang={lang}
              resources={ALL_RESOURCE_IDS}
              depots={sites}
              days={BOURSE_TERM_DAYS}
              busy={!!draft}
              onReview={(values) => review(writing(active, base, quote, values))}
            />
          </div>
        ) : !owned && book.state === 'loading' ? (
          <Signal lang={lang} text={t.loadingBook} />
        ) : !owned && book.state === 'error' ? (
          <Signal lang={lang} error={book.error} retry={refresh} />
        ) : (
          <>
            <p>{lines.length ? words.cost : owned ? words.noRights : words.empty}</p>
            <div className="b4-option-wall">
              {lines.map((row) => (
                <Right entry={row} key={row.id} review={review} />
              ))}
            </div>
          </>
        )}
      </div>
      {draft && (
        <OptionReview
          draft={draft}
          close={() => {
            review(null);
            requestAnimationFrame(() => {
              if (document.activeElement === document.body) focus.current?.focus({ preventScroll: true });
            });
          }}
        />
      )}
    </section>
  );
}
