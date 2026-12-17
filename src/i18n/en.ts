import type { Resource } from './locale-loader';

// `locales/en/` 下一个顶层命名空间一个 json,整目录 glob(同 portal_v2)。英文是回退语言,常驻首屏
export default import.meta.glob<Resource>('./locales/en/*.json', { eager: true, import: 'default' });
