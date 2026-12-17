import { CheckIcon } from 'lucide-react';
import { Checkbox as CheckboxPrimitive } from 'radix-ui';
import * as React from 'react';

import { cn } from '@/lib/utils';

/** Filled-square checked state — same recipe as `RadioGroupItem` (real border + accent fill), not the inset-shadow trick `Input`/`SelectTrigger` use; that trick reads poorly at this size. */
function Checkbox({
  className,
  checked,
  disabled,
  ...props
}: React.ComponentProps<typeof CheckboxPrimitive.Root>) {
  return (
    <CheckboxPrimitive.Root
      data-slot="checkbox"
      checked={checked}
      disabled={disabled}
      className={cn(
        'peer size-4 shrink-0 rounded-sm outline-none transition-colors',
        'focus-visible:ring-2 focus-visible:ring-(--accent) focus-visible:ring-offset-2 focus-visible:ring-offset-background',
        disabled
          ? 'cursor-not-allowed border-0 bg-(--surface-disabled)'
          // Hover only thickens the border pre-check (invites the click). Once checked/indeterminate the
          // border must stay a fixed width — the checkmark nearly fills the box, so any width change on
          // hover shrinks its content box and visibly shifts the icon.
          : 'cursor-pointer border border-(--border-strong) bg-(--surface) data-[state=unchecked]:hover:border-2 data-[state=unchecked]:hover:border-(--border-extrastrong) data-[state=checked]:border-(--accent) data-[state=checked]:bg-(--accent) data-[state=indeterminate]:border-(--accent) data-[state=indeterminate]:bg-(--accent)',
        // 报错态(必勾没勾):红边,勾上后照常变强调色
        !disabled && 'aria-invalid:data-[state=unchecked]:border-(--danger)',
        className,
      )}
      {...props}
    >
      <CheckboxPrimitive.Indicator
        data-slot="checkbox-indicator"
        className={cn('grid place-content-center transition-none', disabled ? 'text-(--subtle)' : 'text-(--on-primary)')}
      >
        {checked === 'indeterminate'
          ? <span className="h-0.5 w-2.5 rounded-full bg-current" />
          : <CheckIcon className="size-3.5" />}
      </CheckboxPrimitive.Indicator>
    </CheckboxPrimitive.Root>
  );
}

export { Checkbox };
