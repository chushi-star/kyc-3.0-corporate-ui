/**
 * shadcn Command(cmdk)的 CDS 样式封装。面板外观由外层 `PopoverContent` 提供,`Command` 本身不带外框,
 * 这里只把输入框边框、高亮行、空态文字换成 CDS token;选中值用勾号表示,不用背景色。
 */
import type { ComponentProps } from 'react';
import { Command as CommandPrimitive } from 'cmdk';
import { SearchIcon } from 'lucide-react';
import {
  CommandGroup,
  Command as ShadcnCommand,
  CommandEmpty as ShadcnCommandEmpty,
  CommandList as ShadcnCommandList,
} from '@/components/ui';
import { cn } from '@/lib/utils';

/**
 * 子串匹配,替换 cmdk 默认的子序列模糊打分(搜 usd 会命中 AUD)。
 * 命中 value 优先于 keywords,value 前缀命中最优先。
 */
function substringFilter(value: string, search: string, keywords?: string[]): number {
  const q = search.trim().toLowerCase();
  if (!q)
    return 1;

  const v = value.toLowerCase();
  if (v.startsWith(q))
    return 3;
  if (v.includes(q))
    return 2;

  return keywords?.some(k => k.toLowerCase().includes(q)) ? 1 : 0;
}

function Command({ className, ...props }: ComponentProps<typeof ShadcnCommand>) {
  return <ShadcnCommand filter={substringFilter} className={cn('bg-transparent', className)} {...props} />;
}

/** shadcn 的 `CommandInput` 把外层 div 边框写死,`className` 只到内层 input,改不了,故直接基于 `cmdk` 原语重建。 */
function CommandInput({ className, ...props }: ComponentProps<typeof CommandPrimitive.Input>) {
  return (
    <div className="flex shrink-0 items-center gap-2 border-b border-(--border) px-3">
      <SearchIcon className="size-3.5 shrink-0 text-(--muted)" />
      <CommandPrimitive.Input
        data-slot="command-input"
        className={cn(
          // 16px → 14px 在 `md` 起跳:手机上低于 16px,iOS 一聚焦就把整页放大且不缩回
          // (同 `Input` 的处理,见其 inputSizeClasses 注释)。
          'h-9 w-full bg-transparent text-base outline-none placeholder:text-(--subtle) md:text-sm disabled:cursor-not-allowed disabled:opacity-50',
          className,
        )}
        {...props}
      />
    </div>
  );
}

function CommandList({ className, ...props }: ComponentProps<typeof ShadcnCommandList>) {
  return <ShadcnCommandList className={cn('max-h-64', className)} {...props} />;
}

function CommandEmpty({ className, ...props }: ComponentProps<typeof ShadcnCommandEmpty>) {
  return <ShadcnCommandEmpty className={cn('text-(--muted)', className)} {...props} />;
}

/**
 * shadcn 的 `CommandItem` 写死了 `data-[selected=true]:bg-accent`,`tailwind-merge` 不能可靠地把它与
 * `bg-(--token)` 视为同组冲突,两个类同时生效、谁赢看生成顺序。故基于 `cmdk` 原语重建,高亮行用 `--accent-subtle`。
 */
function CommandItem({ className, ...props }: ComponentProps<typeof CommandPrimitive.Item>) {
  return (
    <CommandPrimitive.Item
      data-slot="command-item"
      className={cn(
        'relative flex cursor-pointer items-center gap-2 rounded-sm px-3 py-2 text-sm text-(--text) outline-none select-none data-[disabled=true]:pointer-events-none data-[disabled=true]:opacity-50 data-[selected=true]:bg-(--accent-subtle)',
        className,
      )}
      {...props}
    />
  );
}

export {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
};
