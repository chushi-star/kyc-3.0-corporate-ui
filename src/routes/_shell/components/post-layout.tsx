import type { LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import { ChevronRightIcon, MailIcon } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { ContentCard, PageHeader } from '@/components/common';
import { cn } from '@/lib/utils';
import { useGo } from '../utils/nav';
import { StepFooter } from './flow-page';

interface PostPageProps {
  title?: ReactNode;
  subtitle?: ReactNode;
  /** 返回到哪一页(规则层路由名) */
  back?: string;
  footer?: ReactNode;
  children: ReactNode;
}

/**
 * 提交后各页(提交成功 / 审核状态 / 补件 / 不受理)的骨架:不在开户流程里,所以没有进度条和清单按钮,
 * 其余(页头、正文宽度、吸底操作栏 StepFooter)与 FlowPage 一致。
 * 不直接用 FlowPage:它的清单按钮只看「服务选完没有」,在流程外的页面也会出现。
 */
export function PostPage({ title, subtitle, back, footer, children }: PostPageProps) {
  return (
    <div className="flex flex-1 flex-col">
      <div className="mx-auto w-full max-w-3xl flex-1 px-6 pb-12 @max-3xl:px-4">
        {title ? <PageHeader title={title} subtitle={subtitle} /> : <div className="h-10" />}
        <div className="mt-6 flex flex-col gap-5">{children}</div>
      </div>
      <StepFooter back={back}>{footer}</StepFooter>
    </div>
  );
}

/** 结果页 / 状态页的主视觉:大图标 + 标题 + 说明,居中(同落地页) */
const HERO_TONE = {
  success: 'bg-(--success-bg) text-(--success)',
  danger: 'bg-(--danger-bg) text-(--danger)',
  warning: 'bg-(--warning-bg) text-(--warning)',
  accent: 'bg-(--accent-subtle) text-(--accent)',
} as const;

export function ResultHero({ icon: Icon, tone, title, children }: { icon: LucideIcon; tone: keyof typeof HERO_TONE; title: ReactNode; children?: ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-3 py-6 text-center">
      <span className={cn('flex size-14 items-center justify-center rounded-full', HERO_TONE[tone])}>
        <Icon className="size-7" aria-hidden />
      </span>
      <h1 className="typo-h3 font-bold text-(--text) @max-3xl:typo-h4">{title}</h1>
      {children && <div className="flex max-w-md flex-col typo-body text-(--description)">{children}</div>}
    </div>
  );
}

/** 一行可点的卡片:图标 + 标题 / 副标题 + 右箭头(联系客服、追加服务) */
export function RowCard({ icon: Icon, title, desc, onClick }: { icon: LucideIcon; title: ReactNode; desc?: ReactNode; onClick: () => void }) {
  return (
    <ContentCard variant="row" onClick={onClick}>
      <span className="flex size-10 shrink-0 items-center justify-center rounded-md bg-(--fill) text-(--icon)">
        <Icon className="size-5" aria-hidden />
      </span>
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="typo-body font-semibold text-(--text)">{title}</span>
        {desc && <span className="truncate typo-caption text-(--muted)">{desc}</span>}
      </span>
      <ChevronRightIcon className="size-5 shrink-0 text-(--icon)" aria-hidden />
    </ContentCard>
  );
}

// 客服邮箱不翻译
const SUPPORT_EMAIL = 'support@alphaladder.com';

/** 结果页底部的「返回首页」:次要动作,居中文字链接(不进底栏) */
export function HomeLink() {
  const { t } = useTranslation();
  const go = useGo();

  return (
    <div className="mt-3 flex justify-center">
      <button type="button" className="cursor-pointer typo-body font-semibold text-(--accent) transition-colors hover:text-(--accent-hover)" onClick={() => go('home')}>
        {t('kycPost.submitted.home')}
      </button>
    </div>
  );
}

/**
 * 联系客服(demo 的 supportCard;演示里只提示「正在打开邮件」)。
 * `bare`:不自带卡片,作为别的框里的一行(审核状态页和时间轴拼成一个框)。
 */
export function SupportCard({ bare }: { bare?: boolean }) {
  const { t } = useTranslation();
  const open = () => toast.info(t('kycPost.support.toast', { email: SUPPORT_EMAIL }), { id: 'kyc-support' });
  if (!bare)
    return <RowCard icon={MailIcon} title={t('kycPost.support.title')} desc={SUPPORT_EMAIL} onClick={open} />;

  return (
    <button type="button" onClick={open} className="flex w-full cursor-pointer items-center gap-3 px-4 py-3.5 text-left transition-colors hover:bg-(--item-hover-subtle)">
      <span className="flex size-10 shrink-0 items-center justify-center rounded-md bg-(--fill) text-(--icon)">
        <MailIcon className="size-5" aria-hidden />
      </span>
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="typo-body font-semibold text-(--text)">{t('kycPost.support.title')}</span>
        <span className="truncate typo-caption text-(--muted)">{SUPPORT_EMAIL}</span>
      </span>
      <ChevronRightIcon className="size-5 shrink-0 text-(--icon)" aria-hidden />
    </button>
  );
}
