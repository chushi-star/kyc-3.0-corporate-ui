import type { ToasterProps } from 'sonner';
import {
  CircleCheckIcon,
  InfoIcon,
  Loader2Icon,
  OctagonXIcon,
  TriangleAlertIcon,
} from 'lucide-react';
import { DismissableLayer } from 'radix-ui/internal';
import { Toaster as Sonner } from 'sonner';

/**
 * DismissableLayer.Branch 与 toast 的 pointerEvents: 'auto' 配对:Radix 模态层会让 body 不可点,
 * 还回点击后又会被判为层外交互而关掉弹窗 / 抽屉;Branch 把 toast 豁免为层的一部分。
 */
function Toaster({ ...props }: ToasterProps) {
  return (
    <DismissableLayer.Branch>
      <Sonner
        theme="light"
        className="toaster group"
        icons={{
          success: <CircleCheckIcon className="size-4" />,
          info: <InfoIcon className="size-4" />,
          warning: <TriangleAlertIcon className="size-4" />,
          error: <OctagonXIcon className="size-4" />,
          loading: <Loader2Icon className="size-4 animate-spin" />,
        }}
        style={
          {
            // `--popover`/`--popover-foreground` don't exist as raw custom properties in
            // this theme (only the Tailwind `--color-popover*` tokens do) — using them
            // left default-type toasts with an invalid, transparent background.
            '--normal-bg': 'var(--surface-overlay)',
            '--normal-text': 'var(--text)',
            '--normal-border': 'var(--border)',
            '--border-radius': 'var(--radius)',
            // sonner 运行时注入的 CSS 不在任何 @layer 里,Tailwind 工具类压不过它 ——
            // 字体只能走 inline style(字号在 toastOptions,因为它挂在 toast 自身而非容器)。
            'fontFamily': 'var(--font)',
          } as React.CSSProperties
        }
        toastOptions={{ style: { fontSize: '14px', pointerEvents: 'auto' } }}
        {...props}
      />
    </DismissableLayer.Branch>
  );
}

export { Toaster };
