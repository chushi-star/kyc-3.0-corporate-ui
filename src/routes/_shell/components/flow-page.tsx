import type { ReactNode } from 'react';
import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { useTranslation } from 'react-i18next';
import { PageHeader } from '@/components/common';
import { Button } from '@/components/ui';
import { APP_FOOTER_ID } from '@/lib/app-scroll';
import { cn } from '@/lib/utils';
import { useBackText } from '../hooks/use-back-text';
import { useGo } from '../utils/nav';
import { ChecklistButton } from './checklist';

interface FlowPageProps {
  /** 本页在规则层里的路由名(如 'task/company'),决定进度条走到第几格 */
  route: string;
  title: ReactNode;
  subtitle?: ReactNode;
  /** 返回到哪一页(规则层路由名);不给则不出返回链接 */
  back?: string | null;
  /** 页内退一步(如风险评估回上一题、公司信息回到选来源);给了就优先于 `back` */
  onBack?: () => void;
  /** 页头右侧额外的动作(清单按钮总在最右) */
  actions?: ReactNode;
  /** 底部操作栏的主按钮(靠右;返回由 back / onBack 在左边自动出);吸底 */
  footer?: ReactNode;
  /** 正文宽度:表单页窄、复核 / 状态页宽 */
  width?: 'form' | 'wide';
  children: ReactNode;
}

/**
 * 开户流程每一页的骨架:页头(标题 / 清单)→ 正文 → 吸底操作栏(左返回、右主按钮)。
 * 进度条在顶栏底边(见 Topbar),不随正文滚动;清单按钮只在流程内的页面出现。
 */
export function FlowPage({ route, title, subtitle, back, onBack, actions, footer, width = 'form', children }: FlowPageProps) {
  const box = width === 'form' ? 'max-w-3xl' : 'max-w-5xl';

  return (
    <div className="flex flex-1 flex-col">
      {/* 左右边距:正文窄于 768(手机 / AgentX 挤窄)时 16,否则 24 —— 按正文容器宽度,不看视口 */}
      <div className={cn('mx-auto w-full flex-1 px-6 pb-12 @max-3xl:px-4', box)}>
        <PageHeader
          title={title}
          subtitle={subtitle}
          actions={(
            <div className="flex items-center gap-2">
              {actions}
              <ChecklistButton route={route} />
            </div>
          )}
        />
        <div className="mt-6 flex flex-col gap-5">{children}</div>
      </div>
      <StepFooter back={back} onBack={onBack} box={box}>{footer}</StepFooter>
    </div>
  );
}

/**
 * 吸底操作栏:左边「返回」,右边主按钮(页面传进来的 footer)。按钮桌面固定最小宽度,窄屏等宽平分整行。
 * 返回不放在页头:页头那个小箭头看不清,和「继续」放在一起才是一对。
 * 渲染到外壳的底栏挂点(`APP_FOOTER_ID`,滚动容器之外),不吸在正文里 —— 滚到底的回弹不会带着它晃。
 */
export function StepFooter({ back, onBack, box = 'max-w-3xl', children }: { back?: string | null; onBack?: () => void; box?: string; children?: ReactNode }) {
  const { t } = useTranslation();
  const go = useGo();
  const backText = useBackText();
  // 挂点在外壳里、滚动容器之外;预渲染阶段没有 DOM,挂载后再找
  const [slot, setSlot] = useState<HTMLElement | null>(null);
  useEffect(() => setSlot(document.getElementById(APP_FOOTER_ID)), []);
  const hasBack = !!onBack || !!back;
  if ((!hasBack && !children) || !slot)
    return null;

  return createPortal(
    <div className="border-t border-(--border) bg-(--surface)">
      {/* 窄屏:所有按钮按等宽列排(grid auto-cols-fr),不受文字长短影响;桌面:返回靠左、主按钮靠右,最小宽 160 */}
      <div className={cn('mx-auto grid w-full auto-cols-fr grid-flow-col gap-3 px-6 py-3 md:flex md:items-center @max-3xl:px-4', box)}>
        {hasBack && (
          <Button
            variant="outline"
            size="lg"
            title={onBack ? undefined : backText(back)}
            className="w-full md:w-auto md:min-w-40"
            onClick={() => (onBack ? onBack() : go(back!))}
          >
            {t('kyc.common.back')}
          </Button>
        )}
        <div className="contents md:ml-auto md:flex md:items-center md:gap-3 max-md:*:w-full md:*:min-w-40">{children}</div>
      </div>
    </div>,
    slot,
  );
}

/** 正文里的小节标题 */
export function Section({ title, extra, children, className }: { title: ReactNode; extra?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={cn('flex flex-col gap-4', className)}>
      {/* 放得下就一行(标题左、动作右);窄到放不下时动作整体折到下一行,不挤成几截 */}
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
        <h2 className="typo-h5 font-semibold text-(--text) @max-3xl:typo-body-lg">{title}</h2>
        {extra}
      </div>
      {children}
    </section>
  );
}
