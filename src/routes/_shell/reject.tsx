import { createFileRoute } from '@tanstack/react-router';
import { BanIcon, PencilIcon } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { ContentCard } from '@/components/common';
import { Button } from '@/components/ui';
import { useKyc } from '@/store';
import { HomeLink, PostPage, ResultHero, SupportCard } from './components/post-layout';
import { useGo } from './utils';

export const Route = createFileRoute('/_shell/reject')({
  component: Reject,
});

/** `rej.msg` 存的是原因代码;认不出的代码给通用的一句 */
const REASON_KEY: Record<string, string> = {
  ownership: 'kycPost.reject.msg.ownership',
  underage: 'kycPost.reject.msg.underage',
};

/** 不受理:说明原因;填错了的可以回到出问题的那一页改 */
function Reject() {
  const { t } = useTranslation();
  const s = useKyc();
  const go = useGo();
  const rej = s.rej;

  return (
    <PostPage>
      <ResultHero icon={BanIcon} tone="danger" title={t('kycPost.reject.title')}>
        <span>{t(REASON_KEY[rej?.msg ?? ''] ?? 'kycPost.reject.msg.other')}</span>
      </ResultHero>
      {/* 同审核状态页:可做的事拼成一个框(改资料 / 联系客服),返回首页是下面的文字链接 */}
      <ContentCard className="flex flex-col divide-y divide-(--border) overflow-hidden p-0">
        <div className="flex flex-wrap items-center gap-3 px-4 py-3.5">
          <span className="flex size-10 shrink-0 items-center justify-center rounded-md bg-(--fill) text-(--icon)">
            <PencilIcon className="size-5" aria-hidden />
          </span>
          <span className="flex min-w-0 flex-1 basis-48 flex-col">
            <span className="typo-body font-semibold text-(--text)">{t('kycPost.reject.wrong')}</span>
            <span className="typo-caption text-(--muted)">{t('kycPost.reject.wrongDesc')}</span>
          </span>
          <Button variant="outline" size="sm" className="shrink-0" onClick={() => go(rej?.back || 'basics')}>{t('kycPost.reject.edit')}</Button>
        </div>
        <SupportCard bare />
      </ContentCard>
      <HomeLink />
    </PostPage>
  );
}
