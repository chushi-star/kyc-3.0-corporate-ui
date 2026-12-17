/**
 * shadcn `DropdownMenu` 的 CDS 皮:只覆盖 content / sub-content 的外观(`--surface-overlay` + `--shadow-overlay` + `rounded-md`),
 * 其余原语原样转出,调用方从这一处取即可。
 */
import type { ComponentProps } from 'react';
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuPortal,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuShortcut,
  DropdownMenuSub,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
  DropdownMenuContent as ShadcnContent,
  DropdownMenuSeparator as ShadcnSeparator,
  DropdownMenuSubContent as ShadcnSubContent,
} from '@/components/ui';
import { cn } from '@/lib/utils';

const PANEL_CHROME = 'rounded-md border-(--border) bg-(--surface-overlay) shadow-(--shadow-overlay)';

function AppDropdownContent({ className, ...props }: ComponentProps<typeof ShadcnContent>) {
  return (
    <ShadcnContent
      className={cn(
        PANEL_CHROME,
        'data-[side=bottom]:slide-in-from-top-0 data-[side=left]:slide-in-from-right-0 data-[side=right]:slide-in-from-left-0 data-[side=top]:slide-in-from-bottom-0',
        className,
      )}
      {...props}
    />
  );
}

function AppDropdownSubContent({ className, ...props }: ComponentProps<typeof ShadcnSubContent>) {
  return (
    <ShadcnSubContent
      className={cn(PANEL_CHROME, className)}
      {...props}
    />
  );
}

// 去掉自带的 `-mx-1`,分隔线收在 content 的 `p-1` 内距里、两端留白,不贴面板边 —— 与 `SelectShell` 一致。
function AppDropdownSeparator({ className, ...props }: ComponentProps<typeof ShadcnSeparator>) {
  return <ShadcnSeparator className={cn('mx-0', className)} {...props} />;
}

export {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  AppDropdownContent as DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuPortal,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  AppDropdownSeparator as DropdownMenuSeparator,
  DropdownMenuShortcut,
  DropdownMenuSub,
  AppDropdownSubContent as DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
};
