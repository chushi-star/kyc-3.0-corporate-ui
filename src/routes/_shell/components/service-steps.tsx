import type { SvcStep } from '@/lib/kyc';
import { CheckIcon, ChevronRightIcon, LayersIcon, ShieldCheckIcon } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { AppBadge } from '@/components/common';
import { invBasis, RAQ, raqAnswered, raqStarted, useKycText } from '@/lib/kyc';
import { cn } from '@/lib/utils';
import { useKyc } from '@/store';

/** 子步骤一行的标题 / 副标题(demo 的 svcSteps 里的 t / d:raqStatus、invRowD) */
export function useSvcStepText(): (id: SvcStep['id']) => { title: string; desc: string } {
  const { t } = useTranslation();
  const tx = useKycText();
  const s = useKyc();
  const n = RAQ.length;

  return (id) => {
    if (id === 'raq') {
      const desc = raqAnswered(s)
        ? t('kycService.raq.statusPassed', { n })
        : raqStarted(s)
          ? t('kycService.raq.questionOf', { i: Math.min(s.raqI + 1, n), n })
          : t('kycService.raq.statusCount', { n });

      return { title: t('kycService.raq.title'), desc };
    }
    const p = invBasis().find(x => x.v === s.f.invBasis);
    const desc = s.f.invBasis === 'none' ? t('kycService.inv.rowNone') : p ? tx(p.t) : t('kycService.inv.rowOptional');

    return { title: t('kycService.inv.title'), desc };
  };
}

const ICON = { raq: ShieldCheckIcon, inv: LayersIcon } as const;

/** 「Needed for the services you picked」下的子步骤列表(demo 的 stepLi) */
export function SvcStepList({ steps, onOpen }: { steps: SvcStep[]; onOpen: (id: SvcStep['id']) => void }) {
  const { t } = useTranslation();
  const text = useSvcStepText();

  return (
    <div className="flex flex-col overflow-hidden rounded-lg border border-(--border) bg-(--surface)">
      {steps.map((x) => {
        const Icon = x.done ? CheckIcon : ICON[x.id];
        const { title, desc } = text(x.id);

        return (
          <button
            key={x.id}
            type="button"
            onClick={() => onOpen(x.id)}
            className="flex w-full cursor-pointer items-center gap-4 border-b border-(--border) px-4 py-3.5 text-left transition-colors last:border-b-0 hover:bg-(--item-hover-subtle)"
          >
            <span className={cn('flex size-10 shrink-0 items-center justify-center rounded-md', x.done ? 'bg-(--success-bg) text-(--success)' : 'bg-(--fill) text-(--icon)')}>
              <Icon className="size-5" />
            </span>
            <span className="flex min-w-0 flex-1 flex-col">
              <span className="typo-body font-semibold text-(--text)">{title}</span>
              {desc && <span className="typo-caption text-(--muted)">{desc}</span>}
            </span>
            {x.done
              ? <AppBadge tone="success" size="sm">{t('kycService.done')}</AppBadge>
              : x.opt
                ? <AppBadge size="sm">{t('kyc.common.optional')}</AppBadge>
                : <ChevronRightIcon className="size-5 shrink-0 text-(--icon)" />}
          </button>
        );
      })}
    </div>
  );
}
