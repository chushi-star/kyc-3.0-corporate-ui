import type { ComponentProps, ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Button, Calendar } from '@/components/ui';
import { todayInZone } from '@/lib/date';
import { useDateFormat } from '@/lib/use-date-format';
import { cn } from '@/lib/utils';
import { CalendarMonthContext, CalendarNav, COMPACT_CALENDAR_CLASS } from './calendar-nav';

export interface DatePickerPanelProps {
  value: Date | undefined;
  onChange: (value: Date | undefined) => void;
  month: Date;
  onMonthChange: (date: Date) => void;
  /** 提交回调。省略则整个去掉 Apply 按钮 —— 给点一下日期就提交的面板用。 */
  onApply?: () => void;
  /** 日历撑满面板宽度,而不是贴着紧凑日格尺寸 —— 移动端弹窗用,否则 popover 的收缩适配会让它小得可怜。 */
  fullWidth?: boolean;
  disabled?: ComponentProps<typeof Calendar>['disabled'];
  /** 可选范围边界,同时限制 DayPicker 自带的月份箭头。 */
  startMonth?: Date;
  endMonth?: Date;
  /** 额外的日期 modifiers,透传给 `Calendar`(如标记已有文件的日期)。 */
  modifiers?: ComponentProps<typeof Calendar>['modifiers'];
  /** 替换日格渲染 —— 给要在数字下方画标记的调用方。 */
  dayButton?: NonNullable<ComponentProps<typeof Calendar>['components']>['DayButton'];
  /** 覆盖哪天算「今天」—— 给最新可选日不是今天的窗口。 */
  today?: Date;
  /** 日历下方、Apply 上方的插槽 —— 放属于网格本身的图例或提示。 */
  footer?: ReactNode;
  /**
   * 保留按年跳转的箭头(`CalendarNav`,每侧两个)。窗口短且有界、每侧一个月份箭头就够时关掉,改由 DayPicker 自带 nav 接管。
   */
  yearNav?: boolean;
}

/** 单日日历 + 年/月翻页(+ 可选 Apply)的面板,`DateInput` 的下拉里渲染它。日期字段一律用 `DateInput`(能手输也能点选),别单独拿面板拼字段。 */
export function DatePickerPanel({ value, onChange, month, onMonthChange, onApply, fullWidth, disabled, startMonth, endMonth, modifiers, dayButton, today, yearNav = true, footer }: DatePickerPanelProps) {
  const { t } = useTranslation();
  const { timeZone } = useDateFormat();

  return (
    <div className="flex flex-col gap-3">
      <CalendarMonthContext value={{ month, onMonthChange }}>
        <Calendar
          mode="single"
          selected={value}
          onSelect={onChange}
          month={month}
          onMonthChange={onMonthChange}
          disabled={disabled}
          startMonth={startMonth}
          endMonth={endMonth}
          modifiers={modifiers}
          today={today ?? todayInZone(timeZone)}
          // 不要年份跳转时**不传 Nav**,让 DayPicker 用自己那对单层箭头(shadcn 已给它配好样式)。
          components={{ ...(yearNav ? { Nav: CalendarNav } : {}), ...(dayButton ? { DayButton: dayButton } : {}) }}
          className={cn(COMPACT_CALENDAR_CLASS, fullWidth && 'w-full')}
        />
      </CalendarMonthContext>
      {footer}

      {onApply && (
        <Button size={fullWidth ? 'lg' : 'sm'} className={cn(fullWidth && 'w-full')} disabled={!value} onClick={onApply}>
          {t('common.apply')}
        </Button>
      )}
    </div>
  );
}
