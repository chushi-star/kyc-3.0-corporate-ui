import { createFileRoute } from '@tanstack/react-router';
import { useTimeout } from 'ahooks';
import { useTranslation } from 'react-i18next';
import { Spinner } from '@/components/ui';
import { useFieldFx, useKycStore } from '@/store';
import { FlowPage } from '../../components';
import { useGo } from '../../utils';
import { coFillKeys, CORPPASS_MS, fillFromCorppass } from '../../utils/company';

export const Route = createFileRoute('/_shell/task/company/express')({
  component: Page,
});

const ROUTE = 'task/company/express';

/**
 * Corppass 授权中的过渡页(Corppass 通过 Singpass app 授权,同 Singpass 的全屏连接页)。
 * 模拟 1.6 秒后带回注册处信息回到公司信息页;中途离开本页就不再回填。
 */
function Page() {
  const { t } = useTranslation();
  const update = useKycStore(st => st.update);
  const go = useGo();
  const reveal = useFieldFx(st => st.reveal);

  // 离开本页时 useTimeout 自动清掉,不会在别的页面回填
  useTimeout(() => {
    update(fillFromCorppass);
    // 回到公司信息页时,带回来的字段逐格填入
    reveal(coFillKeys(false));
    go('task/company');
  }, CORPPASS_MS);

  return (
    <FlowPage route={ROUTE} title="" back="task/company">
      <div className="flex flex-col items-center gap-3 pt-20 text-center">
        <span className="flex size-14 items-center justify-center rounded-full bg-(--accent-subtle) text-(--accent)">
          <Spinner className="size-7" />
        </span>
        <h2 className="typo-h4 font-semibold text-(--text)">{t('kycCompany.express.title')}</h2>
        <p className="typo-body text-(--muted)">{t('kycCompany.express.desc')}</p>
      </div>
    </FlowPage>
  );
}
