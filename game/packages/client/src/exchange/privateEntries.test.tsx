/** @verifies docs/BACKLOG.md#O3-3 | docs/EXCHANGE.md §2/3/7/8 | docs/DESIGN_GUIDE.md §3.5/6 | docs/MANUAL_PLAN.md §5 */
import type { ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it } from 'vitest';
import { AUTO_TRADE_MAX_COST_PER_T } from '@atg/shared';
import { ExchangeCodexSection } from '../codex/exchange';
import { ProductionRow, TicketFooter } from '../components/Machining';
import { LanguageScope } from '../i18n/session';
import { AutoOrders } from './AutoOrders';
import { exchangeText } from './en';
import { marketFr as french } from './fr';
import { parkingState } from '../diplomacy/Facilities';
import { diplomacyLabels } from '../i18n/diplomacyLabels';

it('distinguishes manual dock access from unattended purchases in orbit', () => {
  expect(exchangeText.restricted).toMatch(/manual trading/i);
  expect(exchangeText.orbitHelp).toMatch(/automatic orders.*eligible/i);
});

it('explains the same fee-inclusive limit in the editor and its Codex', () => {
  const ship = { id: 'one', name: 'Sloop', autoTrade: [], tankFuel: 'cold' };
  const editor = renderToStaticMarkup(<AutoOrders ship={ship} review={() => undefined} />);
  const guide = renderToStaticMarkup(<ExchangeCodexSection.Body />);
  for (const html of [editor, guide]) {
    expect(html).toContain(`${AUTO_TRADE_MAX_COST_PER_T} times the latest census conversion`);
    expect(html).toMatch(/both pool fees/i);
    expect(html).toMatch(/parity/i);
    expect(html).toMatch(/keeps drawing from its tank/i);
  }
  expect(guide).toMatch(/private warehouse first/i);
  expect(guide).toMatch(/move a unit or make a warehouse private/i);
  expect(guide).toMatch(/guest/i);
  expect(guide).toMatch(/unsold gear.*Claims/i);
  expect(guide).toMatch(/withdraw.*display/i);
});

it('shows actionable storage guidance instead of treating the next retry as delivery', () => {
  const ticket = { id: '1', hostId: 'desk', order: null, completesAt: '2026-01-01T00:00:00Z', waitingForStorage: true };
  const row = renderToStaticMarkup(<ProductionRow label="Repair kit" ticket={ticket} />);
  const footer = renderToStaticMarkup(<TicketFooter ticket={ticket} />);
  expect(row).toContain('Repair kit');
  for (const html of [row, footer]) {
    expect(html).toMatch(/move an item or make a warehouse private/i);
    expect(html).not.toContain('ETA');
  }
});

it('gives the same rules, reasons and remedies on a French bridge', () => {
  const ship = { id: 'one', name: 'Sloop', autoTrade: [], tankFuel: 'cold' };
  const ticket = { id: '1', hostId: 'desk', order: null, completesAt: '2026-01-01T00:00:00Z', waitingForStorage: true };
  const show = (node: ReactNode) => renderToStaticMarkup(<LanguageScope lang="fr">{node}</LanguageScope>);
  const editor = show(<AutoOrders ship={ship} review={() => undefined} />);
  const guide = show(<ExchangeCodexSection.Body />);
  for (const html of [editor, guide]) {
    expect(html).toContain(`${AUTO_TRADE_MAX_COST_PER_T} fois le cours du dernier recensement`);
    expect(html).toMatch(/commissions du fonds/i);
    expect(html).toMatch(/vaut un/i);
    expect(html).toMatch(/puiser dans son réservoir/i);
  }
  expect(guide).toMatch(/entrepôt privé, puis votre réserve au sol/i);
  expect(guide).toMatch(/Retraits/);
  for (const html of [show(<ProductionRow label="Kit" ticket={ticket} />), show(<TicketFooter ticket={ticket} />)]) {
    expect(html).toMatch(/Déplacez un objet ou rendez un entrepôt privé/);
    expect(html).not.toMatch(/Waiting|Move an item/);
  }
});

it('names every return reason that puts gear in Claims, in both languages', () => {
  for (const words of [exchangeText, french]) {
    for (const reason of ['unsold', 'void']) expect(words.claimTypes[reason]).toMatch(/ /);
  }
  expect(french.claimTypes.unsold).not.toBe(exchangeText.claimTypes.unsold);
});

it('never says that a public room receives guests', () => {
  const { en, fr } = diplomacyLabels;
  const room = { accepts: true, public: true };
  expect(parkingState(room, true, en)).toBe('Make this room private to receive guests');
  expect(parkingState(room, true, fr)).toBe('Rendez cette salle privée pour recevoir des invités');
  expect(parkingState({ ...room, public: false }, true, en)).toBe(en.acceptsAlliedVehicles);
  expect(parkingState({ ...room, public: false }, false, en)).toBe(en.readyWhenGuestParkingOpens);
  expect(parkingState({ ...room, accepts: false }, true, en)).toBe(en.ownerStorageOnly);
});
