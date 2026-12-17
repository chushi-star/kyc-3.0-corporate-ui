import type { ReactNode } from 'react';
import type { ResetKind } from '@/lib/kyc';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Checkbox } from '@/components/ui';
import { applyReset, isListed, resetLoss } from '@/lib/kyc';
import { useKyc, useKycStore } from '@/store';
import { Section } from './flow-page';
import { LossDialog } from './loss-dialog';

/**
 * 公司所有权声明(公司信息页):50% 及以上由上市公司持有(仅非上市)/ 没有 UBO 改报 UEC(12-16 起上市也有)。
 * 这两项决定要不要识别 UBO、下一步传哪些公司文件;改动会清掉已提供的相关内容时,先列出将失去什么,确认后才执行。
 * `onChanged`:状态改完后回调(页面在这里 `resync()` 表单)。
 */
export function OwnershipDecl({ onChanged }: { onChanged: () => void }) {
  const { t } = useTranslation();
  const s = useKyc();
  const update = useKycStore(st => st.update);
  const [pending, setPending] = useState<ResetKind | null>(null);

  const toggle = (kind: ResetKind) => {
    if (resetLoss(s, kind).length) {
      setPending(kind);

      return;
    }
    update(d => applyReset(d, kind));
    onChanged();
  };

  return (
    <Section title={t('kycCompany.ownership.title')}>
      <div className="flex flex-col gap-2">
        {!isListed(s) && <DeclRow checked={!!s.f.listcoParent} onToggle={() => toggle('listcoParent')}>{t('kycCompany.ownership.listcoParent')}</DeclRow>}
        {!s.f.listcoParent && <DeclRow checked={!!s.f.noUbo} onToggle={() => toggle('noUbo')}>{t('kycCompany.ownership.noUbo')}</DeclRow>}
      </div>
      <p className="typo-caption text-(--muted)">{isListed(s) ? t('kycCompany.ownership.hintListed') : t('kycCompany.ownership.hint')}</p>
      <LossDialog
        open={!!pending}
        onOpenChange={o => !o && setPending(null)}
        title={pending ? t(`kyc.loss.title.${pending}`) : ''}
        intro={t('kyc.loss.intro')}
        items={pending ? resetLoss(s, pending) : []}
        hint={t('kyc.loss.hint')}
        confirmLabel={t('kyc.loss.confirm')}
        cancelLabel={t('kyc.loss.cancel')}
        onConfirm={() => {
          if (!pending)
            return;
          update(d => applyReset(d, pending));
          setPending(null);
          onChanged();
        }}
      />
    </Section>
  );
}

function DeclRow({ checked, onToggle, children }: { checked: boolean; onToggle: () => void; children: ReactNode }) {
  return (
    <label className="flex cursor-pointer items-start gap-3 rounded-md border border-(--border) px-3 py-2.5">
      <Checkbox className="mt-0.5" checked={checked} onCheckedChange={onToggle} />
      <span className="typo-body text-(--text)">{children}</span>
    </label>
  );
}
