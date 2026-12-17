import type { ReactNode } from 'react';
import { CheckIcon, ClockIcon, XIcon } from 'lucide-react';
import { cn } from '@/lib/utils';

/** done 已完成 / cur 进行中 / act 等客户处理 / rej 未通过 / todo 还没到 */
export type TlState = 'done' | 'cur' | 'act' | 'rej' | 'todo';

export interface TlStep {
  id: string;
  label: string;
  /** 状态说明;todo 不显示 */
  sub?: string;
  state: TlState;
  /** 本步自己的时长预估 */
  eta?: string;
  extra?: ReactNode;
}

const DOT: Record<TlState, string> = {
  // 实心圆点上的图标统一白色加粗(同清单浮层的已完成对勾)
  done: 'border-(--success) bg-(--success) text-(--text-white)',
  cur: 'border-(--accent) bg-(--surface)',
  act: 'border-(--warning) bg-(--warning) text-(--text-white)',
  rej: 'border-(--danger) bg-(--danger) text-(--text-white)',
  todo: 'border-(--border-strong) bg-(--surface)',
};

/** 审核状态的竖向时间轴(圆点按状态着色,与 DetailTimeline 的日程轴不同,所以单写) */
export function PostTimeline({ steps }: { steps: TlStep[] }) {
  return (
    <ol className="flex flex-col">
      {steps.map((x, i) => (
        <li key={x.id} className="relative flex gap-3 pb-5 last:pb-0">
          {i < steps.length - 1 && <span className="absolute top-6 bottom-0 left-2.5 border-l border-(--border-strong)" aria-hidden />}
          <span className={cn('relative mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full border-2 typo-caption font-bold', DOT[x.state])}>
            {x.state === 'done' && <CheckIcon className="size-3" strokeWidth={4} />}
            {x.state === 'rej' && <XIcon className="size-3" strokeWidth={4} />}
            {x.state === 'act' && <span className="text-[11px] leading-none font-black">!</span>}
            {x.state === 'cur' && <span className="size-2 rounded-full bg-(--accent)" />}
          </span>
          <div className="flex min-w-0 flex-1 flex-col gap-0.5">
            <div className="flex items-center justify-between gap-2">
              <span className={cn('typo-body font-semibold', x.state === 'todo' ? 'text-(--muted)' : 'text-(--text)')}>{x.label}</span>
              {x.eta && (
                <span className="flex shrink-0 items-center gap-1 typo-caption text-(--muted)">
                  <ClockIcon className="size-3" aria-hidden />
                  {x.eta}
                </span>
              )}
            </div>
            {x.sub && x.state !== 'todo' && <span className="typo-caption text-(--muted)">{x.sub}</span>}
            {x.extra}
          </div>
        </li>
      ))}
    </ol>
  );
}
