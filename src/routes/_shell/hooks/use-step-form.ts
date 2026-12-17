import type { Fields, KycState } from '@/lib/kyc';
import { useForm } from '@tanstack/react-form';
import { useLockFn } from 'ahooks';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { empty } from '@/lib/kyc';
import { useKycStore } from '@/store';

interface StepFormOptions {
  /** 本页的必填集,按提交那一刻的状态算(规则层 `required(s, id)` 或页面自己拼的) */
  required: (s: KycState) => string[];
  /** 页面自己的额外拦截(返回错误提示就不放行),先于必填检查 */
  guard?: (s: KycState) => string | null;
  /** 校验通过 */
  onValid: (s: KycState) => void;
  /** 有漏填时的提示,缺省「请补齐高亮的字段」 */
  invalidMsg?: string;
}

/**
 * 开户各步的表单。值袋就是 store 里的 `f`:
 * - 默认值取自 store,每次改动立刻回写 store —— 规则层(条件字段、必填集、清单)读的都是 store,
 *   所以渲染逻辑一律用 `useKyc()`,表单只管字段的值、触碰态与报错;
 * - 提交时按 `required` 找出还空着的字段,挂到对应字段上(红框 + 「必填」),提示并滚到第一处;
 * - 页面里不经表单改了 `f` 的(重置注册国、上传读出公司信息、提取 UBO…),**改完必须马上 `resync()`**:
 *   表单每次改动都把整份值写回 `f`,不 resync 的话,用户下一次输入就会把这次改动冲掉;
 * - `guard` 里拦下时要把某几个字段标红,用 `markErrors(keys, msg?)`。
 */
export function useStepForm({ required, guard, onValid, invalidMsg }: StepFormOptions) {
  const { t } = useTranslation();
  const update = useKycStore(st => st.update);

  const form = useForm({
    defaultValues: useKycStore.getState().s.f as Fields,
    listeners: {
      onChange: ({ formApi }) => update((d) => {
        d.f = { ...formApi.state.values };
      }),
    },
    validators: {
      onSubmit: () => {
        const s = useKycStore.getState().s;
        const miss = required(s).filter(k => empty(s.f[k]));

        return miss.length ? { fields: Object.fromEntries(miss.map(k => [k, t('kyc.common.required')])) } : undefined;
      },
    },
    onSubmit: () => onValid(useKycStore.getState().s),
    onSubmitInvalid: () => {
      toast.error(invalidMsg ?? t('kyc.common.completeHighlighted'));
      scrollToFirstError();
    },
  });

  // 「继续」按钮、回车共用;在途的第二次直接丢弃
  const submit = useLockFn(async () => {
    const msg = guard?.(useKycStore.getState().s);
    if (msg) {
      toast.error(msg);

      return;
    }
    await form.handleSubmit();
  });

  /** 把这几个字段标成报错(红框 + 文案,缺省「必填」),并滚到第一处;用户一改就清掉 */
  const markErrors = (keys: string[], msg?: string) => {
    keys.forEach(k => form.setFieldMeta(k, m => ({ ...m, errorMap: { ...m.errorMap, onSubmit: msg ?? t('kyc.common.required') } })));
    scrollToFirstError();
  };

  /** 不经表单改了 store 的 `f` 之后,把表单拉回 store 的值 */
  const resync = () => form.reset(useKycStore.getState().s.f as Fields);

  return { form, submit, resync, markErrors };
}

export type StepForm = ReturnType<typeof useStepForm>['form'];

/** 报错字段带 `aria-invalid`;等这一轮渲染出红框后再滚 */
export function scrollToFirstError() {
  setTimeout(() => {
    document.querySelector('[aria-invalid="true"], [data-invalid="true"]')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }, 30);
}
