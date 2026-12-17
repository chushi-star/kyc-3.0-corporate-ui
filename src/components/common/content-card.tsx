import type { ComponentProps, KeyboardEvent } from 'react';
import { cn } from '@/lib/utils';

/** 悬停抬升幅度,按卡片面积选(横条 sm、方卡 lg);可拖拽的卡用 none,缩放会与拖拽 transform 冲突。 */
export type CardHoverLift = 'none' | 'sm' | 'lg';

/** 悬停抬升 class 的唯一来源;无法用 ContentCard 的地方直接拼进 cn(),别手抄。 */
export const HOVER_LIFT: Record<CardHoverLift, string> = {
  none: '',
  sm: 'transition-all duration-300 hover:bg-(--surface-overlay) hover:shadow-(--shadow-card) hover:scale-[1.005] motion-reduce:hover:scale-100',
  lg: 'transition-all duration-300 hover:bg-(--surface-overlay) hover:shadow-(--shadow-card) hover:scale-[1.02] motion-reduce:hover:scale-100',
};

export interface ContentCardProps extends ComponentProps<'div'> {
  /** `panel`(默认)纵向堆叠面板;`row` 单行横排的可点击条。 */
  variant?: 'panel' | 'row';
  /** 悬停抬升,默认 none;与 onClick 自带的行悬停底色互斥。 */
  hoverLift?: CardHoverLift;
}

/** 通用带框容器;给了 onClick 才可点击并支持键盘激活。 */
export function ContentCard({ variant = 'panel', hoverLift = 'none', className, onClick, ...props }: ContentCardProps) {
  const interactive = !!onClick;

  return (
    <div
      onClick={onClick}
      {...(interactive && {
        role: 'button',
        tabIndex: 0,
        // 可聚焦就必须能键盘激活;Space 需 preventDefault 防页面滚动。
        onKeyDown: (e: KeyboardEvent<HTMLDivElement>) => {
          if (e.key !== 'Enter' && e.key !== ' ') {
            return;
          }
          e.preventDefault();
          onClick(e as unknown as Parameters<NonNullable<typeof onClick>>[0]);
        },
      })}
      className={cn(
        'rounded-lg border border-(--border) bg-(--surface)',
        variant === 'row' && 'flex min-h-14 items-center gap-3 px-4 py-3',
        interactive && 'cursor-pointer focus-visible:ring-2 focus-visible:ring-(--accent) focus-visible:outline-hidden',
        hoverLift === 'none'
          ? interactive && 'transition-colors hover:bg-(--item-hover-subtle)'
          : HOVER_LIFT[hoverLift],
        className,
      )}
      {...props}
    />
  );
}
