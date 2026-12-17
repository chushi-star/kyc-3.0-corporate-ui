import { cn } from '@/lib/utils';

/**
 * 单选圆圈本体 —— `RadioOption` 与 `RadioCards` 共用、并与 `RadioGroupItem` 的圆圈一致,三者读起来是同一种控件,不会分叉。
 * 纯装饰:真正的 `<input type="radio">` 视觉隐藏在旁边,经 `peer` 状态驱动它。⛔ 别脱离 input 单独渲染。
 */
export function RadioDot({ checked, disabled }: { checked: boolean; disabled?: boolean }) {
  return (
    <span
      className={cn(
        'flex size-4 shrink-0 items-center justify-center rounded-full transition-colors',
        'peer-focus-visible:ring-2 peer-focus-visible:ring-(--accent) peer-focus-visible:ring-offset-2 peer-focus-visible:ring-offset-background',
        disabled
          ? 'border-0 bg-(--surface-disabled)'
          : checked
            ? 'border border-(--accent) bg-(--accent)'
            : 'border border-(--border-strong) bg-(--surface) group-hover:border-2 group-hover:border-(--border-extrastrong)',
      )}
    >
      {checked && <span className={cn('size-1.5 rounded-full', disabled ? 'bg-(--subtle)' : 'bg-(--on-primary)')} />}
    </span>
  );
}

interface RadioOptionProps {
  name: string;
  value: string;
  checked: boolean;
  label: string;
  onChange: () => void;
  disabled?: boolean;
  /** 覆盖 label 默认的 `typo-caption` 字号(如较大的选项列表用 `typo-body`)。 */
  labelClassName?: string;
}

/**
 * 行内选项对(持有人类型、钱包类型等)用的原生 radio,不是 `RadioGroup` 浮层列表。
 * 原生 `<input>` 保留(共享 `name` 带来真实的键盘/分组/表单语义)但视觉隐藏,由装饰 span 复刻 `RadioGroupItem` 的圆圈。
 */
export function RadioOption({ name, value, checked, label, onChange, disabled, labelClassName }: RadioOptionProps) {
  return (
    <label className={cn('group flex items-center gap-2', disabled ? 'cursor-not-allowed' : 'cursor-pointer')}>
      <input
        type="radio"
        name={name}
        value={value}
        checked={checked}
        onChange={onChange}
        disabled={disabled}
        className="peer sr-only"
      />
      {/* 圆圈用抽出来的 `RadioDot`（与对方那版内联实现逐类名相同），
          标签沿用对方新加的 `labelClassName` 覆盖口 */}
      <RadioDot checked={checked} disabled={disabled} />
      <span className={cn('typo-caption', labelClassName, disabled && 'text-(--text-disabled)')}>{label}</span>
    </label>
  );
}
