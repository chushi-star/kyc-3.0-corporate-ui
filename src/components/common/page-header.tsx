import type { ReactNode } from 'react';
import { Link } from '@tanstack/react-router';
import { ChevronLeftIcon } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useWorkspaceBand } from '@/lib/use-workspace-band';
import { cn } from '@/lib/utils';

export interface PageHeaderProps {
  /** 设置后在标题**正上方**(同一左栏)渲染返回链接。 */
  backTo?: string;
  /** 按钮形态的返回(返回不是一个页面,而是页内退一步,如问卷回上一题);给了就不用 `backTo` */
  onBack?: () => void;
  /** 返回链接的 search params(如回到列表时恢复展开的那一行)。 */
  backSearch?: Record<string, unknown>;
  /** 返回链接的文案,渲染为「Back to {label}」;缺省时只剩一个箭头。 */
  backLabel?: string;
  /** 返回链接的整句文案(不套「Back to」模板),给了就优先于 `backLabel` */
  backText?: string;
  title: ReactNode;
  /** 紧跟标题右侧的小件(徽章等)。放在 `h1` **之外**,不进标题文本;标题过长时只截断标题。 */
  titleAddon?: ReactNode;
  subtitle?: ReactNode;
  /** 右对齐的动作区(按钮、菜单)。 */
  actions?: ReactNode;
  /** 标题行下方的额外内容(筛选、页签)。 */
  children?: ReactNode;
  className?: string;
}

export function PageHeader({
  backTo,
  onBack,
  backSearch,
  backLabel,
  backText,
  title,
  titleAddon,
  subtitle,
  actions,
  children,
  className,
}: PageHeaderProps) {
  const { t } = useTranslation();
  const compact = useWorkspaceBand() === 'drawer';

  return (
    <header className={className}>
      {/* 返回、标题、副标题同在左栏,间距不受 actions 高度影响;min-w-0 让 truncate 生效 */}
      {/* 手机形态看**工作区**(drawer 档,同外壳的页面边距 / 区块间距),不看窗口:开着 AgentX 把工作区挤窄时页头跟着正文一起收。同 1.0 */}
      <div className={cn('flex items-center justify-between gap-4', compact ? 'mt-5' : 'mt-10')}>
        <div className="flex min-w-0 flex-col">
          {onBack && (
            <button
              type="button"
              onClick={onBack}
              className="mb-1 inline-flex w-fit cursor-pointer items-center gap-0.5 self-start typo-body text-(--muted) transition-colors hover:text-(--text)"
            >
              <ChevronLeftIcon className="size-4 shrink-0" />
              {(backText || backLabel) && <span className="truncate">{backText ?? t('common.backTo', { label: backLabel })}</span>}
            </button>
          )}
          {!onBack && backTo && (
            <Link
              to={backTo}
              search={backSearch}
              className="mb-1 inline-flex w-fit items-center gap-0.5 self-start typo-body text-(--muted) transition-colors hover:text-(--text)"
            >
              <ChevronLeftIcon className="size-4 shrink-0" />
              {(backText || backLabel) && <span className="truncate">{backText ?? t('common.backTo', { label: backLabel })}</span>}
            </Link>
          )}
          {titleAddon
            ? (
                <div className="flex min-w-0 items-center gap-2">
                  {/* 有 addon 时标题不换行,长了截断 —— 换行会让 addon 落到第二行末尾,和标题脱节。 */}
                  <h1 className="truncate font-bold text-(--text) typo-h3">{title}</h1>
                  {titleAddon}
                </div>
              )
            // 不截断:截断了用户不知道这一页在干什么;窄屏换行并降一档
            : <h1 className={cn('font-bold break-words text-(--text) typo-h3', compact && 'typo-h4')}>{title}</h1>}
          {subtitle && (
            typeof subtitle === 'string'
              ? <p className={cn('max-w-3xl text-(--muted) typo-body', compact && 'hidden')}>{subtitle}</p>
              : <div className={cn('max-w-3xl text-(--muted) typo-body', compact && 'hidden')}>{subtitle}</div>
          )}
        </div>

        {actions && (
          <div className="flex shrink-0 items-center gap-2">{actions}</div>
        )}
      </div>

      {children && <div className="mt-4 space-y-3">{children}</div>}
    </header>
  );
}
