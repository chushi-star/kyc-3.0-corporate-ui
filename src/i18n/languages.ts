/**
 * 可选语言及其自称。自称有意不随界面翻译(切到中文时 English 仍写 English,用户才认得出自己的语言);
 * 顶栏语言切换、头像菜单、PDF 导出选语种都从这里读。放在 i18n 层而不是 layout:common 也要用,common 不能引 layout。
 */
export const LANGUAGES = [
  { code: 'en', label: 'English' },
  { code: 'zh', label: '中文' },
] as const;

export type LanguageCode = typeof LANGUAGES[number]['code'];
