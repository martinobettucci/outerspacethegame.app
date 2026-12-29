/** @spec docs/BACKLOG.md#O1-112 | docs/DESIGN_SYSTEM_APP.md §14.199 */
/** @spec docs/BACKLOG.md#O3-14 | docs/EXCHANGE.md §13 | docs/DAT.md §14.179 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.179 | docs/MANUAL_PLAN.md §10.156 */
/** @spec docs/BACKLOG.md#O6-91 | docs/DAT.md §14.174 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.175 */
/** @spec docs/BACKLOG.md#O2-51 | docs/DESIGN_GUIDE.md §4.3 | docs/DAT.md §14.155 */
/** @spec docs/BACKLOG.md#O1-68 | docs/DAT.md §14.102 | docs/DESIGN_SYSTEM_APP.md §14.120 | docs/MANUAL_PLAN.md §10.101 */
/** @spec docs/BACKLOG.md#O6-71 | docs/GAME_BOOK.md §13 | docs/DAT.md §14.100 | docs/DESIGN_SYSTEM_APP.md §5 | docs/MANUAL_PLAN.md §5 */
/** @spec docs/BACKLOG.md#O2-40 | docs/DESIGN_GUIDE.md §11.4 | docs/DESIGN_SYSTEM_APP.md §14.116 | docs/MANUAL_PLAN.md §10.97 */
/** @spec docs/BACKLOG.md#O1-66 | docs/DESIGN_SYSTEM_APP.md §§14.91, 14.111 */
/** @spec docs/BACKLOG.md#O6-54 | docs/DESIGN_GUIDE.md §1/§11.4 | docs/OVERHAUL.md §O6.34 | docs/DAT.md §14.101 */
/** @spec docs/BACKLOG.md#O1-53 | docs/MANUAL_PLAN.md §3/§5/§10.75 | docs/DESIGN_SYSTEM_APP.md §14.93 | docs/DAT.md §14.78 */
/** @spec docs/BACKLOG.md#O1-50 | docs/DESIGN_SYSTEM_APP.md §§5, 14.45, 14.55, 14.81 | docs/MANUAL_PLAN.md §5 */
/** @spec docs/BACKLOG.md#O1-49 | docs/DESIGN_SYSTEM_APP.md §14.85 | docs/DAT.md §14.65 */
/** @spec docs/BACKLOG.md#O1-40 | docs/DESIGN_SYSTEM_APP.md §§14.47/14.54 | docs/BROADCAST.md §7.4 | docs/OVERHAUL.md §O1.40 | docs/MANUAL_PLAN.md §10.32 */
/** @spec docs/BACKLOG.md#O1-39 | docs/DESIGN_GUIDE.md §17 | docs/DESIGN_SYSTEM_APP.md §8/§14.79 | docs/MANUAL_PLAN.md §5/§10.59 */
/** @spec docs/BACKLOG.md#O2 | docs/FLIGHT.md §1–7 | docs/GAME_BOOK.md §12/§19 | docs/DAT.md §12 */
/** @spec docs/BACKLOG.md#O3 | docs/BACKLOG.md §P4 | docs/EXCHANGE.md §1–§6 | docs/GAME_BOOK.md §9/§12/§13 | docs/DESIGN_GUIDE.md §11.1–§11.5 | docs/DESIGN_SYSTEM.md §6–§9 | docs/DESIGN_SYSTEM_APP.md §5/§5.1/§7–§9/§14 | docs/MANUAL_PLAN.md §5–§6 */
import { formatDeadline, waitForRecruitment } from '../i18n/devClock';
import { clockSetting, scheduleCalendar } from '../hooks/devClock';
import { problemText } from '../i18n/problems';
import { addressOf, characterName, postWords } from '../i18n/buildingPosts';
import { specialityLabels } from '../i18n/specialityLabels';
import { SpecialityLines } from '../components/SpecialityLines';
import { formatWatch } from '../i18n/displayUnits';
import { durationPair, useTimeBasis } from '../hooks/durations';
import { useLanguage as usePanelLanguage } from '../i18n/session';
import { bridgeLabels } from '../i18n/bridgeLabels';
import {
  ArrowLeftRight,
  BarChart3,
  Database,
  Gavel,
  LockKeyhole,
  Megaphone,
  PackageCheck,
  PackageOpen,
  ScanLine,
  Sparkles,
  Store,
  UserPlus,
  Users,
} from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ALL_RESOURCE_IDS, GAME_DAY_SECONDS, RESOURCES, characterTerm, type Gender, type ResourceTier } from '@atg/shared';
import { api, type ApiError } from '../api.js';
import { SignalState } from '../components/SignalState';
import {term, localeFor} from '../i18n/catalogue';
import {resourceName} from '../i18n/terms';
import { useText } from '../i18n/language';
import { useAppState } from '../state.tsx';
import '../styles/operations.css';
import { CrewPortrait } from '../components/CrewPortrait';
import { ResourceIcon } from '../components/InventoryVisuals';
import { FirstMineNotice } from '../components/FirstMineNotice';
import { Announcements } from '../exchange/Announcements';
import { announcementLabels } from '../i18n/announcementLabels';
import { ExchangeDeck } from '../exchange/ExchangeDeck';
import { usePortText } from '../exchange/portText';

