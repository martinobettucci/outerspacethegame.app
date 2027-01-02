/** @verifies docs/BACKLOG.md#O6-71 | docs/DAT.md §14.100 | docs/DESIGN_SYSTEM_APP.md §5 */
/** @verifies docs/BACKLOG.md#O1-51 | docs/DAT.md §14.76 | docs/DESIGN_SYSTEM_APP.md §14.85 | docs/MANUAL_PLAN.md §5 */
/** @verifies docs/BACKLOG.md#O1-41 | docs/OVERHAUL.md §O1.41 | docs/DAT.md §14.33 | docs/DESIGN_SYSTEM_APP.md §14.55 | docs/MANUAL_PLAN.md §10.33 */
import { describe, it, expect } from 'vitest';
import type pg from 'pg';
import { buildServer } from '../../src/api/server.js';
import { loadConfig } from '../../src/config.js';
import { CommandError } from '../../src/services/planets.js';
import { guards, manifest, notices, validation, type Notice } from '../../src/messages/catalogue.js';
import { decimal, refusalText } from '@atg/shared';

const all = Object.entries({ ...notices, ...guards, ...manifest, ...validation });
describe('Public command notices', () => {
  it('exposes an independently selected language for each complete reason', () => {
    // A compiler or a later spread must never replace a named refusal.
    expect(all).toHaveLength(
      [notices, guards, manifest, validation].reduce((n, c) => n + Object.keys(c).length, 0),
    );
    expect(Object.keys(notices).length).toBeGreaterThanOrEqual(811);
  });
  it.each(all)('keeps the public quantities of %s', (key, entry) => {
    const sample =
      typeof entry === 'function' ? (entry as (...args: any[]) => Notice)(...(key === 'fittingReason' ? [guards.noTarget] : [13, 208, 47, 19])) : entry;
    expect(Object.keys(sample).sort()).toEqual(['args', 'en', 'fr', 'key']);
    for (const text of [sample.en, sample.fr]) {
      expect(text).toBeTruthy();
      expect(text).not.toMatch(/undefined|NaN|\[object Object\]|\$\{/u);
    }
    expect(sample.fr).not.toBe(sample.en);
    expect(sample.fr.match(/[0-9]+/g) ?? []).toEqual(sample.en.match(/[0-9]+/g) ?? []);
  });
  it('keeps a custom ship name and translates only sanctioned tokens', () => {
    const personal = 'hot <Meridian> / 5.2';
    expect(notices.combatCrewMissing(personal).fr).toContain(personal);
    expect(notices.missingStock('water', '1900.20', 5000).fr).toContain('Eau (1 900,20/5 000');
    expect(notices.tollCargo(0.001, 'fuel_cells').fr).toMatch(/0,001.*piles à combustible/i);
    expect(decimal(-2312345.42)).toBe('-2 312 345,42');
    expect(decimal('123456789012345678.000100')).toBe('123 456 789 012 345 678,000100');
  });
  it('writes the date of a relisting like the rest of the bridge, in both languages', () => {
    const plain = (text: string) => text.replace(/\u00a0/g, ' ');
    const refusal = notices.reopensAt('2026-03-16T13:07:45.018Z');
    expect(plain(refusal.en)).toBe('Relisting opens at Mar 16, 2026, 13:07:45 UTC.');
    expect(plain(refusal.fr)).toBe('Remise en vente possible à partir du 16 mars 2026, 13:07:45 UTC.');
    // The client renders the sentence again from the key and the raw instant.
    expect(plain(refusalText(refusal, 'en'))).toBe(plain(refusal.en));
  });
  it('keeps the default error for the simulation and public code for the caller', () => {
    const failure = new CommandError('not_available', notices.planetNotYours);
    expect(failure.message).toBe('You do not own this planet.');
    expect(failure.code).toBe('not_available');
    expect(failure.refusal.fr).toBe('Cette planète ne vous appartient pas.');
  });

  it('negotiates on the actual Fastify handler without cross-viewer state or raw exceptions', async () => {
    const app = await buildServer({ pool: {} as pg.Pool, config: loadConfig({}) });
    app.post('/notice-check', async (req, reply) => {
      reply.header('Vary', 'Origin');
      const which = (req.body as { test: string }).test;
      if (which === 'unknown') throw Error('private data not for display');
      if (which === 'generic') throw new CommandError('forbidden', guards.emptyTerritory);
      throw new CommandError('not_available', notices.missingStock('water', '2.50', 6));
    });
    try {
      const request = (language: string, test = 'quantity') =>
        app.inject({
          method: 'POST',
          url: '/notice-check',
          headers: {
            'accept-language': 'fr-FR,fr;q=0.8',
            ...(language ? { 'X-ATG-Language': language } : {}),
          },
          payload: { test },
        });
      const trials = Array.from(
        { length: 64 },
        (_, i) => ['fr', 'en', '', 'xx', 'fr, en', 'fr-FR', 'FR', 'fr'][i % 8]!,
      );
      const replies = await Promise.all(trials.map((l) => request(l)));
      for (const [i, res] of replies.entries()) {
        const french = trials[i] === 'fr';
        expect(res.statusCode).toBe(409);
        expect(res.headers['content-language']).toBe(french ? 'fr' : 'en');
        expect(res.headers.vary).toContain('Origin');
        expect(res.headers.vary).toContain('X-ATG-Language');
        expect(res.json()).toEqual({
          error: 'not_available',
          message: french
            ? 'Stock insuffisant pour cette ressource · Eau (2,50/6 T).'
            : 'Not enough water in stock (2.50/6 T).',
          detail: {
            key: 'notices.missingStock', args: ['water', '2.50', 6],
            en: 'Not enough water in stock (2.50/6 T).',
          },
        });
        // Whatever language the request asked for, the page can write both.
        expect(refusalText(res.json().detail, 'fr')).toBe('Stock insuffisant pour cette ressource · Eau (2,50/6\u00a0T).');
        expect(refusalText(res.json().detail, 'en')).toBe('Not enough water in stock (2.50/6 T).');
      }
      const limited = await request('fr', 'generic');
      expect(limited.statusCode).toBe(403);
      expect(limited.json()).toEqual({
        error: 'forbidden',
        message: 'Aucun monde occupé ici.',
        detail: { key: 'guards.emptyTerritory', en: 'There is no occupied world here.' },
      });
      const unexpected = await request('fr', 'unknown');
      expect(unexpected.statusCode).toBe(500);
      expect(unexpected.json()).toEqual({ error: 'internal_error' });
      expect(unexpected.body).not.toContain('private data');
    } finally {
      await app.close();
    }
  });
});
