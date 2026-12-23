import { createFileRoute } from '@tanstack/react-router';
import { CircleAlertIcon, RotateCcwIcon, ScanFaceIcon } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { ContentCard, IconTile, StatusState } from '@/components/common';
import { Button } from '@/components/ui';
import { useKyc, useKycStore } from '@/store';
import { FlowPage } from '../../../components/flow-page';
import { DemoStrip } from '../../../components/identity-parts';
import { finishIdentity } from '../../../utils/identity';
import { useGo } from '../../../utils/nav';

export const Route = createFileRoute('/_shell/task/identity/face/')({
  component: Page,
});

const ROUTE = 'task/identity/face';

/**
 * 活体检测说明页(进厂商页面之前那一屏)。哪家厂商由 Vision X 定,本端不选、不显示。
 * 厂商回传失败后这里变成失败态(12-15 决定:一次即终态,不计次、不换厂商、不给重试入口);
 * 失败不阻塞提交,提交后由人工审核;Continue 即结束本人核验。
 * 12-23(ONB-01 v0.21 §2.4):因技术原因没能发起(拿不到厂商链接、接口报错或超时、厂商页打不开)不算失败 ——
 * 系统先自动重试一次，仍不行就停在这里，给「重新识别」按钮，不限次数。演示控制里模拟这一情况。
 */
function Page() {
  const { t } = useTranslation();
  const s = useKyc();
  const update = useKycStore(st => st.update);
  const go = useGo();
  const l = s.lv;
  const back = s.ret || 'task/identity/confirm';
  const [startErr, setStartErr] = useState(false);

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
      </FlowPage>
    );
  }

  if (startErr) {
    return (
      <FlowPage
        route={ROUTE}
        title={t('kycIdentity.lv.title')}
        back={back}
        footer={(
          <Button size="lg" onClick={() => go('task/identity/face/vendor')}>
            <RotateCcwIcon />
            {t('kycIdentity.face.retry')}
          </Button>
        )}
      >
        <StatusState
          type="error"
          icon={<CircleAlertIcon size={40} />}
          title={t('kycIdentity.face.startErrTitle')}
          description={t('kycIdentity.face.startErrDesc')}
        />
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
      <DemoStrip>
        <Button size="xs" variant="outline" onClick={() => setStartErr(true)}>{t('kycIdentity.demo.lvStartErr')}</Button>
      </DemoStrip>
    </FlowPage>
  );
}
