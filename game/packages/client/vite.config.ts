/** @spec All declarations and algorithms in this file implement: docs/BACKLOG.md §P1 “Monorepo/app scaffolding”; docs/DAT.md §2/§6. */
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

export default defineConfig({
  plugins: [react()],
  server: {
    // @spec docs/BACKLOG.md#O6 | docs/OVERHAUL.md §O6.1
    // A recorded career must not reset when a source file changes.
    ...(process.env.ATG_PROOF === '1' ? { hmr: false as const, watch: null } : {}),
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
