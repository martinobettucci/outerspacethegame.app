/** @spec docs/BACKLOG.md#O1-128 | docs/DAT.md §§14.228, 14.240 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.239, 14.244 | docs/MANUAL_PLAN.md §10.218 */
/** @verifies docs/BACKLOG.md#O1-128 | docs/DAT.md §§14.228, 14.240 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.239, 14.244 | docs/MANUAL_PLAN.md §10.218 */
import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';

const base = new URL('../../', import.meta.url);
it('opens the game in either orientation and keeps the desktop width on phones', () => {
  const html = readFileSync(new URL('index.html', base), 'utf8');
  expect(html).toContain('rel="manifest" href="/manifest.webmanifest"');
  expect(html).toContain('rel="apple-touch-icon" href="/apple-touch-icon.png"');
  expect(html).toContain('name="apple-mobile-web-app-title" content="ATG"');
  expect(html).toMatch(/width=1280, viewport-fit=/);
  const manifest = JSON.parse(readFileSync(new URL('public/manifest.webmanifest', base), 'utf8'));
  expect(manifest).toMatchObject({
    id: '/', start_url: '/', display: 'fullscreen', short_name: 'ATG', name: 'Across The Galaxies',
    background_color: '#030711', theme_color: '#030711',
    icons: [
      { src: '/atg-192.png', sizes: '192x192', type: 'image/png' },
      { src: '/atg-512.png', sizes: '512x512', type: 'image/png' },
      { src: '/atg-maskable.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
  });
  expect(manifest.orientation).toBeUndefined();
});

it.each([['atg-192', 192], ['atg-512', 512], ['atg-maskable', 512], ['apple-touch-icon', 180]] as const)(
  'ships an opaque RGB icon for %s', (name, size) => {
    const png = readFileSync(new URL('public/' + name + '.png', base));
    expect(png.toString('ascii', 1, 4)).toBe('PNG');
    expect([png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual([size, size]);
    expect(png[25]).toBe(2);
    expect(png.includes('tRNS')).toBe(false);
  },
);
