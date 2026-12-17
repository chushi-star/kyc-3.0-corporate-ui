import type { ReactNode, Ref } from 'react';
import { ChevronDownIcon } from 'lucide-react';
import { cn } from '@/lib/utils';

export interface SelectTriggerProps extends React.HTMLAttributes<HTMLButtonElement> {
  children?: ReactNode;
  placeholder?: ReactNode;
  leadingIcon?: ReactNode;
  open?: boolean;
  disabled?: boolean;
  error?: boolean;
  ref?: Ref<HTMLButtonElement>;
}

/** 固定高度与 `Input` 一致 —— 没有真实需求前不加尺寸档。 */
export function SelectTrigger({
  children,
  placeholder,
  leadingIcon,
  open = false,
  disabled = false,
  error = false,
  className,
  ref,
  ...props
}: SelectTriggerProps) {
  const hasValue = children != null && children !== '';

  // 边框粗细恒 1px —— 所有状态(default/hover/open/error/disabled)只变颜色,永不变粗。
  const ring = disabled
    ? 'shadow-[inset_0_0_0_1px_var(--border-strong)] cursor-not-allowed'
    : error
      ? open
        ? 'shadow-[inset_0_0_0_1px_var(--border-extrastrong)] cursor-pointer'
        : 'shadow-[inset_0_0_0_1px_var(--danger)] cursor-pointer'
      : open
        ? 'shadow-[inset_0_0_0_1px_var(--border-extrastrong)] cursor-pointer'
        : 'shadow-[inset_0_0_0_1px_var(--border-strong)] cursor-pointer hover:shadow-[inset_0_0_0_1px_var(--border-extrastrong)]';

  return (
    <button
      ref={ref}
      type="button"
      disabled={disabled}
      className={cn(
        'flex h-9 items-center gap-2 rounded-md px-3 text-left typo-body transition',
        disabled ? 'bg-(--surface-disabled) text-(--text-disabled)' : 'bg-transparent text-(--text)',
        ring,
        className,
      )}
      {...props}
    >
      {leadingIcon && <span className="inline-flex shrink-0 text-(--muted)">{leadingIcon}</span>}
      <span className={cn('min-w-0 flex-1 truncate', !hasValue && 'text-(--subtle)')}>
        {hasValue ? children : placeholder}
      </span>
      <ChevronDownIcon
        size={16}
        className={cn(
          'ml-auto shrink-0 transition-transform',
          disabled ? 'text-(--text-disabled)' : 'text-(--icon)',
          open && 'rotate-180',
        )}
      />
    </button>
  );
}
