import { useTranslation } from 'react-i18next';
import { slugKey } from './i18n-key';

/**
 * 规则数据里的英文原文(行业名、选项、问卷题干…)→ 当前语言。
 * 词条由 `tools/gen-kyc-i18n.ts` 从数据表生成到 `kyc-data.json`;查不到时原样显示英文,不露 key。
 */
export function useKycText(): (en: string | null | undefined) => string {
  const { t } = useTranslation();

  return en => en ? t(`kycData.${slugKey(en)}`, { defaultValue: en }) : '';
}
