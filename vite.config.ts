import path from 'node:path';
import babel from '@rolldown/plugin-babel';
import tailwindcss from '@tailwindcss/vite';
import { tanstackStart } from '@tanstack/react-start/plugin/vite';
import viteReact, { reactCompilerPreset } from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

// 与 portal_v2 同构:TanStack Start SPA + React Compiler + Tailwind v4。纯前端 demo,不接后端、不做代理
export default defineConfig({
  build: { assetsDir: 'static' },
  server: {
    host: true,
    port: 3100,
  },
  resolve: {
    alias: [{ find: '@', replacement: path.resolve(import.meta.dirname, 'src') }],
  },
  plugins: [
    tailwindcss(),
    tanstackStart({ spa: { enabled: true }, router: { routeFileIgnorePattern: '(components|hooks|utils|types)' } }),
    viteReact(),
    babel({ presets: [reactCompilerPreset()] }),
  ],
});
