/** @spec docs/BACKLOG.md#O5-20 | docs/OPTIONAL_SERVICES.md §5.5 | docs/DESIGN_GUIDE.md §16 | docs/DESIGN_SYSTEM.md §§1.5 bis, 6.14 | docs/DESIGN_SYSTEM_APP.md §14.126 | docs/MANUAL_PLAN.md §10.108 */

/** @spec docs/BACKLOG.md#O1-74 | docs/DAT.md §14.110 | docs/DESIGN_SYSTEM_APP.md §14.128 */
/** @spec docs/BACKLOG.md#O1-49 | docs/DESIGN_SYSTEM_APP.md §14.85 | docs/DAT.md §14.65 */
/** @spec docs/BACKLOG.md#O2-30 | docs/DESIGN_GUIDE.md §8.3 | docs/BALANCE_LOG.md Round 26 | docs/MANUAL_PLAN.md §5 */
/** @spec docs/BACKLOG.md#O1-48 | docs/DAT.md §14.64 | docs/DESIGN_SYSTEM_APP.md §14.83 | docs/SCHEMA.md §097 | docs/MANUAL_PLAN.md §10.64 */
/** @spec docs/BACKLOG.md#O5-6c | docs/OPTIONAL_SERVICES.md §3/4/6/7 | docs/GAME_BOOK.md §9/16 | docs/DESIGN_GUIDE.md §6/14 | docs/SCHEMA.md §082/083 | docs/DAT.md §14.21/14.22 | docs/EXCHANGE.md §3–5 | docs/DESIGN_SYSTEM_APP.md §14.42 | docs/MANUAL_PLAN.md §10.21 */
/** @spec docs/BACKLOG.md#O5-5 | docs/OPTIONAL_SERVICES.md §1–2/4–5 | docs/GAME_BOOK.md §3/10/19 | docs/DESIGN_GUIDE.md §2/16/19 | docs/DAT.md §14.13/14.19 | docs/SCHEMA.md §081 | docs/OBSERVATORY.md §2 | docs/DESIGN_SYSTEM_APP.md §14.32/14.38 | docs/MANUAL_PLAN.md §10.17 */
import { useEffect, useMemo, useRef, useState } from 'react';
import { routeValue, localFleet } from '../i18n/issuedNames';
import { ArrowLeft, BookOpen, BookKey, Crosshair, RefreshCcw, ScrollText, Telescope } from 'lucide-react';
import { worldCharter as cp, POISON_CHANCE, percentSign, CHARTER_QUOTE_MINUTES, type CharterDocket } from '@atg/shared';
import { api, type ShipView, type PlanetDetail, type GalaxyBody } from '../api';
import { useAppState } from '../state';
import { flightReading } from '../components/CourseReview';
import { sound } from '../audio/effects';
import { CharterDesk, formatCents, formatShare, sameOrder } from './CharterDesk';
import { SurveyArchive } from './SurveyArchive';
import { ReceiptGuard } from './ReceiptGuard';
import { OrbitalProbability } from './OrbitalProbability';
import { CharterPlot } from './CharterPlot';
import { SurveyTarget } from './SurveyTarget';
import { paper, useRegistry } from './useRegistry';
import './registryRoom.css';

