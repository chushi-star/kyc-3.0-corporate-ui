import type { VariantProps } from 'class-variance-authority';
import { cva } from 'class-variance-authority';
import * as React from 'react';

import { cn } from '@/lib/utils';
import { Button } from './button';
import { Input } from './input';
import { Textarea } from './textarea';

/**
 * Height variant for the whole group. Set once on `InputGroup`; the inner control
 * and the addons read it from context so a group can never end up half-sized.
 * Mirrors `Input`'s scale — `default` 36px, `lg` 44px.
 */
type InputGroupSize = 'default' | 'lg';

const InputGroupSizeContext = React.createContext<InputGroupSize>('default');

/**
 * Composes one input with its inline addons (icon / text / button) into a single
 * bordered control — border, focus ring and error ring live on this wrapper, not
 * on the inner `InputGroupInput`. `align` also supports `block-start` / `block-end`
 * to stack a full row above/below the input inside the same frame.
 */
/**
 * Same inset-box-shadow border recipe as `Input` (see its comment), applied to the
 * wrapper instead of the inner control — the inner `InputGroupInput`/`InputGroupTextarea`
 * cancel their own ring so only this frame shows one border for the whole group.
 * State is read off the inner control via `:has()` since the wrapper doesn't own it.
 */
function InputGroup({ className, size = 'default', ...props }: React.ComponentProps<'div'> & {
  /** Height variant applied to the frame, the inner control and the addons. */
  size?: InputGroupSize;
}) {
  return (
    <InputGroupSizeContext value={size}>
      <div
        data-slot="input-group"
        data-size={size}
        role="group"
        className={cn(
          'group/input-group relative flex w-full items-center rounded-md bg-transparent shadow-[inset_0_0_0_1px_var(--border-strong)] outline-none transition-shadow',
          'min-w-0 has-[>textarea]:h-auto',
          size === 'lg' ? 'h-11' : 'h-9',

          'has-[>[data-align=inline-start]]:[&>input]:pl-2',
          'has-[>[data-align=inline-end]]:[&>input]:pr-2',
          'has-[>[data-align=block-start]]:h-auto has-[>[data-align=block-start]]:flex-col has-[>[data-align=block-start]]:[&>input]:pb-3',
          'has-[>[data-align=block-end]]:h-auto has-[>[data-align=block-end]]:flex-col has-[>[data-align=block-end]]:[&>input]:pt-3',

          'hover:shadow-[inset_0_0_0_1px_var(--border-extrastrong)]',
          'has-[[data-slot=input-group-control]:focus-visible]:shadow-[inset_0_0_0_1px_var(--border-extrastrong)]',

          'has-[[data-slot][aria-invalid=true]]:shadow-[inset_0_0_0_1px_var(--danger)]',
          'has-[[data-slot][aria-invalid=true]]:has-[[data-slot=input-group-control]:focus-visible]:shadow-[inset_0_0_0_1px_var(--border-extrastrong)]',

          'has-[[data-slot=input-group-control]:disabled]:cursor-not-allowed has-[[data-slot=input-group-control]:disabled]:bg-(--surface-disabled) has-[[data-slot=input-group-control]:disabled]:text-(--text-disabled) has-[[data-slot=input-group-control]:disabled]:shadow-[inset_0_0_0_1px_var(--border-strong)]',

          className,
        )}
        {...props}
      />
    </InputGroupSizeContext>
  );
}

