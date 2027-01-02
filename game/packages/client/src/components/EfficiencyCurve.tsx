/** @spec docs/BACKLOG.md#O1-133 | docs/DAT.md §§14.246, 14.248 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.190 | docs/MANUAL_PLAN.md §10.168 */
/** @spec docs/BACKLOG.md#O2-60 | docs/GAME_BOOK.md §10 | docs/DAT.md §14.217 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.228 | docs/MANUAL_PLAN.md §10.206 */
/** @spec docs/BACKLOG.md#O1-110 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.196 | docs/MANUAL_PLAN.md §10.174 */
/** @spec docs/BACKLOG.md#O5-38 | docs/DAT.md §14.173 | docs/DESIGN_SYSTEM_APP.md §14.174 | docs/MANUAL_PLAN.md §10.152 */
/** @spec docs/BACKLOG.md#O1-74 | docs/DAT.md §14.110 | docs/DESIGN_SYSTEM_APP.md §14.128 */
/** @spec docs/BACKLOG.md#O1-71 | docs/GAME_BOOK.md §10 | docs/DESIGN_SYSTEM_APP.md §14.98 | docs/MANUAL_PLAN.md §10.80 */
/** @spec docs/BACKLOG.md#O1-40 | docs/DESIGN_SYSTEM_APP.md §§14.47/14.54 | docs/BROADCAST.md §7.4 | docs/OVERHAUL.md §O1.40 | docs/MANUAL_PLAN.md §10.32 */
/** @spec docs/BACKLOG.md#O1-30 | docs/FIRST_HOUR.md §1–2 | docs/GAME_BOOK.md §0/4/19 | docs/DESIGN_GUIDE.md §17/19 | docs/DESIGN_SYSTEM_APP.md §14.30 | docs/MANUAL_PLAN.md §10.8 | docs/DAT.md §14.12 */
/** @spec docs/BACKLOG.md#O1 | docs/GAME_BOOK.md §10 | docs/DESIGN_GUIDE.md §3.4 | docs/DESIGN_SYSTEM_APP.md §14.16 | docs/MANUAL_PLAN.md §4 */
import { useLanguage as usePanelLanguage } from '../i18n/session';
import { localeFor } from '../i18n/catalogue';
import { colonyLabels } from '../i18n/colonyLabels';
import { useRecord } from '../school/schoolBridge.tsx';
import { shiftScope, type Census } from './shiftScope';
/** @spec All declarations and algorithms in this file implement: docs/BACKLOG.md §P2 “Efficiency engine” and “Fungible storage”; docs/GAME_BOOK.md §10; docs/DESIGN_GUIDE.md §3.3b/§3.4. */
/**
 * The gauge of a crew (GB §10, DESIGN_SYSTEM_APP §§5, 14.196). The best crew is
 * 100 %, as on the slider. The figures stay in words beside the drawing.
 */
import { useId } from 'react';
import { industryEfficiency, EFFICIENCY_MU, percentSign } from '@atg/shared';
import { formatPeople } from '../i18n/displayUnits';
import { workLabels } from '../i18n/workLabels';
import { panelWords } from '../i18n/panelBlocks';
import '../styles/planet-panels.css';
import { outputText } from '../i18n/output';
import { routeValue } from '../i18n/issuedNames';

const W = 300;
const H = 132;
const PAD_X = 18;
const PAD_TOP = 13;
const PAD_BOTTOM = 25;
const U_MAX = 1.4;

const xFor = (u: number) => PAD_X + (u / U_MAX) * (W - 2 * PAD_X);
const yFor = (e: number) => H - PAD_BOTTOM - e * (H - PAD_TOP - PAD_BOTTOM);