type Screen = 'issue' | 'archive' | 'map' | 'distance';
type Language = 'fr' | 'en';
interface Props {
  lang: Language;
  worldId?: string;
  openHelp: () => void;
}
export default function RegistryRoom({ lang, worldId, openHelp }: Props) {
  const { me, setView, refreshMe } = useAppState();
  const { data, working, error, read, order, select, open, now, send } = useRegistry(me!.player.id, lang);
  const [screen, setScreen] = useState<Screen>(worldId ? 'map' : 'issue');
  const [focus, setFocus] = useState(worldId ?? '');
  const [slip, setSlip] = useState('');
  const [notice, report] = useState<'cancelled' | 'expired' | null>(null);
  const [surface, target] = useState<PlanetDetail | null>(null);
  const [lost, flagLost] = useState(false);
  const [rawFleet, roster] = useState<ShipView[]>([]);
  const fleet = useMemo(() => localFleet(rawFleet,lang),[rawFleet,lang]);
  const [chart, draw] = useState<GalaxyBody[]>([]);
  const fr = lang === 'fr';
  const desk = useRef<HTMLDivElement>(null);
  const title = useRef<HTMLHeadingElement>(null);
  const mounted = useRef(false);
  const holdings = me?.planets ?? [];
  const current =
    data?.history.find((d) => d.id === slip) ??
    data?.history.find((d) => d.worlds.some((w) => w.id === focus));
  const selected = current?.worlds.find((w) => w.id === focus);
  const quote = open?.quote ?? data?.offers.find((q) => sameOrder(order, q.order));
  const close = () => setView({ kind: 'galaxy' });
  const label = {
    issue: fr ? 'Nouveau titre' : 'New charter',
    archive: fr ? 'Archives' : 'Archive',
    map: fr ? 'Relevé' : 'Survey',
    distance: fr ? 'Distances' : 'Flight range',
  };
  const tab = (v: Screen) => {
    if (working) return;
    report(null);
    setScreen(v);
    sound('latch');
  };
  const revisit = () => {
    if (!working) void read(undefined, data?.history.at(-1)?.id);
  };
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);
  useEffect(() => {
    const el = desk.current;
    if (el) el.scrollTop = 0;
    if (mounted.current) title.current?.focus({ preventScroll: true });
  }, [screen]);
  useEffect(() => {
    let live = true,
      running = false;
    const inspect = screen === 'map' && !!focus;
    const retained = selected?.control !== 'former';
    const first = holdings.find((p) => p.id === focus);
    target(null);
    flagLost(!retained);
    if (!data || (!inspect && screen !== 'distance')) return;
    const refresh = async () => {
      if (!live || running || document.hidden) return;
      running = true;
      try {
        const [ships, bodies, planet] = await Promise.allSettled([
          api.fleet(),
          api.galaxy(),
          inspect && retained ? api.planet(focus) : Promise.resolve(null),
        ]);
        if (!live) return;
        roster(ships.status === 'fulfilled' ? ships.value.ships : []);
        if (bodies.status === 'fulfilled') draw(bodies.value.bodies.filter((b) => b.owned));
        if (!inspect || !retained) return;
        if (planet.status === 'fulfilled' && planet.value) {
          const p = planet.value;
          target(p);
          flagLost(false);
          if (!first || !!first.awaitingFounders !== !!p.awaitingFounders) void refreshMe();
        } else {
          target(null);
          flagLost(true);
          if (first) void refreshMe();
        }
      } finally {
        running = false;
      }
    };
    void refresh();
    const timer = window.setInterval(refresh, 5000);
    document.addEventListener('visibilitychange', refresh);
    return () => {
      live = false;
      clearInterval(timer);
      document.removeEventListener('visibilitychange', refresh);
    };
  }, [
    data,
    focus,
    screen,
    selected?.control,
    refreshMe,
    me?.planets.map((p) => p.id + '-' + p.awaitingFounders).join(','),
  ]);
  const browse = (d: CharterDocket, id?: string) => {
    setSlip(d.id);
    setFocus(id ?? d.worlds[0]?.id ?? '');
    setScreen('map');
  };
  const change = async (action: 'quote' | 'confirm' | 'cancel') => {
    report(null);
    const d = await send(action);
    if (!d || !mounted.current) return;
    if (d.phase === 'awarded') browse(d);
    if (d.phase === 'cancelled' || d.phase === 'expired') report(d.phase);
  };
  const account = me?.player.displayName;
  const firstShip = fleet.find((s) => s.hullCategory === 'cargo' && !s.followShipId);
  const reading = firstShip ? flightReading(firstShip, chart, me?.timeScale ?? 1) : null;
  const speech = fr ? 'Simulation locale · aucun paiement réel' : 'Local simulation · no real payment';
  const path = selected && current?.worlds;
  const windowActive = now < (open?.expiresMs ?? 0);
  const reserve = fr ? 'Continuer le devis' : 'Resume quote';
  const issue = screen === 'issue';
  return (
    <section
      className="rg-room"
      onKeyDown={(e) => {
        if (
          e.key === 'Escape' &&
          !e.defaultPrevented &&
          !(e.target instanceof HTMLSelectElement) &&
          !document.querySelector('[aria-modal=true]')
        ) {
          e.preventDefault();
          close();
        }
      }}
      aria-label={fr ? 'Registre planétaire' : 'Planetary registry'}
      lang={lang}
    >
      <header className="rg-toolbar">
        <button
          className="rg-key"
          type="button"
          aria-label={fr ? 'Retour à la carte' : 'Back to chart'}
          onClick={close}
        >
          <ArrowLeft />
        </button>
        <div>
          <h1 ref={title} tabIndex={-1}>
            {fr ? 'Registre planétaire' : 'Planetary registry'}
          </h1>
          <span>
            <i />
            {speech}
          </span>
        </div>
        <nav aria-label={fr ? 'Bureaux' : 'Desks'}>
          <button type="button" className="rg-key" disabled={working} onClick={()=>setView({kind:'registry',custody:true})}>{fr?'Scellés':'Custody'}</button>
          {(['issue', 'distance', 'archive', 'map'] as const).map(
            (v) =>
              (v !== 'map' || !!focus) && (
                <button
                  key={v}
                  type="button"
                  className="rg-key"
                  disabled={working}
                  aria-pressed={screen === v}
                  onClick={() => tab(v)}
                >
                  {v === 'archive' ? (
                    <ScrollText />
                  ) : v === 'distance' ? (
                    <Telescope />
                  ) : v === 'map' ? (
                    <Crosshair />
                  ) : (
                    <BookKey />
                  )}
                  {v === 'issue' && open ? reserve : label[v]}
                </button>
              ),
          )}
        </nav>
        <button
          type="button"
          className="rg-key"
          aria-disabled={working}
          aria-label={fr ? 'Relire le registre' : 'Refresh registry'}
          onClick={revisit}
        >
          <RefreshCcw />
        </button>
        <button
          type="button"
          className="rg-key"
          aria-label={fr ? 'Aide du registre' : 'Registry help'}
          onClick={openHelp}
        >
          <BookOpen />
        </button>
      </header>
      {error && (
        <div className="rg-error" role="alert">
          {error}{' '}
          <button type="button" className="rg-key" onClick={revisit}>
            {fr ? 'Relire' : 'Refresh'}
          </button>
        </div>
      )}
      {notice && issue && (
        <p className="rg-flash" role="status">
          {notice === 'cancelled'
            ? fr ? 'Dossier annulé. Aucun titre émis.' : 'Docket cancelled. No title issued.'
            : fr ? 'Dossier expiré. Demandez un nouveau devis.' : 'Docket expired. Request a fresh quote.'}
        </p>
      )}
      {!data && working && (
        <p role="status">{fr ? 'Synchronisation du registre…' : 'Reading local register…'}</p>
      )}
      {data && quote && (
        <div className={'rg-desk rg-mode-' + screen} ref={desk}>
          {issue && (
            <>
              <section className="rg-vista">
                <div className="rg-office">
                  <span className="rg-frequency">ATG • {fr ? 'BUREAU DES TITRES' : 'LAND OFFICE'}</span>
                  <div className="rg-identity">
                    <small>{fr ? 'Mandataire' : 'Officer of record'}</small>
                    <strong>{account}</strong>
                    <span>
                      {holdings.length}{' '}
                      {holdings.length === 1
                        ? fr
                          ? 'titre sous contrôle'
                          : 'title under control'
                        : fr
                          ? 'titres sous contrôle'
                          : 'titles under control'}
                    </span>
                  </div>
                </div>
                <div className="rg-advice">
                  <h2>{fr ? 'Avant de signer' : 'Before you sign'}</h2>
                  <p>
                    {fr
                      ? 'Un titre désigne une planète vide. Faites voyager vos colons et livrez vos réserves. Un second titre peut mettre fin à la protection du dernier monde.'
                      : 'You receive an empty world. Fly in your own settlers and stores. A second title may end last-world protection.'}
                  </p>
                  <p className="rg-caution">
                    {fr ? 'Climat toxique possible' : 'Poison atmosphere risk'} · {routeValue(POISON_CHANCE * 100, lang)}{percentSign(lang)}
                    <br />
                    {fr
                      ? 'Treuil orbital uniquement. Aucun atterrissage.'
                      : 'Orbital extraction only. No landing.'}
                  </p>
                  <p>
                    {fr ? 'Devis valide pendant' : 'Quote valid for'} {CHARTER_QUOTE_MINUTES}{' '}
                    {fr ? 'minutes réelles.' : 'real minutes.'}
                  </p>
                  {open && !windowActive && (
                    <button type="button" className="rg-key" onClick={revisit}>
                      {fr ? 'Actualiser le devis expiré' : 'Clear expired quote'}
                    </button>
                  )}
                </div>
              </section>
              <section className="rg-paper" aria-label={fr ? 'Devis' : 'Quotation'}>
                <CharterDesk
                  language={lang}
                  quote={quote}
                  busy={working}
                  approved={!!open}
                  close={close}
                  review={(draft) => (sameOrder(draft, order) ? void change('quote') : select(draft))}
                  guard={
                    open ? (
                      <ReceiptGuard
                        key={open.id}
                        locale={lang}
                        docket={open.id}
                        createdMs={open.createdMs}
                        expiresMs={open.expiresMs}
                        nowMs={now}
                        totalCents={quote.totalCents}
                        count={quote.order.worlds}
                        minimum={quote.order.minimumGrade}
                        depositPercent={quote.depositPercent}
                        busy={working}
                        onCancel={() => void change('cancel')}
                        onConfirm={() => void change('confirm')}
                      />
                    ) : undefined
                  }
                  commit={() => void change('confirm')}
                  cancel={() => void change('cancel')}
                  visit={() => {}}
                />
              </section>
            </>
          )}
          {screen === 'distance' && (
            <OrbitalProbability
              lang={lang}
              medianPc={cp.MEDIAN_RADIUS}
              logSigma={cp.RADIUS_SIGMA}
              ship={
                firstShip && reading && reading.fuelRange !== null && Number.isFinite(reading.fuelRange)
                  ? { name: firstShip.name, rangePc: reading.fuelRange }
                  : null
              }
              pricesAreSimulated={true}
            />
          )}
          {screen === 'archive' && (
            <SurveyArchive
              lang={lang}
              rows={data.history.map(paper)}
              more={!!data.more}
              busy={working}
              selected={slip || null}
              onMore={() => {
                if (data.more) void read(data.more);
              }}
              onSelect={(id) => {
                const d = data.history.find((d) => d.id === id);
                if (d) {
                  setSlip(id);
                  setFocus(d.worlds[0]?.id ?? '');
                }
              }}
            />
          )}
          {screen === 'map' && (
            <>
              <div className="rg-ledger">
                {current && (
                  <section className="rg-slip">
                    <small>
                      {current.phase === 'awarded'
                        ? fr
                          ? 'Titre émis'
                          : 'Title issued'
                        : current.phase === 'expired'
                          ? fr
                            ? 'Expiré'
                            : 'Expired'
                          : fr
                            ? 'Annulé'
                            : 'Cancelled'}
                    </small>
                    <h2>
                      {current.worlds.length}{' '}
                      {fr
                        ? current.worlds.length === 1
                          ? 'planète · devis'
                          : 'planètes · devis'
                        : current.worlds.length === 1
                          ? 'world · quoted'
                          : 'worlds · quoted'}{' '}
                      {formatCents(current.quote.totalCents, lang)}
                    </h2>
                    <code>{current.id}</code>
                    {!!current.worlds.length && (
                      <small>
                        {fr ? 'Gisements à la livraison :' : 'Deposits at delivery:'}{' '}
                        {formatShare(current.quote.depositPercent, lang)} {fr ? 'de la normale' : 'of normal'}
                      </small>
                    )}
                    {!!current.worlds.length && (
                      <small>
                        {fr
                          ? 'Distances au centre de vos possessions à la date d’émission'
                          : 'Distances from the centre of your holdings at issue'}
                      </small>
                    )}
                    <div className="rg-roll">
                      {current.worlds.map((w) => (
                        <button
                          type="button"
                          key={w.id}
                          className="rg-key"
                          aria-pressed={focus === w.id}
                          onClick={() => browse(current, w.id)}
                        >
                          <b>{w.grade}</b>
                          <strong>{w.name}</strong>
                          <span>
                            {w.control === 'former'
                              ? fr
                                ? 'Cédé'
                                : 'Former'
                              : fr
                                ? { temperate: 'tempéré', poison: 'toxique', cold: 'froid', hot: 'chaud' }[
                                    w.climate
                                  ]
                                : w.climate}
                          </span>
                          <small>{routeValue(w.distance, lang, 1)} pc</small>
                        </button>
                      ))}
                    </div>
                  </section>
                )}
                {current?.origin && (
                  <CharterPlot
                    lang={lang}
                    origin={current.origin}
                    existing={chart
                      .filter((b) => !current.worlds.some((w) => w.id === b.id))
                      .map((b) => ({ id: b.id, name: b.name, x: b.x, y: b.y }))}
                    issued={current.worlds}
                    activeId={focus}
                    onOpen={(id) =>
                      current.worlds.some((w) => w.id === id)
                        ? browse(current, id)
                        : setView({ kind: 'galaxy', bodyId: id })
                    }
                  />
                )}
                {(!current || !current.worlds.length) && (
                  <button type="button" className="rg-key" onClick={() => tab('archive')}>
                    {label.archive}
                  </button>
                )}
              </div>
              {surface?.id === focus && !lost && (
                <SurveyTarget
                  lang={lang}
                  planet={surface}
                  fleet={fleet}
                  index={path ? path.findIndex((w) => w.id === focus) : 0}
                  count={path?.length ?? 1}
                  openHelp={openHelp}
                />
              )}
              {lost && (
                <p className="rg-caution" role="status">
                  {fr
                    ? 'Surface indisponible. Le reçu ne restaure pas la propriété.'
                    : 'Surface unavailable. A receipt cannot restore control.'}
                </p>
              )}
              {focus && surface?.id !== focus && !lost && (
                <p role="status">{fr ? 'Relevé…' : 'Reading surface…'}</p>
              )}
            </>
          )}
        </div>
      )}
    </section>
  );
}
