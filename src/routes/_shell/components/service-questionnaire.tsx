import type { StepForm } from '../hooks/use-step-form';
import type { Question, Questionnaire } from '@/lib/kyc';
import { useTranslation } from 'react-i18next';
import { ContentCard, InfoStrip, RadioCards } from '@/components/common';
import { InputGroup, InputGroupAddon, InputGroupInput } from '@/components/ui';
import { qHit, qk, qOff, qReq, qSecs, useKycText, YN, YNA } from '@/lib/kyc';
import { cn } from '@/lib/utils';
import { useKyc } from '@/store';
import { CheckboxField, CheckListField, CountryMultiField, DateField, FieldRow, KField, TextAreaField, TextField, UploadField } from './fields';
import { Section } from './flow-page';

/*
  行业问卷的通用渲染:按题型出控件,追问(x)按 when 展开并缩进,if 依赖同板块的题,excl 互斥,max 上限。
  字段 key 一律 `qk(问卷, 路径)`,平铺在 `f` 上、绑在页面的 useStepForm 表单里;题干 / 选项是英文原文,经 tx() 展示。
*/

interface Ctx {
  n: string;
  form: StepForm;
  /** 本问卷当前的必填集(qReq),标星用 */
  req: Set<string>;
}

/** 整份问卷:抬头 → (Web3)先选适用板块 → 各板块 → 佐证材料 → 声明 */
export function ServiceQuestionnaire({ n, Q, form }: { n: string; Q: Questionnaire; form: StepForm }) {
  const { t } = useTranslation();
  const tx = useKycText();
  const s = useKyc();
  const ctx: Ctx = { n, form, req: new Set(qReq(s, n)) };
  const scoped = !!Q.scope?.(s.f);
  const pickKey = Q.pick ? qk(n, Q.pick.id) : '';

  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-col gap-1">
        <h2 className="typo-h4 font-semibold text-(--text)">{tx(Q.t)}</h2>
        {/* 12-23:抬头下不再显示来源说明 */}
        {Q.src && <p className="typo-caption font-semibold text-(--muted)">{tx(Q.src)}</p>}
        {Q.intro && <p className="mt-1 typo-body text-(--muted)">{tx(Q.intro)}</p>}
      </div>

      {Q.pick && (
        <div className="flex flex-col gap-3">
          <QTitle text={tx(Q.pick.q)} req={ctx.req.has(pickKey)} />
          <CheckListField form={form} name={pickKey} options={Q.pick.o.map(([v, l]) => ({ value: v, label: tx(l) }))} />
        </div>
      )}

      {scoped && <InfoStrip>{t('kycService.q.scopeOwnUse')}</InfoStrip>}

      {/* 12-23:flat = 不分板块，没有分区标题，题号全卷连续(条件题隐藏时后面的题顺延补位) */}
      {Q.num === 'flat' && (
        <div className="flex flex-col divide-y divide-(--border) rounded-lg border border-(--border) bg-(--surface)">
          {qSecs(s, n).flatMap(([sec, si]) => sec.qs.filter(q => !qOff(s, n, q, `s${si}_${q.id}`)).map(q => [q, si] as const)).map(([q, si], qi) => (
            <div key={`${si}_${q.id}`} className="px-4 py-5">
              <QItem ctx={ctx} q={q} p={`s${si}_${q.id}`} no={`${qi + 1}.`} />
            </div>
          ))}
        </div>
      )}

      {/* 12-15:分区编号按实际展示的分区从 1 连续编(范围收窄后不跳号);存储 key 仍用原始序号 si */}
      {Q.num !== 'flat' && qSecs(s, n).map(([sec, si], di) => {
        const qs = sec.qs.filter(q => !qOff(s, n, q, `s${si}_${q.id}`));
        const no = di + 1;

        return (
          <Section key={si} title={Q.num === 'sq' ? t('kycService.q.secSq', { no, title: tx(sec.t) }) : t('kycService.q.secQ', { no, title: tx(sec.t) })}>
            <div className="flex flex-col divide-y divide-(--border) rounded-lg border border-(--border) bg-(--surface)">
              {qs.map((q, qi) => (
                <div key={q.id} className="px-4 py-5">
                  <QItem ctx={ctx} q={q} p={`s${si}_${q.id}`} no={Q.num === 'sq' ? `${no}.${qi + 1}` : `${qi + 1}.`} />
                </div>
              ))}
            </div>
          </Section>
        );
      })}

      {Q.docs && (
        <Section title={t('kycService.q.docsTitle')}>
          <p className="-mt-2 typo-caption text-(--muted)">{t('kycService.q.docsHint')}</p>
          {Q.docs.map(d => (
            <ContentCard key={d.id} className="flex flex-col gap-3 p-4">
              <span className="typo-body font-semibold text-(--text)">{tx(d.t)}</span>
              <ul className="list-disc pl-5 typo-caption text-(--muted)">
                {d.items.map(x => <li key={x}>{tx(x)}</li>)}
              </ul>
              <UploadField form={form} name={qk(n, d.id)} label={t('kycService.q.docsLabel', { name: tx(d.t) })} hint={t('kycService.q.docsMulti')} required={ctx.req.has(qk(n, d.id))} />
            </ContentCard>
          ))}
        </Section>
      )}

      <CheckboxField form={form} name={qk(n, 'declOk')}>{t('kycService.q.declOk')}</CheckboxField>
    </div>
  );
}

