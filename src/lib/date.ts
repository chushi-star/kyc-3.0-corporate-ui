import type { Locale } from 'date-fns';
import { TZDate } from '@date-fns/tz';
import { format } from 'date-fns/format';
import { isValid } from 'date-fns/isValid';
import { enUS, zhCN } from 'date-fns/locale';
import { parseISO } from 'date-fns/parseISO';
import { startOfDay } from 'date-fns/startOfDay';

export type DateInput = string | Date | null | undefined;

export interface DateFormatOptions {
  locale?: Locale;
  /**
   * 渲染 instant 用的 IANA 时区,由 `useDateFormat()` 注入。
   * 接口来的 RFC3339 传;日期选择器产出的墙上时间 `Date` 不传,否则按偏移会改掉日期。
   */
  timeZone?: string;
}

const EMPTY_DATE = '—';

/**
 * 全站只有这两种时间戳格式,按语言各一套。中文不能套英文那套:`d MMM yyyy` 配 zhCN 会出「6 11月 2026」。
 * 中文用 ISO 式数字日期(国内金融后台通行写法,定宽、表格里竖向对齐)。
 * ⚠️ 两套都保持「日期 + 一个空格 + 时分秒」:`DateCell` 按最后一个空格切成上下两行。
 */
const DATE_FMT = { en: 'd MMM yyyy', zh: 'yyyy-MM-dd' };
const DATETIME_WITH_SECONDS_FMT = { en: 'd MMM yyyy HH:mm:ss', zh: 'yyyy-MM-dd HH:mm:ss' };

const DATE_FNS_LOCALES = {
  en: enUS,
  zh: zhCN,
} satisfies Record<string, Locale>;

const DEFAULT_DATE_FNS_LOCALE = enUS;

export function toDate(value: DateInput): Date | null {
  if (value == null || value === '')
    return null;

  const d = typeof value === 'string' ? parseISO(value) : value;

  return isValid(d) ? d : null;
}

/** 浏览器所在时区,用户从未设置时的兜底。 */
export function browserTimeZone(): string {
  return Intl.DateTimeFormat().resolvedOptions().timeZone;
}

/**
 * `timeZone` 下的今天,以墙上时间 `Date`(该 Y/M/D 的本地零点)返回;
 * 下游 `startOfDayEpoch` / `toBackendUtc` 在同一时区重读 Y/M/D,往返一致。
 */
export function todayInZone(timeZone?: string): Date {
  if (!timeZone)
    return startOfDay(new Date());

  const zoned = new TZDate(new Date(), timeZone);

  return new Date(zoned.getFullYear(), zoned.getMonth(), zoned.getDate());
}

/** `timeZone` 下的当前小时(0–23),给问候语等按时段的文案用。 */
export function hourInZone(timeZone?: string): number {
  return timeZone ? new TZDate(new Date(), timeZone).getHours() : new Date().getHours();
}

/** 按语言分两套的格式;单个字符串 = 两种语言同一个(日期牌那种只取一段的) */
type DatePattern = string | { en: string; zh: string };

function formatWithPattern(value: DateInput, pattern: DatePattern, options?: DateFormatOptions): string {
  const d = toDate(value);
  if (!d)
    return EMPTY_DATE;

  const zoned = options?.timeZone ? new TZDate(d, options.timeZone) : d;
  const locale = options?.locale ?? DEFAULT_DATE_FNS_LOCALE;

  const resolved = typeof pattern === 'string' ? pattern : locale.code?.startsWith('zh') ? pattern.zh : pattern.en;

  return format(zoned, resolved, { locale });
}

export function resolveDateFnsLocale(lang?: string): Locale {
  if (!lang)
    return DEFAULT_DATE_FNS_LOCALE;

  return DATE_FNS_LOCALES[lang as keyof typeof DATE_FNS_LOCALES] ?? DEFAULT_DATE_FNS_LOCALE;
}

export function formatDate(value: DateInput, options?: DateFormatOptions): string {
  return formatWithPattern(value, DATE_FMT, options);
}

export function formatDatetimeWithSeconds(value: DateInput, options?: DateFormatOptions): string {
  return formatWithPattern(value, DATETIME_WITH_SECONDS_FMT, options);
}

/**
 * 把选中日的 Y/M/D(墙上时间)在 `timeZone` 里重建,取当天边界的 epoch。
 * 故意不用 `startOfDay(new TZDate(d, tz))`:那是换算 instant,浏览器与目标时区相差大时会错一天。
 */
function dayBoundaryEpoch(value: Date, timeZone: string, end: boolean): number {
  return new TZDate(
    value.getFullYear(),
    value.getMonth(),
    value.getDate(),
    end ? 23 : 0,
    end ? 59 : 0,
    end ? 59 : 0,
    end ? 999 : 0,
    timeZone,
  ).getTime();
}

/** 选中日在 `timeZone` 下的起始 epoch 毫秒(不传则用浏览器时区)。 */
export function startOfDayEpoch(value: Date, timeZone?: string): number {
  return timeZone ? dayBoundaryEpoch(value, timeZone, false) : startOfDay(value).getTime();
}

/**
 * 序列化为后端 UTC 格式 `YYYY-MM-DDTHH:mm:ss.SSS+00:00`。
 * 入参视为墙上时间,`timeZone` 指明它挂在哪个时区;不传则用浏览器时区。
 */
export function toBackendUtc(value: DateInput, timeZone?: string): string {
  const d = toDate(value);
  if (!d)
    return '';

  if (!timeZone)
    return `${d.toISOString().slice(0, -1)}+00:00`;

  const wall = new TZDate(
    d.getFullYear(),
    d.getMonth(),
    d.getDate(),
    d.getHours(),
    d.getMinutes(),
    d.getSeconds(),
    d.getMilliseconds(),
    timeZone,
  );

  return `${new Date(wall.getTime()).toISOString().slice(0, -1)}+00:00`;
}
