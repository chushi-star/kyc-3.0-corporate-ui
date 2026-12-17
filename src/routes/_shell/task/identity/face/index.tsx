import { createFileRoute } from '@tanstack/react-router';
import { CircleAlertIcon, ScanFaceIcon } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { ContentCard, IconTile, InfoStrip, StatusState } from '@/components/common';
import { Alert, AlertTitle, Button } from '@/components/ui';
import { lvCanSwitch } from '@/lib/kyc';
import { useKyc, useKycStore } from '@/store';
import { FlowPage } from '../../../components/flow-page';
import { finishIdentity, lvSwitch } from '../../../utils/identity';
import { useGo } from '../../../utils/nav';

export const Route = createFileRoute('/_shell/task/identity/face/')({
  component: Page,
});

const ROUTE = 'task/identity/face';

/**
 * 活体检测说明页(进厂商页面之前那一屏)。哪家厂商由 Vision X 定,本端不选、不显示。
 * 当前厂商累计失败 3 次后这里变成失败态:不再给同一家重试的入口,只给「换一家再试」(还有没试过的厂商时);
 * 失败不阻塞提交,Continue 即结束本人核验。
 */
function Page() {
  const { t } = useTranslation();
  const s = useKyc();
  const update = useKycStore(st => st.update);
  const go = useGo();
  const l = s.lv;
  const back = s.ret || 'task/identity/confirm';

  // 不切换就维持 Failed:活体失败不阻塞提交,结论由审核侧判
  const skip = () => {
    let next = '';
    update((d) => {
      next = finishIdentity(d, ROUTE);
    });
    go(next);
    toast.success(t('kycIdentity.verified'));
  };

  if (l.failed) {
    return (
      <FlowPage route={ROUTE} title={t('kycIdentity.lv.title')} back={back} footer={<Button size="lg" onClick={skip}>{t('kyc.common.continue')}</Button>}>
        <StatusState
          type="error"
          icon={<CircleAlertIcon size={40} />}
          title={t('kycIdentity.face.failTitle')}
          description={t('kycIdentity.face.failDesc')}
        />
        <ContentCard className="flex flex-col gap-1.5 px-4 py-3.5">
          <span className="typo-body font-semibold text-(--text)">{t('kycIdentity.face.nowTitle')}</span>
          <span className="typo-body text-(--muted)">{t('kycIdentity.face.nowDesc')}</span>
        </ContentCard>
        {lvCanSwitch(s)
          ? (
              <Button
                variant="outline"
                size="lg"
                className="w-full"
                onClick={() => {
                  update(lvSwitch);
                  go('task/identity/face/vendor');
                  toast.success(t('kycIdentity.face.ready'));
                }}
              >
                {t('kycIdentity.tryAgain')}
              </Button>
            )
          : <InfoStrip>{t('kycIdentity.face.allTried')}</InfoStrip>}
      </FlowPage>
    );
  }

  return (
    <FlowPage
      route={ROUTE}
      title={t('kycIdentity.lv.title')}
      back={back}
      footer={<Button size="lg" onClick={() => go('task/identity/face/vendor')}>{t('kycIdentity.face.start')}</Button>}
    >
      <ContentCard className="flex items-center gap-4 px-4 py-4">
        <IconTile icon={ScanFaceIcon} />
        <div className="flex min-w-0 flex-col">
          <span className="typo-body-lg font-semibold text-(--text)">{t('kycIdentity.face.introTitle')}</span>
          <span className="typo-body text-(--muted)">{t('kycIdentity.face.introDesc')}</span>
        </div>
      </ContentCard>
      {l.n > 0 && (
        <Alert variant="warning">
          <AlertTitle>{t('kycIdentity.face.attempt', { n: l.n + 1 })}</AlertTitle>
        </Alert>
      )}
    </FlowPage>
  );
}
