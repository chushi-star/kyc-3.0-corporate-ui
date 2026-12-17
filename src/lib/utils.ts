import type { ClassValue } from 'clsx';
import { configResponsive } from 'ahooks';
import { clsx } from 'clsx';
import { extendTailwindMerge } from 'tailwind-merge';

// ahooks `useResponsive` 断点对齐 Tailwind 默认值
// 外壳(导航收展、正文边距)不看这里,看工作区宽度(见 `useWorkspaceBand`)
configResponsive({ xs: 0, sm: 640, md: 768, lg: 1024, xl: 1280 });

// 把 typo-* 注册为 font-size 组:否则 tailwind-merge 不知道它们彼此及与 text-* 冲突,
// cn() 合并(cva 基础 + size 变体,或 className 覆盖)会两个都留,由 CSS 先后决定,悄悄弄坏 Button/Input 等字号。
const twMerge = extendTailwindMerge({
  extend: {
    classGroups: {
      'font-size': [
        'typo-headline-1',
        'typo-headline-2',
        'typo-headline-3',
        'typo-h1',
        'typo-h1-sm',
        'typo-h2',
        'typo-h2-sm',
        'typo-h3',
        'typo-h4',
        'typo-h5',
        'typo-body-lg',
        'typo-body',
        'typo-body-sm',
        'typo-caption',
      ],
    },
  },
});

/** 合并 className,并按 tailwind-merge 去除冲突类。 */
export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}
