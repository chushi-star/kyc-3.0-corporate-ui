import type { Resource } from './locale-loader';

// 组装方式同 `en.ts`;只经 `index.ts` 的动态 import 加载,自成一个 chunk、不进首屏
export default import.meta.glob<Resource>('./locales/zh/*.json', { eager: true, import: 'default' });
