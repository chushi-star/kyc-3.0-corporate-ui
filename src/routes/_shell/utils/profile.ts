import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { nextStep } from '@/lib/kyc';
import { useKycStore } from '@/store';
import { useGo } from './nav';

/** 渠道合作伙伴「服务的市场」可选国家(demo 的 OPC;规则层没有,先放这里) */
export const PARTNER_MARKETS = ['SG', 'HK', 'CN', 'MY', 'ID', 'JP', 'US', 'GB', 'AE', 'AU'];

/** 渠道合作伙伴的客户类型:值存英文原文(同 demo),文案按 key 取 */
export const PARTNER_CLIENTS = [
  ['Individuals', 'individuals'],
  ['Corporates', 'corporates'],
  ['Financial institutions', 'fis'],
] as const;

/** 未来 12 个月的预计客户数:档位本身就是数字,不翻译 */
export const PARTNER_REACH = ['< 100', '100–1,000', '1,000–10,000', '10,000+'];

/** 资金来源里按是否上市追加的选项(demo 写在页面里,不在 SOF_CORP 里) */
export const SOF_LISTED = [['Crypto mining', 'cryptoMining'], ['Crypto investment', 'cryptoInvestment']] as const;
export const SOF_UNLISTED = [['UBO capital injection', 'uboCapital']] as const;

/**
 * 本组各页的「存盘并去下一步」(demo 的 `A.save`):先记完成再算下一步,有 `ret`(从复核页进来)就回去并清掉。
 * 校验已由 useStepForm 做完,这里只管落盘与跳转。
 */
export function useSaveStep(route: string, id: string): (msg?: string) => void {
  const { t } = useTranslation();
  const update = useKycStore(st => st.update);
  const go = useGo();

  return (msg) => {
    update((d) => {
      d.done[id] = true;
    });
    const s = useKycStore.getState().s;
    const r = s.ret || nextStep(s, route);
    update((d) => {
      d.ret = null;
    });
    go(r);
    toast.success(msg ?? t('kyc.common.saved'));
  };
}
