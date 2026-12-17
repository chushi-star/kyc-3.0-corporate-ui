import type { LucideIcon } from 'lucide-react';
import type { ThemePreference } from '@/store';
import { MonitorIcon, MoonIcon, SunIcon } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui';
import { cn } from '@/lib/utils';
import { useUiStore } from '@/store';

export interface ThemeToggleProps {
  /** `segmented`:菜单设置行里的三图标分段选择;`icon`:36px 圆形按钮,亮 ⇄ 暗互切,与顶栏其他图标按钮一致。 */
  variant?: 'segmented' | 'icon';
  className?: string;
  /** 无障碍标签,缺省用通用文案。 */
  label?: string;
}

/** 顺序照 Vercel 头像菜单:跟随系统在最左。 */
const OPTIONS: { value: ThemePreference; icon: LucideIcon; labelKey: string }[] = [
  { value: 'system', icon: MonitorIcon, labelKey: 'sidebar.menu.themeSystem' },
  { value: 'light', icon: SunIcon, labelKey: 'sidebar.menu.themeLight' },
  { value: 'dark', icon: MoonIcon, labelKey: 'sidebar.menu.themeDark' },
];

/**
 * 主题选择器,状态与 View Transition 在 `useUiStore`。
 * 用分段选择而非循环切换按钮:循环按钮看不出下一档是什么。
 */
export function ThemeToggle({ variant = 'icon', className, label }: ThemeToggleProps) {
  const { t } = useTranslation();
  const theme = useUiStore(s => s.theme);
  const resolvedTheme = useUiStore(s => s.resolvedTheme);
  const setTheme = useUiStore(s => s.setTheme);
  const toggleTheme = useUiStore(s => s.toggleTheme);
  const ariaLabel = label ?? t('sidebar.menu.theme');

  if (variant === 'segmented') {
    return (
      <div
        role="radiogroup"
        aria-label={ariaLabel}
        className={cn('flex shrink-0 items-center gap-0.5 rounded-full border border-(--border) bg-(--fill) p-0.5', className)}
      >
        {OPTIONS.map(({ value, icon: OptionIcon, labelKey }) => {
          const selected = theme === value;

          return (
            <Tooltip key={value}>
              <TooltipTrigger asChild>
                <button
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  aria-label={t(labelKey)}
                  onClick={e => setTheme(value, { x: e.clientX, y: e.clientY })}
                  className={cn(
                    'flex size-7 cursor-pointer items-center justify-center rounded-full transition-colors',
                    selected ? 'bg-(--surface) text-(--text) shadow-sm' : 'text-(--muted) hover:text-(--text)',
                  )}
                >
                  <OptionIcon className="size-4" />
                </button>
              </TooltipTrigger>
              <TooltipContent>{t(labelKey)}</TooltipContent>
            </Tooltip>
          );
        })}
      </div>
    );
  }

  const isDark = resolvedTheme === 'dark';

  return (
    <button
      type="button"
      onClick={e => toggleTheme({ x: e.clientX, y: e.clientY })}
      aria-label={ariaLabel}
      aria-pressed={isDark}
      className={cn(
        'flex size-9 cursor-pointer items-center justify-center rounded-full text-(--text) transition-colors hover:bg-(--item-hover)',
        className,
      )}
    >
      {isDark ? <MoonIcon className="size-4.5" /> : <SunIcon className="size-4.5" />}
    </button>
  );
}
