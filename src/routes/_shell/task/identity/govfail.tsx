import { createFileRoute } from '@tanstack/react-router';
import { CircleAlertIcon } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { ContentCard, StatusState } from '@/components/common';
import { Button } from '@/components/ui';
import { useKyc } from '@/store';
import { FlowPage } from '../../components/flow-page';
import { useGo } from '../../utils/nav';

type Why = 'denied' | 'timeout';

export const Route = createFileRoute('/_shell/task/identity/govfail')({
  // 失败原因只是界面态,跟着地址走,不进 store
  validateSearch: (q: Record<string, unknown>): { why: Why } => ({ why: q.why === 'denied' ? 'denied' : 'timeout' }),
  component: Page,
});

const ROUTE = 'task/identity/govfail';

/**
 * 政府数字身份授权失败(PRD 2.5):明确告知原因,退回选择认证方式改用证件;也可以再试一次同一个数字身份。
 * 不因一次授权失败就卡住本模块。
 */
function Page() {
  const { t } = useTranslation();
  const s = useKyc();
  const go = useGo();
  const { why } = Route.useSearch();
  const sp = s.f.idType === 'singpass';
  const name = sp ? 'Singpass' : 'iAM Smart';

  return (
    <FlowPage
      route={ROUTE}
      title={t('kycIdentity.title')}
      back="task/identity"
      footer={(
        <>
          <Button size="lg" variant="outline" onClick={() => go('task/identity/express')}>{t('kycIdentity.gov.retry', { name })}</Button>
          <Button size="lg" onClick={() => go('task/identity')}>{t('kycIdentity.gov.another')}</Button>
        </>
      )}
    >
      <StatusState
        type="error"
        icon={<CircleAlertIcon size={40} />}
        title={t('kycIdentity.gov.failTitle', { name })}
        description={t(why === 'denied' ? 'kycIdentity.gov.denied' : 'kycIdentity.gov.timeout', { name })}
      />
      <ContentCard className="flex flex-col gap-1.5 px-4 py-3.5">
        <span className="typo-body font-semibold text-(--text)">{t('kycIdentity.gov.whatTitle')}</span>
        <span className="typo-body text-(--muted)">{t(sp ? 'kycIdentity.gov.whatSg' : 'kycIdentity.gov.whatHk', { name })}</span>
      </ContentCard>
    </FlowPage>
  );
}
