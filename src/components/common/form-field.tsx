import type { ReactNode } from 'react';
import { InfoIcon } from 'lucide-react';
import { Label, Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui';
import { cn } from '@/lib/utils';

export type FieldErrorLike = string | { message?: string } | undefined;

/** 接受单个错误或数组(TanStack Form `field.state.meta.errors` 的形状),返回第一条可用文案。 */
function resolveErrorMessage(error: FieldErrorLike | FieldErrorLike[]): string | undefined {
  const candidates = Array.isArray(error) ? error : [error];

  for (const candidate of candidates) {
    if (typeof candidate === 'string' && candidate)
      return candidate;
    if (candidate && typeof candidate === 'object' && candidate.message)
      return candidate.message;
  }

  return undefined;
}

/** label 行右侧的链接(如「忘记密码」「粘贴」)。样式锁死 —— 调用方只给文案和行为,不给标记或类名。 */
interface FieldAction {
  label: string;
  onClick: () => void;
  loading?: boolean;
  disabled?: boolean;
}

interface FormFieldProps {
  /** 控件上方的 label 文案,只收文本、排版固定。控件自带标题时省略(如裸 OTP 框)。 */
  label?: string;
  required?: boolean;
  /** 控件下方的弱化提示;有错误时隐藏。 */
  hint?: string;
  /** label 旁的信息图标 tooltip,图标固定,只传内容;省略即隐藏。 */
  tooltip?: ReactNode;
  /** label 旁的标签(如「Prefilled · From smart paste」),只放 `AppBadge`;省略即隐藏。 */
  badge?: ReactNode;
  /** label 行右端的锁定样式链接,只传文案与行为。 */
  action?: FieldAction;
  /** TanStack Form 的 `field.state.meta.errors`、单条文案或错误对象,有值时渲染在 `children` 下方。 */
  error?: FieldErrorLike | FieldErrorLike[];
  htmlFor?: string;
  /** 只作用于字段外壳的布局类(间距 / 宽度),**不**影响 label、链接、提示、错误 —— 那些都是固定的。 */
  className?: string;
  /** 覆盖 label 默认 `typo-caption` 的逃生口(如想要更大 label 的页面传 `typo-body`)。绝大多数调用方应省略。 */
  labelClassName?: string;
  children: ReactNode;
}

/**
 * label + 控件 + 可选 提示/tooltip/动作/错误 —— 表单字段外观的唯一来源。这些部件默认全部锁定样式(`typo-caption` 音阶、固定字重/颜色),
 * 调用方只给文案、图标开关和行为;`labelClassName` 是少数页面换 label 字号的窄口子,没有明确理由别用。有错误时提示让位给错误。
 */
export function FormField({ label, required, hint, tooltip, badge, action, error, htmlFor, className, labelClassName, children }: FormFieldProps) {
  const message = resolveErrorMessage(error);
  const showHeader = label != null || tooltip != null || badge != null || action != null;

  return (
    <div className={cn('flex flex-col gap-1', className)}>
      {showHeader && (
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1">
            {label != null && (
              <Label htmlFor={htmlFor} className={cn('gap-0 typo-caption font-semibold text-(--text)', labelClassName)}>
                {label}
                {required && <span className="ml-0.5 text-(--danger)">*</span>}
              </Label>
            )}
            {tooltip != null && (
              <Tooltip>
                <TooltipTrigger asChild>
                  <button type="button" className="inline-flex" aria-label={label}>
                    <InfoIcon size={14} className="text-(--muted)" />
                  </button>
                </TooltipTrigger>
                <TooltipContent className="max-w-64 text-wrap">{tooltip}</TooltipContent>
              </Tooltip>
            )}
            {badge}
          </div>
          {action != null && (
            <button
              type="button"
              disabled={action.disabled || action.loading}
              onClick={action.onClick}
              className="typo-caption shrink-0 cursor-pointer font-semibold text-(--accent) transition-colors hover:text-(--accent-hover) disabled:cursor-not-allowed disabled:text-(--text-disabled)"
            >
              {action.label}
            </button>
          )}
        </div>
      )}
      {children}
      {message
        ? <p role="alert" className="typo-caption text-(--danger-text)">{message}</p>
        : hint != null && <p className="typo-caption text-(--muted)">{hint}</p>}
    </div>
  );
}
