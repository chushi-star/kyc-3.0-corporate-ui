import { useTranslation } from 'react-i18next';
import { stepId } from '@/lib/kyc';
import { useStepText } from './use-step-text';

/** 不在流程清单里、但会被返回到的页面 */
const PAGES: Record<string, string> = {
  'home': 'home',
  'status': 'status',
  'addsvc': 'addsvc',
  'task/identity': 'identity',
  'task/identity/face': 'face',
};

/**
 * 页头返回链接的文案:「返回 <目标页>」。流程里的步骤用步骤标题,其余页面按 PAGES 取名;
 * 认不出的(或页内退一步,没有目标页)只写「返回」。只有一个箭头时用户看不出那是返回。
 */
export function useBackText(): (route?: string | null) => string {
  const { t } = useTranslation();
  const text = useStepText();

  return (route) => {
    if (!route)
      return t('kyc.common.back');
    if (PAGES[route])
      return t('common.backTo', { label: t(`kyc.page.${PAGES[route]}`) });
    const id = stepId(route);

    return id ? t('common.backTo', { label: text(id).title }) : t('kyc.common.back');
  };
}
