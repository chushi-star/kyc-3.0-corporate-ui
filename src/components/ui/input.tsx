import * as React from 'react';

import { cn } from '@/lib/utils';

/**
 * Height scale. `default` (h-9) is the app-wide form size; `lg` (h-11) is the
 * 44px touch-target size for focused single-purpose forms (login, OTP, onboarding).
 * Only the height differs — both sizes step 16px → 14px at `md` (16px on mobile
 * keeps iOS from zooming on focus), so desktop form text is 14px app-wide.
 */
const inputSizeClasses = {
  default: 'h-9 typo-body-lg md:typo-body',
  lg: 'h-11 typo-body-lg md:typo-body',
} as const;

type InputSize = keyof typeof inputSizeClasses;

/**
 * Border is an inset box-shadow ring (not a real border), always 1px — only the
 * colour shifts by state, the width never changes, so content never moves.
 * Matches Button/SelectTrigger:
 * - normal: strong → extrastrong on hover/focus
 * - invalid: danger (no hover) → extrastrong on focus (clears once active)
 * - disabled: strong, no hover/focus change
 */
function Input({ className, type, size = 'default', disabled, 'aria-invalid': ariaInvalid, ...props }: Omit<React.ComponentProps<'input'>, 'size'> & {
  /** Height variant — `default` 36px, `lg` 44px. Native numeric `size` is not forwarded. */
  size?: InputSize;
}) {
  const invalid = ariaInvalid === true || ariaInvalid === 'true';

  const ring = disabled
    ? 'shadow-[inset_0_0_0_1px_var(--border-strong)]'
    : invalid
      ? 'shadow-[inset_0_0_0_1px_var(--danger)] focus-visible:shadow-[inset_0_0_0_1px_var(--border-extrastrong)]'
      : 'shadow-[inset_0_0_0_1px_var(--border-strong)] hover:shadow-[inset_0_0_0_1px_var(--border-extrastrong)] focus-visible:shadow-[inset_0_0_0_1px_var(--border-extrastrong)]';

  return (
    <input
      type={type}
      disabled={disabled}
      aria-invalid={ariaInvalid}
      data-slot="input"
      data-size={size}
      className={cn(
        'w-full min-w-0 rounded-md bg-transparent px-3 py-1 text-(--text) outline-none transition-shadow selection:bg-primary selection:text-primary-foreground file:inline-flex file:h-7 file:border-0 file:bg-transparent file:typo-body file:font-medium file:text-(--text) placeholder:text-(--subtle) disabled:cursor-not-allowed disabled:bg-(--surface-disabled) disabled:text-(--text-disabled)',
        inputSizeClasses[size],
        ring,
        className,
      )}
      {...props}
    />
  );
}

export type { InputSize };
export { Input };
