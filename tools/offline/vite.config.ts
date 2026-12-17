/*
  离线单文件版:pnpm build:offline → dist-offline/kyc-demo.html,双击即可打开,不用装任何东西。
  所有 JS / CSS 打成一个包,由 inline.ts 连同 public 里的字体、图片一起塞进这一个 HTML。
*/
import path from 'node:path';
import babel from '@rolldown/plugin-babel';
import tailwindcss from '@tailwindcss/vite';
import viteReact, { reactCompilerPreset } from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

const root = path.resolve(import.meta.dirname, '../..');

export default defineConfig({
  // root 留在项目根:Tailwind 按 root 扫描用到的类名,放到 tools/offline 会漏掉整站样式
  root,
  base: './',
  publicDir: false,
  resolve: {
    alias: [{ find: '@', replacement: path.join(root, 'src') }],
  },
  build: {
    outDir: path.join(root, 'dist-offline/.build'),
    emptyOutDir: true,
    assetsInlineLimit: Number.MAX_SAFE_INTEGER,
    cssCodeSplit: false,
    rolldownOptions: { input: path.join(import.meta.dirname, 'index.html'), output: { codeSplitting: false } },
    chunkSizeWarningLimit: Number.MAX_SAFE_INTEGER,
  },
  plugins: [
    tailwindcss(),
    viteReact(),
    babel({ presets: [reactCompilerPreset()] }),
  ],
});
