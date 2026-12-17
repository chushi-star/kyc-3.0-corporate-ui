/**
 * 国家 / 地区码 → 显示名。bff 只给 ISO 码,名字由前端按码做 i18n;
 * TW / HK / MO 有合规口径,由调用方传覆盖表,其余走 `Intl.DisplayNames`。
 */

/** 名字有合规口径、必须覆盖 ICU 写法的码 */
export const COUNTRY_NAME_OVERRIDE_CODES = ['TW', 'HK', 'MO'] as const;

export type CountryNameOverrides = Partial<Record<string, string>>;

export interface CountryOption {
  /** ISO 3166-1 alpha-2 */
  value: string;
  label: string;
}

/**
 * 造一个「码 → 名」解析器。`Intl.DisplayNames` 建一次复用,下拉要连解两百多条。
 * 认不出的码原样返回 —— 调用方多半直接渲染,空串会让那一格凭空消失。
 */
export function createCountryNameResolver(locale: string, overrides: CountryNameOverrides = {}): (code: string | null | undefined) => string {
  let displayNames: Intl.DisplayNames | null = null;
  try {
    displayNames = new Intl.DisplayNames([locale], { type: 'region' });
  }
  catch {
    // 语言标签不合法时退回只用覆盖表 + 码本身
  }

  return (code) => {
    if (!code)
      return '';
    const upper = code.toUpperCase();
    const override = overrides[upper];
    if (override)
      return override;
    try {
      return displayNames?.of(upper) ?? upper;
    }
    catch {
      // 码格式不合法(如 `1`)时 `of` 抛 RangeError
      return upper;
    }
  };
}
