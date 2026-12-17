import type { DateInput } from '@/lib/date';
import { useTranslation } from 'react-i18next';
import {
  browserTimeZone,
  formatDate,
  formatDatetimeWithSeconds,
  resolveDateFnsLocale,
} from '@/lib/date';
import { useUiStore } from '@/store';

/**
 * 接口来的 **instant** 的格式化器,绑定当前语言与 `profile.timezone`(未设则用浏览器时区),同一 UTC 时间在用户各设备上显示一致。
 * ⚠️ 不用于日历刚选的日子:那是墙上时间,过时区会改掉日期;那些地方直接从 `@/lib/date` 引 `formatDate`(见 `DateFormatOptions`)。
 */
export function useDateFormat() {
  const { i18n } = useTranslation();
  const locale = resolveDateFnsLocale(i18n.language);
  const timeZone = useUiStore(s => s.timezone) ?? browserTimeZone();

  return {
    formatDate: (v: DateInput) => formatDate(v, { locale, timeZone }),
    formatDatetimeWithSeconds: (v: DateInput) => formatDatetimeWithSeconds(v, { locale, timeZone }),
    /** 墙上时间日期,给日历选中的日子做标签;故意不带时区,选哪天就显示哪天。 */
    formatCalendarDate: (v: DateInput) => formatDate(v, { locale }),
    /** 上面两个 instant 格式化器所用的时区。 */
    timeZone,
  };
}
