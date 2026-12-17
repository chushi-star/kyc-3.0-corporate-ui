/**
 * shadcn `Popover` 的 CDS 皮:只覆盖 content 外观(`--surface-overlay` + `--shadow-overlay` + `rounded-md`),
 * 其余原语原样转出,调用方从这一处取即可。
 */
import type { ComponentProps } from 'react';
import {
  Popover,
  PopoverAnchor,
  PopoverDescription,
  PopoverHeader,
  PopoverTitle,
  PopoverTrigger,
  PopoverContent as ShadcnContent,
} from '@/components/ui';
import { cn } from '@/lib/utils';

const PANEL_CHROME = 'rounded-md border-(--border) bg-(--surface-overlay) shadow-(--shadow-overlay)';

/** 触屏(粗指针)设备 */
function isCoarsePointer() {
  return typeof window !== 'undefined' && window.matchMedia('(pointer: coarse)').matches;
}

/**
 * 触屏上打开浮层**不自动聚焦**里面的第一个可聚焦元素(2026-11-08):Radix 默认会把焦点送进去,
 * 下拉里有搜索框(`Select searchable` / 币种 / 组织 / 时区选择…)时一点开键盘就弹,
 * 弹窗(尤其 sheet)和页面跟着跳。改成用户手点搜索框才弹键盘;桌面照旧自动聚焦(键盘导航要用)。
 * 调用方自己传了 `onOpenAutoFocus` 并已 `preventDefault` 的,以调用方为准。 同 1.0
 */
function AppPopoverContent({ className, onOpenAutoFocus, ...props }: ComponentProps<typeof ShadcnContent>) {
  return (
    <ShadcnContent
      className={cn(PANEL_CHROME, className)}
      onOpenAutoFocus={(event) => {
        onOpenAutoFocus?.(event);
        if (!event.defaultPrevented && isCoarsePointer())
          event.preventDefault();
      }}
      {...props}
    />
  );
}

export {
  Popover,
  PopoverAnchor,
  AppPopoverContent as PopoverContent,
  PopoverDescription,
  PopoverHeader,
  PopoverTitle,
  PopoverTrigger,
};
