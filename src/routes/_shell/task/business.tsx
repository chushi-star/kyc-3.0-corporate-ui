import { createFileRoute } from '@tanstack/react-router';
import { CheckIcon } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { AppBadge, FormField, ReadOnlyValue } from '@/components/common';
import { Button } from '@/components/ui';
import { AMT, FREQ, isListed, prevStep, PURPOSE_CORP, required, SOF_CORP, useKycText } from '@/lib/kyc';
import { useCountryName } from '@/lib/use-country-name';
import { useKyc } from '@/store';
import { CheckListField, CountryMultiField, FieldRow, FlowPage, SelectField, TextField } from '../components';
import { useStepForm } from '../hooks';
import { SOF_LISTED, SOF_UNLISTED, useSaveStep } from '../utils/profile';

export const Route = createFileRoute('/_shell/task/business')({
  component: Business,
});

const ROUTE = 'task/business';

/**
 * 业务画像:开户目的、年营业额、客户群体所在地、交易量与频率、资金来源。
 * 主要营业地只读(在「公司概况」里填);上市公司的资金来源多两项加密资产来源,非上市多一项 UBO 增资。
 */
function Business() {
  const { t } = useTranslation();
  const tx = useKycText();
  const countryName = useCountryName();
  const s = useKyc();
  const save = useSaveStep(ROUTE, 'business');
  const req = required(s, 'business');
  const listed = isListed(s);

  const { form, submit } = useStepForm({
    required: st => required(st, 'business'),
    onValid: () => save(),
  });

  const opts = (l: string[]) => l.map(v => ({ value: v, label: tx(v) }));
  const sof = [
    ...opts(SOF_CORP),
    ...(listed ? SOF_LISTED : SOF_UNLISTED).map(([v, k]) => ({ value: v, label: t(`kycProfile.business.sofExtra.${k}`) })),
  ];

  return (
    <FlowPage
      route={ROUTE}
      title={t('kyc.step.business.title')}
      back={s.ret || prevStep(s, ROUTE)}
      footer={<Button size="lg" onClick={submit}>{t('kyc.common.continue')}</Button>}
    >
      <form
        noValidate
        className="flex flex-col gap-5"
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
      >
        <CheckListField form={form} name="purpose" label={t('kycProfile.business.purpose')} required={req.includes('purpose')} options={opts(PURPOSE_CORP)} />
        {(s.f.purpose ?? []).includes('Others') && (
          <TextField form={form} name="purposeOther" label={t('kycProfile.business.purposeOther')} required={req.includes('purposeOther')} />
        )}
        <div className="flex flex-col gap-2">
          {/* 上市公司的营业额取自公开披露文件 */}
          {listed && s.f.coName && (
            <AppBadge tone="success" size="sm" icon={<CheckIcon />} className="self-start">{t('kycProfile.business.publicFilings')}</AppBadge>
          )}
          <SelectField form={form} name="turnover" label={t('kycProfile.business.turnover')} required={req.includes('turnover')} options={opts(AMT)} />
        </div>
        <FormField label={t('kycProfile.business.ppb')}>
          <ReadOnlyValue value={s.f.ppb ? countryName(s.f.ppb) : ''} />
        </FormField>
        <CountryMultiField form={form} name="topJur" label={t('kycProfile.business.topJur')} required={req.includes('topJur')} max={3} />
        {/* 档位选项多,用下拉不平铺;交易额与频率是一对,同一行 */}
        <FieldRow>
          <SelectField form={form} name="tradeAmt" label={t('kycProfile.business.tradeAmt')} required={req.includes('tradeAmt')} options={opts(AMT)} />
          <SelectField form={form} name="tradeFreq" label={t('kycProfile.business.tradeFreq')} required={req.includes('tradeFreq')} options={opts(FREQ)} />
        </FieldRow>
        <CheckListField form={form} name="sof" label={t('kycProfile.business.sof')} required={req.includes('sof')} options={sof} />
        <SelectField form={form} name="sofAmt" label={t('kycProfile.business.sofAmt')} required={req.includes('sofAmt')} options={opts(AMT)} />
      </form>
    </FlowPage>
  );
}
