/** @verifies docs/BACKLOG.md#O1-57 | docs/GAME_BOOK.md §§14, 17 | docs/DESIGN_SYSTEM.md §§7, 9 | docs/DESIGN_SYSTEM_APP.md §14.92 | docs/MANUAL_PLAN.md §§5, 10.74 */
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import type { ShipView } from '../api';
import { codexEn } from '../codex/strings';
import { codexFr } from '../codex/stringsFr';
import { colonyCraft } from '../scenes/colonyCraft';
import { whereLabels } from '../i18n/whereLabels';
import { CraftRoster } from './CraftRoster';
import { StationCard } from './StationCard';

const ship = (id: string, name: string, over: Partial<ShipView> = {}) =>
  ({
    id,
    name,
    status: 'docked',
    hullCategory: 'cargo',
    hullSize: 's',
    dockedBodyId: 'w',
    hoverBodyId: null,
    followShipId: null,
    ...over,
  }) as ShipView;
const port = { id: 'p', key: 'spaceport', level: 1, status: 'active', tileIndex: 0 };
const fleet = [ship('a', 'Twin'), ship('b', 'Twin'), ship('c', 'Third')];
const none = () => {};
const card = (over: object, ships: ShipView[], lang: 'en' | 'fr') =>
  renderToStaticMarkup(
    <StationCard
      craft={colonyCraft({ id: 'w', buildings: [{ ...port, ...over }], docks: null } as never, ships)}
      buildingId="p"
      code="05"
      lang={lang}
      command={none}
      close={none}
    />,
  );

describe('the list of craft', () => {
  it('gives every craft one named button and tells twins apart', () => {
    const html = renderToStaticMarkup(
      <CraftRoster
        groups={[{ place: 'dock', craft: fleet }]}
        lang="fr"
        codes={new Map([['a', 'A1'], ['b', 'B2'], ['c', 'C3']])}
        onSelect={none}
      />,
    );
    expect(html.match(/<button/g)).toHaveLength(3);
    expect(html).toContain('aria-label="Commander Twin · A1 · À quai"');
    expect(html).toContain('aria-label="Commander Twin · B2 · À quai"');
    expect(html).toContain('aria-label="Commander Third · À quai"');
  });
  it('says how many hulls are left without a berth, and still lists them', () => {
    const en = card({}, fleet, 'en');
    expect(en).toContain('2 / 2');
    expect(en).toContain(whereLabels.en.over(1));
    expect(en.match(/Command /g)).toHaveLength(3);
    expect(card({}, fleet, 'fr')).toContain(whereLabels.fr.over(1));
  });
  it('explains an empty port and a port out of service', () => {
    expect(card({}, [], 'en')).toContain(whereLabels.en.noneOfYours);
    const closed = card({ status: 'constructing', upgradeTo: 2 }, fleet.slice(0, 1), 'fr');
    expect(closed).toContain(whereLabels.fr.closed);
    expect(closed).toContain('Commander Twin');
  });
});

describe('the words', () => {
  it('exist in both languages, singular and plural', () => {
    expect(Object.keys(whereLabels.fr)).toEqual(Object.keys(whereLabels.en));
    expect(whereLabels.fr.portSign('05', 1, 2, 0)).toBe('Spatioport 05 : 1 quai occupé sur 2');
    expect(whereLabels.fr.portSign('05', 2, 2, 1)).toBe('Spatioport 05 : 2 quais occupés sur 2, 1 sans quai');
    expect(whereLabels.fr.mark('Alkex', 1)).not.toContain('posés');
  });
  it('are explained in the Codex', () => {
    for (const book of [codexEn, codexFr]) {
      expect(book.buildings.berths.length).toBeGreaterThan(200);
      expect(book.flight.whereabouts.length).toBeGreaterThan(200);
    }
  });
});
