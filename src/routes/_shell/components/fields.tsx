import type { ReactNode } from 'react';
import type { StepForm } from '../hooks/use-step-form';
import type { UploadedFile } from '@/components/common';
import type { Fields } from '@/lib/kyc';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { DateInput, FileUpload, FormField, MultiSelect, RadioCards, Select } from '@/components/common';
import { Checkbox, Input, Skeleton, Switch, Textarea } from '@/components/ui';
import { addFile, PROHIBITED, removeFile, RES_COUNTRIES } from '@/lib/kyc';
import { useCountryName } from '@/lib/use-country-name';
import { cn } from '@/lib/utils';
import { useFieldFx, useKyc, useKycStore } from '@/store';

/*
  开户表单的字段件:每个都绑在 `useStepForm` 的表单上(name = `f` 里的 key),外观统一走 FormField。
  报错只来自提交时的必填检查(见 useStepForm);用户一改这个字段,它的报错就清掉,不等下一次提交。
*/

interface Ctl<V> {
  id: string;
  value: V;
  set: (v: V) => void;
  blur: () => void;
  invalid: boolean;
}

interface BaseProps {
  form: StepForm;
  name: string;
  label?: string;
  required?: boolean;
  hint?: string;
  tooltip?: ReactNode;
  /** label 旁的标签(预填来源等) */
  badge?: ReactNode;
  className?: string;
}

/** 自动填表动效(useFieldFx):取数中显示骨架,填上后描边闪一下 */
function FillFx({ name, children }: { name: string; children: ReactNode }) {
  const loading = useFieldFx(s => s.loading.includes(name));
  const flash = useFieldFx(s => s.flash.includes(name));
  if (loading)
    return <Skeleton className="h-9 w-full rounded-md" />;

  // flex-col:子元素照旧被拉满整格(Select 的触发器是 inline-flex,放进普通块里会缩成内容宽)
  return <div className={cn('flex flex-col rounded-md', flash && 'animate-field-fill motion-reduce:animate-none')}>{children}</div>;
}

/** 通用绑定:把表单字段交给 render prop,外面套 FormField */
export function KField<V = any>({ form, name, label, required, hint, tooltip, badge, className, children }: BaseProps & { children: (ctl: Ctl<V>) => ReactNode }) {
  return (
    <form.Field name={name}>
      {(field) => {
        const errors = field.state.meta.errors;
        const ctl: Ctl<V> = {
          id: `f-${name}`,
          value: field.state.value as V,
          set: (v) => {
            field.handleChange(v as Fields[string]);
            if (errors.length)
              field.setErrorMap({ onSubmit: undefined });
          },
          blur: field.handleBlur,
          invalid: errors.length > 0,
        };

        return (
          <FormField label={label} required={required} hint={hint} tooltip={tooltip} badge={badge} htmlFor={ctl.id} error={errors} className={className}>
            <FillFx name={name}>{children(ctl)}</FillFx>
          </FormField>
        );
      }}
    </form.Field>
  );
}

/** 表单里一行放两个字段:间距全站统一(列距 16、行距 20,与表单纵向间距一致),窄屏一列 */
export function FieldRow({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cn('grid gap-x-4 gap-y-5 md:grid-cols-2', className)}>{children}</div>;
}

export function TextField({ placeholder, type = 'text', inputMode, readOnly, max, ...p }: BaseProps & { placeholder?: string; type?: string; inputMode?: 'text' | 'numeric' | 'decimal' | 'email' | 'tel'; readOnly?: boolean; max?: string }) {
  return (
    <KField<string> {...p}>
      {c => (
        <Input
          id={c.id}
          type={type}
          inputMode={inputMode}
          value={c.value ?? ''}
          placeholder={placeholder}
          readOnly={readOnly}
          disabled={readOnly}
          max={max}
          onBlur={c.blur}
          onChange={e => c.set(e.target.value)}
          aria-invalid={c.invalid}
        />
      )}
    </KField>
  );
}

export function TextAreaField({ placeholder, ...p }: BaseProps & { placeholder?: string }) {
  return (
    <KField<string> {...p}>
      {c => (
        <Textarea id={c.id} value={c.value ?? ''} placeholder={placeholder} onBlur={c.blur} onChange={e => c.set(e.target.value)} aria-invalid={c.invalid} />
      )}
    </KField>
  );
}

export interface Option { value: string; label: string; description?: string }

