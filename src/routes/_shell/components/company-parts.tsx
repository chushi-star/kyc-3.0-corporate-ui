import type { ReactNode } from 'react';
import { CheckIcon, SparklesIcon } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { AppBadge } from '@/components/common';

/** 不用客户再交的那一格:登记库 / Corppass 已核验、沿用上面那份、Corppass 带回的主营活动。平铺一行,不另起框 */
export function AutoRow({ label, sub }: { label: ReactNode; sub: ReactNode }) {
  return (
    <div className="flex items-start gap-2.5">
      <CheckIcon className="mt-0.5 size-4 shrink-0 text-(--success)" strokeWidth={2.5} />
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="typo-body font-medium text-(--text)">{label}</span>
        <span className="typo-caption break-words text-(--muted)">{sub}</span>
      </span>
    </div>
  );
}

/** 分区标题旁的来源标签(From Corppass / From Certificate of Incorporation / 自动带出) */
export function SourceTag({ children }: { children: ReactNode }) {
  return <AppBadge tone="success" size="sm" icon={<SparklesIcon />}>{children}</AppBadge>;
}

/** 公司文件每一格右上角:已完成 / 需要 */
export function SlotTag({ ok }: { ok: boolean }) {
  const { t } = useTranslation();

  return ok
    ? <AppBadge tone="success" size="sm" icon={<CheckIcon />}>{t('kycCompany.docs.done')}</AppBadge>
    : <AppBadge size="sm">{t('kycCompany.docs.needed')}</AppBadge>;
}
