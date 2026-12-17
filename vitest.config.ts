import path from 'node:path';
import { defineConfig } from 'vitest/config';

// 与 vite.config.ts 分开:单测跑在纯 node 环境,不带 tanstack-start / react-compiler 插件
export default defineConfig({
  resolve: {
    alias: { '@': path.resolve(import.meta.dirname, 'src') },
  },
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts'],
    passWithNoTests: true,
  },
});
