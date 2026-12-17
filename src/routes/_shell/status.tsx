import type { LucideIcon } from 'lucide-react';
import type { TlStep } from './components/post-timeline';
import type { Rfi } from '@/lib/kyc';
import { createFileRoute, useNavigate } from '@tanstack/react-router';
import { BanIcon, ClockIcon, CoinsIcon, HandshakeIcon, LandmarkIcon, LayersIcon, PlusIcon, ShieldCheckIcon, TriangleAlertIcon, WalletIcon } from 'lucide-react';
import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { AppBadge, ContentCard } from '@/components/common';
import { Button } from '@/components/ui';
import { addAvail, agrDone, BASE, crrmHigh, ensureOffer, notOffered, offered, postStep, rfiList, SERVICES, useKycText } from '@/lib/kyc';
import { cn } from '@/lib/utils';
import { useKyc, useKycStore } from '@/store';
import { HomeLink, PostPage, ResultHero, RowCard, SupportCard } from './components/post-layout';
import { PostTimeline } from './components/post-timeline';
import { useStepText } from './hooks';
import { useGo } from './utils';
import { rfiTitle } from './utils/post';

export const Route = createFileRoute('/_shell/status')({
  component: Status,
});

const ICON: Record<string, LucideIcon> = { bank: LandmarkIcon, layers: LayersIcon, wallet: WalletIcon, coins: CoinsIcon };
const svcIcon = (v: string) => ICON[SERVICES.find(x => x.v === v)?.ic ?? ''] ?? LayersIcon;

/**
 * 审核状态。对客户只有一个「Under review」:文件审核、筛查、CRRM 风险评估、EDD 都在这一步里,风险评级不对客户展示;
 * 要客户做的事一律以补充资料卡片出现在上面。已批准且协议签完 = 已开户,改为展示已开通 / 未开通的服务与追加入口。
 */
function Status() {
  const { t } = useTranslation();
  const s = useKyc();
  const update = useKycStore(st => st.update);

  // 已批准但还没算可提供清单(控制器直接切到 approved 时),补算一次
  useEffect(() => {
    if (s.status === 'approved' && !s.offered)
      update(ensureOffer);
  }, [s.status, s.offered, update]);

  if (s.status === 'approved' && agrDone(s))
    return <Verified />;

  const ps = postStep(s);
  const open = rfiList(s);
  const ok = !open.length && !!s.crrm && (!crrmHigh(s) || s.eddRes === 'approved');
  const rejected = ps === 'rejected';
  const steps: TlStep[] = [
    { id: 'submitted', label: t('kycPost.status.step.submitted'), sub: s.subAt || t('kycPost.status.today'), state: 'done' },
    {
      id: 'review',
      label: t('kycPost.status.step.review'),
      sub: open.length ? t('kycPost.status.waiting') : rejected ? t('kycPost.status.notApproved') : ok ? t('kycPost.status.completed') : t('kycPost.status.inProgress'),
      state: open.length ? 'act' : rejected ? 'rej' : ok ? 'done' : 'cur',
      eta: open.length || ok || rejected ? undefined : t('kycPost.status.eta'),
      extra: rejected ? <span className="mt-1 typo-caption text-(--danger)">{t('kycPost.status.rejectedNote')}</span> : undefined,
    },
    // 协议已在提交前签完,这里只剩「什么时候生效」:BR-20 要求审核通过后才生效
    ...(rejected
      ? []
      : [
          { id: 'agreements', label: t('kycPost.status.step.agreements'), state: ok ? 'done' : 'todo' } as TlStep,
          { id: 'ready', label: t('kycPost.status.step.ready'), state: 'todo' } as TlStep,
        ]),
  ];

  return (
    // 结构同结果页:居中的状态头 → 要处理的补件 → 时间线 → 联系客服 → 返回首页文字链接
    <PostPage>
      {rejected
        ? (
            <ResultHero icon={BanIcon} tone="danger" title={t('kycPost.status.hero.rejected')}>
              <span>{t('kycPost.status.hero.rejectedDesc')}</span>
            </ResultHero>
          )
        : open.length
          ? (
              <ResultHero icon={TriangleAlertIcon} tone="warning" title={t('kycPost.status.hero.action')}>
                <span>{t('kycPost.status.rfiNeed')}</span>
              </ResultHero>
            )
          : (
              <ResultHero icon={ok ? ShieldCheckIcon : ClockIcon} tone={ok ? 'success' : 'accent'} title={ok ? t('kycPost.status.hero.done') : t('kycPost.status.hero.review')}>
                <span>{ok ? t('kycPost.status.hero.doneDesc') : t('kycPost.status.eta')}</span>
              </ResultHero>
            )}
      {open.map(r => <RfiCard key={r.id} r={r} />)}
      {/* 时间轴与联系客服拼成一个框 */}
      <ContentCard className="flex flex-col divide-y divide-(--border) overflow-hidden p-0">
        <div className="p-5">
          <PostTimeline steps={steps} />
        </div>
        <SupportCard bare />
      </ContentCard>
      <HomeLink />
    </PostPage>
  );
}

