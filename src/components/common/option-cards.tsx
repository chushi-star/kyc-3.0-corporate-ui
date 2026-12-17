import { CheckIcon } from 'lucide-react';
import { cn } from '@/lib/utils';
import { RadioDot } from './radio-option';

export interface OptionCardItem {
  value: string;
  label: string;
  /** 选填;要给就每项都给。 */
  description?: string;
  /** 不可选但照常展示(别从 items 里滤掉),并用 description 说明原因。 */
  disabled?: boolean;
}

interface OptionCardsBaseProps {
  /** 底层 radio 的共享 name,键盘方向键靠它分组。 */
  name: string;
  items: OptionCardItem[];
  /** 只读展示,不渲染 input(避免无效的键盘焦点);调用方通常只传选中项。 */
  readOnly?: boolean;
  /** `row` 并排等分,只适合无 description 的短标题。 */
  orientation?: 'column' | 'row';
  /** `sm`:紧凑一档(内边距、间距、字号都收一档),给对话卡片这类窄地方用 */
  size?: 'default' | 'sm';
  className?: string;
}

const OPTION_SIZE = {
  // 列距与表单一行两格(FieldRow)一致:16px;行距 8px
  default: { list: 'gap-x-4 gap-y-2', card: 'gap-2.5 px-3 py-2.5', label: 'typo-body' },
  sm: { list: 'gap-1.5', card: 'gap-2 px-2.5 py-1.5', label: 'typo-caption' },
} as const;

/** 单选 / 多选由 `multiple` 判别,共享同一套视觉。 */
export type OptionCardsProps = OptionCardsBaseProps & (
  | { multiple?: false; value: string; onChange: (value: string) => void }
  | { multiple: true; value: string[]; onChange: (value: string[]) => void }
);

/** 多选档的装饰方框;别换成 shadcn Checkbox,label 里套可聚焦控件会一次点击触发两回。 */
function CheckSquare({ checked }: { checked: boolean }) {
  return (
    <span
      className={cn(
        'flex size-4 shrink-0 items-center justify-center rounded-sm transition-colors',
        'peer-focus-visible:ring-2 peer-focus-visible:ring-(--accent) peer-focus-visible:ring-offset-2 peer-focus-visible:ring-offset-background',
        checked
          ? 'border border-(--accent) bg-(--accent)'
          : 'border border-(--border-strong) bg-(--surface) group-hover:border-2 group-hover:border-(--border-extrastrong)',
      )}
    >
      {checked && <CheckIcon className="size-3 text-(--on-primary)" />}
    </span>
  );
}

/**
 * 一步 / 一块的主选择卡片,可带说明;与只放 label 的表单字段 RadioCards 定位不同,别合并。
 * 底层用隐藏的原生 input,保留键盘与读屏语义。
 */
// 不解构 props:解构后判别联合失效,value 会塌成 string | string[]。
export function OptionCards(props: OptionCardsProps) {
  const { name, items, readOnly = false, orientation = 'column', size = 'default', className } = props;
  const sized = OPTION_SIZE[size];
  const multiple = props.multiple === true;
  const selected = props.multiple ? props.value : [props.value];
  // 允许取消到空选,是否拦截由调用方决定。
  const toggle = (next: string) => {
    if (props.multiple) {
      props.onChange(props.value.includes(next) ? props.value.filter(v => v !== next) : [...props.value, next]);

      return;
    }
    props.onChange(next);
  };

  return (
    <div
      role={readOnly ? undefined : multiple ? 'group' : 'radiogroup'}
      className={cn('flex', sized.list, orientation === 'row' ? 'flex-row items-stretch' : 'flex-col', className)}
    >
      {items.map((item) => {
        const checked = selected.includes(item.value);
        const locked = readOnly || item.disabled === true;

        return (
          <label
            key={item.value}
            className={cn(
              'group flex items-center rounded-md transition-colors',
              sized.card,
              orientation === 'row' && 'min-w-0 flex-1',
              readOnly ? 'cursor-default' : item.disabled ? 'cursor-not-allowed opacity-60' : 'cursor-pointer',
              checked
                ? 'bg-(--accent-subtle) shadow-[inset_0_0_0_1px_var(--accent-secondary)]'
                : cn('bg-(--surface) shadow-[inset_0_0_0_1px_var(--border)]', !locked && 'hover:bg-(--item-hover)'),
            )}
          >
            {/* readOnly 不放 input;disabled 保留,让读屏念出「不可选」 */}
            {!readOnly && (
              <input
                type={multiple ? 'checkbox' : 'radio'}
                name={name}
                value={item.value}
                checked={checked}
                disabled={item.disabled}
                onChange={() => toggle(item.value)}
                className="peer sr-only"
              />
            )}
            {multiple ? <CheckSquare checked={checked} /> : <RadioDot checked={checked} />}
            <span className="flex min-w-0 flex-col gap-0.5">
              <span className={cn('font-bold text-(--text)', sized.label)}>{item.label}</span>
              {item.description && <span className="typo-caption text-(--muted)">{item.description}</span>}
            </span>
          </label>
        );
      })}
    </div>
  );
}
