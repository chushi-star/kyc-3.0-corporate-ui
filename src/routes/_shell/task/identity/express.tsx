import { createFileRoute, useNavigate } from '@tanstack/react-router';
import { useTimeout } from 'ahooks';
import { useTranslation } from 'react-i18next';
import { Button, Spinner } from '@/components/ui';
import { useKyc, useKycStore } from '@/store';
import { FlowPage } from '../../components/flow-page';
import { DemoStrip } from '../../components/identity-parts';
import { readId } from '../../utils/identity';
import { useGo } from '../../utils/nav';

export const Route = createFileRoute('/_shell/task/identity/express')({
  component: Page,
});

const ROUTE = 'task/identity/express';
/** 模拟政府授权要多久(ms,同 demo) */
const AUTH_MS = 1700;

/**
 * Singpass / iAM Smart 授权中的过渡页。到时间就读取政府记录、进确认页;
 * 演示控制可以模拟客户拒绝 / 超时,走失败分支 —— 离开本页即取消这次的成功回调(demo 的 govTok)。
 */
function Page() {
  const { t } = useTranslation();
  const s = useKyc();
  const update = useKycStore(st => st.update);
  const go = useGo();
  const navigate = useNavigate();
  const name = s.f.idType === 'singpass' ? 'Singpass' : 'iAM Smart';

  useTimeout(() => {
    let next = '';
    update((d) => {
      next = readId(d);
    });
    go(next);
  }, AUTH_MS);

  const fail = (why: 'denied' | 'timeout') => void navigate({ to: '/task/identity/govfail', search: { why } });

  return (
    <FlowPage route={ROUTE} title={t('kycIdentity.title')} back="task/identity">
      <div className="flex flex-col items-center gap-3 py-16 text-center">
        {/* 同结果页头部的尺寸:圆底 56 / 图标 28 */}
        <span className="flex size-14 items-center justify-center rounded-full bg-(--accent-subtle) text-(--accent)">
          <Spinner className="size-7" />
        </span>
        <h2 className="typo-h4 font-semibold text-(--text)">{t('kycIdentity.gov.connecting', { name })}</h2>
        <p className="typo-body text-(--muted)">{t('kycIdentity.gov.approve', { name })}</p>
      </div>
      <DemoStrip>
        <Button size="xs" variant="outline" onClick={() => fail('denied')}>{t('kycIdentity.demo.govDenied')}</Button>
        <Button size="xs" variant="outline" onClick={() => fail('timeout')}>{t('kycIdentity.demo.govTimeout')}</Button>
      </DemoStrip>
    </FlowPage>
  );
}
