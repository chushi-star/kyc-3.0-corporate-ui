import { Switch as SwitchPrimitive } from 'radix-ui';
import * as React from 'react';

import { cn } from '@/lib/utils';

/** Track tints toward `--accent-hover` on hover in both states (on or off) — a real focus ring, not the inset-border trick `Input`/`Button` use. Single fixed size until a real use case needs more. */
function Switch({
  className,
  disabled,
  ...props
}: React.ComponentProps<typeof SwitchPrimitive.Root>) {
  return (
    <SwitchPrimitive.Root
      data-slot="switch"
      disabled={disabled}
      className={cn(
        'inline-flex h-5 w-9 shrink-0 items-center rounded-full outline-none transition-colors',
        'focus-visible:ring-2 focus-visible:ring-(--accent) focus-visible:ring-offset-2 focus-visible:ring-offset-background',
        disabled
          ? 'cursor-not-allowed bg-(--surface-disabled)'
          : 'cursor-pointer bg-(--border-strong) hover:bg-(--accent-hover) data-[state=checked]:bg-(--accent) data-[state=checked]:hover:bg-(--accent-hover)',
        className,
      )}
      {...props}
    >
      <SwitchPrimitive.Thumb
        data-slot="switch-thumb"
        className={cn(
          'pointer-events-none block size-3 rounded-full shadow-sm transition-transform data-[state=checked]:translate-x-5 data-[state=unchecked]:translate-x-1',
          disabled ? 'bg-(--subtle)' : 'bg-white',
        )}
      />
    </SwitchPrimitive.Root>
  );
}

export { Switch };
