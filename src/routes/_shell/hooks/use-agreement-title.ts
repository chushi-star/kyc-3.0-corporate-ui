import type { TFunction } from 'i18next';
import type { Agreement } from '@/lib/kyc';

/** 协议标题(demo 的 a.t):客户协议按 Hub 主体拼,DPT / 渠道合作伙伴协议各一份。签协议页、复核页共用 */
export function agreementTitle(t: TFunction, a: Agreement): string {
  return a.kind === 'client' ? t('kyc.agr.client', { hub: a.hub }) : t(`kyc.agr.${a.kind}`);
}
