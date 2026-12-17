import type { FlowStep } from '@/lib/kyc';
import { CheckIcon, ListChecksIcon, SparklesIcon } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/common';
import { ADDON, flow, flowIdx, preOk, stepId, stepOk, tasks, tOk } from '@/lib/kyc';
import { cn } from '@/lib/utils';
import { useKyc } from '@/store';
import { useStepText } from '../hooks/use-step-text';
import { useGo } from '../utils';

/**
 * 清单(demo8):不再占一页,收在页头右侧 —— 一个带完成数角标的按钮,点开是完整清单,可跳任意一项。
 * 清单是服务决定的,所以服务选完之前不出现(否则是个 0/0 的空按钮,分母还会当着用户的面跳)。
 */
export function ChecklistButton({ route }: { route: string }) {
  const { t } = useTranslation();
  const s = useKyc();
  const go = useGo();
  const text = useStepText();
  const [open, setOpen] = useState(false);
  // 只在流程内的页面出现(提交后的状态页等不挂)
  if (!s.done.services || flowIdx(s, route) < 0)
    return null;

  const f = flow(s);
  const ts = tasks(s);
  const dn = ts.filter(x => tOk(s, x)).length;
  const all = ts.length > 0 && dn === ts.length;
  const cur = stepId(route);
  const left = f.filter(x => !stepOk(s, x) && !x.last).reduce((a, x) => a + (x.task && preOk(s, x.task) ? 1 : x.m), 0);
  const addon = ts.filter(x => ADDON.has(x.id)).length;

  const row = (x: FlowStep, i: number) => {
    const ok = stepOk(s, x);
    const now = cur === x.id;
    const pf = !!x.task && preOk(s, x.task);
    const { title, desc } = text(x.id);

    return (
      <button
        key={x.id}
        type="button"
        className={cn('flex w-full cursor-pointer items-start gap-3 rounded-md px-2 py-2 text-left hover:bg-(--item-hover)', now && 'bg-(--accent-subtle)')}
        onClick={() => {
          setOpen(false);
          if (s.status) {
            toast.info(t('kyc.common.viewOnly'));

            return;
          }
          go(x.r);
        }}
      >
        <span className={cn('mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full border typo-caption', ok ? 'border-(--success) bg-(--success) text-(--on-success)' : 'border-(--border-strong) text-(--muted)')}>
          {ok ? <CheckIcon className="size-3" strokeWidth={4} /> : pf ? <SparklesIcon className="size-3 text-(--accent)" /> : x.task ? i + 1 : ''}
        </span>
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="typo-body font-medium text-(--text)">
            {title}
            {/* 标签整颗不拆行:放不下就整颗挪到下一行 */}
            {ADDON.has(x.id) && <span className="ml-2 inline-block rounded-sm whitespace-nowrap bg-(--accent-subtle) px-1.5 py-0.5 typo-caption text-(--accent-text)">{t('kyc.checklist.addon')}</span>}
          </span>
          {!ok && <span className="typo-caption text-(--muted)">{pf ? t('kyc.checklist.prefilled') : now ? t('kyc.checklist.here') : desc}</span>}
        </span>
        {!ok && !now && x.m > 0 && <span className="shrink-0 typo-caption text-(--subtle)">{t('kyc.common.minutes', { count: x.m })}</span>}
      </button>
    );
  };

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        {/* 胶囊描边:图标 + 完成数(全部完成时换成对勾) */}
        <button
          type="button"
          aria-label={t('kyc.checklist.open')}
          className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-full border border-(--border) px-3 typo-body font-semibold text-(--text) tabular-nums transition-colors hover:border-(--border-strong) data-[state=open]:border-(--border-strong)"
        >
          <ListChecksIcon className="size-4.5 shrink-0" />
          {all ? <CheckIcon className="size-4 text-(--success-text)" /> : `${dn}/${ts.length}`}
        </button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-90 p-2">
        <div className="flex flex-col gap-1 px-2 pt-1 pb-2">
          <span className="typo-h5 font-semibold text-(--text)">{t('kyc.checklist.title')}</span>
          <span className="typo-caption text-(--muted)">
            {t('kyc.checklist.done', { done: dn, total: ts.length })}
            {all ? ` · ${t('kyc.checklist.ready')}` : left ? ` · ${t('kyc.checklist.left', { count: left })}` : ''}
          </span>
          <span className="typo-caption text-(--muted)">{addon ? t('kyc.checklist.mixAddon', { standard: ts.length - addon, addon }) : t('kyc.checklist.mix', { standard: ts.length })}</span>
          <div className="mt-1 h-1 overflow-hidden rounded-full bg-(--fill)">
            <div className="h-full rounded-full bg-(--accent) transition-[width]" style={{ width: `${ts.length ? Math.round(dn / ts.length * 100) : 0}%` }} />
          </div>
        </div>
        <div className="max-h-[60dvh] overflow-y-auto">
          <div className="px-2 pt-2 pb-1 typo-caption font-semibold text-(--subtle) uppercase">{t('kyc.checklist.before')}</div>
          {f.filter(x => x.pre).map(row)}
          <div className="px-2 pt-2 pb-1 typo-caption font-semibold text-(--subtle) uppercase">{t('kyc.checklist.list')}</div>
          {f.filter(x => x.task).map(row)}
          <div className="px-2 pt-2 pb-1 typo-caption font-semibold text-(--subtle) uppercase">{t('kyc.checklist.finish')}</div>
          {f.filter(x => x.last).map(row)}
        </div>
      </PopoverContent>
    </Popover>
  );
}
