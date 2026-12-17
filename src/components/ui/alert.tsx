import type { VariantProps } from 'class-variance-authority';
import { cva } from 'class-variance-authority';
import * as React from 'react';

import { cn } from '@/lib/utils';

const alertVariants = cva(
  'relative grid w-full grid-cols-[0_1fr] items-start gap-y-0.5 rounded-lg border px-4 py-3 text-sm has-[>svg]:grid-cols-[calc(var(--spacing)*4)_1fr] has-[>svg]:gap-x-3 [&>svg]:size-4 [&>svg]:translate-y-0.5 [&>svg]:text-current',
  {
    variants: {
      // default = CdsNotificationBar "neutral" tone, destructive = "danger" tone —
      // both soft fill, no border. outline/primary/info/success/warning fill out
      // the rest of the tone set (soft fill, no border; outline = border only, no fill).
      variant: {
        default: 'border-transparent bg-(--neutral-bg) text-(--text)',
        destructive: 'border-transparent bg-(--danger-bg) text-(--danger-text)',
        outline: 'border-(--border) bg-transparent text-(--text)',
        primary: 'border-transparent bg-(--accent-subtle) text-(--accent-text)',
        info: 'border-transparent bg-(--info-bg) text-(--info)',
        success: 'border-transparent bg-(--success-bg) text-(--success-text)',
        warning: 'border-transparent bg-(--warning-bg) text-(--warning-text)',
      },
    },
    defaultVariants: {
      variant: 'default',
    },
  },
);

function Alert({
  className,
  variant,
  ...props
}: React.ComponentProps<'div'> & VariantProps<typeof alertVariants>) {
  return (
    <div
      data-slot="alert"
      role="alert"
      className={cn(alertVariants({ variant }), className)}
      {...props}
    />
  );
}

function AlertTitle({ className, ...props }: React.ComponentProps<'div'>) {
  return (
    <div
      data-slot="alert-title"
      className={cn(
        'col-start-2 line-clamp-1 min-h-4 font-medium tracking-tight',
        className,
      )}
      {...props}
    />
  );
}

function AlertDescription({
  className,
  ...props
}: React.ComponentProps<'div'>) {
  return (
    <div
      data-slot="alert-description"
      className={cn(
        'col-start-2 grid justify-items-start gap-1 text-sm text-muted-foreground [&_p]:leading-relaxed',
        className,
      )}
      {...props}
    />
  );
}

export { Alert, AlertDescription, AlertTitle };
