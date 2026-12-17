import { createFileRoute } from '@tanstack/react-router';
import { Trans, useTranslation } from 'react-i18next';
import { OptionCards, RadioCards } from '@/components/common';
import { Button } from '@/components/ui';
import { PARTNER, prevStep, required, useKycText } from '@/lib/kyc';
import { useCountryName } from '@/lib/use-country-name';
import { useKyc } from '@/store';
import { CheckboxField, FlowPage, KField } from '../components';
import { useStepForm } from '../hooks';
import { PARTNER_CLIENTS, PARTNER_MARKETS, PARTNER_REACH, useSaveStep } from '../utils/profile';

export const Route = createFileRoute('/_shell/task/partner')({
  component: Partner,
});

const ROUTE = 'task/partner';

/** 渠道合作伙伴:合作类型、客户类型与规模、服务的市场,最后确认已读合作协议与反洗钱义务 */
function Partner() {
  const { t } = useTranslation();
  const tx = useKycText();
  const countryName = useCountryName();
  const s = useKyc();
  const save = useSaveStep(ROUTE, 'partner');
  const req = required(s, 'partner');

  const { form, submit } = useStepForm({
    required: st => required(st, 'partner'),
    onValid: () => save(),
  });

  return (
    <FlowPage
      route={ROUTE}
      title={t('kyc.step.partner.title')}
      back={s.ret || prevStep(s, ROUTE)}
      footer={<Button size="lg" onClick={submit}>{t('kyc.common.continue')}</Button>}
    >
      <form
        noValidate
        className="@container flex flex-col gap-5"
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
      >
        <KField<string> form={form} name="partnerType" label={t('kycProfile.partner.type')} required={req.includes('partnerType')}>
          {c => (
            <div data-invalid={c.invalid || undefined}>
              <OptionCards
                name={c.id}
                value={c.value ?? ''}
                onChange={c.set}
                items={PARTNER.map(p => ({ value: p.v, label: tx(p.t), description: p.d ? tx(p.d) : undefined }))}
              />
            </div>
          )}
        </KField>
        <KField<string[]> form={form} name="partnerClients" label={t('kycProfile.partner.clients')} required={req.includes('partnerClients')}>
          {c => (
            <div data-invalid={c.invalid || undefined}>
              <OptionCards
                multiple
                name={c.id}
                value={c.value ?? []}
                onChange={c.set}
                className="grid @lg:grid-cols-3"
                items={PARTNER_CLIENTS.map(([v, k]) => ({ value: v, label: t(`kycProfile.partner.client.${k}`) }))}
              />
            </div>
          )}
        </KField>
        <KField<string> form={form} name="partnerReach" label={t('kycProfile.partner.reach')} required={req.includes('partnerReach')}>
          {c => (
            <div data-invalid={c.invalid || undefined}>
              <RadioCards name={c.id} value={c.value ?? ''} onChange={c.set} items={PARTNER_REACH.map(v => ({ value: v, label: v }))} />
            </div>
          )}
        </KField>
        <KField<string[]> form={form} name="partnerJur" label={t('kycProfile.partner.markets')} required={req.includes('partnerJur')}>
          {c => (
            <div data-invalid={c.invalid || undefined}>
              <OptionCards
                multiple
                name={c.id}
                value={c.value ?? []}
                onChange={c.set}
                className="grid grid-cols-2 @lg:grid-cols-3"
                items={PARTNER_MARKETS.map(v => ({ value: v, label: countryName(v) }))}
              />
            </div>
          )}
        </KField>
        <CheckboxField form={form} name="partnerAgree">
          {/* demo 里两份文件名是没有地址的 <a>,这里只加粗,不做成点了没反应的链接 */}
          <span><Trans t={t} i18nKey="kycProfile.partner.agree" components={{ b: <b className="font-bold" /> }} /></span>
          {req.includes('partnerAgree') && <span className="ml-0.5 text-(--danger)">*</span>}
        </CheckboxField>
      </form>
    </FlowPage>
  );
}
