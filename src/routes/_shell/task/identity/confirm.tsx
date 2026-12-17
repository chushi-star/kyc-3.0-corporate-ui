import { createFileRoute } from '@tanstack/react-router';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { Alert, AlertDescription, Button } from '@/components/ui';
import { isGov, monthsFromNow, parseD, required } from '@/lib/kyc';
import { useKyc, useKycStore } from '@/store';
import { CountryField, DateField, FieldRow, TextField } from '../../components/fields';
import { FlowPage } from '../../components/flow-page';
import { IdThumbs } from '../../components/identity-parts';
import { useStepForm } from '../../hooks/use-step-form';
import { afterConfirm, hasIdDoc, syncMe, useIdText } from '../../utils/identity';
import { useGo } from '../../utils/nav';

export const Route = createFileRoute('/_shell/task/identity/confirm')({
  component: Page,
});

const ROUTE = 'task/identity/confirm';

/** 证件有效期须至少还有 6 个月 */
function expiryBad(v: unknown): boolean {
  const d = parseD(v);

  return !!d && monthsFromNow(d) < 6;
}

/**
 * 确认证件读出的信息(企业:本人核验用精简字段)。政府授权来的写「确认」,证件读的写「核对」并多一个有效期。
 * 有效期不足 6 个月不放行。确认后:要活体的去活体页,否则本人核验完成、回人员页。
 */
function Page() {
  const { t } = useTranslation();
  const s = useKyc();
  const update = useKycStore(st => st.update);
  const go = useGo();
  const txt = useIdText();
  const gv = isGov(s);
  const expBad = !gv && expiryBad(s.f.idExpiry);
  const req = required(s, 'confirm');

  const { form, submit } = useStepForm({
    required: st => required(st, 'confirm'),
    guard: st => !isGov(st) && expiryBad(st.f.idExpiry) ? t('kycIdentity.confirm.expiryToast') : null,
    onValid: () => {
      let next = '';
      update((d) => {
        syncMe(d, true);
        next = afterConfirm(d, ROUTE);
      });
      if (useKycStore.getState().s.done.identity)
        toast.success(t('kycIdentity.verified'));
      go(next);
    },
  });

  return (
    <FlowPage
      route={ROUTE}
      title={gv ? t('kycIdentity.confirm.titleGov') : t('kycIdentity.confirm.title')}
      subtitle={gv ? t('kycIdentity.confirm.subGov') : t('kycIdentity.confirm.sub')}
      back="task/identity"
      footer={<Button size="lg" disabled={expBad} onClick={submit}>{gv ? t('kyc.common.confirm') : t('kycIdentity.confirm.looksGood')}</Button>}
    >
      {hasIdDoc(s) && <IdThumbs small />}
      <form
        noValidate
        className="flex flex-col gap-5"
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
      >
        <TextField form={form} name="fullName" label={t('kycIdentity.confirm.fullName')} required={req.includes('fullName')} />
        <TextField form={form} name="idNo" label={txt.idNoLabel()} required={req.includes('idNo')} />
        <FieldRow>
          <DateField form={form} name="dob" label={t('kycIdentity.confirm.dob')} required={req.includes('dob')} maxToday />
          <CountryField form={form} name="nationality" label={t('kycIdentity.confirm.nationality')} required={req.includes('nationality')} />
        </FieldRow>
        {!gv && (
          <div className="flex flex-col gap-2">
            <DateField form={form} name="idExpiry" label={t('kycIdentity.confirm.expiry')} required={req.includes('idExpiry')} />
            {expBad && (
              <Alert variant="destructive">
                <AlertDescription>{t('kycIdentity.confirm.expiryBad')}</AlertDescription>
              </Alert>
            )}
          </div>
        )}
      </form>
    </FlowPage>
  );
}