import type { MarketPage } from '../exchange/desk';
import { HelpMark, useStationTopic } from '../codex/help';

type Section = 'census' | 'recruit' | 'announcements' | MarketPage;
const TIER_ORDER: ResourceTier[] = ['basic', 'crystal', 'refined', 'propulsion', 'salvage'];

type CensusState =
  | { kind: 'loading' }
  | { kind: 'error' }
  | {
      kind: 'ready';
      perDay: number;
      census: { takenAt: string; totals: Record<string, number> } | null;
    };

const RARITY_COLOR: Record<string, string> = {
  common: 'var(--text-secondary)',
  uncommon: 'var(--success-500, #238C33)',
  rare: 'var(--primary-300, #6e96e8)',
  epic: 'var(--violet-400, #a78bfa)',
  legendary: 'var(--accent-400, #D9CF4A)',
};

export function MarketScreen() {
  const {exchangeText: copy}=usePortText();
  const lang=usePanelLanguage();
const locale=localeFor(lang);
const legends = bridgeLabels[lang];
  const t = useText();
  const timeBasis = useTimeBasis();
  const services = [
    { id: 'census', title: t.market.censusTab, icon: BarChart3 },
    { id: 'recruit', title: t.market.recruitTab, icon: UserPlus },
    { id: 'trading', title: t.market.tradingTab, icon: ArrowLeftRight },
    { id: 'auctions', title: t.market.auctionsTab, icon: Gavel },
    { id: 'claims', title: copy.claims, icon: PackageCheck },
    { id: 'announcements', title: announcementLabels[lang].title, icon: Megaphone },
  ] as const;
  const { me, view, setView } = useAppState();
  const from = view.kind === 'market' ? view.returnShipId : undefined;
  const [tab, setTab] = useState<Section>(view.kind === 'market' && view.tab || 'census');
  // The exchange tabs report their own inner tab.
  useStationTopic(tab === 'census' || tab === 'recruit' || tab === 'announcements' ? tab : null);
  const [opening, setOpening] = useState(false);
  const surface = useRef<HTMLDivElement>(null);
  const [state, setState] = useState<CensusState>({ kind: 'loading' });
  const [prices, setPrices] = useState<Record<string, number> | null>(null);
  const [eligibility, setEligibility] = useState<
    Awaited<ReturnType<typeof api.podPrices>>['eligibility'] | null
  >(null);
  const [payWith, setPayWith] = useState<string>(view.kind === 'market' && view.pay || 'ore');
  const [fromPlanet, setFromPlanet] = useState(view.kind === 'market' && view.bodyId || '');
  const [notice, setNotice] = useState<'opened' | { error: unknown } | null>(null);
  const [lastOpened, setLastOpened] = useState<
    | {
        role: string;
        rarity: string;
        people: string;
        gender: Gender;
        face: number;
        statRolls: Record<string, number>;
        accountBoundUntil: string;
        paid: { tons: number; resource: string };
      }
    | null
  >(null);
  const [roster, setRoster] = useState<
    Awaited<ReturnType<typeof api.npcs>>['npcs']
  >([]);

  const refreshRecruit = useCallback(() => {
    api
      .npcs()
      .then((r) => setRoster(r.npcs))
      .catch(() => setRoster([]));
    return api
      .podPrices()
      .then((r) => {
        setPrices(r.prices);
        setEligibility(r.eligibility);
      })
      .catch(() => setPrices(null));
  }, []);

  useEffect(() => {
    surface.current?.scrollTo({ top: 0 });
    if (tab === 'recruit') refreshRecruit();
  }, [tab, refreshRecruit]);

  useEffect(() => {
    if (!import.meta.env.DEV || !clockSetting() || tab !== 'recruit' || !eligibility || eligibility.eligible) return;
    return scheduleCalendar(Date.parse(eligibility.eligibleAt), () => void refreshRecruit(), 150);
  }, [tab, eligibility, refreshRecruit]);

  const load = useCallback(() => {
    setState({ kind: 'loading' });
    api
      .latestCensus()
      .then((r) => setState({ kind: 'ready', perDay: r.perDay, census: r.census }))
      .catch(() => setState({ kind: 'error' }));
  }, []);

  useEffect(() => {
    if (tab !== 'census') return;
    load();
    const interval = setInterval(() => {
      // Rafraîchissement discret : on ne repasse pas par « loading ».
      api
        .latestCensus()
        .then((r) =>
          setState({ kind: 'ready', perDay: r.perDay, census: r.census }),
        )
        .catch(() => undefined);
    }, 5_000);
    return () => clearInterval(interval);
  }, [load, tab]);

  return (
    <div ref={surface} className="operations-page market-screen">
      <header className="market-hero ops-panel">
        <div className="market-hero__environment" aria-hidden="true">
          <img alt="" src="/generated/exchange.webp" decoding="async" />
        </div>
        <div className="market-hero__title">
          <span className="ops-icon-well ops-icon-well--accent">
            <Store size={24} aria-hidden />
          </span>
          <div>
            <span className="ex-kicker">{copy.network}</span>
            <h1>{t.market.title}</h1>
          </div>
        </div>
      </header>

      <nav aria-label={t.market.title} className="ops-tabs market-tabs" onKeyDown={(event) => {
        const tabs = Array.from(event.currentTarget.querySelectorAll('button'));
        const index = tabs.indexOf(event.target as HTMLButtonElement);
        const next = event.key === 'Home' ? 0 : event.key === 'End' ? tabs.length - 1
          : event.key === 'ArrowLeft' ? (index + tabs.length - 1) % tabs.length
            : event.key === 'ArrowRight' ? (index + 1) % tabs.length : null;
        if (index < 0 || next === null) return;
        event.preventDefault();
        event.stopPropagation();
        tabs[next]?.focus();
        setTab(services[next]!.id);
      }}>
        {services.map(({ id, title, icon: Glyph }) => (
          <button key={id} type="button" className="ops-tab" onClick={() => setTab(id)}
            aria-current={tab === id ? 'page' : undefined} data-active={tab === id || undefined}>
            <Glyph size={17} aria-hidden />{title}
          </button>
        ))}
      </nav>

      {tab === 'recruit' && notice && (
        <p role="status" aria-live="polite" className="ops-notice">
          <Sparkles size={15} aria-hidden />
          <span>{notice === 'opened' ? t.market.recruitOpened
            : `${t.market.recruitRefused} — ${problemText(notice.error, lang, true)}`}</span>
        </p>
      )}

      <div className="market-content">
        {tab === 'announcements' && <Announcements />}
        {tab !== 'census' && tab !== 'recruit' && tab !== 'announcements' && <ExchangeDeck page={tab} onPage={setTab}
          initialPort={view.kind === 'market' ? view.bodyId : undefined}
          initialSale={view.kind === 'market' && view.tab === 'auctions' ? 'sell' : undefined} />}
        {tab === 'recruit' && (
          <section aria-label={t.market.recruitTab} className="recruit-workspace">
            <div className="recruit-intro ops-panel">
              <div className="recruit-intro__copy">
                <span className="ops-section-icon">
                  <PackageOpen size={20} aria-hidden />
                </span>
                <div>
                  <div className="ls-help-title"><h2>{t.market.recruitTab}</h2><HelpMark topic="recruit" /></div>
                  <p>{t.market.recruitHint}</p>
                </div>
              </div>
              {from && <button type="button" className="ops-button"
                onClick={()=>setView({kind:'galaxy',fleet:true,shipId:from})}>{legends.returnToShip}</button>}
              <div className="pod-visual" aria-hidden="true">
                <span className="pod-visual__ring pod-visual__ring--outer" />
                <span className="pod-visual__ring pod-visual__ring--inner" />
                <span className="pod-visual__core"><UserPlus size={27} /></span>
              </div>
            </div>

            <div className="recruit-console ops-panel">
              {eligibility && !eligibility.eligible && (
                <div
                  id="recruit-age-lock"
                  role="note"
                  className="recruit-age-lock"
                  data-testid="recruit-age-lock"
                >
                  <LockKeyhole size={18} aria-hidden="true" />
                  <span>
                    <strong>{t.market.recruitAgeLockTitle}</strong>
                    <span>
                      {import.meta.env.DEV && clockSetting()?.speed === 0 ? waitForRecruitment[lang] : t.market.recruitAgeLockHint(
                        durationPair(eligibility.minAccountAgeDays * GAME_DAY_SECONDS * 1000, timeBasis, lang),
                        formatDeadline(lang, Date.parse(eligibility.eligibleAt), false),
                      )}
                    </span>
                  </span>
                </div>
              )}
              {prices === null ? (
                <p className="ops-state ops-state--compact">{t.market.censusEmpty}</p>
              ) : (
                <div className="recruit-controls" data-use-target="recruit">
                  <label className="ops-field">
                    <span>{t.market.recruitPayWith}</span>
                    <select
                      value={payWith}
                      onChange={(e) => setPayWith(e.target.value)}
                    >
                      {ALL_RESOURCE_IDS.map((r) => (
                        <option key={r} value={r}>
                          {resourceName(lang, r)} — {(prices[r] ?? 0).toLocaleString(locale)} T
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="ops-field">
                    <span>{t.market.recruitFrom}</span>
                    <select
                      value={fromPlanet || (me?.planets[0]?.id ?? '')}
                      onChange={(e) => setFromPlanet(e.target.value)}
                    >
                      {(me?.planets ?? []).map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name}
                        </option>
                      ))}
                    </select>
                  </label>
                  {eligibility?.eligible !== false && (
                    <FirstMineNotice
                      key={lastOpened?.accountBoundUntil}
                      id="pod-first-mine"
                      worldId={fromPlanet || me?.planets[0]?.id}
                      oreT={payWith === 'ore' ? (prices.ore ?? 0) : 0}
                    />
                  )}
                  <button
                    type="button"
                    data-use-key
                    className="ops-button ops-button--historic recruit-open"
                    disabled={opening || !me?.planets.length || eligibility?.eligible === false}
                    aria-describedby={
                      eligibility?.eligible === false
                        ? 'recruit-age-lock'
                        : 'pod-first-mine'
                    }
                    title={
                      eligibility?.eligible === false
                        ? t.market.recruitAgeLockTitle
                        : undefined
                    }
                    onClick={() => {
                      const planetId = fromPlanet || me?.planets[0]?.id;
                      if (!planetId || opening) return;
                      setOpening(true);
                      api
                        .openPod({ planetId, resource: payWith, expected: { maxT: prices[payWith]! } })
                        .then((r) => {
                          setNotice('opened');
                          setLastOpened({
                            role: r.npc.role,
                            rarity: r.npc.rarity,
                            people: r.npc.people,
                            gender: r.npc.gender,
                            face: r.npc.face,
                            statRolls: r.npc.statRolls,
                            accountBoundUntil: r.npc.accountBoundUntil,
                            paid: r.paid,
                          });
                          return refreshRecruit();
                        })
                        .catch((err: ApiError) => {
                          setNotice({ error: err });
                          return refreshRecruit();
                        })
                        // The key waits for the price of the next pod.
                        .finally(() => setOpening(false));
                    }}
                  >
                    <PackageOpen size={17} aria-hidden />
                    {t.market.recruitOpen} — {(prices[payWith] ?? 0).toLocaleString(locale)} T
                  </button>
                </div>
              )}
            </div>

            {lastOpened && (
              <article aria-label={characterTerm(lang,lastOpened.gender,lastOpened.role)} className="pod-reveal ops-panel">
                <div className="pod-reveal__portrait" aria-hidden="true">
                  <CrewPortrait {...lastOpened} size={104} />
                </div>
                <div className="pod-reveal__body">
                  <div className="pod-reveal__heading">
                    <strong>{characterTerm(lang,lastOpened.gender,lastOpened.role)}</strong>
                    <span
                      className="rarity-badge"
                      style={{ color: RARITY_COLOR[lastOpened.rarity] }}
                    >
                      {characterTerm(lang,lastOpened.gender,lastOpened.rarity)}
                    </span>
                    <span className="pod-reveal__people">{characterTerm(lang,lastOpened.gender,lastOpened.people)}</span>
                  </div>
                  <SpecialityLines person={lastOpened} />
                  <span className="pod-reveal__binding">
                    {lastOpened.paid.tons.toLocaleString(locale)} T {resourceName(lang,lastOpened.paid.resource)} · {t.market.recruitBoundUntil}{' '}
                    {formatWatch(lang, Date.parse(lastOpened.accountBoundUntil), false)}
                  </span>
                </div>
              </article>
            )}

            <section aria-label={t.market.recruitRoster} className="roster-panel ops-panel">
              <header className="ops-section-heading">
                <span className="ops-section-icon"><Users size={18} aria-hidden /></span>
                <strong>{t.market.recruitRoster}</strong>
                <HelpMark topic="specialities" />
              </header>
              {roster.length > 1 && <p className="speciality-rule">{specialityLabels[lang].best}</p>}
              {roster.length === 0 ? (
                <span className="ops-empty-copy">{t.market.recruitRosterEmpty}</span>
              ) : (
                <div className="roster-grid">
                  {roster.map((n) => (
                    <article key={n.id} className="roster-card">
                      <span aria-hidden="true"><CrewPortrait {...n} size={58} /></span>
                      <div className="roster-card__copy">
                        <strong>{characterName(n.id)} · {characterTerm(lang,n.gender,n.role)}</strong>
                        <span>
                          <span style={{ color: RARITY_COLOR[n.rarity] }}>{characterTerm(lang,n.gender,n.rarity)}</span> ·{' '}
                          {characterTerm(lang,n.gender,n.people)}
                        </span>
                        <SpecialityLines person={n} />
                        <span>
                          {n.post ? postWords[lang].serves + ' · ' + addressOf(lang, n.post)
                            : n.boundHostType ? `${t.market.recruitBoundHost} ${term(lang,n.boundHostType)}`
                            : t.market.recruitFree}
                          {n.accountBoundUntil
                            ? ` · ${t.market.recruitBoundUntil} ${formatWatch(lang, Date.parse(n.accountBoundUntil), false)}`
                            : ''}
                        </span>
                      </div>
                    </article>
                  ))}
                </div>
              )}
            </section>
          </section>
        )}

        {tab === 'census' && state.kind === 'loading' && (
          <SignalState>{t.status.loading}</SignalState>
        )}

        {tab === 'census' && state.kind === 'error' && (
          <SignalState
            kind="failed"
            actions={
              <button type="button" onClick={load}>
                {t.market.retry}
              </button>
            }
          >
            {t.market.censusError}
          </SignalState>
        )}

        {tab === 'census' && state.kind === 'ready' && !state.census && (
          <SignalState kind="empty">{t.market.censusEmpty}</SignalState>
        )}

        {tab === 'census' && state.kind === 'ready' && state.census && (
          <section aria-label={t.market.censusTab} className="census-workspace ops-panel">
            <header className="census-header">
              <div className="ops-section-heading">
                <span className="ops-section-icon"><Database size={18} aria-hidden /></span>
                <div>
                  <div className="ls-help-title"><h2>{t.market.censusTab}</h2><HelpMark topic="census" /></div>
                  <p>
                    {t.market.censusTakenAt}{' '}
                    <span>
                      {formatWatch(lang, Date.parse(state.census.takenAt), false)}
                    </span>{' '}
                    · {state.perDay}× {t.market.censusCadence}
                  </p>
                </div>
              </div>
              <p className="census-rule">
                <ScanLine size={14} aria-hidden />
                {t.market.censusGlobalOnly}
              </p>
            </header>

            <div className="census-table-wrap">
              <table className="census-table">
                <thead>
                  <tr>
                    <th scope="col">{t.market.resource}</th>
                    <th scope="col">{t.market.tier}</th>
                    <th scope="col">{t.market.totalT}</th>
                  </tr>
                </thead>
                <tbody>
                  {TIER_ORDER.flatMap((tier) =>
                    ALL_RESOURCE_IDS.filter((id) => RESOURCES[id].tier === tier).map(
                      (id) => (
                        <tr key={id} data-tier={tier}>
                          <th scope="row">
                            <span className="ex-census-icon" aria-hidden="true"><ResourceIcon resource={id} size={29} /></span>
                            {resourceName(lang, id)}
                          </th>
                          <td><span className="tier-chip">{term(lang,tier)}</span></td>
                          <td>
                            {(state.census!.totals[id] ?? 0).toLocaleString(locale, {
                              maximumFractionDigits: 1,
                            })}
                          </td>
                        </tr>
                      ),
                    ),
                  )}
                </tbody>
              </table>
            </div>
          </section>
        )}
      </div>
    </div>
  );
}
