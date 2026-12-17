import { createFileRoute } from '@tanstack/react-router';
import { PencilIcon } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { ContentCard, DetailList, DetailRow } from '@/components/common';
import { Button } from '@/components/ui';
import { BASE, home, prevStep, SERVICES, submitApplication, tasks, tGate, useKycText } from '@/lib/kyc';
import { useCountryName } from '@/lib/use-country-name';
import { useKyc, useKycStore } from '@/store';
import { CheckboxField, FlowPage } from './components';
import { useStepForm, useStepText } from './hooks';
import { useGo } from './utils';
import { summary } from './utils/post';

export const Route = createFileRoute('/_shell/review')({
  component: Review,
});

const ROUTE = 'review';

/**
 * 复核并提交:每个清单项一张摘要卡,可「修改」回到该项(存盘后回到这里)。
 * 提交前:所有清单项都要过(晚交项除外)、勾「信息真实完整」。已提交的申请只读。
 */
function Review() {
  const { t } = useTranslation();
  const tx = useKycText();
  const cn = useCountryName();
  const step = useStepText();
  const s = useKyc();
  const update = useKycStore(st => st.update);
  const go = useGo();

  const { form, submit, markErrors } = useStepForm({
    required: () => [],
    guard: (st) => {
      if (st.status)
        return t('kyc.common.viewOnly');
      if (!tasks(st).every(x => tGate(st, x)))
        return t('kycPost.review.completeAll');
      if (!st.f.trueInfo) {
        markErrors(['trueInfo'], t('kycPost.review.trueInfoErr'));

        return t('kycPost.review.confirmTrue');
      }

      return null;
    },
    onValid: () => {
      update(submitApplication);
      go('submitted');
    },
  });

  const edit = (id: string) => {
    if (s.status) {
      toast.info(t('kyc.common.viewOnly'));

      return;
    }
    update((d) => {
      d.ret = ROUTE;
    });
    go(`task/${id}`);
  };

  const products = [tx(BASE.n), ...s.services.map(v => tx(SERVICES.find(x => x.v === v)?.n)), ...(s.partner ? [t('kycPost.review.channelPartner')] : [])];

  return (
    <FlowPage
      route={ROUTE}
      width="wide"
      title={step(ROUTE).title}
      subtitle={t('kycPost.review.subtitle')}
      back={prevStep(s, ROUTE)}
      footer={<Button size="lg" onClick={submit}>{t('kycPost.review.submit')}</Button>}
    >
      <ContentCard className="px-4 py-1">
        <DetailList bordered={false}>
          <DetailRow label={t('kycPost.review.coi')} value={home(s) ? cn(home(s)) : ''} />
          <DetailRow label={t('kycPost.review.products')} value={products.join(', ')} />
        </DetailList>
      </ContentCard>

      <div className="@container">
        <div className="grid gap-4 @3xl:grid-cols-2">
          {tasks(s).map((x) => {
            const rows = summary(s, x.id, { t, tx, cn });

            return (
              <ContentCard key={x.id} className="flex flex-col px-4 pt-3 pb-1">
                <div className="flex items-center justify-between gap-3">
                  <h2 className="min-w-0 truncate typo-body-lg font-semibold text-(--text)">{step(x.id).title}</h2>
                  <Button variant="ghost" size="sm" className="shrink-0" onClick={() => edit(x.id)}>
                    <PencilIcon className="size-3.5" />
                    {t('kyc.common.edit')}
                  </Button>
                </div>
                {rows.length > 0 && (
                  <DetailList bordered={false}>
                    {rows.map(([k, v]) => <DetailRow key={`${k}|${v}`} label={k} value={v} />)}
                  </DetailList>
                )}
              </ContentCard>
            );
          })}
        </div>
      </div>

      <form
        noValidate
        className="flex flex-col gap-1.5"
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
      >
        <CheckboxField form={form} name="trueInfo">{t('kycPost.review.trueInfo')}</CheckboxField>
        <form.Subscribe selector={st => (st.fieldMeta.trueInfo?.errors?.length ?? 0) > 0}>
          {bad => bad && <p className="typo-caption text-(--danger)">{t('kycPost.review.trueInfoErr')}</p>}
        </form.Subscribe>
      </form>
    </FlowPage>
  );
}
