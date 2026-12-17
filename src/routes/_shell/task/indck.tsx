import { createFileRoute } from '@tanstack/react-router';
import { useMount } from 'ahooks';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { InfoStrip } from '@/components/common';
import { Button } from '@/components/ui';
import { indCk, nextStep, prevStep, qDefaults, QN, qReq, useKycText } from '@/lib/kyc';
import { useKyc, useKycStore } from '@/store';
import { FlowPage } from '../components/flow-page';
import { ServiceQuestionnaire } from '../components/service-questionnaire';
import { useStepForm } from '../hooks/use-step-form';
import { useGo } from '../utils/nav';

export const Route = createFileRoute('/_shell/task/indck')({
  component: IndustryQuestionnaire,
});

const ROUTE = 'task/indck';

/**
 * 行业问卷(A3.2 Additional onboarding checklist):按行业(indCk)选一份题库,全部题型由 ServiceQuestionnaire 渲染。
 * 这一项可以晚交(late):不拦整份申请的提交,提交后转补充资料;那时从状态页进来,`ret = 'status'`,存完回状态页。
 */
function IndustryQuestionnaire() {
  const { t } = useTranslation();
  const tx = useKycText();
  const s = useKyc();
  const update = useKycStore(st => st.update);
  const go = useGo();
  const ck = indCk(s);
  const Q = ck ? QN[ck.q] : undefined;

  const { form, submit, resync } = useStepForm({
    required: (st) => {
      const c = indCk(st);

      return c && QN[c.q] ? qReq(st, c.q) : [];
    },
    onValid: (st) => {
      const ret = st.ret;
      update((d) => {
        d.done.indck = true;
        d.ret = null;
      });
      go(ret || nextStep(useKycStore.getState().s, ROUTE));
      toast.success(t('kyc.common.saved'));
    },
  });

  // 进入问卷时把已知信息预填进去(只填空值)
  useMount(() => {
    const st = useKycStore.getState().s;
    const c = indCk(st);
    if (!c || !QN[c.q])
      return;
    const def = qDefaults(st, c.q);
    if (!Object.keys(def).length)
      return;
    update((d) => {
      Object.assign(d.f, def);
    });
    resync();
  });

  return (
    <FlowPage
      route={ROUTE}
      title={t('kyc.step.indck.title')}
      back={s.ret || prevStep(s, ROUTE)}
      footer={<Button size="lg" onClick={submit}>{t('kyc.common.continue')}</Button>}
    >
      {ck && Q
        ? (
            <form
              noValidate
              onSubmit={(e) => {
                e.preventDefault();
                submit();
              }}
            >
              <ServiceQuestionnaire n={ck.q} Q={Q} form={form} />
            </form>
          )
        : (
            <div className="flex flex-col gap-4">
              <div className="flex flex-col gap-1">
                <h2 className="typo-h4 font-semibold text-(--text)">{ck ? tx(ck.t) : ''}</h2>
                <p className="typo-body text-(--muted)">{t('kycService.q.checklistRef', { ref: ck?.ref ?? '' })}</p>
              </div>
              <InfoStrip>{t('kycService.q.comingSoon')}</InfoStrip>
            </div>
          )}
    </FlowPage>
  );
}