/** 题干;`no` = 题号(无题号的是嵌在上一题里的追问,字号小一档) */
function QTitle({ text, req, no, sub }: { text: string; req?: boolean; no?: string; sub?: boolean }) {
  return (
    <div className={cn('flex gap-2', sub ? 'typo-caption font-semibold text-(--text)' : 'typo-body font-medium text-(--text)')}>
      {no && <span className="shrink-0 font-semibold text-(--accent-text)">{no}</span>}
      <span>
        {text}
        {req && <span className="ml-0.5 text-(--danger)">*</span>}
      </span>
    </div>
  );
}

/** 单题(含它展开的追问与佐证材料) */
function QItem({ ctx, q: raw, p, no, opt }: { ctx: Ctx; q: Question; p: string; no?: string; opt?: number }) {
  const { t } = useTranslation();
  const tx = useKycText();
  const s = useKyc();
  const { n, form, req } = ctx;
  // 追问没写题型的默认单行文本
  const q: Question = raw.t ? raw : { ...raw, t: 'text' };
  const k = qk(n, p);
  const o = opt || q.opt;
  if (qOff(s, n, q, p))
    return null;
  if (q.t === 'up')
    return <UploadField form={form} name={k} label={tx(q.q)} hint={q.sub ? tx(q.sub) : undefined} required={req.has(k)} />;

  const xs = (q.x ?? []).filter(x => qHit(s.f[k], x.when));

  return (
    <div className="flex flex-col gap-3">
      <QTitle text={tx(q.q)} req={req.has(k)} no={no} sub={!no} />
      <QControl ctx={ctx} q={q} p={p} />
      {xs.length > 0 && (
        <div className="flex flex-col gap-4 border-l-2 border-(--border) pl-4">
          {xs.map(x => <QItem key={x.id} ctx={ctx} q={x} p={`${p}_${x.id}`} opt={o} />)}
        </div>
      )}
      {q.up && (
        <UploadField
          form={form}
          name={`${k}_up`}
          label={o ? t('kycService.q.supportingOpt') : t('kycService.q.supporting')}
          hint={tx(q.up)}
          required={req.has(`${k}_up`)}
        />
      )}
    </div>
  );
}

