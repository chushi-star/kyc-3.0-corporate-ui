import type { VariantProps } from 'class-variance-authority';
import { cva } from 'class-variance-authority';
import { Slot } from 'radix-ui';
import * as React from 'react';

import { cn } from '@/lib/utils';
import { Spinner } from './spinner';

const buttonVariants = cva(
  'relative inline-flex shrink-0 cursor-pointer items-center justify-center gap-2 rounded-md typo-body font-bold whitespace-nowrap transition-all outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:pointer-events-none aria-invalid:border-destructive aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*=\'size-\'])]:size-4',
  {
    variants: {
      variant: {
        default: 'bg-primary text-primary-foreground hover:bg-primary/90 disabled:bg-(--surface-disabled) disabled:text-(--subtle) disabled:hover:bg-(--surface-disabled)',
        destructive:
          'bg-destructive text-white hover:bg-destructive/90 focus-visible:ring-destructive/20 disabled:bg-(--surface-disabled) disabled:text-(--subtle) disabled:hover:bg-(--surface-disabled) dark:bg-destructive/60 dark:focus-visible:ring-destructive/40',
        outline:
          'bg-transparent text-(--on-secondary) shadow-[inset_0_0_0_1px_var(--border-strong)] hover:shadow-[inset_0_0_0_2px_var(--accent)] disabled:text-(--subtle) disabled:shadow-[inset_0_0_0_1px_var(--surface-disabled)] disabled:hover:shadow-[inset_0_0_0_1px_var(--surface-disabled)]',
        subtle:
          'bg-transparent text-(--text) shadow-[inset_0_0_0_1px_var(--border-strong)] hover:bg-(--item-hover) disabled:text-(--subtle) disabled:shadow-[inset_0_0_0_1px_var(--surface-disabled)] disabled:hover:bg-transparent',
        secondary:
          'bg-secondary text-secondary-foreground shadow-[inset_0_0_0_1px_var(--accent-secondary-border)] hover:bg-secondary/80 disabled:bg-(--surface-disabled) disabled:text-(--subtle) disabled:shadow-none disabled:hover:bg-(--surface-disabled)',
        ghost:
          'text-(--text) hover:bg-accent hover:text-accent-foreground disabled:text-(--subtle) disabled:hover:bg-transparent dark:hover:bg-accent/50',
        link: 'text-primary underline-offset-4 hover:underline disabled:text-(--subtle) disabled:hover:no-underline',
        // 深色浮层(hover-card / tooltip)上的按钮;别用 outline / ghost,深字落黑底对比度不达标。
        inverse:
          'bg-background text-foreground hover:bg-background/85 disabled:bg-(--surface-disabled) disabled:text-(--subtle) disabled:hover:bg-(--surface-disabled)',
      },
      size: {
        'default': 'h-9 px-4 py-2 has-[>svg]:px-3',
        'xs': 'h-6 gap-1 px-2 typo-caption has-[>svg]:px-1.5 [&_svg:not([class*=\'size-\'])]:size-3',
        'sm': 'h-8 gap-1.5 px-3 has-[>svg]:px-2.5',
        'lg': 'h-10 px-6 has-[>svg]:px-4',
        'icon': 'size-9',
        'icon-xs': 'size-6 [&_svg:not([class*=\'size-\'])]:size-3',
        'icon-sm': 'size-8',
        'icon-lg': 'size-10',
      },
      pill: {
        true: 'rounded-full',
        false: '',
      },
    },
    compoundVariants: [
      // `link` is plain text — a pill radius has no visible effect, keep the base radius.
      { variant: 'link', pill: true, class: 'rounded-md' },
    ],
    defaultVariants: {
      variant: 'default',
      size: 'default',
      pill: false,
    },
  },
);

function Button({
  className,
  variant = 'default',
  size = 'default',
  pill = false,
  asChild = false,
  loading = false,
  disabled,
  children,
  onClick,
  ...props
}: React.ComponentProps<'button'>
  & VariantProps<typeof buttonVariants> & {
    asChild?: boolean;
    /**
     * Active-state spinner: keeps the variant fill, swaps content for a spinner, blocks interaction.
     * Not `disabled` (that would swap in the disabled fill and drop focus), so clicks — including the ones
     * Enter / Space and implicit form submit synthesize — are swallowed in `onClick` instead.
     */
    loading?: boolean;
  }) {
  const Comp = asChild ? Slot.Root : 'button';

  return (
    <Comp
      data-slot="button"
      data-variant={variant}
      data-size={size}
      data-loading={loading || undefined}
      aria-busy={loading || undefined}
      aria-disabled={loading || undefined}
      disabled={asChild ? undefined : disabled}
      onClick={(event: React.MouseEvent<HTMLButtonElement>) => {
        if (loading) {
          event.preventDefault();

          return;
        }
        onClick?.(event);
      }}
      className={cn(
        buttonVariants({ variant, size, pill, className }),
        // overflow-hidden:旋转中的 spinner 外接框会冒出按钮几像素,按钮贴着可滚动容器底边时会让滚动条随转动一闪一闪
        loading && 'pointer-events-none cursor-default overflow-hidden',
      )}
      {...props}
    >
      {loading && !asChild
        ? (
            <>
              <Spinner
                className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2"
                aria-hidden
              />
              <span className="invisible contents">{children}</span>
            </>
          )
        : children}
    </Comp>
  );
}

export { Button, buttonVariants };
