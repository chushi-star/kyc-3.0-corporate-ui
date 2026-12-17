import { createFileRoute } from '@tanstack/react-router';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui';
import { prevStep, svcSteps } from '@/lib/kyc';
import { useKyc } from '@/store';
import { FlowPage, Section } from '../../components/flow-page';
import { InvStep } from '../../components/service-inv';
import { RaqStep } from '../../components/service-raq';
import { SvcStepList } from '../../components/service-steps';
import { useSvcActions } from '../../utils/service';

export const Route = createFileRoute('/_shell/task/service/')({
  component: ServiceRequirements,
});

const ROUTE = 'task/service';

/**
 * Service requirements:所选服务带出的风险认知评估 / 合格投资者认证。
 * 只要一项时不多加一层空壳页,直接渲染那个子页(路由仍停在这里);两项时列出子步骤。
 */
function ServiceRequirements() {
  const { t } = useTranslation();
  const s = useKyc();
  const act = useSvcActions();
  const steps = svcSteps(s);

  if (steps.length === 1)
    return steps[0].id === 'raq' ? <RaqStep ctx="service" /> : <InvStep ctx="service" />;

  return (
    <FlowPage
      route={ROUTE}
      title={t('kyc.step.service.title')}
      back={s.ret || prevStep(s, ROUTE)}
      footer={(
        <Button size="lg" disabled={!steps.every(x => x.done || x.opt)} onClick={act.saveService}>
          {t('kyc.common.continue')}
        </Button>
      )}
    >
      <Section title={t('kycService.neededFor')}>
        <SvcStepList steps={steps} onOpen={id => act.openStep(id, 'task/service')} />
      </Section>
    </FlowPage>
  );
}
