import type { ReactNode } from 'react';
import { Badge } from '@/components/ui';
import { cn } from '@/lib/utils';

export type BadgeTone = 'neutral' | 'primary' | 'success' | 'warning' | 'danger' | 'info';
export type BadgeSize = 'xs' | 'sm' | 'md';

// 每档 tone 一套配方:浅色底、无边框、`--description` 弱化文字。
const TONE_BG: Record<BadgeTone, string> = {
  neutral: 'bg-(--neutral-bg)',
  primary: 'bg-(--primary-bg)',
  success: 'bg-(--success-bg)',
  warning: 'bg-(--warning-bg)',
  danger: 'bg-(--danger-bg)',
  info: 'bg-(--info-bg)',
};

/**
 * `xs` 对应 shadcn Badge 的 sm 变体,给极小卡片用。
 * xs 用音阶最小的 typo-micro(10px),和底层 shadcn Badge 的 sm 同一档。别用到正文。
 */
const SIZE: Record<BadgeSize, string> = {
  xs: 'px-1.5 py-0 typo-micro',
  sm: 'px-2 py-0.5',
  md: 'px-2 py-1',
};

export interface AppBadgeProps {
  tone?: BadgeTone;
  size?: BadgeSize;
  /** 前置图标,继承徽标的弱化文字色。 */
  icon?: ReactNode;
  className?: string;
  children?: ReactNode;
}

/**
 * 分类 / 角色 / 状态标签(浅底无边框胶囊)。包一层未改动的 shadcn `Badge`,套上项目的 tone 色阶,
 * 调用方不再手拼 `bg-(--x-bg) text-… border-…`。同族:`StatusTag`(圆点/菱形)、`CountBadge`(计数)。
 */
export function AppBadge({ tone = 'neutral', size = 'md', icon, className, children }: AppBadgeProps) {
  return (
    <Badge
      className={cn(
        'gap-1 border-transparent font-semibold text-(--description)',
        TONE_BG[tone],
        SIZE[size],
        className,
      )}
    >
      {icon && <span className="inline-flex shrink-0 items-center [&>svg]:size-3.5">{icon}</span>}
      {children}
    </Badge>
  );
}
