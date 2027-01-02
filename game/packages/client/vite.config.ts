/** @spec docs/BACKLOG.md#O3-13 | docs/EXCHANGE.md §§11.5, 12 | docs/DAT.md §14.158 */
/** @spec All declarations and algorithms in this file implement: docs/BACKLOG.md §P1 “Monorepo/app scaffolding”; docs/DAT.md §2/§6. */
import react from '@vitejs/plugin-react';
import { existsSync, readdirSync } from 'node:fs';
import { defineConfig } from 'vite';
// @spec docs/BACKLOG.md#O1-79 | docs/DESIGN_SYSTEM_APP.md §14.131
import { thirdPartyNotices } from './thirdParty';
import { pricePrivacy } from './pricePrivacy';

/** @spec docs/BACKLOG.md#O1-78 | docs/ASSET_PIPELINE.md §10.17
 * Recordings of the rooms that exist, both codecs present. An ordered one is heard as soon as its files are there. */
const recorded = new URL('./public/audio/room/', import.meta.url);
const roomSounds = existsSync(recorded)
  ? readdirSync(recorded).flatMap((f, _, all) => (f.endsWith('.ogg') && all.includes(f.slice(0, -4) + '.mp3') ? ['room/' + f.slice(0, -4)] : []))
  : [];

export default defineConfig({
  plugins: [react(), thirdPartyNotices(), pricePrivacy()],
  define: { __ROOM_SOUNDS__: JSON.stringify(roomSounds) },
  server: {
    // @spec docs/BACKLOG.md#O6 | docs/OVERHAUL.md §O6.1
    // A recorded career must not reset when a source file changes.
    ...(process.env.ATG_PROOF === '1' ? { hmr: false as const, watch: null } : {}),
    // @spec docs/BACKLOG.md#O6-46 | docs/DAT.md §14.69
    // Development only: ATG_LAN=1 lets a phone on the same network open the game.
    ...(process.env.ATG_LAN === '1' ? { host: '0.0.0.0' } : {}),
    port: 5173,
    strictPort: true,
    proxy: {
      // L'API et les assets de jeu (stubs GIF servis depuis assets/game/)
      // passent par le même origin en dev.
      '/api': {
        // ATG_API_PORT : permet de décaler la pile dev/E2E quand 8080
        // est squatté par un service étranger (défaut inchangé).
        target: `http://localhost:${process.env.ATG_API_PORT ?? 8080}`,
        changeOrigin: true,
        rewrite: (p) => p.replace(/^\/api/, ''),
      },
    },
    fs: {
      // Autorise l'accès aux sprites du dépôt (assets/game) en dev.
      allow: ['..', '../../..'],
    },
  },
});