export function SelectField({ options, placeholder, searchable, onPick, disabled, ...p }: BaseProps & { options: Option[]; placeholder?: string; searchable?: boolean; disabled?: boolean; onPick?: (v: string) => boolean | void }) {
  const { t } = useTranslation();

  return (
    <KField<string> {...p}>
      {c => (
        <Select
          id={c.id}
          options={options}
          value={c.value ?? ''}
          placeholder={placeholder ?? t('common.select')}
          searchable={searchable ?? options.length > 12}
          disabled={disabled}
          error={c.invalid}
          onBlur={c.blur}
          // onPick 返回 false = 页面接管(如先确认再改),不写入
          onChange={(v) => {
            if (onPick?.(v) !== false)
              c.set(v);
          }}
        />
      )}
    </KField>
  );
}

/** 国家选项。`home` = 注册地 / 成立地这类「在哪服务你」的字段,不受理的国家直接不出现(A1.5);`all` = 完整列表 */
export function useCountryOptions(list: 'home' | 'all' = 'all'): Option[] {
  const countryName = useCountryName();

  return RES_COUNTRIES
    .filter(([v]) => list === 'all' || !PROHIBITED.includes(v))
    .map(([v, n]) => ({ value: v, label: countryName(v) === v ? n : countryName(v) }));
}

export function CountryField({ list = 'all', ...p }: BaseProps & { list?: 'home' | 'all'; placeholder?: string; disabled?: boolean; onPick?: (v: string) => boolean | void }) {
  return <SelectField {...p} options={useCountryOptions(list)} searchable />;
}

export function CountryMultiField({ max, placeholder, ...p }: BaseProps & { max: number; placeholder?: string }) {
  const { t } = useTranslation();
  const options = useCountryOptions('all');

  return (
    <KField<string[]> {...p}>
      {c => (
        <MultiSelect
          id={c.id}
          options={options}
          value={c.value ?? []}
          placeholder={placeholder ?? t('kyc.common.selectUpTo', { max })}
          searchable
          onBlur={c.blur}
          onChange={v => c.set(v.slice(0, max))}
        />
      )}
    </KField>
  );
}

/** 单选:选项少时平铺成卡片 */
export function RadioField({ options, columns = 2, onPick, ...p }: BaseProps & { options: Option[]; columns?: 1 | 2 | 3; onPick?: (v: string) => boolean | void }) {
  return (
    <KField<string> {...p}>
      {c => (
        <div data-invalid={c.invalid || undefined}>
          <RadioCards
            name={c.id}
            value={c.value ?? ''}
            columns={columns}
            items={options.map(o => ({ value: o.value, label: o.label }))}
            onChange={(v) => {
              if (onPick?.(v) !== false)
                c.set(v);
            }}
          />
        </div>
      )}
    </KField>
  );
}

export function YesNoField(p: BaseProps & { onPick?: (v: string) => boolean | void }) {
  const { t } = useTranslation();

  return <RadioField {...p} options={[{ value: 'no', label: t('kyc.common.no') }, { value: 'yes', label: t('kyc.common.yes') }]} />;
}

/** 多选:复选列表。`exclusive` = 与其他项互斥的那一项(如 None of the above) */
export function CheckListField({ options, max, exclusive, ...p }: BaseProps & { options: Option[]; max?: number; exclusive?: string }) {
  return (
    <KField<string[]> {...p}>
      {c => (
        <div data-invalid={c.invalid || undefined} className={cn('flex flex-col overflow-hidden rounded-md border', c.invalid ? 'border-(--danger)' : 'border-(--border)')}>
          {options.map((o) => {
            const cur = c.value ?? [];
            const on = cur.includes(o.value);
            const full = !on && !!max && cur.length >= max;

            return (
              <label key={o.value} className={cn('flex cursor-pointer items-start gap-3 border-b border-(--border) px-3 py-2.5 last:border-b-0 hover:bg-(--item-hover-subtle)', full && 'cursor-not-allowed opacity-50')}>
                <Checkbox
                  className="mt-0.5"
                  checked={on}
                  disabled={full}
                  onCheckedChange={() => {
                    let next = on ? cur.filter(x => x !== o.value) : [...cur, o.value];
                    if (exclusive && !on)
                      next = o.value === exclusive ? [o.value] : next.filter(x => x !== exclusive);
                    c.set(next);
                  }}
                />
                <span className="flex flex-col">
                  <span className="typo-body text-(--text)">{o.label}</span>
                  {o.description && <span className="typo-caption text-(--muted)">{o.description}</span>}
                </span>
              </label>
            );
          })}
        </div>
      )}
    </KField>
  );
}

/** 日期:可手打 DD/MM/YYYY 或点日历;状态里存 YYYY-MM-DD(规则层按它解析) */
export function DateField({ maxToday, disabled, ...p }: BaseProps & { maxToday?: boolean; disabled?: boolean }) {
  const toDate = (s: string | undefined) => {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s ?? '');

    return m ? new Date(+m[1], +m[2] - 1, +m[3]) : null;
  };
  const toStr = (d: Date | null) => d ? `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}` : '';

  return (
    <KField<string> {...p}>
      {c => (
        <DateInput
          id={c.id}
          value={toDate(c.value)}
          onChange={d => c.set(toStr(d))}
          onBlur={c.blur}
          invalid={c.invalid}
          max={maxToday ? new Date() : undefined}
          disabled={disabled}
        />
      )}
    </KField>
  );
}

