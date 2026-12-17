import type { SelectOption } from './select';
import { CheckIcon, XIcon } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { cn } from '@/lib/utils';
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from './app-command';
import { SelectShell } from './select';

export interface MultiSelectProps {
  options: SelectOption[];
  /** 已选值,按用户勾选顺序 —— chip 也按这个顺序排。 */
  value: string[];
  /** 落在触发器 `<button>` 上供 `<Label htmlFor>` 关联;有可见标签时必传。 */
  id?: string;
  onChange: (value: string[]) => void;
  placeholder?: string;
  onBlur?: () => void;
  /** 面板顶部加搜索框,给大列表或字典驱动的列表用;封闭小集合省略。 */
  searchable?: boolean;
  searchPlaceholder?: string;
  noResults?: string;
  disabled?: boolean;
  className?: string;
}

/**
 * `Select` 的多选兄弟:外壳、触发器、选项行都相同,区别只在点选是切换而非替换、面板选完不关、触发器以可删除 chip 展示已选。
 * 用 chip 而不是「已选 3 项」:这里的集合都很小(收款币种、网络),填表人要核对的正是具体值,折叠起来就藏掉了。
 */
export function MultiSelect({
  options,
  value,
  id,
  onChange,
  placeholder,
  onBlur,
  searchable = false,
  searchPlaceholder,
  noResults,
  disabled = false,
  className,
}: MultiSelectProps) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);

  const toggle = (optionValue: string) => {
    onChange(value.includes(optionValue) ? value.filter(v => v !== optionValue) : [...value, optionValue]);
  };

  const labelOf = (optionValue: string) => options.find(o => o.value === optionValue)?.label ?? optionValue;

  const trigger = value.length > 0
    ? (
        <div className="flex flex-wrap items-center gap-1">
          {value.map(v => (
            // chip 高 24px,保持外框 min-h-9 与其他输入框齐平。
            <span key={v} className="inline-flex items-center gap-1 rounded-full bg-(--fill) px-2 py-0.5 typo-body font-bold">
              {labelOf(v)}
              {!disabled && (
                /*
                  用 role="button" 的 span 而不是 <button>:这里在 SelectShell 的触发器 button 里,
                  嵌套 button 是非法 HTML,浏览器会把内层「修正」到外面去,点击目标就坏了。
                */
                <span
                  role="button"
                  tabIndex={-1}
                  aria-label={t('common.remove')}
                  className="cursor-pointer text-(--muted) hover:text-(--fg)"
                  onClick={(e) => {
                    e.stopPropagation();
                    toggle(v);
                  }}
                >
                  <XIcon className="size-3.5" />
                </span>
              )}
            </span>
          ))}
        </div>
      )
    : undefined;

  return (
    <SelectShell
      id={id}
      trigger={trigger}
      placeholder={placeholder}
      open={open}
      onOpenChange={setOpen}
      disabled={disabled}
      onBlur={onBlur}
      className={cn('h-auto min-h-9 py-1.5', className)}
    >
      <Command>
        {searchable && <CommandInput placeholder={searchPlaceholder} />}
        <CommandList>
          <CommandEmpty>{noResults}</CommandEmpty>
          <CommandGroup>
            {options.map(opt => (
              <CommandItem
                key={opt.value}
                value={opt.label}
                keywords={opt.keywords ?? [opt.value]}
                // 故意不 setOpen(false):连选好几个正是多选的意义。
                onSelect={() => toggle(opt.value)}
              >
                <span className="min-w-0 flex-1 truncate">{opt.label}</span>
                {opt.secondaryLabel && <span className="shrink-0 text-(--subtle)">{opt.secondaryLabel}</span>}
                {value.includes(opt.value) && <CheckIcon className="size-3.5 shrink-0 text-(--accent)" />}
              </CommandItem>
            ))}
          </CommandGroup>
        </CommandList>
      </Command>
    </SelectShell>
  );
}