const inputGroupAddonVariants = cva(
  'flex h-auto cursor-text items-center justify-center gap-2 py-1.5 font-medium text-(--subtle) select-none group-has-[[data-slot=input-group-control]:disabled]/input-group:opacity-50 [&>kbd]:rounded-md',
  {
    variants: {
      /** Follows the group's height variant so the addon text/icons match the control. */
      size: {
        default: 'typo-body [&>svg:not([class*=\'size-\'])]:size-4',
        lg: 'typo-body-lg md:typo-body [&>svg:not([class*=\'size-\'])]:size-5',
      },
      align: {
        // 负边距只给自带内距的 InputGroupButton(带 data-size);普通 <button> 文字链(赎回的 All)被拉过去会贴边
        'inline-start':
          'order-first pl-3 has-[>button[data-size]]:ml-[-0.45rem] has-[>kbd]:ml-[-0.35rem]',
        'inline-end':
          'order-last pr-3 has-[>button[data-size]]:mr-[-0.45rem] has-[>kbd]:mr-[-0.35rem]',
        'block-start':
          'order-first w-full justify-start px-3 pt-3 group-has-[>input]/input-group:pt-2.5 [.border-b]:pb-3',
        'block-end':
          'order-last w-full justify-start px-3 pb-3 group-has-[>input]/input-group:pb-2.5 [.border-t]:pt-3',
      },
    },
    defaultVariants: {
      size: 'default',
      align: 'inline-start',
    },
  },
);

function InputGroupAddon({
  className,
  align = 'inline-start',
  ...props
}: React.ComponentProps<'div'> & Omit<VariantProps<typeof inputGroupAddonVariants>, 'size'>) {
  const size = React.use(InputGroupSizeContext);

  return (
    <div
      role="group"
      data-slot="input-group-addon"
      data-align={align}
      className={cn(inputGroupAddonVariants({ size, align }), className)}
      onClick={(e) => {
        if ((e.target as HTMLElement).closest('button'))
          return;

        e.currentTarget.parentElement?.querySelector('input')?.focus();
      }}
      {...props}
    />
  );
}

const inputGroupButtonVariants = cva(
  'flex items-center gap-2 typo-body shadow-none',
  {
    variants: {
      size: {
        'xs': 'h-6 gap-1 rounded-md px-2 has-[>svg]:px-2 [&_svg:not([class*=\'size-\'])]:size-3.5',
        'sm': 'h-8 gap-1.5 rounded-md px-2.5 has-[>svg]:px-2.5',
        'icon-xs':
          'size-6 rounded-md p-0 has-[>svg]:p-0',
        'icon-sm': 'size-8 p-0 has-[>svg]:p-0',
      },
    },
    defaultVariants: {
      size: 'xs',
    },
  },
);

function InputGroupButton({
  className,
  type = 'button',
  variant = 'ghost',
  size = 'xs',
  ...props
}: Omit<React.ComponentProps<typeof Button>, 'size'>
  & VariantProps<typeof inputGroupButtonVariants>) {
  return (
    <Button
      type={type}
      data-size={size}
      variant={variant}
      className={cn(inputGroupButtonVariants({ size }), className)}
      {...props}
    />
  );
}

function InputGroupText({ className, ...props }: React.ComponentProps<'span'>) {
  const size = React.use(InputGroupSizeContext);

  return (
    <span
      className={cn(
        'flex items-center gap-2 text-(--muted) [&_svg]:pointer-events-none',
        size === 'lg'
          ? 'typo-body-lg md:typo-body [&_svg:not([class*=\'size-\'])]:size-5'
          : 'typo-body [&_svg:not([class*=\'size-\'])]:size-4',
        className,
      )}
      {...props}
    />
  );
}

function InputGroupInput({
  className,
  ...props
}: Omit<React.ComponentProps<typeof Input>, 'size'>) {
  const size = React.use(InputGroupSizeContext);

  return (
    <Input
      data-slot="input-group-control"
      size={size}
      className={cn(
        'flex-1 rounded-none bg-transparent shadow-none hover:shadow-none focus-visible:shadow-none disabled:bg-transparent disabled:shadow-none',
        className,
      )}
      {...props}
    />
  );
}

function InputGroupTextarea({
  className,
  ...props
}: React.ComponentProps<'textarea'>) {
  return (
    <Textarea
      data-slot="input-group-control"
      className={cn(
        'flex-1 resize-none rounded-none bg-transparent py-3 shadow-none hover:shadow-none focus-visible:shadow-none disabled:bg-transparent disabled:shadow-none',
        className,
      )}
      {...props}
    />
  );
}

export type { InputGroupSize };
export {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
  InputGroupText,
  InputGroupTextarea,
};
