import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { AppDialog, AppDialogBody, AppDialogContent, AppDialogFooter, AppDialogHeader } from '@/components/common';
import { Button } from '@/components/ui';
import { useAgentxPane } from '@/store';

/**
 * 「使用 AgentX?」:第一次用 AgentX 之前的同意弹窗(见 `useAgentxPane.gate`)。
 * 同意并继续 → 记下同意、接着做刚才的动作;暂不使用 / 关掉 → 不开启,提示表单照常可填。
 */
export function AgentxConsent() {
  const { t } = useTranslation();
  const open = useAgentxPane(s => s.consentOpen);
  const answer = useAgentxPane(s => s.answerConsent);
  const decline = () => {
    answer(false);
    toast.info(t('agentx.consent.off'));
  };

  return (
    <AppDialog open={open} onOpenChange={o => !o && decline()}>
      <AppDialogContent size="md">
        <AppDialogHeader
          title={t('agentx.consent.title')}
          avatar={<img src="/images/agentx-mascot.webp" alt="" className="size-14 object-contain" />}
          showCloseButton={false}
        />
        <AppDialogBody>
          <p className="typo-body text-(--description)">{t('agentx.consent.body')}</p>
        </AppDialogBody>
        <AppDialogFooter variant="stacked">
          <Button size="lg" className="w-full" onClick={() => answer(true)}>{t('agentx.consent.agree')}</Button>
          <Button variant="link" className="w-full" onClick={decline}>{t('agentx.consent.decline')}</Button>
        </AppDialogFooter>
      </AppDialogContent>
    </AppDialog>
  );
}
