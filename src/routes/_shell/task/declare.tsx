import type { Agreement } from '@/lib/kyc';
import { createFileRoute } from '@tanstack/react-router';
import { CheckIcon, FileTextIcon } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AppBadge, ContentCard } from '@/components/common';
import { Button } from '@/components/ui';
import { agreements, prevStep, required } from '@/lib/kyc';
import { cn } from '@/lib/utils';
import { useKyc, useKycStore } from '@/store';
import { FlowPage, Section } from '../components';
import { AgreementDialog } from '../components/profile-agreement-dialog';
import { agreementTitle, useStepForm } from '../hooks';
import { useSaveStep } from '../utils/profile';

export const Route = createFileRoute('/_shell/task/declare')({
  component: Declare,
});

const ROUTE = 'task/declare';

/**
 * 协议签署:清单按所选服务与签约主体列出(规则层 `agreements`),逐份打开读完点「I agree」才记为同意
 * (`f[协议 id] = true`)。原来的总声明勾选已去掉(逐份同意即确认)。存盘提示是「Agreements agreed」而不是「Saved」。
 */
function Declare() {
  const { t } = useTranslation();
  const s = useKyc();
  const update = useKycStore(st => st.update);
  const save = useSaveStep(ROUTE, 'declare');
  const [reading, setReading] = useState<Agreement | null>(null);
  const ag = agreements(s);

  const { form, submit, resync } = useStepForm({
    required: st => required(st, 'declare'),
    onValid: () => save(t('kycProfile.declare.toast')),
  });

  return (
    <FlowPage
      route={ROUTE}
      title={t('kyc.step.declare.title')}
      back={s.ret || prevStep(s, ROUTE)}
      footer={<Button size="lg" onClick={submit}>{t('kycProfile.declare.submit')}</Button>}
    >
      <Section
        // 已同意计数紧跟标题,不右对齐
        title={(
          <span className="inline-flex items-baseline gap-2">
            {t('kycProfile.declare.agreements')}
            <span className="typo-caption font-normal whitespace-nowrap text-(--muted)">{t('kycProfile.declare.count', { n: ag.filter(a => s.f[a.id]).length, m: ag.length })}</span>
          </span>
        )}
      >
        <div className="flex flex-col gap-1">
          <ContentCard className="flex flex-col p-0">
            {ag.map(a => (
              <form.Field key={a.id} name={a.id}>
                {(field) => {
                  const on = !!s.f[a.id];
                  const invalid = field.state.meta.errors.length > 0;

                  return (
                    <button
                      type="button"
                      data-invalid={invalid || undefined}
                      onClick={() => setReading(a)}
                      className={cn(
                        'flex cursor-pointer items-center gap-3 border-b border-(--border) px-4 py-3 text-left transition-colors last:border-b-0 hover:bg-(--item-hover-subtle)',
                        invalid && 'bg-(--danger-bg)',
                      )}
                    >
                      <span className={cn('flex size-9 shrink-0 items-center justify-center rounded-full', on ? 'bg-(--success-bg) text-(--success)' : 'bg-(--neutral-bg) text-(--icon)')}>
                        {on ? <CheckIcon className="size-5" /> : <FileTextIcon className="size-5" />}
                      </span>
                      <span className="min-w-0 flex-1 typo-body font-bold text-(--text)">{agreementTitle(t, a)}</span>
                      {on
                        ? <AppBadge tone="success" size="sm">{t('kycProfile.declare.agreed')}</AppBadge>
                        : <span className="shrink-0 typo-body font-bold text-(--accent)">{t('kycProfile.declare.read')}</span>}
                    </button>
                  );
                }}
              </form.Field>
            ))}
          </ContentCard>
          <form.Subscribe selector={st => ag.some(a => (st.fieldMeta[a.id]?.errors.length ?? 0) > 0)}>
            {miss => miss && <p className="typo-caption text-(--danger)">{t('kycProfile.declare.readAll')}</p>}
          </form.Subscribe>
        </div>
      </Section>

      <AgreementDialog
        agreement={reading}
        agreed={!!(reading && s.f[reading.id])}
        onOpenChange={o => !o && setReading(null)}
        onAgree={() => {
          if (!reading)
            return;
          const id = reading.id;
          update((d) => {
            d.f[id] = true;
          });
          setReading(null);
          // 同意不经表单,拉回表单值;顺带清掉这一份的报错
          resync();
        }}
      />
    </FlowPage>
  );
}
