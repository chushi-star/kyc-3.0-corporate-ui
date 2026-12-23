import type { RevPreset } from '@/lib/kyc';
import { useLocation, useNavigate } from '@tanstack/react-router';
import { Settings2Icon } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/common';
import { agreements, freshState, resume, revState, rfiList, seedCompany, setReview, signAll, tasks } from '@/lib/kyc';
import { cn } from '@/lib/utils';
import { useKyc, useKycStore } from '@/store';
import { useStepText } from '../hooks/use-step-text';
import { toPath, toRoute, useGo } from '../utils';

/** 场景预设(对应 demo9 面板「企业」那几个);返回要跳去的页面 */
const PRESETS: { id: string; run: () => string }[] = [
  { id: 'fresh', run: () => {
    const d = freshState();
    d.f.email = 'vincy@example.com';
    useKycStore.getState().replace(d);

    return 'home';
  } },
  { id: 'submittedHigh', run: () => {
    const d = seedCompany({ svc: ['dpt'] });
    tasks(d).forEach((x) => {
      d.done[x.id] = true;
    });
    signAll(d, agreements(d).map(a => a.id));
    Object.assign(d, { status: 'review', ref: 'AL-C-204815', subAt: '7 Oct, 10:24', crrm: 'high' });
    d.f.trueInfo = true;
    useKycStore.getState().replace(d);

    return 'status';
  } },
  { id: 'fi', run: () => {
    const d = seedCompany({ ind: 'V06.01.02', svc: ['dpt'] });
    d.done.company = true;
    useKycStore.getState().replace(d);

    return resume(d);
  } },
  { id: 'listed', run: () => {
    const d = seedCompany({ c: 'HK', listed: 'HKEX', svc: ['twealth'] });
    d.f.coName = '';
    useKycStore.getState().replace(d);

    return resume(d);
  } },
  { id: 'dig', run: () => {
    const d = seedCompany({ ind: 'V03.02.01', svc: ['dpt'] });
    d.done.company = true;
    useKycStore.getState().replace(d);

    return resume(d);
  } },
];

const REVS: RevPreset[] = ['review', 'rfi', 'edd', 'ok', 'rej'];

/**
 * 演示控制器:左下角浮动圆钮,点开是场景 / 页面 / 审核进度面板(demo9 左侧演示面板的替身),不占页面空间。
 * 选场景、跳页、切审核状态后自动收起。
 */
