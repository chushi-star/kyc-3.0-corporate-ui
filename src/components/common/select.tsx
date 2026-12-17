import type { ReactNode } from 'react';
import { CheckIcon, XIcon } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { cn } from '@/lib/utils';
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from './app-command';
import { Popover, PopoverContent, PopoverTrigger } from './app-popover';
import { SelectTrigger } from './select-trigger';

export interface SelectOption {
  value: string;
  label: string;
  /** `label` 前的图标(币种/网络标识等),选项行和选中后的触发器都显示;保持小尺寸固定节点,截断只作用于 `label`。 */
  icon?: ReactNode;
  /** 选项行右侧的灰色附注(如年月值旁的月份名);触发器上合并显示为 label (secondaryLabel)。 */
  secondaryLabel?: string;
  /**
   * 除 `label` 外参与搜索的词,默认 `[value]`,让字典项(如 ISO 代码)也能按代码搜到。
   * value 无搜索意义(不透明 id)或一个选项对应多个代码时显式传入。
   */
  keywords?: string[];
}

export interface SelectShellProps {
  /** 触发器内容:`Select` 传解析后的 label,定制菜单可传任意内容。 */
  trigger?: ReactNode;
  /** 落在触发器 `<button>` 上供 `<Label htmlFor>` 关联;有可见标签时必传。 */
  id?: string;
  placeholder?: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** 锁定触发器(置灰、不弹面板),与 shadcn 禁用输入框一致。 */
  disabled?: boolean;
  onBlur?: () => void;
  /** 标记为错误态(红色边框),对应 `Input` 的 `aria-invalid`。 */
  error?: boolean;
  /** 触发器 className,如固定宽度。 */
  className?: string;
  /** 面板 className,默认与触发器同宽;需要不同宽度时显式传。 */
  contentClassName?: string;
  children: ReactNode;
}

/**
 * 所有单选控件共用的外壳:`Popover`(`modal`,像原生菜单一样锁背景滚动并困住焦点)+ `SelectTrigger` + 标准面板。
 * 只有混入操作/标签的定制菜单(如顶栏工作区切换)才直接用它,普通单选用 `Select`。
 */
export function SelectShell({ trigger, id, placeholder, open, onOpenChange, disabled = false, onBlur, error = false, className, contentClassName, children }: SelectShellProps) {
  return (
    <Popover modal open={open && !disabled} onOpenChange={next => !disabled && onOpenChange(next)}>
      <PopoverTrigger asChild>
        <SelectTrigger id={id} className={className} open={open} disabled={disabled} error={error} placeholder={placeholder} onBlur={onBlur}>
          {trigger}
        </SelectTrigger>
      </PopoverTrigger>
      <PopoverContent align="start" sideOffset={4} className={cn('w-(--radix-popover-trigger-width) overflow-hidden p-0', contentClassName)}>
        {children}
      </PopoverContent>
    </Popover>
  );
}

/** 带标题的一组选项;面板里按组列出,标题不可选。 */
export interface SelectOptionGroup {
  label: string;
  options: SelectOption[];
}

interface SelectBaseProps {
  value: string;
  /** 落在触发器 `<button>` 上供 `<Label htmlFor>` 关联;有可见标签时必传。 */
  id?: string;
  placeholder?: string;
  onChange: (v: string) => void;
  onBlur?: () => void;
  /** 在面板顶部加搜索框,用于长列表或字典列表。 */
  searchable?: boolean;
  searchPlaceholder?: string;
  noResults?: string;
  disabled?: boolean;
  /** 触发器标红(danger 边框),对应 `Input` 的 `aria-invalid`。 */
  error?: boolean;
  className?: string;
  /** 面板 className,默认与触发器同宽;触发器比选项窄时显式传宽度。 */
  contentClassName?: string;
  /** 有选中值时在箭头左侧出清除(×)按钮,点了回调 `onChange('')`;禁用时不出 */
  clearable?: boolean;
}

/** `options` 扁平列出;`groups` 按组列出(组标题 + 组内选项),二选一。 */
type SelectProps = SelectBaseProps & (
  | { options: SelectOption[]; groups?: never }
  | { groups: SelectOptionGroup[]; options?: never }
);

