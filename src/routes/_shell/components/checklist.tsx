import type { FlowStep } from '@/lib/kyc';
import type { LucideIcon } from 'lucide-react';
import { useLocation } from '@tanstack/react-router';
import { BriefcaseIcon, BuildingIcon, CheckIcon, ChevronRightIcon, ClipboardListIcon, ClockIcon, CreditCardIcon, FileIcon, FileTextIcon, FolderIcon, GlobeIcon, LandmarkIcon, ListChecksIcon, PackageIcon, PenIcon, SparklesIcon, UsersIcon } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/common';
import { PaneResizer } from '@/components/layout/pane-resizer';
import { ADDON, flow, flowIdx, preOk, stepId, stepOk, tasks, tOk } from '@/lib/kyc';
import { cn } from '@/lib/utils';
import { useKyc, usePaneWidth } from '@/store';
import { useStepText } from '../hooks/use-step-text';
import { useGo } from '../utils';

/** 清单栏每一行的图标;没列出的步骤(签署类)用笔,其余用时钟 */
const STEP_ICON: Record<string, LucideIcon> = {
  basics: GlobeIcon,
  services: CreditCardIcon,
  prep: FileTextIcon,
  company: BuildingIcon,
  docs: FolderIcon,
  people: UsersIcon,
  business: BriefcaseIcon,
  indck: ClipboardListIcon,
  service: PackageIcon,
  tax: LandmarkIcon,
  review: FileIcon,
  declare: PenIcon,
  partner: PenIcon,
};

/**
 * 左侧清单栏(宽屏):标题「账户认证」,下面两组卡片 ——「账户设置」(公司概况、产品与服务)和「认证步骤」(清单各项),最后单独一张「复核提交」。
 * 每行:图标 + 名称 +「已完成」标签 + 右箭头;当前这一步高亮。不显示序号、副标题和「已完成 N / M」。
 * 从流程第一步就出现(不等服务选完);不在流程里的页面(欢迎页、提交后的状态页)不出。窄屏不出,改用页头的清单按钮。
 * 右缘可拖动调宽(220–440,双击恢复默认)。
 */
export function ChecklistRail() {
  const { t } = useTranslation();
  const s = useKyc();
  const go = useGo();
  const text = useStepText();
  const width = usePaneWidth('rail');
  const route = useLocation({ select: l => l.pathname.replace(/^\/|\/$/g, '') || 'home' });
  if (flowIdx(s, route) < 0)
    return null;

  const f = flow(s);
  const cur = stepId(route);
  const row = (x: FlowStep) => {
    const ok = stepOk(s, x);
    const now = cur === x.id;
    const Icon = STEP_ICON[x.id] ?? ClockIcon;
    const { title } = text(x.id);

    return (
      <button
        key={x.id}
        type="button"
        aria-current={now ? 'step' : undefined}
        className={cn('flex h-12.5 w-full cursor-pointer items-center gap-3 px-3 text-left hover:bg-(--item-hover)', now && 'bg-(--accent-subtle)')}
        onClick={() => {
          if (s.status) {
            toast.info(t('kyc.common.viewOnly'));

            return;
          }
          go(x.r);
        }}
      >
        <span className={cn('grid size-7 shrink-0 place-items-center rounded-full text-(--accent-text)', now ? 'bg-(--surface)' : 'bg-(--accent-subtle)')}>
          <Icon className="size-3.75" />
        </span>
        <span className={cn('min-w-0 flex-1 truncate typo-body font-semibold', now ? 'text-(--accent-text)' : 'text-(--text)')} title={title}>{title}</span>
        {ok && <span className="shrink-0 rounded-full bg-(--success-bg) px-2 py-0.5 typo-caption font-medium text-(--success-text)">{t('kyc.checklist.doneTag')}</span>}
        <ChevronRightIcon className="size-4 shrink-0 text-(--muted)" />
      </button>
    );
  };
  const card = (rows: FlowStep[]) => <div className="divide-y divide-(--border) overflow-hidden rounded-xl border border-(--border) bg-(--surface)">{rows.map(row)}</div>;
  const group = (label: string) => <div className="px-2 pt-5 pb-2 typo-body font-semibold text-(--text)">{label}</div>;

  return (
    <aside className="relative hidden shrink-0 border-r border-(--border) bg-(--surface) md:block" style={{ width }}>
      <nav className="flex h-full flex-col overflow-y-auto px-3 py-6" aria-label={t('kyc.checklist.title')}>
        <span className="px-2 pt-1 typo-h5 font-semibold text-(--text)">{t('kyc.checklist.title')}</span>
        {group(t('kyc.checklist.before'))}
        {card(f.filter(x => x.pre))}
        {group(t('kyc.checklist.list'))}
        {card(f.filter(x => x.task))}
        <div className="mt-5">{card(f.filter(x => x.last))}</div>
      </nav>
      <PaneResizer pane="rail" />
    </aside>
  );
}

/**
 * 清单按钮(窄屏):收在页头右侧 —— 一个带完成数角标的按钮,点开是完整清单,可跳任意一项。宽屏有左侧清单栏,不出这个按钮。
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
          className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-full border border-(--border) px-3 typo-body font-semibold text-(--text) tabular-nums transition-colors hover:border-(--border-strong) data-[state=open]:border-(--border-strong) md:hidden"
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
