import { cn } from '@/lib/utils';
import { RadioDot } from './radio-option';

export interface RadioCardItem {
  value: string;
  label: string;
  disabled?: boolean;
}

/** 查表而不拼 `grid-cols-${n}`,Tailwind 扫不到拼接的类名。 */
const COLUMN_CLASS = { 1: 'grid-cols-1', 2: 'grid-cols-2', 3: 'grid-cols-3' } as const;

export interface RadioCardsProps {
  /** 底层 radio 的共享 name,键盘方向键靠它分组。 */
  name: string;
  value: string;
  onChange: (value: string) => void;
  items: RadioCardItem[];
  /** 每行几张卡,默认 2(最常见的是/否一对)。 */
  columns?: 1 | 2 | 3;
  /** 锁住整组;单项也可经 `item.disabled` 禁用。 */
  disabled?: boolean;
  /** 去掉边框与左右内距,只留圆点 + 文案,用于不需要视觉分量的短选项。 */
  bare?: boolean;
  /** 一行铺开、按内容宽排列(此时 `columns` 不生效),用于两三个短选项。 */
  inline?: boolean;
  /**
   * `sm`:对话卡片里的紧凑胶囊(AgentX 问询卡的短选项)。不锁 h-9、粗体小字;
   * 选中换底色 + 强调色描边、hover 铺底色,和同卡里一项一行的 `OptionCards` 一致 —— 没有输入框作参照,只靠圆点分不清选中。
   */
  size?: 'default' | 'sm';
  className?: string;
}

const CARD_SIZE = {
  default: { inline: 'gap-x-6 gap-y-1', card: 'h-9 gap-1.5', pad: 'px-3', label: 'typo-body' },
  sm: { inline: 'gap-1.5', card: 'gap-2 py-1.5', pad: 'px-2.5', label: 'font-bold typo-caption' },
} as const;

/**
 * 表单里的主要单选,每项一张可点的卡,只放 label(说明放组下方)。
 * 行内次要选择用 RadioOption,筛选浮层用 RadioGroup。底层是隐藏的原生 radio。
 */
export function RadioCards({ name, value, onChange, items, columns = 2, disabled = false, bare = false, inline = false, size = 'default', className }: RadioCardsProps) {
  const sized = CARD_SIZE[size];

  return (
    <div
      role="radiogroup"
      className={cn(
        // 多列时列距与表单一行两格(FieldRow)一致:16px;行距 8px
        inline ? cn('flex flex-wrap items-center', sized.inline) : cn('grid gap-x-4 gap-y-2', COLUMN_CLASS[columns]),
        className,
      )}
    >
      {items.map((item) => {
        const checked = item.value === value;
        const locked = disabled || item.disabled;

        // 用 inset 阴影环代替 border,hover 时不顶动内容;选中态不换边框色(`sm` 例外,见 `size`)。
        const ring = bare
          ? ''
          : size === 'sm'
            ? checked
              ? 'bg-(--accent-subtle) shadow-[inset_0_0_0_1px_var(--accent-secondary)]'
              : cn('shadow-[inset_0_0_0_1px_var(--border)] peer-focus-visible:shadow-[inset_0_0_0_1px_var(--border-extrastrong)]', !locked && 'bg-(--surface) hover:bg-(--item-hover)')
            : locked
              ? 'shadow-[inset_0_0_0_1px_var(--border-strong)]'
              : 'shadow-[inset_0_0_0_1px_var(--border-strong)] hover:shadow-[inset_0_0_0_1px_var(--border-extrastrong)] peer-focus-visible:shadow-[inset_0_0_0_1px_var(--border-extrastrong)]';

        return (
          <label
            key={item.value}
            className={cn(
              // 缺省档 h-9 与 Input 同高
              'group flex items-center rounded-md transition-[box-shadow,background-color]',
              sized.card,
              bare ? '' : sized.pad,
              inline && 'w-fit',
              ring,
              locked
                ? cn('cursor-not-allowed', !bare && 'bg-(--surface-disabled)')
                : 'cursor-pointer',
            )}
          >
            <input
              type="radio"
              name={name}
              value={item.value}
              checked={checked}
              disabled={locked}
              onChange={() => onChange(item.value)}
              className="peer sr-only"
            />
            <RadioDot checked={checked} disabled={locked} />
            <span className={cn('min-w-0 truncate', sized.label, locked && 'text-(--text-disabled)')}>{item.label}</span>
          </label>
        );
      })}
    </div>
  );
}
