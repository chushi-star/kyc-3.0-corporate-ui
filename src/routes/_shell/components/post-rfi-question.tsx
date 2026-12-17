import type { StepForm } from '../hooks/use-step-form';
import type { RfiQuestion } from '@/lib/kyc';
import { useTranslation } from 'react-i18next';
import { slugKey } from '@/lib/kyc';
import { CheckboxField, CheckListField, CountryField, DateField, RadioField, TextAreaField, TextField, UploadField } from './fields';

/**
 * 补件的一道题:题型由 CRRM 下发,这里只按题型选共享字段件渲染,和其余表单同一套控件、校验态与报错样式。
 * 题目文案按 `kycPost.rfi.q.<k>` 取;`desc` 由调用方给(同一道题的说明可能随场景变,如 rfiDoc)。
 */
export function RfiQuestionField({ form, q, desc }: { form: StepForm; q: RfiQuestion; desc?: string }) {
  const { t } = useTranslation();
  const base = `kycPost.rfi.q.${q.k}`;
  const label = t(`${base}.q`);
  const hint = desc ?? (t(`${base}.d`, { defaultValue: '' }) || undefined);
  const placeholder = t(`${base}.ph`, { defaultValue: '' }) || undefined;
  const p = { form, name: q.k, label, required: !!q.req, hint };
  // 选项是 CRRM 下发的英文原文,存原文、按 slug 取译文;没有译文就显示原文
  const options = (q.opts ?? []).map(o => ({ value: o, label: t(`kycPost.rfi.opt.${slugKey(o)}`, { defaultValue: o }) }));

  switch (q.ty) {
    case 'textarea':
      return <TextAreaField {...p} placeholder={placeholder} />;
    case 'number':
      return <TextField {...p} placeholder={placeholder} inputMode="numeric" />;
    case 'date':
      return <DateField {...p} maxToday />;
    case 'single':
      return <RadioField {...p} options={options} />;
    case 'multi':
      return <CheckListField {...p} options={options} />;
    case 'select':
      return <CountryField {...p} />;
    case 'file':
      return <UploadField {...p} />;
    case 'confirm':
      return <CheckboxField form={form} name={q.k}>{label}</CheckboxField>;
    default:
      return <TextField {...p} placeholder={placeholder} />;
  }
}
