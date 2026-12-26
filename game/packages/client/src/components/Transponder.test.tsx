/** @verifies docs/BACKLOG.md#O2-50 | docs/DESIGN_SYSTEM_APP.md §14.133 | docs/MANUAL_PLAN.md §10.116 */
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import type { TransponderBeacon } from '@atg/shared';
import { LanguageScope } from '../i18n/session';
import { BeaconMarks } from './BeaconMarks';
import { TransponderSwitch } from './TransponderSwitch';

type Ship = Parameters<typeof TransponderSwitch>[0]['ship'];
const ship: Ship = {
  id: 'ship', accessories: ['beacon_transponder'], transponderOn: false, status: 'hovering', followShipId: null,
};
const helm = (over: Partial<Ship> = {}, lang: 'en' | 'fr' = 'en') => renderToStaticMarkup(
  <LanguageScope lang={lang}><TransponderSwitch ship={{ ...ship, ...over }} refresh={async () => {}} failed={() => {}} /></LanguageScope>,
);

describe('the switch of a beacon transponder', () => {
  it('is absent without the part', () => {
    expect(helm({ accessories: ['signal_mirror'] })).toBe('');
  });
  it('gives its state and who sees the ship, for each grade', () => {
    const off = helm();
    expect(off).toContain('role="switch"');
    expect(off).toContain('aria-checked="false"');
    expect(off).toContain('Off. No other captain sees this ship by it.');
    const on = helm({ transponderOn: true });
    expect(on).toContain('aria-checked="true"');
    expect(on).toContain('On. Your friends see this ship');
    expect(on).not.toContain('faction');
    expect(helm({ transponderOn: true, accessories: ['beacon_transponder_enhanced'] }))
      .toContain('Your friends and the members of your faction');
    expect(helm({ transponderOn: true }, 'fr')).toContain('Allumée. Vos amis voient ce vaisseau');
  });
  it('says that a stored hull stays silent', () => {
    expect(helm({ transponderOn: true, status: 'warehoused' })).toContain('Silent while stored');
    expect(helm({ transponderOn: true, status: 'docked', followShipId: 'carrier' })).toContain('Silent while stored');
  });
});

const beacon: TransponderBeacon = {
  id: 'b', name: 'Lantern', category: 'combat', size: 'm', ownerName: 'Ada', link: 'friend', x: 10, y: 20,
};
const marks = (beacons: TransponderBeacon[], lang: 'en' | 'fr' = 'en', selected: string | null = null) =>
  renderToStaticMarkup(
    <BeaconMarks beacons={beacons} lang={lang} selected={selected} select={() => {}} project={(x, y) => ({ x, y })} />,
  );

describe('ships of others on the chart', () => {
  it('shows nothing, legend included, without a ship', () => {
    expect(marks([])).toBe('');
  });
  it('names the ship, the captain, the link and the position for a screen reader', () => {
    const html = marks([beacon, { ...beacon, id: 'c', link: 'faction', name: 'Ember', to: { x: 40, y: 5 } }]);
    expect(html).toContain('aria-label="Friend: Lantern, captain Ada, at 10 · 20 pc"');
    expect(html).toContain('aria-label="Faction: Ember, captain Ada, at 10 · 20 pc, heading to 40 · 5 pc"');
    expect(html).toContain('<line');
    expect(html).toContain('Friend’s ship');
    expect(html).toContain('Faction ship');
  });
  it('opens a card with the known names only, in both languages', () => {
    const open = marks([{ ...beacon, to: { x: 40, y: 5, body: { id: 'w', name: 'Aster' } } }], 'fr', 'b');
    expect(open).toContain('Capitaine');
    expect(open).toContain('Combat M');
    expect(open).toContain('Aster');
    expect(open).toContain('40 · 5 pc');
  });
});