/** 单个勾选(声明、同意):平铺,不套框 */
export function CheckboxField({ form, name, children, className }: { form: StepForm; name: string; children: ReactNode; className?: string }) {
  return (
    <form.Field name={name}>
      {(field) => {
        const invalid = field.state.meta.errors.length > 0;

        return (
          // 平铺不带框;漏勾时勾选框本身标红
          <label data-invalid={invalid || undefined} className={cn('flex cursor-pointer items-start gap-3', className)}>
            <Checkbox
              className="mt-0.5"
              aria-invalid={invalid || undefined}
              checked={!!field.state.value}
              onCheckedChange={(v) => {
                field.handleChange(v === true);
                if (invalid)
                  field.setErrorMap({ onSubmit: undefined });
              }}
            />
            <span className="typo-body text-(--text)">{children}</span>
          </label>
        );
      }}
    </form.Field>
  );
}

/** 开关;`invert` = 状态里存的是「关」(如 mailSame 默认视为开,只在关掉时存 false) */
export function SwitchField({ form, name, title, description, invert, onToggle }: { form: StepForm; name: string; title: ReactNode; description?: ReactNode; invert?: boolean; onToggle?: (next: boolean) => boolean | void }) {
  return (
    <form.Field name={name}>
      {(field) => {
        const on = invert ? field.state.value !== false : !!field.state.value;

        return (
          <label className="flex cursor-pointer items-center justify-between gap-4 rounded-md border border-(--border) px-3 py-3">
            <span className="flex flex-col">
              <span className="typo-body font-medium text-(--text)">{title}</span>
              {description && <span className="typo-caption text-(--muted)">{description}</span>}
            </span>
            <Switch
              checked={on}
              onCheckedChange={(v) => {
                if (onToggle?.(v) === false)
                  return;
                field.handleChange(invert ? (v ? undefined : false) : v);
              }}
            />
          </label>
        );
      }}
    </form.Field>
  );
}

/** 模拟上传要等多久(ms) */
const UPLOAD_MS = 900;

/**
 * 文件上传:选的是真实文件,上传是模拟的(等一会儿记下文件名与大小)。文件明细在 store 的 `files[name]`,
 * 字段值是逗号拼起来的文件名(供必填检查 / 复核页)。`onDone` 在每个文件传完后调,如读出公司信息。
 */
export function UploadField({ form, name, label, required, hint, className, onDone }: BaseProps & { onDone?: () => void }) {
  const { t } = useTranslation();
  const stored = useKyc().files[name] ?? [];
  const [pending, setPending] = useState<UploadedFile[]>([]);
  const files: UploadedFile[] = [
    ...stored.map((x, i) => ({ id: `${name}#${i}`, name: x.n, size: x.size, type: 'application/pdf', status: 'done' as const })),
    ...pending,
  ];

  return (
    <form.Field name={name}>
      {(field) => {
        const errors = field.state.meta.errors;
        const sync = () => {
          field.handleChange(useKycStore.getState().s.f[name]);
          if (errors.length)
            field.setErrorMap({ onSubmit: undefined });
        };

        return (
          <FormField label={label} required={required} hint={hint} error={errors} className={className}>
            <div data-invalid={errors.length > 0 || undefined}>
              <FileUpload
                files={files}
                maxSizeMb={10}
                maxFiles={10}
                accept=".pdf,.jpg,.jpeg,.png"
                hint={t('kyc.common.uploadHint')}
                onUpload={async (file) => {
                  await new Promise(r => setTimeout(r, UPLOAD_MS));
                  useKycStore.getState().update(d => addFile(d, name, { name: file.name, size: file.size }));
                  sync();
                  onDone?.();

                  return { id: `${name}#${(useKycStore.getState().s.files[name]?.length ?? 1) - 1}`, url: '' };
                }}
                onChange={(next: UploadedFile[]) => {
                  setPending(next.filter(x => x.status === 'uploading'));
                  // 列表里少了某个已传文件 = 用户删了它
                  const removed = stored.findIndex((_, i) => !next.some(x => x.id === `${name}#${i}`));
                  if (removed >= 0 && next.length < files.length) {
                    useKycStore.getState().update(d => removeFile(d, name, removed));
                    sync();
                  }
                }}
              />
            </div>
          </FormField>
        );
      }}
    </form.Field>
  );
}