export function EfficiencyCurve({ u, label, record, sleeping }: { sleeping?: boolean; u?: number; record?: Census; label: string }) {
  const lang = usePanelLanguage();
  const legends = colonyLabels[lang];
  const words = panelWords[lang];
  const stats = record && shiftScope(record, lang);
  u = u ?? 0;
  const id = useId().replace(/:/g, '');
  // Draw the jump at the origin. A tiny positive shift already runs
  // on the bell, even when both positions share a pixel.
  const samples = [0, Number.EPSILON, ...Array.from({ length: 120 }, (_, i) => (i + 1) / 120 * U_MAX)]
    .map(share => ({ x: xFor(share), y: yFor(industryEfficiency(share)) }));

  const curvePath = samples
    .map((point, index) => `${index === 0 ? 'M' : 'L'} ${point.x.toFixed(1)} ${point.y.toFixed(1)}`)
    .join(' ');
  const baseline = H - PAD_BOTTOM;
  const areaPath = `${curvePath} L ${xFor(U_MAX).toFixed(1)} ${baseline} L ${xFor(0).toFixed(1)} ${baseline} Z`;
  const report = useRecord();
  const liveU = Math.min(U_MAX, Math.max(0, u));
  const liveE = industryEfficiency(u);
  const tone = liveE > 0 && liveU > 1 ? 'danger'
    : Math.abs(liveU - EFFICIENCY_MU) <= 0.1 && liveE >= 0.85 ? 'success' : 'warning';
  const share = (part: number) => routeValue(part * 100, lang, 0) + percentSign(lang);

  return (
    <figure
      className="ls-efficiency"
      tabIndex={0}
      onFocus={() => report({ type: 'curve' })}
      onPointerEnter={() => report({ type: 'curve' })}
    >
      <figcaption className="ls-efficiency__header">
        <span className="ls-efficiency__title">
          {stats ? legends.shiftEfficiency : words.gauge}
        </span>
        {stats && <span className="ls-efficiency__state" data-tone={stats.markers.length ? 'neutral' : 'warning'}>
          {stats.markers.length ? stats.markers.length + ' ' + legends.shiftOnline : legends.shiftOffline}
        </span>}
      </figcaption>
      <svg
        className="ls-efficiency__plot"
        width={W}
        height={H}
        viewBox={`0 0 ${W} ${H}`}
        role="img"
        aria-label={
          stats
            ? stats.description
            : label + ': ' + (sleeping ? workLabels[lang].working + ' · ' : '') + words.gaugeSaid(share(u / EFFICIENCY_MU), outputText(lang, liveE))
        }
      >
        <defs>
          <linearGradient id={`${id}-curve`} x1="0" y1="0" x2="1" y2="0">
            <stop offset="0" stopColor="var(--primary-300)" />
            <stop offset="0.48" stopColor="var(--accent-200)" />
            <stop offset="0.72" stopColor="var(--accent-400)" />
            <stop offset="1" stopColor="var(--danger-500)" />
          </linearGradient>
          <linearGradient id={`${id}-area`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="var(--accent-400)" stopOpacity="0.19" />
            <stop offset="1" stopColor="var(--primary-400)" stopOpacity="0.015" />
          </linearGradient>
          <filter id={`${id}-glow`} x="-70%" y="-70%" width="240%" height="240%">
            <feGaussianBlur stdDeviation="3.2" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>

        {[0.25, 0.5, 0.75, 1].map((e) => (
          <line
            key={`y-${e}`}
            x1={PAD_X}
            y1={yFor(e)}
            x2={W - PAD_X}
            y2={yFor(e)}
            stroke="rgba(110,150,232,.10)"
            strokeWidth="1"
          />
        ))}
        {[0, 0.35, 0.7, 1, 1.4].map((uu) => (
          <line
            key={`x-${uu}`}
            x1={xFor(uu)}
            y1={PAD_TOP}
            x2={xFor(uu)}
            y2={baseline}
            stroke="rgba(110,150,232,.08)"
            strokeWidth="1"
          />
        ))}

        <rect
          x={xFor(EFFICIENCY_MU - 0.08)}
          y={PAD_TOP}
          width={xFor(EFFICIENCY_MU + 0.08) - xFor(EFFICIENCY_MU - 0.08)}
          height={baseline - PAD_TOP}
          fill="rgba(47,181,68,.075)"
        />
        <line
          x1={xFor(EFFICIENCY_MU)}
          y1={PAD_TOP}
          x2={xFor(EFFICIENCY_MU)}
          y2={baseline}
          stroke="rgba(47,181,68,.28)"
          strokeDasharray="2 4"
        />
        <rect
          x={xFor(1)}
          y={PAD_TOP}
          width={W - PAD_X - xFor(1)}
          height={baseline - PAD_TOP}
          fill="rgba(242,65,65,.065)"
        />

        <path d={areaPath} fill={`url(#${id}-area)`} />
        <path
          d={curvePath}
          fill="none"
          stroke={`url(#${id}-curve)`}
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />

        {stats ? (
          stats.markers.map((m) => {
            const x = xFor(Math.min(m.u, U_MAX)),
              y = yFor(m.e);
            const lamp = m.u > 1 ? '#ef7a67' : m.e >= 0.85 ? '#91fadd' : '#eec577';
            return (
              <g key={m.id}>
                <title>
                  {m.name} ·{' '}
                  {legends.workerShift(
                    formatPeople(lang, m.workers),
                    Math.round(m.u / EFFICIENCY_MU * 100),
                    Math.round(m.e * 100),
                  )}
                </title>
                <line
                  x1={x}
                  y1={y}
                  x2={x}
                  y2={baseline}
                  stroke={lamp}
                  opacity=".35"
                  strokeDasharray="2 3"
                />
                <circle cx={x} cy={y} r={8} fill={lamp} opacity=".25" filter={`url(#${id}-glow)`} />
                <circle cx={x} cy={y} r={4.1} fill={lamp} stroke="#060810" strokeWidth={1.3} />
              </g>
            );
          })
        ) : (
          <>
            <line
              x1={xFor(liveU)}
              y1={PAD_TOP}
              x2={xFor(liveU)}
              y2={baseline}
              stroke="var(--primary-300)"
              strokeWidth="1"
              strokeDasharray="3 3"
              opacity=".78"
            />
            <circle
              cx={xFor(liveU)}
              cy={yFor(liveE)}
              r="8"
              fill={
                tone === 'success'
                  ? 'rgba(47,181,68,.20)'
                  : tone === 'danger'
                    ? 'rgba(242,65,65,.22)'
                    : 'rgba(217,207,74,.20)'
              }
              filter={`url(#${id}-glow)`}
            />
            <circle
              cx={xFor(liveU)}
              cy={yFor(liveE)}
              r="4.5"
              fill={
                tone === 'success'
                  ? 'var(--success-500)'
                  : tone === 'danger'
                    ? 'var(--danger-500)'
                    : 'var(--accent-400)'
              }
              stroke="#060810"
              strokeWidth="1.5"
            />
          </>
        )}

        {[
          { u: 0, label: '0' },
          { u: EFFICIENCY_MU, label: '100' },
          { u: U_MAX, label: share(U_MAX / EFFICIENCY_MU) },
        ].map((tick) => (
          <text
            key={tick.label}
            x={xFor(tick.u)}
            y={H - 8}
            fill="#a9c4c6"
            fontFamily="var(--font-mono)"
            fontSize="12"
            textAnchor={tick.u === 0 ? 'start' : tick.u === U_MAX ? 'end' : 'middle'}
          >
            {tick.label}
          </text>
        ))}
      </svg>
      <div className="ls-efficiency__readout" aria-hidden="true">
        <span className="ls-efficiency__metric">
          <span>{stats ? legends.assigned : sleeping ? workLabels[lang].working : words.crewShare}</span>
          <strong>{stats ? stats.jobs : words.ofBest(share(u / EFFICIENCY_MU))}</strong>
        </span>
        <span className="ls-efficiency__metric">
          <span>{stats ? legends.weightedMean : words.output}</span>
          <strong>
            {stats
              ? stats.average === null
                ? '—'
                : stats.label
              : outputText(lang, liveE)}
          </strong>
        </span>
      </div>
    </figure>
  );
}
