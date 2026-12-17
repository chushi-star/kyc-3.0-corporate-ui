import { cn } from '@/lib/utils';

/**
 * 不是输入框的表单行值:与 `Input` 同样的竖向节奏,但只是纯文字。
 * 用于查出来而非手填的值(如 SWIFT 目录命中后带出银行名/国家):禁用的 `Input` 读起来像「能改,只是还不行」,纯文字才是「这是查到的结果」。
 */
export function ReadOnlyValue({ value, className }: { value: string; className?: string }) {
  return <p className={cn('py-1.5 typo-body text-(--text)', className)}>{value || '—'}</p>;
}
