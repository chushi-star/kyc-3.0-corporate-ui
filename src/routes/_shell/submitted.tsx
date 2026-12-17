import { createFileRoute } from '@tanstack/react-router';
import { CircleCheckIcon } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { ContentCard, DetailList, DetailRow } from '@/components/common';
import { Button } from '@/components/ui';
import { useKyc } from '@/store';
import { PostPage, ResultHero } from './components/post-layout';
import { useGo } from './utils';

export const Route = createFileRoute('/_shell/submitted')({
  component: Submitted,
});

/** 提交成功:申请编号与提交时间;主按钮去看进度(居中,同落地页),回首页是下面的文字链接 */
function Submitted() {
  const { t } = useTranslation();
  const s = useKyc();
  const go = useGo();

  return (
    <PostPage>
      <ResultHero icon={CircleCheckIcon} tone="success" title={t('kycPost.submitted.title')}>
        <span>{t('kycPost.submitted.notify')}</span>
        <span>{t('kycPost.submitted.usually')}</span>
      </ResultHero>
      <ContentCard className="px-4 py-1">
        <DetailList bordered={false}>
          {s.ref && <DetailRow label={t('kycPost.submitted.ref')} value={s.ref} copyText={s.ref} />}
          {s.subAt && <DetailRow label={t('kycPost.submitted.at')} value={s.subAt} />}
        </DetailList>
      </ContentCard>
      {/* 同落地页:主按钮居中加大,不进底栏;回首页是次要动作,用文字链接放在下面 */}
      <div className="mt-3 flex flex-col items-center gap-4">
        <Button size="lg" className="h-12 min-w-64 px-10 typo-body-lg font-semibold" onClick={() => go('status')}>{t('kycPost.submitted.track')}</Button>
        <button type="button" className="cursor-pointer typo-body font-semibold text-(--accent) transition-colors hover:text-(--accent-hover)" onClick={() => go('home')}>
          {t('kycPost.submitted.home')}
        </button>
      </div>
    </PostPage>
  );
}