export function DemoController() {
  const { t } = useTranslation();
  const s = useKyc();
  const update = useKycStore(st => st.update);
  const go = useGo();
  const navigate = useNavigate();
  const text = useStepText();
  const cur = toRoute(useLocation({ select: l => l.pathname }));
  const [open, setOpen] = useState(false);

  const jump = (r: string) => {
    setOpen(false);
    if (r === 'reject' && !s.rej)
      update((d) => { d.rej = { msg: 'underage', back: 'basics' }; });
    if ((r === 'submitted' || r === 'status') && !s.status) {
      update((d) => {
        d.status = 'review';
        d.ref = 'AL-C-204815';
        d.subAt = '7 Oct, 10:24';
      });
    }
    if (r === 'rfi') {
      const first = rfiList(useKycStore.getState().s)[0];
      if (!first)
        return;
      void navigate({ to: '/rfi', search: { id: first.id } as never });

      return;
    }
    go(r);
  };

  const pages: [string, string][] = [
    ['home', t('demo.page.home')],
    ['basics', t('demo.page.basics')],
    ['services', t('demo.page.services')],
    ['prep', text('prep').title],
    ...tasks(s).map(x => [`task/${x.id}`, text(x.id).title] as [string, string]),
    ['task/identity', t('demo.page.identity')],
    ['task/identity/confirm', t('demo.page.confirm')],
    ['task/identity/face', t('demo.page.face')],
    ['review', t('demo.page.review')],
    ['submitted', t('demo.page.submitted')],
    ['status', t('demo.page.status')],
    ['rfi', t('demo.page.rfi')],
    ['addsvc', t('demo.page.addsvc')],
    // 不受理是旁支,不在主流程里,放最后
    ['reject', t('demo.page.reject')],
  ];
  const rev = revState(s);
  const rfis = rfiList(s);
  const pb = (on: boolean, dim?: boolean) => cn(
    'flex w-full cursor-pointer items-center gap-2 rounded-md px-2.5 py-1.5 text-left typo-body transition-colors',
    on ? 'bg-(--accent-subtle) font-medium text-(--accent-text)' : 'text-(--description) hover:bg-(--item-hover)',
    dim && 'pointer-events-none opacity-40',
  );
  const group = 'px-2.5 pt-4 pb-1.5 typo-caption font-semibold text-(--subtle) uppercase';

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          type="button"
          aria-label={t('demo.open')}
          className={cn(
            // 手机上抬到 AgentX 胶囊与流程页底栏之上,不挡「返回」
            'fixed bottom-5 left-5 z-40 flex size-12 max-md:bottom-[calc(env(safe-area-inset-bottom,0px)+10rem)] cursor-pointer items-center justify-center rounded-full shadow-(--shadow-lg) transition-transform hover:scale-105',
            open ? 'bg-(--text) text-(--surface)' : 'bg-(--primary) text-(--on-primary)',
          )}
        >
          <Settings2Icon className="size-5" />
        </button>
      </PopoverTrigger>
      {/* 限高 = Radix 算出的这一侧可用高度:圆钮在手机上被抬高,往上弹的空间不够时别飞出屏幕顶 */}
      <PopoverContent
        side="top"
        align="start"
        sideOffset={12}
        collisionPadding={12}
        className="max-h-(--radix-popover-content-available-height) w-72 overflow-y-auto p-2"
      >
        <div className="px-2.5 pt-1">
          <div className="typo-h5 font-semibold text-(--text)">{t('demo.title')}</div>
          <div className="typo-caption text-(--muted)">{t('demo.subtitle')}</div>
        </div>

        <div className={group}>{t('demo.scenarios')}</div>
        {PRESETS.map(p => (
          <button
            key={p.id}
            type="button"
            className={cn(pb(false), 'flex-col items-start gap-0')}
            onClick={() => {
              setOpen(false);
              go(p.run());
            }}
          >
            <span className="font-medium text-(--text)">{t(`demo.preset.${p.id}.t`)}</span>
            <span className="typo-caption text-(--muted)">{t(`demo.preset.${p.id}.d`)}</span>
          </button>
        ))}

        <div className={group}>{t('demo.pages')}</div>
        {pages.map(([r, label]) => (
          <button key={r} type="button" className={pb(cur === r, r === 'rfi' && !rfis.length)} onClick={() => jump(r)}>
            <span className={cn('size-1.5 shrink-0 rounded-full', cur === r ? 'bg-(--accent)' : 'bg-(--border-strong)')} />
            {label}
          </button>
        ))}

        {s.status && (
          <>
            <div className={group}>{t('demo.review')}</div>
            <div className="flex flex-wrap gap-1.5 px-1">
              {REVS.map(v => (
                <button
                  key={v}
                  type="button"
                  className={cn('cursor-pointer rounded-md border px-2.5 py-1 typo-caption', rev === v ? 'border-(--accent) bg-(--accent-subtle) text-(--accent-text)' : 'border-(--border) text-(--description) hover:bg-(--item-hover)')}
                  onClick={() => {
                    setOpen(false);
                    update(d => setReview(d, v));
                    go('status');
                  }}
                >
                  {t(`demo.rev.${v}`)}
                </button>
              ))}
            </div>
            <div className="px-1 pt-1.5">
              <button
                type="button"
                className={cn('cursor-pointer rounded-md border border-(--border) px-2.5 py-1 typo-caption text-(--description) hover:bg-(--item-hover)', !rfis.length && 'pointer-events-none opacity-40')}
                onClick={() => {
                  // 同一条链接客户在别处交了:我们拉到状态后就不再展示
                  update((d) => {
                    rfiList(d).forEach((r) => {
                      if (r.id === 'doc') {
                        d.status = 'review';
                        delete d.f.rfiDoc;
                        delete d.files.rfiDoc;
                      }
                      if (r.id === 'sow')
                        d.done.sow = true;
                    });
                  });
                  toast.success(t('demo.submittedElsewhereToast'));
                }}
              >
                {t('demo.submittedElsewhere')}
              </button>
            </div>
            <div className={group}>{t('demo.addService')}</div>
            <div className="flex gap-1.5 px-1">
              <span className={cn('rounded-md border px-2.5 py-1 typo-caption', s.add.sub.length ? 'border-(--accent) bg-(--accent-subtle) text-(--accent-text)' : 'border-(--border) text-(--subtle) opacity-40')}>{t('demo.addReviewing')}</span>
              <button
                type="button"
                className={cn('cursor-pointer rounded-md border border-(--border) px-2.5 py-1 typo-caption text-(--description) hover:bg-(--item-hover)', !s.add.sub.length && 'pointer-events-none opacity-40')}
                onClick={() => {
                  // 新服务进 services,也要进可提供产品清单,否则会被当成「落空的服务」
                  update((d) => {
                    d.services = [...new Set([...d.services, ...d.add.sub])];
                    if (d.offered)
                      d.offered = [...new Set([...d.offered, ...d.add.sub])];
                    d.add.sub = [];
                  });
                  setOpen(false);
                  go('status');
                }}
              >
                {t('demo.addApprove')}
              </button>
            </div>
          </>
        )}

        <div className="mt-3 border-t border-(--border) pt-2">
          <button
            type="button"
            className={cn(pb(false), 'text-(--danger-text)')}
            onClick={() => {
              setOpen(false);
              PRESETS[0].run();
              void navigate({ to: toPath('home') as '/' });
            }}
          >
            {t('demo.reset')}
          </button>
        </div>
      </PopoverContent>
    </Popover>
  );
}