/** 一条待处理的补充资料;晚交的行业问卷点开直接是问卷本身,不再套一层补件表单 */
function RfiCard({ r }: { r: Rfi }) {
  const { t } = useTranslation();
  const step = useStepText();
  const update = useKycStore(st => st.update);
  const go = useGo();
  const navigate = useNavigate();

  const openIt = () => {
    if (r.late) {
      update((d) => {
        d.ret = 'status';
      });
      go(`task/${r.id.replace('late_', '')}`);

      return;
    }
    void navigate({ to: '/rfi', search: { id: r.id } });
  };

  return (
    // 紧凑一行:图标 | 标题与说明 | 按钮
    <ContentCard className="flex flex-wrap items-center gap-3 border-(--warning) bg-(--warning-bg) px-4 py-3">
      <TriangleAlertIcon className="size-5 shrink-0 text-(--warning)" aria-hidden />
      {/* 文字区不够 12rem 时按钮折到下一行(窄屏),不把文字挤成一条 */}
      <div className="flex min-w-0 flex-1 basis-48 flex-col">
        <span className="typo-body font-semibold text-(--text)">{rfiTitle(t, id => step(id).title, r)}</span>
        <span className="typo-caption text-(--text)">{t('kycPost.status.rfiNeed')}</span>
      </div>
      <Button className="shrink-0 @max-3xl:ml-8" onClick={openIt}>{t('kycPost.status.open')}</Button>
    </ContentCard>
  );
}

/** 已开户:已开通 / 未开通(审批时 CRRM 限掉的)/ 追加审核中的服务,外加追加入口 */
function Verified() {
  const { t } = useTranslation();
  const tx = useKycText();
  const s = useKyc();
  const no = notOffered(s);
  const rows: { id: string; icon: LucideIcon; name: string; tone: 'success' | 'neutral' | 'warning'; tag: string; sub?: string }[] = [
    { id: BASE.v, icon: LandmarkIcon, name: tx(BASE.n), tone: 'success', tag: t('kycPost.status.active') },
    ...offered(s).map(v => ({ id: v, icon: svcIcon(v), name: tx(SERVICES.find(x => x.v === v)?.n), tone: 'success' as const, tag: t('kycPost.status.active') })),
    ...(s.partner ? [{ id: 'partner', icon: HandshakeIcon, name: t('kycPost.review.channelPartner'), tone: 'success' as const, tag: t('kycPost.status.active') }] : []),
    ...no.map(v => ({ id: v, icon: svcIcon(v), name: tx(SERVICES.find(x => x.v === v)?.n), tone: 'neutral' as const, tag: t('kycPost.status.notAvailable') })),
    ...s.add.sub.map(v => ({ id: `add_${v}`, icon: svcIcon(v), name: tx(SERVICES.find(x => x.v === v)?.n), tone: 'warning' as const, tag: t('kycPost.status.inReview'), sub: t('kycPost.status.eta') })),
  ];

  return (
    <PostPage>
      <ResultHero icon={ShieldCheckIcon} tone="success" title={t('kycPost.status.verified')}>
        <span>{t('kycPost.status.ready')}</span>
      </ResultHero>
      <ContentCard className="flex flex-col divide-y divide-(--border) px-4">
        {rows.map(x => (
          <div key={x.id} className="flex items-center gap-3 py-3">
            <span className={cn('flex size-10 shrink-0 items-center justify-center rounded-md', x.tone === 'success' ? 'bg-(--success-bg) text-(--success)' : x.tone === 'warning' ? 'bg-(--warning-bg) text-(--warning)' : 'bg-(--fill) text-(--muted)')}>
              <x.icon className="size-5" aria-hidden />
            </span>
            <span className="flex min-w-0 flex-1 flex-col">
              <span className={cn('typo-body font-semibold', x.tone === 'neutral' ? 'text-(--muted)' : 'text-(--text)')}>{x.name}</span>
              {x.sub && <span className="typo-caption text-(--muted)">{x.sub}</span>}
            </span>
            <AppBadge tone={x.tone} size="sm" className="shrink-0">{x.tag}</AppBadge>
          </div>
        ))}
      </ContentCard>
      {no.length > 0 && <p className="-mt-2 px-0.5 typo-caption text-(--muted)">{t('kycPost.status.notOfferedHint')}</p>}
      <AddOffer />
      <HomeLink />
    </PostPage>
  );
}

/** 还有可开通的服务时问一句要不要追加;点过「暂不」或已经追加过的,收起成一行入口 */
function AddOffer() {
  const { t } = useTranslation();
  const tx = useKycText();
  const s = useKyc();
  const update = useKycStore(st => st.update);
  const go = useGo();
  const av = addAvail(s);
  if (!av.length)
    return null;

  const start = () => {
    update((d) => {
      d.add.sel = [];
    });
    go('addsvc');
  };

  if (s.add.skip || s.add.sub.length)
    return <RowCard icon={PlusIcon} title={t('kycPost.status.addMore')} desc={av.map(x => tx(x.n)).join(' · ')} onClick={start} />;

  return (
    <ContentCard className="flex flex-col gap-1 p-4">
      <span className="typo-body-lg font-semibold text-(--text)">{t('kycPost.status.addAsk')}</span>
      <span className="typo-body text-(--description)">{t('kycPost.status.addAskDesc', { names: av.map(x => tx(x.n)).join(', ') })}</span>
      <div className="mt-3 grid grid-cols-2 gap-2">
        <Button
          variant="outline"
          onClick={() => update((d) => {
            d.add.skip = true;
          })}
        >
          {t('kycPost.status.notNow')}
        </Button>
        <Button onClick={start}>{t('kycPost.status.yesAdd')}</Button>
      </div>
    </ContentCard>
  );
}
