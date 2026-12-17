import type { LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import { CircleAlertIcon, LockIcon, OctagonAlertIcon, SearchIcon } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui';
import { cn } from '@/lib/utils';

export type StatusStateType = 'empty' | 'no-results' | 'error' | 'timeout' | 'forbidden';

export interface StatusStateProps {
  type: StatusStateType;
  /** 覆盖默认(已翻译)标题;传 `null` 整个去掉标题。 */
  title?: string | null;
  /** 覆盖默认(已翻译)描述。 */
  description?: string;
  /** 覆盖描述的排版(仪表盘卡片用 widget 注释样式)。 */
  descriptionClassName?: string;
  /** 覆盖默认图标。 */
  icon?: ReactNode;
  /**
   * 可选的行动按钮,以弱化按钮渲染;variant 默认 outline。
   * ghost 档文字固定为 --on-secondary,保持可点击感。
   */
  action?: { label: string; onClick: () => void; variant?: 'outline' | 'ghost' };
  /** error/timeout 态的便捷重试按钮(设了 `action` 时忽略)。 */
  onRetry?: () => void;
  className?: string;
}

const DEFAULT_ICON: Record<StatusStateType, LucideIcon> = {
  'empty': SearchIcon,
  'no-results': SearchIcon,
  'error': CircleAlertIcon,
  'timeout': OctagonAlertIcon,
  'forbidden': LockIcon,
};

/** 整块区域的占位:列表的空 / 无结果 / 错误 / 超时 / 无权限状态。 */
export function StatusState({ type, title, description, descriptionClassName, icon, action, onRetry, className }: StatusStateProps) {
  const { t } = useTranslation();
  const isError = type === 'error' || type === 'timeout';
  const DefaultIcon = DEFAULT_ICON[type];

  return (
    // 分三段:图标 / 文案组 / 动作。动作 mt-1.5 与图标 mb-4 一起定节奏,改时联动调整。
    <div role="status" className={cn('flex flex-col items-center justify-center py-12', className)}>
      <span className={cn('mb-4', isError ? 'text-(--danger)' : 'text-(--muted)')}>
        {icon ?? <DefaultIcon size={32} />}
      </span>
      <div className="flex flex-col items-center gap-1.5">
        {/* title={null} 时只留描述;标题用 16px,别升到 h5 抢页面标题 */}
        {title !== null && (
          <span className="font-semibold text-(--text) typo-body-lg">{title ?? t(`statusState.${type}.title`)}</span>
        )}
        {/* 排版类(字号/字色)是**二选一**不是叠加:`typo-body` 与 `typo-caption`、
            两个 `text-(--var)` 都是 tailwind-merge 判不了的冲突对,叠在一起谁赢要看
            样式表顺序。结构类(宽度/对齐)才一直在。 */}
        <span className={cn('max-w-sm text-center', descriptionClassName ?? 'typo-body text-(--muted)')}>
          {description ?? t(`statusState.${type}.description`)}
        </span>
      </div>
      {action
        ? (
            <Button
              // 显式 button:放在 <form> 里时,默认的 submit 会顺带把表单提交出去
              type="button"
              variant={action.variant ?? 'outline'}
              size="sm"
              // hover 也钉住颜色 —— ghost 自己的 hover 会把文字换成 `accent-foreground`。
              className={cn('mt-1.5', action.variant === 'ghost' && 'text-(--on-secondary) hover:text-(--on-secondary)')}
              onClick={action.onClick}
            >
              {action.label}
            </Button>
          )
        : onRetry
          ? (
              <Button type="button" variant="outline" size="sm" className="mt-1.5" onClick={onRetry}>
                {t('common.retry')}
              </Button>
            )
          : null}
    </div>
  );
}