/** 单选控件(扁平或分组);基于 `SelectShell` + `Command`(cmdk),无论是否 `searchable` 都有同样的键盘导航。 */
export function Select({ options, groups, value, id, placeholder, onChange, onBlur, searchable = false, searchPlaceholder, noResults, disabled = false, error = false, className, contentClassName, clearable = false }: SelectProps) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const sections: { label?: string; options: SelectOption[] }[] = groups ?? [{ options: options ?? [] }];
  const selected = sections.flatMap(section => section.options).find(opt => opt.value === value);
  const selectedLabel = selected && (selected.secondaryLabel ? `${selected.label} (${selected.secondaryLabel})` : selected.label);
  // 触发器也展示选项 icon;icon 直接作 flex 子元素,套行内 span 会落在基线上错位。
  const triggerContent = selected?.icon
    ? (
        <span className="flex min-w-0 items-center gap-2">
          {selected.icon}
          <span className="truncate">{selectedLabel}</span>
        </span>
      )
    : selectedLabel;

  const showClear = clearable && !!value && !disabled;

  const shell = (
    <SelectShell
      // 可清除时在文字与箭头之间留出 × 的位置(改触发器 padding 会把箭头一起推走)
      trigger={showClear
        ? (
            <span className="flex min-w-0 items-center">
              <span className="min-w-0 flex-1 truncate">{triggerContent}</span>
              <span aria-hidden className="w-7 shrink-0" />
            </span>
          )
        : triggerContent}
      id={id}
      placeholder={placeholder}
      open={open}
      onOpenChange={setOpen}
      disabled={disabled}
      onBlur={onBlur}
      error={error}
      // 可清除时宽度等布局类挂在外层包裹上,触发器占满
      className={clearable ? 'w-full' : className}
      contentClassName={contentClassName}
    >
      <Command>
        {searchable && <CommandInput placeholder={searchPlaceholder} />}
        <CommandList>
          <CommandEmpty>{noResults}</CommandEmpty>
          {sections.map(section => (
            <CommandGroup key={section.label ?? ''} heading={section.label}>
              {section.options.map(opt => (
                <CommandItem
                  key={opt.value}
                  // cmdk 用 value 认项(高亮 / 选中):只用显示文字的话,同名选项(如两张同名同标签、还没卡号的卡)会一起高亮、点错;
                  // 带上 opt.value 保证唯一,搜索仍按显示文字匹配
                  value={`${opt.label}|${opt.value}`}
                  keywords={opt.keywords ?? [opt.value]}
                  onSelect={() => {
                    onChange(opt.value);
                    setOpen(false);
                  }}
                >
                  {opt.icon}
                  {/* 放不下就折行,不截断(触发器里才用省略号);有附注时主文案最多占一半、截断,附注(如邮箱)折行 */}
                  <span className={cn('min-w-0', opt.secondaryLabel ? 'max-w-1/2 shrink-0 truncate' : 'flex-1 [overflow-wrap:anywhere]')}>{opt.label}</span>
                  {opt.secondaryLabel && <span className="min-w-0 flex-1 text-right break-all text-(--subtle)">{opt.secondaryLabel}</span>}
                  {opt.value === value && <CheckIcon className="size-3.5 shrink-0 text-(--accent)" />}
                </CommandItem>
              ))}
            </CommandGroup>
          ))}
        </CommandList>
      </Command>
    </SelectShell>
  );

  if (!clearable)
    return shell;

  // × 不能放进触发器的 <button> 里(按钮不能嵌套),绝对定位叠在箭头左侧;样式同 ClearableInput 的清除键
  return (
    <div className={cn('relative', className)}>
      {shell}
      {showClear && (
        <button
          type="button"
          aria-label={t('common.clear')}
          className="absolute top-1/2 right-9 inline-flex size-6 -translate-y-1/2 cursor-pointer items-center justify-center rounded-sm text-(--muted) transition-colors hover:text-(--text)"
          onClick={() => onChange('')}
        >
          <XIcon size={16} />
        </button>
      )}
    </div>
  );
}
