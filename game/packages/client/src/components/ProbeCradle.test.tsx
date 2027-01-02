/** @verifies docs/BACKLOG.md#O2-50 | docs/DESIGN_SYSTEM_APP.md §14.136 | docs/MANUAL_PLAN.md §10.119 */
import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it } from 'vitest';
import type { ShipView } from '../api';
import { LanguageScope } from '../i18n/session';
import { ProbeCradle, launchSubject } from './ProbeCradle';

const ship = {
  id: 'ship', accessories: ['probe_cradle_enhanced'], x: 1, y: 2, status: 'idle',
  cradledProbes: [{ id: 'probe', name: 'Scout', hp: 43, fuelUnits: 12.5, level: 2 }],
} as ShipView;
const show = (over: Partial<ShipView>, lang: 'en' | 'fr' = 'en') => renderToStaticMarkup(
  <LanguageScope lang={lang}><ProbeCradle ship={{ ...ship, ...over }} fleet={[]}
    refresh={async () => {}} failed={() => {}} send={() => {}} /></LanguageScope>,
);

it('only offers a launch at an independent stop with the part', () => {
  expect(show({ accessories: [] })).toBe('');
  expect(show({})).toContain('Send probe');
  expect(show({ status: 'transit' })).not.toContain('Send probe');
  expect(show({ followShipId: 'host' })).not.toContain('Send probe');
  expect(show({}, 'fr')).toContain('12,5');
});

it('uses the probe, not the carrier, to review a flight and drops a stale choice', () => {
  expect(launchSubject(ship, 'probe')).toMatchObject({
    x: 1, y: 2, id: 'probe', hullCategory: 'probe', probeLevel: 2, cargo: {}, accessories: [],
  });
  expect(launchSubject(ship, 'gone')).toBeUndefined();
});
