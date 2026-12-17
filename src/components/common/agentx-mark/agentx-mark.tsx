import type { LucideIcon } from 'lucide-react';
import type { Ref } from 'react';
import { cn } from '@/lib/utils';
import { AgentxStar } from './agentx-star';
import { KyaBadge } from './kya-badge';

const MARK_SIZE = {
  xs: 'size-8',
  sm: 'size-10',
  md: 'size-16',
  lg: 'size-20',
} as const;
/** 换了图标(如邮箱验证的邮件)时的图标尺寸;缺省的四芒星按容器比例撑开,不用这张表。 */
const ICON_SIZE = {
  xs: 'size-4',
  sm: 'size-5',
  md: 'size-7',
  lg: 'size-9',
} as const;

interface AgentxMarkProps {
  /** 指向标识方块本身(不含角标)—— 完成页的光隧道用它对准标识中心。 */
  ref?: Ref<HTMLSpanElement>;
  size?: keyof typeof MARK_SIZE;
  /** 底座里的图标。缺省是 AgentX 的四芒星;别的步骤(如邮箱验证)换图标,底座不变。 */
  icon?: LucideIcon;
  /** 正在处理(准备环境、MetaComp 审核):整块明暗交替。静态页面别开。 */
  working?: boolean;
  /** 已认证:右下角压一枚 KYA 徽章。 */
  certified?: boolean;
  className?: string;
}

/**
 * AgentX 的圆形标识:开通流程每一页、首页入口、对话面板都用它。移植自 auth1.0 的 AgentX demo。
 * 正式 logo 到位后只换这里 —— 别处别再手画标识,状态走 props。底色见 `.agentx-mark-bg`(不随主题翻)。
 */
export function AgentxMark({ ref, size = 'md', icon: Icon, working = false, certified = false, className }: AgentxMarkProps) {
  return (
    <span className={cn('relative inline-flex shrink-0', className)}>
      <span ref={ref} className={cn('agentx-mark-bg flex items-center justify-center rounded-full', MARK_SIZE[size], working && 'animate-pulse motion-reduce:animate-none')}>
        {Icon ? <Icon className={ICON_SIZE[size]} aria-hidden /> : <AgentxStar className="size-[72%]" />}
      </span>
      {certified && <KyaBadge className="absolute -right-[6%] -bottom-[6%] w-[45%]" />}
    </span>
  );
}
