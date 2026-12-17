import { useTranslation } from 'react-i18next';
import { COUNTRY_NAME_OVERRIDE_CODES, createCountryNameResolver } from './country-name';

/**
 * 当前界面语言下的「国家码 → 显示名」。国家下拉、区号下拉、只读展示共用这一份,
 * TW / HK / MO 走 `countries.override.*` 的合规口径。
 */
export function useCountryName(): (code: string | null | undefined) => string {
  const { t, i18n } = useTranslation();
  const overrides = Object.fromEntries(COUNTRY_NAME_OVERRIDE_CODES.map(code => [code, t(`countries.override.${code}`)]));

  return createCountryNameResolver(i18n.language, overrides);
}
