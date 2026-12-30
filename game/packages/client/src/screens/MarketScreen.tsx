/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.211 | docs/DESIGN_SYSTEM_APP.md §14.222 */
/** @spec docs/BACKLOG.md#O1-113 | docs/DESIGN_SYSTEM_APP.md §14.200 */
/** @spec docs/BACKLOG.md#O1-112 | docs/DESIGN_SYSTEM_APP.md §14.199 */
/** @spec docs/BACKLOG.md#O3-14 | docs/EXCHANGE.md §13 | docs/DAT.md §14.179 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.179 | docs/MANUAL_PLAN.md §10.156 */
/** @spec docs/BACKLOG.md#O1-66 | docs/DESIGN_SYSTEM_APP.md §§14.91, 14.111 */
/** @spec docs/BACKLOG.md#O1-53 | docs/MANUAL_PLAN.md §3/§5/§10.75 | docs/DESIGN_SYSTEM_APP.md §14.93 | docs/DAT.md §14.78 */
/** @spec docs/BACKLOG.md#O1-50 | docs/DESIGN_SYSTEM_APP.md §§5, 14.45, 14.55, 14.81 | docs/MANUAL_PLAN.md §5 */
/** @spec docs/BACKLOG.md#O1-49 | docs/DESIGN_SYSTEM_APP.md §14.85 | docs/DAT.md §14.65 */
/** @spec docs/BACKLOG.md#O1-40 | docs/DESIGN_SYSTEM_APP.md §§14.47/14.54 | docs/BROADCAST.md §7.4 | docs/OVERHAUL.md §O1.40 | docs/MANUAL_PLAN.md §10.32 */
/** @spec docs/BACKLOG.md#O2 | docs/FLIGHT.md §1–7 | docs/GAME_BOOK.md §12/§19 | docs/DAT.md §12 */
/** @spec docs/BACKLOG.md#O3 | docs/BACKLOG.md §P4 | docs/EXCHANGE.md §1–§6 | docs/GAME_BOOK.md §9/§12/§13 | docs/DESIGN_GUIDE.md §11.1–§11.5 | docs/DESIGN_SYSTEM.md §6–§9 | docs/DESIGN_SYSTEM_APP.md §5/§5.1/§7–§9/§14 | docs/MANUAL_PLAN.md §5–§6 */
import { formatWatch } from '../i18n/displayUnits';
import { useLanguage as usePanelLanguage } from '../i18n/session';
import {
  ArrowLeftRight,
  BarChart3,
  Database,
  Gavel,
  Megaphone,
  PackageCheck,
  ScanLine,
  Store,
  UserPlus,
} from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ALL_RESOURCE_IDS, RESOURCES, type ResourceTier } from '@atg/shared';
import { api } from '../api.js';
import { SignalState } from '../components/SignalState';
import {term, localeFor} from '../i18n/catalogue';
import {resourceName} from '../i18n/terms';
import { useText } from '../i18n/language';
import { useAppState } from '../state.tsx';
import '../styles/operations.css';
import { ResourceIcon } from '../components/InventoryVisuals';
import { Announcements } from '../exchange/Announcements';
import { announcementLabels } from '../i18n/announcementLabels';
import { ExchangeDeck } from '../exchange/ExchangeDeck';
import { usePortText } from '../exchange/portText';

import type { MarketPage } from '../exchange/desk';
import { HelpMark, useStationTopic } from '../codex/help';
import { RecruitDesk } from '../recruit/RecruitDesk';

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

export function MarketScreen() {
  const {exchangeText: copy}=usePortText();
  const lang=usePanelLanguage();
const locale=localeFor(lang);
  const t = useText();
  const services = [
    { id: 'census', title: t.market.censusTab, icon: BarChart3 },
    { id: 'recruit', title: t.market.recruitTab, icon: UserPlus },
    { id: 'trading', title: t.market.tradingTab, icon: ArrowLeftRight },
    { id: 'auctions', title: t.market.auctionsTab, icon: Gavel },
    { id: 'claims', title: copy.claims, icon: PackageCheck },
    { id: 'announcements', title: announcementLabels[lang].title, icon: Megaphone },
  ] as const;
  const { view } = useAppState();
  const [tab, setTab] = useState<Section>(view.kind === 'market' && view.tab || 'census');
  // The exchange tabs report their own inner tab.
  useStationTopic(tab === 'census' || tab === 'recruit' || tab === 'announcements' ? tab : null);
  const surface = useRef<HTMLDivElement>(null);
  const [state, setState] = useState<CensusState>({ kind: 'loading' });

  useEffect(() => {
    surface.current?.scrollTo({ top: 0 });
  }, [tab]);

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

      <div className="market-content">
        {tab === 'announcements' && <Announcements />}
        {tab !== 'census' && tab !== 'recruit' && tab !== 'announcements' && <ExchangeDeck page={tab} onPage={setTab}
          initialPort={view.kind === 'market' ? view.bodyId : undefined}
          initialSale={view.kind === 'market' && view.tab === 'auctions' ? view.sale ?? 'sell' : undefined} />}
        {tab === 'recruit' && <RecruitDesk />}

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
