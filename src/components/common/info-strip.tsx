import type { ReactNode } from 'react';
import { InfoIcon } from 'lucide-react';
import { cn } from '@/lib/utils';

/**
 * 渐变信息条:「这是什么 / 会怎样」这一档的背景说明(新建客户选 Corporation、兑换币对未开通)。
 * 浅 accent → 浅灰渐变(同 VisionX 入口条)加细边框;只是一条信息,不可点、不托别的控件。
 * 要用户当场处理的提醒(报错、风险)仍走 `Alert`。正文窄于 768 时字号降一档(容器查询,外层需是 @container)。
 */
export function InfoStrip({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div className={cn('flex items-center gap-2 rounded-lg border border-(--border) bg-linear-to-r from-(color:--accent-subtle)/50 to-(color:--neutral-bg)/50 px-3 py-2.5 typo-body text-(--text) @max-3xl:typo-caption', className)}>
      <InfoIcon className="size-4 shrink-0 text-(--accent)" />
      <div className="min-w-0 flex-1">{children}</div>
    </div>
  );
}
