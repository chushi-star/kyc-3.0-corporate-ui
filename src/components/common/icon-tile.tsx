import type { LucideIcon } from 'lucide-react';
import { cn } from '@/lib/utils';

/** 40px 圆角方块里一个 lucide 图标:淡紫底紫图标(默认)或淡绿底绿图标。卖点 / 步骤说明列表的行首图标用 */
export function IconTile({ icon: Icon, tone = 'accent', className }: { icon: LucideIcon; tone?: 'accent' | 'success'; className?: string }) {
  return (
    <span className={cn('flex size-10 shrink-0 items-center justify-center rounded-xl', tone === 'accent' ? 'bg-(--accent-subtle) text-(--accent)' : 'bg-(--success-bg) text-(--success)', className)}>
      <Icon className="size-5" aria-hidden />
    </span>
  );
}
