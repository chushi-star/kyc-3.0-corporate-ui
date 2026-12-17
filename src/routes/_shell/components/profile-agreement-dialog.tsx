import type { Agreement } from '@/lib/kyc';
import { FileTextIcon } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { AppDialog, AppDialogBody, AppDialogContent, AppDialogFooter, AppDialogHeader } from '@/components/common';
import { Button } from '@/components/ui';
import { agreementTitle } from '../hooks/use-agreement-title';

/** 协议正文的六节(demo 的 AGR_BODY:示例正文,真实版本由 CRRM 下发) */
const SECTIONS = ['about', 'obligations', 'risks', 'fees', 'data', 'ending'] as const;

/** 协议显示名:客户协议带签约主体(Hub),DPT / 渠道合作伙伴协议不带 */
/**
 * 协议阅读弹层:文件条 + 纸张化的正文页(正文是 CRRM 下发的 PDF,这里画成阅读器的样子)。
 * 读完点「I agree」才算同意这一份;已同意的再打开,按钮显示「Agreed」,点了照样关掉。
 */
export function AgreementDialog({ agreement, agreed, onOpenChange, onAgree }: {
  agreement: Agreement | null;
  agreed: boolean;
  onOpenChange: (open: boolean) => void;
  onAgree: () => void;
}) {
  const { t } = useTranslation();
  const a = agreement;
  const title = a ? agreementTitle(t, a) : '';
  // 第 1 节的主语:客户协议是签约主体在提供服务,DPT / 合作协议是「我们」
  const p1 = a && (a.kind === 'client'
    ? t('kycProfile.declare.body.aboutHub', { name: t('kycProfile.declare.name.client'), hub: a.hub })
    : t('kycProfile.declare.body.aboutWe', { name: t(`kycProfile.declare.name.${a.kind}`) }));

  return (
    <AppDialog open={!!a} onOpenChange={onOpenChange}>
      <AppDialogContent size="xl">
        <AppDialogHeader title={title} />
        <AppDialogBody className="flex flex-col gap-3">
          {a && (
            <>
              <div className="flex items-center gap-2 rounded-md border border-(--border) bg-(--bg) px-3 py-2">
                <FileTextIcon className="size-4 shrink-0 text-(--danger)" />
                <span className="min-w-0 flex-1 truncate typo-caption font-bold text-(--text)">{a.file}</span>
                <span className="shrink-0 typo-caption text-(--muted)">{a.v}</span>
              </div>
              <article className="flex flex-col rounded-md border border-(--border) bg-(--surface) px-5 pt-6 pb-4 shadow-(--shadow-card)">
                <h3 className="typo-body-lg font-bold text-(--text)">{title}</h3>
                <span className="typo-caption text-(--muted)">{a.v}</span>
                {SECTIONS.map(k => (
                  <section key={k} className="mt-4 flex flex-col gap-1">
                    <h4 className="typo-body font-bold text-(--text)">{t(`kycProfile.declare.body.${k}Title`)}</h4>
                    <p className="typo-body text-(--description)">{k === 'about' ? p1 : t(`kycProfile.declare.body.${k}`)}</p>
                  </section>
                ))}
                <span className="mt-5 border-t border-(--border) pt-3 text-center typo-caption text-(--muted)">{t('kycProfile.declare.page')}</span>
              </article>
            </>
          )}
        </AppDialogBody>
        <AppDialogFooter variant="stacked">
          <Button size="lg" onClick={onAgree}>{agreed ? t('kycProfile.declare.agreed') : t('kycProfile.declare.iAgree')}</Button>
        </AppDialogFooter>
      </AppDialogContent>
    </AppDialog>
  );
}
