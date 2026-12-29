/** @spec docs/BACKLOG.md#O1-113 | docs/DESIGN_SYSTEM_APP.md §14.200 */
/** @verifies docs/BACKLOG.md#O1-113 | docs/DESIGN_SYSTEM_APP.md §14.200 | docs/DESIGN_GUIDE.md §11.4 */
import { describe, expect, it } from 'vitest';
import { podBoard, podGood, podPayable, podStoreFigures } from './podBoard.js';
import { ALL_RESOURCE_IDS, type ResourceId } from './resources.js';

const prices = Object.fromEntries(ALL_RESOURCE_IDS.map((id) => [id, 40])) as Record<ResourceId, number>;
Object.assign(prices, { ore: 78, sulfur: 5, water: 10, silicon: 20, hydrogen: 30 });

describe('the order of the board', () => {
  it('puts the payable goods first, the lightest share of their store first', () => {
    // Shares of the store: sulfur 5/16, water 10/20, ore 78/100.
    const board = podBoard(prices, { ore: 100, sulfur: 16, water: 20 });
    expect(board.board).toEqual(['sulfur', 'water', 'ore']);
  });

  it('follows with the goods held but too few, the closest to payable first', () => {
    // silicon 15/20 is closer than hydrogen 3/30.
    const board = podBoard(prices, { hydrogen: 3, silicon: 15, sulfur: 16 });
    expect(board.board).toEqual(['sulfur', 'silicon', 'hydrogen']);
  });

  it('folds every good the world does not hold, and loses none', () => {
    const board = podBoard(prices, { sulfur: 16, water: 0, ore: 0.04 });
    expect(board.board).toEqual(['sulfur']);
    expect(board.absent).toContain('water');
    // Less than the smallest amount a store reads is nothing.
    expect(board.absent).toContain('ore');
    expect([...board.board, ...board.absent].sort()).toEqual([...ALL_RESOURCE_IDS].sort());
  });

  it('keeps the order of the catalogue between two equal shares', () => {
    const held = { water: 20, sulfur: 10 };
    expect(podBoard(prices, held).board).toEqual(
      ALL_RESOURCE_IDS.filter((id) => id === 'water' || id === 'sulfur'),
    );
  });
});

describe('what is missing', () => {
  it('is payable at the exact price, as the server reads it', () => {
    expect(podPayable(5, 5)).toBe(true);
    expect(podPayable(5, 5 - 1e-12)).toBe(true);
    expect(podPayable(5, 4.99)).toBe(false);
  });

  it('never shows more in store than there is, nor less missing', () => {
    expect(podStoreFigures(23.45, 5.37)).toEqual({ heldT: 5.3, missingT: 18.2 });
    expect(podStoreFigures(5, 15.89)).toEqual({ heldT: 15.8, missingT: 0 });
    expect(podStoreFigures(5, 0)).toEqual({ heldT: 0, missingT: 5 });
  });

  it('never reads a payable store as smaller than the price', () => {
    expect(podStoreFigures(5.04, 5.04)).toEqual({ heldT: 5.04, missingT: 0 });
    expect(podStoreFigures(5.04, 5.0401)).toEqual({ heldT: 5.04, missingT: 0 });
  });

  it('never says that nothing is missing when the world cannot pay', () => {
    expect(podStoreFigures(5, 4.999).missingT).toBeGreaterThan(0);
    expect(podStoreFigures(5, 4.999).heldT).toBeLessThan(5);
  });
});

describe('the good chosen', () => {
  const held = { ore: 100, sulfur: 16, silicon: 15 };
  const board = podBoard(prices, held);

  it('is the first payable one when the screen opens', () => {
    expect(podGood(board, prices, held)).toBe('sulfur');
  });

  it('stays the one of the player when this world can pay it', () => {
    expect(podGood(board, prices, held, 'ore')).toBe('ore');
  });

  it('leaves a good this world cannot pay for the first payable one', () => {
    expect(podGood(board, prices, held, 'silicon')).toBe('sulfur');
  });

  it('is the closest to payable when the world can pay nothing', () => {
    const poor = { hydrogen: 3, silicon: 15 };
    expect(podGood(podBoard(prices, poor), prices, poor)).toBe('silicon');
  });

  it('is the cheapest good when the world holds none', () => {
    expect(podGood(podBoard(prices, {}), prices, {})).toBe('sulfur');
  });
});
