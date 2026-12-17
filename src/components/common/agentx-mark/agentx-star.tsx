import { cn } from '@/lib/utils';

/**
 * AgentX 的四芒星(CAMP-E 原型的 SPARK 路径),里面是持续流动的炫彩色带 —— 形状由 `.agentx-star-iris` 的 mask 裁出,
 * 色带由 `animate-iris-flow` 推着平移(样式见 globals.css / theme.css)。系统开了「减少动态效果」时停住。
 */
export function AgentxStar({ className }: { className?: string }) {
  return <span aria-hidden className={cn('agentx-star-iris block animate-iris-flow motion-reduce:animate-none', className)} />;
}
