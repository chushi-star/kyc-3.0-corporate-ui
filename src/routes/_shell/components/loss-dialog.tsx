import type { LossItem } from '@/lib/kyc';
import { Trash2Icon, TriangleAlertIcon } from 'lucide-react';
import { Trans, useTranslation } from 'react-i18next';
import { ConfirmDialog } from '@/components/common';
import { SERVICES, useKycText } from '@/lib/kyc';

interface LossDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  /** 列表上方那句;服务删除用带服务名的那句 */
  intro: React.ReactNode;
  items: LossItem[];
  hint: string;
  confirmLabel: string;
  cancelLabel: string;
  onConfirm: () => void;
}

/**
 * 规矩 3 · 破坏性改动必须先告知:改注册国 / 上市状态 / 所有权声明、取消服务会清掉已填的东西,
 * 先逐条列出将失去什么,用户确认后才执行。
 */
export function LossDialog({ open, onOpenChange, title, intro, items, hint, confirmLabel, cancelLabel, onConfirm }: LossDialogProps) {
  const label = useLossLabel();

  return (
    <ConfirmDialog
      open={open}
      onOpenChange={onOpenChange}
      icon={<TriangleAlertIcon />}
      tone="danger"
      title={title}
      description={intro}
      confirmLabel={confirmLabel}
      confirmVariant="destructive"
      onConfirm={onConfirm}
      cancelLabel={cancelLabel}
    >
      <ul className="flex flex-col divide-y divide-(--border) rounded-md border border-(--border) text-left">
        {items.map(x => (
          <li key={JSON.stringify(x)} className="flex items-start gap-2.5 px-3 py-2.5">
            <Trash2Icon className="mt-0.5 size-4 shrink-0 text-(--muted)" />
            <span className="typo-body font-medium text-(--text)">{label(x)}</span>
          </li>
        ))}
      </ul>
      <p className="mt-2 text-left typo-caption text-(--muted)">{hint}</p>
    </ConfirmDialog>
  );
}

/** 「删除 <b>服务名</b> 会一并清掉…」 */
export function SvcLossIntro({ name }: { name: string }) {
  const { t } = useTranslation();

  return <Trans t={t} i18nKey="kyc.loss.svcIntro" values={{ name }} components={{ b: <b /> }} />;
}

function useLossLabel(): (x: LossItem) => string {
  const { t } = useTranslation();
  const tx = useKycText();
  const svc = (v: string) => tx(SERVICES.find(x => x.v === v)?.n);

  return (x) => {
    switch (x.kind) {
      case 'services':
        return t('kyc.loss.item.services', { names: x.names.map(svc).join(', ') });
      case 'raqAnswers':
        return t('kyc.loss.item.raqAnswers');
      case 'investorDeclaration':
        return t('kyc.loss.item.investorDeclaration');
      case 'file':
        return x.name;
      case 'companyDetails':
        return t('kyc.loss.item.companyDetails', { name: x.name });
      case 'people':
        return t('kyc.loss.item.people', { count: x.count });
      case 'owners':
        return t(x.uec ? 'kyc.loss.item.uecs' : 'kyc.loss.item.ubos', { names: x.names.join(', ') });
    }
  };
}
