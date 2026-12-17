import { createFileRoute } from '@tanstack/react-router';
import { useMount } from 'ahooks';
import { ArrowUpRightIcon } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui';
import { askUsInd, empty, IRS, prevStep, required, useKycText, usForms } from '@/lib/kyc';
import { useKyc, useKycStore } from '@/store';
import { CheckboxField, CountryField, FieldRow, FlowPage, TextAreaField, TextField, UploadField, YesNoField } from '../components';
import { useStepForm } from '../hooks';
import { useSaveStep } from '../utils/profile';

export const Route = createFileRoute('/_shell/task/tax')({
  component: Tax,
});

const ROUTE = 'task/tax';

/**
 * 税务居住地(企业):税务居住国 + TIN,或声明没有税务居住地并写原因;再问一句有没有其他美国关联迹象
 * (注册地 / 主要经营地在美国时不问,直接按「有」)。12-17:美国税表跟着申报的税务居住地走 ——
 * 税务居住地含美国 → W-9;否则有美国关联迹象 → W-8BEN-E。不再单问「是不是美国税务居民」。
 */
function Tax() {
  const { t } = useTranslation();
  const tx = useKycText();
  const s = useKyc();
  const update = useKycStore(st => st.update);
  const save = useSaveStep(ROUTE, 'tax');
  const req = required(s, 'tax');

  const { form, submit, resync } = useStepForm({
    required: st => required(st, 'tax'),
    onValid: () => save(),
  });

  // demo 的 declPrefill:没预填过、没存过、没声明「无税务居住地」、税务居住国还空着 → 按注册国预填一次,用户可改
  useMount(() => {
    const st = useKycStore.getState().s;
    if (st.taxPre || st.done.tax || st.f.cNoTaxRes || !st.f.coi || !empty(st.f.ctaxCountry))
      return;
    update((d) => {
      d.f.ctaxCountry = d.f.coi;
      d.taxPre = d.f.coi;
    });
    resync();
  });

  const irsLink = (k: 'w9' | 'w8e') => (
    <a
      href={IRS[k][1]}
      target="_blank"
      rel="noopener noreferrer"
      className="inline-flex items-center gap-1 self-start typo-body font-bold text-(--accent) transition-colors hover:text-(--accent-hover)"
    >
      <span>{t('kycProfile.tax.irsLink', { form: tx(IRS[k][0]) })}</span>
      <ArrowUpRightIcon className="size-4" />
    </a>
  );
  const irsSub = t('kycProfile.tax.irsSub');

  return (
    <FlowPage
      route={ROUTE}
      title={t('kyc.step.tax.title')}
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
        <CheckboxField form={form} name="cNoTaxRes">{t('kycProfile.tax.noTaxRes')}</CheckboxField>
        {s.f.cNoTaxRes
          ? (
              <TextAreaField form={form} name="cNoTaxResReason" label={t('kycProfile.tax.reason')} placeholder={t('kycProfile.tax.reasonPh')} required={req.includes('cNoTaxResReason')} />
            )
          : (
              <FieldRow>
                <CountryField form={form} name="ctaxCountry" label={t('kycProfile.tax.country')} required={req.includes('ctaxCountry')} />
                <TextField form={form} name="ctin" label={t('kycProfile.tax.tin')} placeholder={t('kycProfile.tax.tinPh')} required={req.includes('ctin')} />
              </FieldRow>
            )}
        {askUsInd(s) && <YesNoField form={form} name="cUsInd" label={t('kycProfile.tax.usInd')} required={req.includes('cUsInd')} />}
        {usForms(s).includes('w9') && (
          <div className="flex flex-col gap-2">
            <UploadField form={form} name="w9" label={tx(IRS.w9[0])} hint={irsSub} required={req.includes('w9')} />
            {irsLink('w9')}
          </div>
        )}
        {usForms(s).includes('w8e') && (
          <div className="flex flex-col gap-2">
            <UploadField
              form={form}
              name="w8e"
              label={tx(IRS.w8e[0])}
              hint={t('kycProfile.tax.w8eSub', { desc: tx(IRS.w8e[2]), sub: irsSub })}
              required={req.includes('w8e')}
            />
            {irsLink('w8e')}
          </div>
        )}
      </form>
    </FlowPage>
  );
}
