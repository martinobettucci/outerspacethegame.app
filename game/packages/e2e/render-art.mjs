/** @spec docs/BACKLOG.md#O1 | docs/ASSET_PIPELINE.md §10 | docs/OVERHAUL.md §O1 */
/** Bake transparent WebP portraits from the original 3D source models.
 * Usage from game/ with the local Vite development server running:
 * node packages/e2e/render-art.mjs [optional prefix]
 * This is a standalone renderer. It neither signs in nor exercises gameplay. */
import { chromium } from '@playwright/test';
import { mkdir, writeFile } from 'node:fs/promises';
const preview = process.argv.includes('--preview');
const out = new URL(
  preview ? './captures/materials/' : '../client/public/generated/models/',
  import.meta.url,
);
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader'] });
const frames = new Map();
try {
  const page = await browser.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => {
    if (m.text().includes('THREE.') || m.type() === 'error') errors.push(m.text());
  });
  // An isolated document on Vite's origin loads just the studio, not the game.
  await page.route('http://localhost:5173/art-studio.html', (route) =>
    route.fulfill({
      contentType: 'text/html',
      body: '<!doctype html><title>ATG miniature studio</title>',
    }),
  );
  await page.goto('http://localhost:5173/art-studio.html');
  const keys = await page.evaluate(
    async (inspect) => {
      const studio = await import('/src/scenes/three/catalogue.ts');
      window.catalogue = await studio.createStudio(inspect);
      return window.catalogue.keys;
    },
    preview && process.argv.some((a) => a.startsWith('inspection')),
  );
  const filters = process.argv.slice(2).filter((s) => !s.startsWith('--'));
  for (const key of keys.filter((k) => !filters.length || filters.some((f) => k.startsWith(f)))) {
    if (!/^[a-z0-9_-]+$/.test(key)) throw new Error('Bad output key');
    const data = await page.evaluate(([k, test]) => window.catalogue.render(k, test), [key, preview]);
    if (!data.startsWith('data:image/webp;base64,') || data.length < 400)
      throw new Error('Empty image ' + key);
    frames.set(key, Buffer.from(data.split(',')[1], 'base64'));
    if (frames.size % 40 === 0) console.log('Painted', frames.size, key);
  }
  if (!frames.size) throw new Error('No matching designs');
  if (errors.length) throw new Error(errors.join('\n'));
  await page.evaluate(() => window.catalogue.dispose());
} finally {
  await browser.close();
}
await mkdir(out, { recursive: true });
for (const [key, data] of frames) await writeFile(new URL(key + '.webp', out), data);
console.log('Illustrations baked', frames.size);
