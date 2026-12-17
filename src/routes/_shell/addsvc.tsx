import { createFileRoute } from '@tanstack/react-router';
import { CheckIcon, CoinsIcon, LandmarkIcon, LayersIcon, WalletIcon } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui';
import { addNeedInv, addNeedRaq, BASE, clearInv, raqDone, restricted, SERVICES, useKycText } from '@/lib/kyc';
import { cn } from '@/lib/utils';
import { useKyc, useKycStore } from '@/store';
import { FlowPage } from './components/flow-page';
import { useGo } from './utils/nav';

export const Route = createFileRoute('/_shell/addsvc')({
  component: AdditionalServices,
});

const ICON = { bank: LandmarkIcon, layers: LayersIcon, wallet: WalletIcon, coins: CoinsIcon } as const;

/**
 * 认证通过后追加服务:整屏照搬开户时选服务那一页 —— 已有 / 审核中的服务照样列出来(灰勾、不可点),只有还能加的可选。
 * 注册地不支持的服务直接不展示。
 */
function AdditionalServices() {
  const { t } = useTranslation();
  const tx = useKycText();
  const s = useKyc();
  const update = useKycStore(st => st.update);
  const go = useGo();
  const sel = s.add.sel;

  const next = () => {
    if (!useKycStore.getState().s.add.sel.length)
      return;
    update((d) => {
      // 开户时选了「暂不申请」的,追加理财服务时再问一次
      if (addNeedInv(d) && d.f.invBasis === 'none') {
        d.f.invBasis = '';
        clearInv(d, true);
      }
      if (addNeedRaq(d) && !raqDone(d))
        d.raqI = 0;
    });
    go('addreq');
  };

  return (
    <FlowPage
      route="addsvc"
      title={t('kycService.add.title')}
      subtitle={t('kycStart.services.title')}
      back="status"
      footer={<Button size="lg" disabled={!sel.length} onClick={next}>{t('kyc.common.continue')}</Button>}
    >
      <div className="flex flex-col gap-3">
        <AddCard icon={LandmarkIcon} name={tx(BASE.n)} desc={tx(BASE.d)} fixed />
        {SERVICES.filter(x => !restricted(s, x.v)).map((x) => {
          const icon = ICON[x.ic as keyof typeof ICON] ?? LayersIcon;
          if (s.services.includes(x.v))
            return <AddCard key={x.v} icon={icon} name={tx(x.n)} desc={tx(x.d)} fixed />;
          if (s.add.sub.includes(x.v))
            return <AddCard key={x.v} icon={icon} name={tx(x.n)} desc={t('kycService.add.inReview')} fixed />;

          return (
            <AddCard
              key={x.v}
              icon={icon}
              name={tx(x.n)}
              desc={tx(x.d)}
              on={sel.includes(x.v)}
              onClick={() => update((d) => {
                d.add.sel = d.add.sel.includes(x.v) ? d.add.sel.filter(v => v !== x.v) : [...d.add.sel, x.v];
              })}
            />
          );
        })}
      </div>
    </FlowPage>
  );
}

/** 服务卡:`fixed` = 已有或审核中,灰勾不可点 */
function AddCard({ icon: Icon, name, desc, on, fixed, onClick }: { icon: typeof LayersIcon; name: string; desc: string; on?: boolean; fixed?: boolean; onClick?: () => void }) {
  return (
    <button
      type="button"
      disabled={fixed}
      aria-pressed={fixed || on}
      onClick={onClick}
      className={cn(
        'flex w-full items-center gap-4 rounded-lg border px-4 py-3.5 text-left transition-colors',
        fixed
          ? 'cursor-default border-(--border) bg-(--fill)'
          : on
            ? 'cursor-pointer border-(--accent) bg-(--accent-subtle)'
            : 'cursor-pointer border-(--border) bg-(--surface) hover:border-(--border-strong)',
      )}
    >
      <span className={cn('flex size-10 shrink-0 items-center justify-center rounded-md', on ? 'bg-(--accent) text-(--on-primary)' : 'bg-(--surface) text-(--icon)')}>
        <Icon className="size-5" />
      </span>
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="typo-body font-semibold text-(--text)">{name}</span>
        <span className="typo-caption text-(--muted)">{desc}</span>
      </span>
      <span
        className={cn(
          'flex size-5 shrink-0 items-center justify-center rounded-sm border',
          fixed ? 'border-(--border-strong) bg-(--border-strong) text-(--on-primary)' : on ? 'border-(--accent) bg-(--accent) text-(--on-primary)' : 'border-(--border-strong)',
        )}
      >
        {(fixed || on) && <CheckIcon className="size-3.5" />}
      </span>
    </button>
  );
}
