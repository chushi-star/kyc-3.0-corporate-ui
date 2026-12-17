import { createFileRoute } from '@tanstack/react-router';
import { CheckIcon, CoinsIcon, LandmarkIcon, LayersIcon, WalletIcon } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { InfoStrip } from '@/components/common';
import { Button } from '@/components/ui';
import { BASE, clearSvcReq, hubsFor, nextStep, restricted, SERVICES, svcLoss, useKycText } from '@/lib/kyc';
import { cn } from '@/lib/utils';
import { useKyc, useKycStore } from '@/store';
import { FlowPage, LossDialog, SvcLossIntro } from './components';
import { useGo } from './utils';

export const Route = createFileRoute('/_shell/services')({
  component: Services,
});

const ROUTE = 'services';
const ICON = { bank: LandmarkIcon, layers: LayersIcon, wallet: WalletIcon, coins: CoinsIcon } as const;

/**
 * 产品与服务:基础服务恒在,另选的服务决定后面整条清单(风险认知评估 / 合格投资者 / 协议 / Hub)。
 * 注册地不支持的服务直接不展示。取消一个已填过要求的服务,先列出会一并清掉的东西。
 */
function Services() {
  const { t } = useTranslation();
  const tx = useKycText();
  const s = useKyc();
  const update = useKycStore(st => st.update);
  const go = useGo();
  const [off, setOff] = useState<string | null>(null);
  const shown = SERVICES.filter(x => !restricted(s, x.v));

  const toggle = (v: string) => {
    const add = !s.services.includes(v);
    if (!add && svcLoss(s, v).length) {
      setOff(v);

      return;
    }
    update((d) => {
      if (add) {
        d.services = [...d.services, v];
        // 新增:已完成的 Service requirements 重新变为待完成,补新资料
        d.done.service = false;
      }
      else {
        d.services = d.services.filter(x => x !== v);
        clearSvcReq(d);
      }
    });
  };

  return (
    <FlowPage
      route={ROUTE}
      title={t('kycStart.services.title')}
      back="basics"
      footer={(
        <Button
          size="lg"
          onClick={() => {
            update((d) => {
              d.done.services = true;
            });
            go(nextStep(useKycStore.getState().s, ROUTE));
          }}
        >
          {t('kyc.common.continue')}
        </Button>
      )}
    >
      {/* 按「只选基础服务时」的 Hub 判,不随勾选变:勾了加密服务会转到 MC SG,提示若跟着消失页面会跳 */}
      {hubsFor(s, [])[0] === 'MC HK' && shown.length > 0 && <InfoStrip>{t('kycStart.services.hkBanner')}</InfoStrip>}
      <div className="flex flex-col gap-3">
        <ServiceCard icon={ICON.bank} name={tx(BASE.n)} desc={tx(BASE.d)} on fixed fixedLabel={t('kycStart.services.included')} />
        {shown.map(x => (
          <ServiceCard
            key={x.v}
            icon={ICON[x.ic as keyof typeof ICON] ?? LayersIcon}
            name={tx(x.n)}
            desc={tx(x.d)}
            on={s.services.includes(x.v)}
            onClick={() => toggle(x.v)}
          />
        ))}
      </div>

      <LossDialog
        open={!!off}
        onOpenChange={o => !o && setOff(null)}
        title={t('kyc.loss.svcTitle')}
        intro={off ? <SvcLossIntro name={tx(SERVICES.find(x => x.v === off)?.n)} /> : null}
        items={off ? svcLoss(s, off) : []}
        hint={t('kyc.loss.svcHint')}
        confirmLabel={t('kyc.loss.svcConfirm')}
        cancelLabel={t('kyc.loss.svcCancel')}
        onConfirm={() => {
          if (!off)
            return;
          update((d) => {
            d.services = d.services.filter(x => x !== off);
            clearSvcReq(d);
          });
          toast.success(t('kyc.loss.svcRemoved', { name: tx(SERVICES.find(x => x.v === off)?.n) }));
          setOff(null);
        }}
      />
    </FlowPage>
  );
}

function ServiceCard({ icon: Icon, name, desc, on, fixed, fixedLabel, onClick }: { icon: typeof LayersIcon; name: string; desc: string; on: boolean; fixed?: boolean; fixedLabel?: string; onClick?: () => void }) {
  return (
    <button
      type="button"
      disabled={fixed}
      aria-pressed={on}
      onClick={onClick}
      className={cn(
        'flex w-full items-center gap-4 rounded-lg border px-4 py-3.5 text-left transition-colors',
        // 选中:浅色边框 + 浅底;悬停只加深边框,不换底色
        on ? 'border-(--accent-secondary-border) bg-(--accent-subtle)' : 'border-(--border) bg-(--surface)',
        !fixed && !on && 'hover:border-(--border-strong)',
        fixed ? 'cursor-default' : 'cursor-pointer',
      )}
    >
      <span className={cn('flex size-10 shrink-0 items-center justify-center rounded-md', on ? 'bg-(--accent) text-(--on-primary)' : 'bg-(--fill) text-(--icon)')}>
        <Icon className="size-5" />
      </span>
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="typo-body font-semibold text-(--text)">{name}</span>
        <span className="typo-caption text-(--muted)">{desc}</span>
      </span>
      {fixed
        ? <span className="shrink-0 typo-caption text-(--muted)">{fixedLabel}</span>
        : (
            <span className={cn('flex size-5 shrink-0 items-center justify-center rounded-sm border', on ? 'border-(--accent) bg-(--accent) text-(--on-primary)' : 'border-(--border-strong)')}>
              {on && <CheckIcon className="size-3.5" />}
            </span>
          )}
    </button>
  );
}
