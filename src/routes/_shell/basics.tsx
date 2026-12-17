import type { ResetKind } from '@/lib/kyc';
import { createFileRoute } from '@tanstack/react-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui';
import { applyReset, EXCH, IND_TREE, indOther, INDUSTRIES, required, resetCompany, resetLoss, restricted, resume, useKycText } from '@/lib/kyc';
import { useKyc, useKycStore } from '@/store';
import { CountryField, FieldRow, FlowPage, LossDialog, SelectField, TextAreaField, TextField, YesNoField } from './components';
import { useStepForm } from './hooks';
import { useGo } from './utils';

export const Route = createFileRoute('/_shell/basics')({
  component: Basics,
});

const ROUTE = 'basics';

/**
 * 公司概况:注册地 / 主要营业地 / 行业 / 是否上市。
 * 不受理的国家不在注册地选项里(A1.5),所以这里没有资格判断可做 —— Continue 直接进服务选择。
 * 改注册国 / 上市状态会清掉已填的公司资料与服务,有东西会丢时先列出来让用户确认(规矩 3)。
 */
function Basics() {
  const { t } = useTranslation();
  const tx = useKycText();
  const s = useKyc();
  const update = useKycStore(st => st.update);
  const go = useGo();
  const [pending, setPending] = useState<{ kind: ResetKind; v: string } | null>(null);

  const { form, submit, resync } = useStepForm({
    required: st => required(st, 'basics'),
    onValid: () => {
      update((d) => {
        d.done.basics = true;
        d.services = d.services.filter(v => !restricted(d, v));
      });
      // 回头改基础信息:服务已经选过就回到第一个没做完的步骤
      go(useKycStore.getState().s.done.services ? resume(useKycStore.getState().s) : 'services');
    },
  });

  /** 改注册国 / 上市状态:有东西会丢就先确认,没有就直接改 */
  const change = (kind: ResetKind, v: string) => {
    const st = useKycStore.getState().s;
    const prev = st.f[kind === 'coi' ? 'coi' : 'listed'];
    if (prev && prev !== v && resetLoss(st, kind).length) {
      setPending({ kind, v });

      return false;
    }
    update((d) => {
      if (kind === 'coi') {
        if (prev && prev !== v)
          resetCompany(d);
        d.f.coi = v;
        d.f.ctaxCountry = v;
        d.f.ppb = d.f.ppb || v;
      }
      else if (prev && prev !== v) {
        applyReset(d, 'listed', v);
      }
      else {
        d.f.listed = v;
      }
    });
    resync();

    return false;
  };

  return (
    <FlowPage
      route={ROUTE}
      title={t('kycStart.basics.title')}
      back="home"
      footer={<Button size="lg" onClick={submit}>{t('kyc.common.continue')}</Button>}
    >
      <form
        noValidate
        className="flex flex-col gap-5"
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
      >
        <FieldRow>
          <CountryField form={form} name="coi" list="home" label={t('kycStart.basics.coi')} required onPick={v => change('coi', v)} />
          <CountryField form={form} name="ppb" list="home" label={t('kycStart.basics.ppb')} required />
        </FieldRow>
        <SelectField
          form={form}
          name="industry"
          label={t('kycStart.basics.industry')}
          required
          options={INDUSTRIES.map(i => ({ value: i.v, label: tx(i.n) }))}
          onPick={(v) => {
            update((d) => {
              d.f.industry = v;
              d.f.industryL2 = '';
            });
            resync();

            return false;
          }}
        />
        {IND_TREE[s.f.industry] && (
          <SelectField
            form={form}
            name="industryL2"
            label={t('kycStart.basics.industryL2')}
            required
            options={IND_TREE[s.f.industry].map(x => ({ value: x[0], label: tx(x[1]) }))}
          />
        )}
        {!IND_TREE[s.f.industry] && !s.f.industry && (
          <SelectField form={form} name="industryL2" label={t('kycStart.basics.industryL2')} options={[]} placeholder={t('kycStart.basics.industryL2First')} disabled />
        )}
        {indOther(s) && (
          <TextAreaField form={form} name="industryOther" label={t('kycStart.basics.industryOther')} placeholder={t('kycStart.basics.industryOtherPh')} required />
        )}
        <YesNoField form={form} name="listed" label={t('kycStart.basics.listed')} required onPick={v => change('listed', v)} />
        {s.f.listed === 'yes' && (
          <FieldRow>
            <SelectField form={form} name="exchange" label={t('kycStart.basics.exchange')} required options={EXCH.map(([v, n]) => ({ value: v, label: tx(n) }))} />
            <TextField form={form} name="ticker" label={t('kycStart.basics.ticker')} placeholder={t('kycStart.basics.tickerPh')} required />
          </FieldRow>
        )}
      </form>

      <LossDialog
        open={!!pending}
        onOpenChange={o => !o && setPending(null)}
        title={pending ? t(`kyc.loss.title.${pending.kind}`) : ''}
        intro={t('kyc.loss.intro')}
        items={pending ? resetLoss(s, pending.kind) : []}
        hint={t('kyc.loss.hint')}
        confirmLabel={t('kyc.loss.confirm')}
        cancelLabel={t('kyc.loss.cancel')}
        onConfirm={() => {
          if (!pending)
            return;
          update(d => applyReset(d, pending.kind, pending.v));
          setPending(null);
          resync();
        }}
      />
    </FlowPage>
  );
}
