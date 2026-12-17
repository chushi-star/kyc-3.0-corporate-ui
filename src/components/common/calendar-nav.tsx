import type { NavProps } from 'react-day-picker';
import { addYears, subYears } from 'date-fns';
import { ChevronLeftIcon, ChevronRightIcon, ChevronsLeftIcon, ChevronsRightIcon } from 'lucide-react';
import { createContext, use } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui';
import { cn } from '@/lib/utils';

interface CalendarMonthNav {
  month: Date;
  onMonthChange: (date: Date) => void;
}

/** 把受控的 `month` 与 setter 从 `Calendar` 持有方传给 `CalendarNav` —— DayPicker 的 `Nav` 插槽只转发按月翻页的回调,不给按年的。 */
export const CalendarMonthContext = createContext<CalendarMonthNav | null>(null);

/** 缩小日格与翻页按钮(默认经 `--cell-size` 为 32px)并收紧根内距(默认 p-3),好塞进 filter-pill / select 面板。 */
export const COMPACT_CALENDAR_CLASS = '[--cell-size:--spacing(7)] p-2';

/**
 * 自定义 DayPicker `Nav`:内层自带的一对箭头按月翻,外层再加一对按年翻(`first`/`last` 图标,与 `Pagination` 的「跳页」同一套语汇),
 * 受控月份读自 `CalendarMonthContext`。用法:`components={{ Nav: CalendarNav }}`,且 `month`/`onMonthChange` 经该 context 提供。
 */
export function CalendarNav({ className, onPreviousClick, onNextClick, previousMonth, nextMonth }: NavProps) {
  const { t } = useTranslation();
  const ctx = use(CalendarMonthContext);
  if (!ctx)
    return <></>;

  const { month, onMonthChange } = ctx;

  const navButtonClass = 'size-(--cell-size) p-0';

  return (
    <div className={cn(className)}>
      <div className="flex items-center gap-0.5">
        <Button variant="ghost" size="icon-sm" className={navButtonClass} aria-label={t('datePicker.prevYear')} onClick={() => onMonthChange(subYears(month, 1))}>
          <ChevronsLeftIcon size={14} />
        </Button>
        <Button variant="ghost" size="icon-sm" className={navButtonClass} aria-label={t('datePicker.prevMonth')} disabled={!previousMonth} onClick={onPreviousClick}>
          <ChevronLeftIcon size={14} />
        </Button>
      </div>
      <div className="flex items-center gap-0.5">
        <Button variant="ghost" size="icon-sm" className={navButtonClass} aria-label={t('datePicker.nextMonth')} disabled={!nextMonth} onClick={onNextClick}>
          <ChevronRightIcon size={14} />
        </Button>
        <Button variant="ghost" size="icon-sm" className={navButtonClass} aria-label={t('datePicker.nextYear')} onClick={() => onMonthChange(addYears(month, 1))}>
          <ChevronsRightIcon size={14} />
        </Button>
      </div>
    </div>
  );
}
