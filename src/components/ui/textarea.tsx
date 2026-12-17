import * as React from 'react';

import { cn } from '@/lib/utils';

/** Same inset-box-shadow border recipe as `Input` — see its comment for the state matrix. */
function Textarea({ className, disabled, 'aria-invalid': ariaInvalid, ...props }: React.ComponentProps<'textarea'>) {
  const invalid = ariaInvalid === true || ariaInvalid === 'true';

  const ring = disabled
    ? 'shadow-[inset_0_0_0_1px_var(--border-strong)]'
    : invalid
      ? 'shadow-[inset_0_0_0_1px_var(--danger)] focus-visible:shadow-[inset_0_0_0_1px_var(--border-extrastrong)]'
      : 'shadow-[inset_0_0_0_1px_var(--border-strong)] hover:shadow-[inset_0_0_0_1px_var(--border-extrastrong)] focus-visible:shadow-[inset_0_0_0_1px_var(--border-extrastrong)]';

  return (
    <textarea
      disabled={disabled}
      aria-invalid={ariaInvalid}
      data-slot="textarea"
      className={cn(
        'flex field-sizing-content min-h-16 w-full rounded-md bg-transparent px-3 py-2 typo-body-lg text-(--text) outline-none transition-shadow placeholder:text-(--subtle) disabled:cursor-not-allowed disabled:bg-(--surface-disabled) disabled:text-(--text-disabled) md:typo-body',
        ring,
        className,
      )}
      {...props}
    />
  );
}

export { Textarea };
