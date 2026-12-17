import { createFileRoute } from '@tanstack/react-router';
import { CheckIcon } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AppBadge } from '@/components/common';
import { Button } from '@/components/ui';
import { APP_SCROLL_ID } from '@/lib/app-scroll';
import { AMT, FREQ, isListed, prevStep, PURPOSE_CORP, required, SOF_CORP, useKycText } from '@/lib/kyc';
import { useKyc } from '@/store';
import { CheckListField, CountryMultiField, FieldRow, FlowPage, SelectField, TextField } from '../components';
import { useStepForm } from '../hooks';
import { SOF_LISTED, SOF_UNLISTED, useSaveStep } from '../utils/profile';

export const Route = createFileRoute('/_shell/task/business')({
  component: Business,
});

const ROUTE = 'task/business';
/** 第 1 页的字段;其余(交易量、笔数、资金来源、来源金额)在第 2 页 */
const PAGE1 = ['purpose', 'purposeOther', 'turnover', 'topJur'];

/**
 * 业务画像,分两页填(同一个路由、同一格进度):
 * 第 1 页 开户目的、年营业额、客户群体所在地;第 2 页 交易量与笔数、资金来源、来源金额。
 * 每页「继续」只校验本页的必填项;第 2 页的「返回」回到第 1 页。上市公司的资金来源多两项加密资产来源,非上市多一项 UBO 增资。
 */
function Business() {
  const { t } = useTranslation();
  const tx = useKycText();
  const s = useKyc();
  const save = useSaveStep(ROUTE, 'business');
  const req = required(s, 'business');
  const listed = isListed(s);

  const [page, setPage] = useState<1 | 2>(1);
  const turn = (p: 1 | 2) => {
    setPage(p);
    document.getElementById(APP_SCROLL_ID)?.scrollTo({ top: 0 });
  };

  const { form, submit } = useStepForm({
    required: st => required(st, 'business').filter(k => PAGE1.includes(k) === (page === 1)),
    onValid: () => page === 1 ? turn(2) : save(),
  });

  const opts = (l: string[]) => l.map(v => ({ value: v, label: tx(v) }));
  const sof = [
    ...opts(SOF_CORP),
    ...(listed ? SOF_LISTED : SOF_UNLISTED).map(([v, k]) => ({ value: v, label: t(`kycProfile.business.sofExtra.${k}`) })),
  ];

  return (
    <FlowPage
      route={ROUTE}
      title={t('kyc.step.business.title')}
      back={s.ret || prevStep(s, ROUTE)}
      onBack={page === 2 ? () => turn(1) : undefined}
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
        <h2 className="typo-h5 font-semibold text-(--text)">{t('kycProfile.business.stepOf', { n: page, total: 2 })}</h2>
        {page === 1 && (
          <>
            <CheckListField form={form} name="purpose" label={t('kycProfile.business.purpose')} required={req.includes('purpose')} options={opts(PURPOSE_CORP)} />
            {(s.f.purpose ?? []).includes('Others') && (
              <TextField form={form} name="purposeOther" label={t('kycProfile.business.purposeOther')} required={req.includes('purposeOther')} />
            )}
            <div className="flex flex-col gap-2">
              {/* 上市公司的营业额取自公开披露文件 */}
              {listed && s.f.coName && (
                <AppBadge tone="success" size="sm" icon={<CheckIcon />} className="self-start">{t('kycProfile.business.publicFilings')}</AppBadge>
              )}
              <SelectField form={form} name="turnover" label={t('kycProfile.business.turnover')} required={req.includes('turnover')} options={opts(AMT)} />
            </div>
            <CountryMultiField form={form} name="topJur" label={t('kycProfile.business.topJur')} required={req.includes('topJur')} max={3} />
          </>
        )}
        {page === 2 && (
          <>
            {/* 档位选项多,用下拉不平铺;交易额与频率是一对,同一行 */}
            <FieldRow>
              <SelectField form={form} name="tradeAmt" label={t('kycProfile.business.tradeAmt')} required={req.includes('tradeAmt')} options={opts(AMT)} />
              <SelectField form={form} name="tradeFreq" label={t('kycProfile.business.tradeFreq')} required={req.includes('tradeFreq')} options={opts(FREQ)} />
            </FieldRow>
            <CheckListField form={form} name="sof" label={t('kycProfile.business.sof')} required={req.includes('sof')} options={sof} />
            <SelectField form={form} name="sofAmt" label={t('kycProfile.business.sofAmt')} required={req.includes('sofAmt')} options={opts(AMT)} />
          </>
        )}
      </form>
    </FlowPage>
  );
}
