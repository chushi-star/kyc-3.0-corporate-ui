import { createFileRoute } from '@tanstack/react-router';
import { LayersIcon } from 'lucide-react';
import { Trans, useTranslation } from 'react-i18next';
import { ContentCard } from '@/components/common';
import { Button } from '@/components/ui';
import { addSteps, SERVICES, useKycText } from '@/lib/kyc';
import { useKyc } from '@/store';
import { FlowPage, Section } from './components/flow-page';
import { InvStep } from './components/service-inv';
import { RaqStep } from './components/service-raq';
import { SvcStepList } from './components/service-steps';
import { useSvcActions } from './utils/service';

export const Route = createFileRoute('/_shell/addreq')({
  component: AddRequirements,
});

/**
 * 追加服务的 Service requirements:与开户时同一套子步骤(只算开户时没做过的那部分)。
 * 只要一项时直接渲染子页;一项都不要时直接给提交;多项时列出子步骤,全做完才能提交。
 */
function AddRequirements() {
  const { t } = useTranslation();
  const tx = useKycText();
  const s = useKyc();
  const act = useSvcActions();
  const steps = addSteps(s);

  if (steps.length === 1)
    return steps[0].id === 'raq' ? <RaqStep ctx="add" /> : <InvStep ctx="add" />;

  const names = s.add.sel.map(v => tx(SERVICES.find(x => x.v === v)?.n)).join(' · ');

  return (
    <FlowPage
      route="addreq"
      title={t('kyc.step.service.title')}
      back="addsvc"
      footer={(
        <Button size="lg" disabled={steps.length > 0 && !steps.every(x => x.done)} onClick={act.addSubmit}>
          {t('kycService.submit')}
        </Button>
      )}
    >
      {steps.length
        ? (
            <Section title={t('kycService.neededFor')}>
              <SvcStepList steps={steps} onOpen={id => act.openStep(id, 'addreq')} />
            </Section>
          )
        : (
            <>
              <div className="flex items-center gap-2 rounded-lg border border-(--border) bg-(--accent-subtle) px-3 py-2.5 typo-body text-(--text)">
                <LayersIcon className="size-4 shrink-0 text-(--accent)" />
                <span>
                  <Trans t={t} i18nKey="kycService.add.adding" values={{ names }} components={{ b: <b className="font-semibold" /> }} />
                </span>
              </div>
              <ContentCard className="flex flex-col gap-1 p-4">
                <span className="typo-body font-semibold text-(--text)">{t('kycService.add.noExtraTitle')}</span>
                <span className="typo-caption text-(--muted)">{t('kycService.add.noExtraDesc')}</span>
              </ContentCard>
            </>
          )}
    </FlowPage>
  );
}
