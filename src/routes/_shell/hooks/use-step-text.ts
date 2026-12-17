import type { FlowStep } from '@/lib/kyc';
import { useTranslation } from 'react-i18next';
import { indCk, isListed, QN, svcSteps, useKycText } from '@/lib/kyc';
import { useKyc } from '@/store';

/** 流程里每一格的标题 / 副标题(清单、进度条、页头共用) */
export function useStepText(): (id: string) => { title: string; desc: string } {
  const { t } = useTranslation();
  const s = useKyc();
  const tx = useKycText();

  return (id) => {
    const title = t(`kyc.step.${id}.title`);
    switch (id) {
      case 'company':
        return { title, desc: isListed(s) ? t('kyc.step.company.descListed', { exchange: s.f.exchange }) : s.f.coi === 'SG' ? t('kyc.step.company.descSg') : t('kyc.step.company.desc') };
      case 'people':
        return isListed(s) ? { title: t('kyc.step.people.titleListed'), desc: t('kyc.step.people.descListed') } : { title, desc: '' };
      case 'indck': {
        const ck = indCk(s);

        return { title, desc: ck ? tx(QN[ck.q]?.t ?? ck.t) : '' };
      }
      case 'service': {
        const ids = svcSteps(s).map(x => x.id);

        return { title, desc: ids.length > 1 ? t('kyc.step.service.descBoth') : ids[0] === 'raq' ? t('kyc.step.service.descRaq') : ids[0] === 'inv' ? t('kyc.step.service.descInv') : t('kyc.step.service.desc') };
      }
      default:
        return { title, desc: t(`kyc.step.${id}.desc`, { defaultValue: '' }) };
    }
  };
}

export type { FlowStep };