/** 按题型出控件(标题在 QItem 里) */
function QControl({ ctx, q, p }: { ctx: Ctx; q: Question; p: string }) {
  const { t } = useTranslation();
  const tx = useKycText();
  const s = useKyc();
  const { n, form, req } = ctx;
  const k = qk(n, p);
  const opts = (q.o ?? []) as (string | [string, string])[];
  const pairs = opts.map(x => Array.isArray(x) ? x : [x, x] as [string, string]);

  switch (q.t) {
    case 'yna':
    case 'yn':
      return <QRadio form={form} name={k} options={(q.t === 'yn' ? YN : YNA).map(([v, l]) => [v, tx(l)])} columns={q.t === 'yn' ? 2 : 3} />;
    case 'freq':
      return <QRadio form={form} name={k} options={pairs.map(([v, l]) => [v, tx(l)])} inline />;
    case 'single':
      return <QRadio form={form} name={k} options={pairs.map(([v, l]) => [v, tx(l)])} columns={pairs.length === 3 ? 3 : pairs.length === 1 ? 1 : 2} />;
    case 'multi':
      return <CheckListField form={form} name={k} options={pairs.map(([v, l]) => ({ value: v, label: tx(l) }))} exclusive={q.excl} max={q.max} />;
    case 'text':
      return <TextField form={form} name={k} placeholder={q.ph ? tx(q.ph) : undefined} />;
    case 'num':
      return <TextField form={form} name={k} inputMode="numeric" />;
    case 'pct':
      return <SuffixField form={form} name={k} suffix="%" inputMode="decimal" />;
    case 'years':
      return <SuffixField form={form} name={k} suffix={t('kycService.q.years')} inputMode="numeric" />;
    case 'date':
      return <DateField form={form} name={k} />;
    case 'ta':
      return <TextAreaField form={form} name={k} placeholder={q.ph ? tx(q.ph) : undefined} />;
    case 'countries':
      return <CountryMultiField form={form} name={k} max={q.max ?? 99} />;
    case 'fields':
      return (
        <div className="flex flex-col gap-4">
          {(q.o as [string, string?, string?][]).map(([l, ty, after], i) => {
            const name = `${k}_${i}`;
            const common = { form, name, label: tx(l), required: req.has(name) };
            if (ty === 'ta')
              return <TextAreaField key={name} {...common} />;
            if (ty === 'num' && after)
              return <SuffixField key={name} {...common} suffix={after === 'years' ? t('kycService.q.years') : tx(after)} inputMode="numeric" />;

            return <TextField key={name} {...common} inputMode={ty === 'num' ? 'numeric' : undefined} />;
          })}
        </div>
      );
    case 'mix': {
      const [a, b] = q.o as [string, string];
      const other = `${k}_1`;

      return (
        <FieldRow>
          <SuffixField
            form={form}
            name={`${k}_0`}
            label={tx(a)}
            required={req.has(`${k}_0`)}
            suffix="%"
            inputMode="decimal"
            // 另一项 = 100 - 本项,先写它再写本项,让本项的改动回写 store 时一并带上
            onValue={(v) => {
              form.setFieldValue(other, v === '' ? '' : String(Math.max(0, Math.round((100 - (Number(v) || 0)) * 100) / 100)));
              form.setFieldMeta(other, m => ({ ...m, errorMap: { ...m.errorMap, onSubmit: undefined } }));
            }}
          />
          <SuffixField form={form} name={other} label={tx(b)} hint={t('kycService.q.calculated')} suffix="%" readOnly />
        </FieldRow>
      );
    }
    case 'upby': {
      const on: string[] = s.f[qk(n, p.replace(/[^_]+$/, q.dep!))] ?? [];
      const ms = (q.m ?? []).map((m, i) => [m, i] as const).filter(([m]) => on.includes(m[0]));
      if (!ms.length)
        return <p className="typo-caption text-(--muted)">{q.none ? tx(q.none) : ''}</p>;

      return (
        <div className="flex flex-col gap-4">
          {ms.map(([m, i]) => (
            <UploadField key={i} form={form} name={`${k}_${i}`} label={tx(m[1])} hint={tx(m[2] || m[0])} required={req.has(`${k}_${i}`)} />
          ))}
        </div>
      );
    }
    default:
      return null;
  }
}

function QRadio({ form, name, options, columns = 2, inline }: { form: StepForm; name: string; options: [string, string][]; columns?: 1 | 2 | 3; inline?: boolean }) {
  return (
    <KField<string> form={form} name={name}>
      {c => (
        <div data-invalid={c.invalid || undefined}>
          <RadioCards
            name={c.id}
            value={c.value ?? ''}
            columns={columns}
            inline={inline}
            items={options.map(([value, label]) => ({ value, label }))}
            onChange={c.set}
          />
        </div>
      )}
    </KField>
  );
}

/** 带单位后缀的输入框(%、年) */
function SuffixField({ form, name, label, required, hint, suffix, inputMode, readOnly, onValue }: {
  form: StepForm;
  name: string;
  label?: string;
  required?: boolean;
  hint?: string;
  suffix: string;
  inputMode?: 'numeric' | 'decimal';
  readOnly?: boolean;
  onValue?: (v: string) => void;
}) {
  return (
    <KField<string> form={form} name={name} label={label} required={required} hint={hint}>
      {c => (
        <InputGroup>
          <InputGroupInput
            id={c.id}
            inputMode={inputMode}
            value={c.value ?? ''}
            readOnly={readOnly}
            disabled={readOnly}
            aria-invalid={c.invalid}
            onBlur={c.blur}
            onChange={(e) => {
              onValue?.(e.target.value);
              c.set(e.target.value);
            }}
          />
          <InputGroupAddon align="inline-end">{suffix}</InputGroupAddon>
        </InputGroup>
      )}
    </KField>
  );
}
