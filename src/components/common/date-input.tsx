import { CalendarIcon } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { InputGroup, InputGroupAddon, InputGroupButton, InputGroupInput } from '@/components/ui';
import { Popover, PopoverContent, PopoverTrigger } from './app-popover';
import { DatePickerPanel } from './date-picker';

export interface DateInputProps {
  value: Date | null;
  onChange: (value: Date | null) => void;
  id?: string;
  /** 最晚可选(含),如出生日期 / 成立日期不得晚于今天 */
  max?: Date;
  /** 最早可选(含) */
  min?: Date;
  /** 外部校验失败(如必填没填)时标红 */
  invalid?: boolean;
  onBlur?: () => void;
  className?: string;
  /** 置灰不可改(如 Corppass 带回来的注册日期) */
  disabled?: boolean;
}

const pad = (n: number) => String(n).padStart(2, '0');
const toText = (d: Date | null) => d ? `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()}` : '';
/** 只留数字,按 DD/MM/YYYY 自动补斜杠 */
function mask(raw: string): string {
  const d = raw.replace(/\D/g, '').slice(0, 8);

  return [d.slice(0, 2), d.slice(2, 4), d.slice(4)].filter(Boolean).join('/');
}
/** DD/MM/YYYY → 日期;不是真实存在的日子(31/02)返回 null */
function parse(text: string): Date | null {
  const m = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(text);
  if (!m)
    return null;
  const d = new Date(+m[3], +m[2] - 1, +m[1]);

  return d.getDate() === +m[1] && d.getMonth() === +m[2] - 1 ? d : null;
}
const dayOf = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();

/**
 * 可直接手打的日期框:输入 DD/MM/YYYY(自动补斜杠),也可点右侧日历图标点选。
 * 出生日期这类离今天很远的日子用它 —— 只能点日历的话,50 岁要往回翻 50 年。
 * 打满 8 位才解析;日子不存在或超出 min / max 时标红、不写入(值保持 null)。
 */
export function DateInput({ value, onChange, id, max, min, invalid, onBlur, className, disabled }: DateInputProps) {
  const { t } = useTranslation();
  const [text, setText] = useState(() => toText(value));
  const [bad, setBad] = useState(false);
  const [open, setOpen] = useState(false);
  const [month, setMonth] = useState<Date>(() => value ?? max ?? new Date());

  // 外部改了值(重置、自动填表、日历点选)时输入框跟上;自己刚写回去的那个不算,
  // 否则打到一半(值被置空)输入框会被清掉。按天比,value 每次都是新建的 Date
  const valueKey = value ? dayOf(value) : null;
  const [ownKey, setOwnKey] = useState(valueKey);
  if (valueKey !== ownKey) {
    setOwnKey(valueKey);
    setText(toText(value));
    setBad(false);
  }
  const emit = (d: Date | null) => {
    setOwnKey(d ? dayOf(d) : null);
    onChange(d);
  };

  const outOfRange = (d: Date) => (!!max && dayOf(d) > dayOf(max)) || (!!min && dayOf(d) < dayOf(min));

  const onText = (raw: string) => {
    const next = mask(raw);
    setText(next);
    if (next.length < 10) {
      setBad(false);
      if (value)
        emit(null);

      return;
    }
    const d = parse(next);
    const ok = !!d && !outOfRange(d);
    setBad(!ok);
    emit(ok ? d : null);
    if (ok)
      setMonth(d!);
  };

  return (
    <InputGroup className={className}>
      <InputGroupInput
        id={id}
        inputMode="numeric"
        autoComplete="off"
        placeholder={t('common.dateInput.placeholder')}
        value={text}
        onChange={e => onText(e.target.value)}
        onBlur={onBlur}
        readOnly={disabled}
        disabled={disabled}
        aria-invalid={bad || invalid || undefined}
      />
      <InputGroupAddon align="inline-end">
        <Popover
          open={open}
          onOpenChange={(o) => {
            setOpen(o);
            if (o)
              setMonth(value ?? max ?? new Date());
          }}
        >
          <PopoverTrigger asChild>
            <InputGroupButton size="icon-xs" disabled={disabled} aria-label={t('common.dateInput.openCalendar')}>
              <CalendarIcon />
            </InputGroupButton>
          </PopoverTrigger>
          <PopoverContent align="end" className="w-auto p-3">
            <DatePickerPanel
              value={value ?? undefined}
              month={month}
              onMonthChange={setMonth}
              disabled={[...(max ? [{ after: max }] : []), ...(min ? [{ before: min }] : [])]}
              onChange={(d) => {
                if (!d)
                  return;
                onChange(d);
                setOpen(false);
              }}
            />
          </PopoverContent>
        </Popover>
      </InputGroupAddon>
    </InputGroup>
  );
}
