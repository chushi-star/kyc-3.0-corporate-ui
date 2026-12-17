import type { ReactNode } from 'react';
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogTitle,
  Button,
} from '@/components/ui';
import { cn } from '@/lib/utils';

export type ConfirmTone = 'primary' | 'accent' | 'info' | 'success' | 'warning' | 'danger' | 'neutral';

/** 各色调的徽章底色 + 图标色。 */
const TONE_BADGE: Record<ConfirmTone, string> = {
  primary: 'bg-(--primary-bg) text-(--primary)',
  /** 说明性的图标块(More Details 卡、FI/NFI 说明等)—— 与快捷操作图标同一对 token,不是决策色。 */
  accent: 'bg-(--accent-secondary) text-(--on-secondary)',
  info: 'bg-(--info-bg) text-(--info)',
  success: 'bg-(--success-bg) text-(--success)',
  warning: 'bg-(--warning-bg) text-(--warning)',
  danger: 'bg-(--danger-bg) text-(--danger)',
  neutral: 'bg-(--neutral-bg) text-(--neutral)',
};

/**
 * 决策弹窗顶部的着色图标徽章。表单型弹窗(`AppDialogHeader` 的 `avatar` 插槽)与 `ConfirmDialog`
 * 共用它,避免同一决策出现两套色调(拒绝无论确认还是填原因都是同一种红)。
 * `lg` 用于标题上方居中;`md` 是页头 40px 前置位(全平台页头头像尺寸)。
 * `square` 用于弹窗 body 内的分节标记,那里用圆形会被读成头像/决策提示。
 */
export function DialogIconBadge({ icon, tone = 'primary', size = 'lg', shape = 'circle' }: {
  icon: ReactNode;
  tone?: ConfirmTone;
  size?: 'md' | 'lg';
  shape?: 'circle' | 'square';
}) {
  return (
    <span
      className={cn(
        'flex shrink-0 items-center justify-center',
        shape === 'circle' ? 'rounded-full' : 'rounded-lg',
        size === 'lg' ? 'size-12 [&_svg]:size-6' : 'size-10 [&_svg]:size-5',
        TONE_BADGE[tone],
      )}
    >
      {icon}
    </span>
  );
}

export interface ConfirmDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** 徽章内的大图标,不传则不显示徽章。 */
  icon?: ReactNode;
  tone?: ConfirmTone;
  title: string;
  description?: ReactNode;
  /** 描述与按钮之间的可选插槽(如填写原因的文本框)。 */
  children?: ReactNode;
  confirmLabel: string;
  onConfirm: () => void;
  confirmVariant?: 'default' | 'destructive';
  confirmLoading?: boolean;
  confirmDisabled?: boolean;
  /** 主按钮下方居中的文字链次要操作,不传则不显示。 */
  cancelLabel?: string;
  /** 点击取消链接时调用,默认 `onOpenChange(false)`。 */
  onCancel?: () => void;
}

/** 确认/警示弹窗;基于 AlertDialog,强制用户做选择(点遮罩不关闭、无关闭按钮)。 */
export function ConfirmDialog({
  open,
  onOpenChange,
  icon,
  tone = 'primary',
  title,
  description,
  children,
  confirmLabel,
  onConfirm,
  confirmVariant = 'default',
  confirmLoading = false,
  confirmDisabled = false,
  cancelLabel,
  onCancel,
}: ConfirmDialogProps) {
  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent className="flex flex-col items-center gap-4 text-center sm:max-w-sm">
        {icon && <DialogIconBadge icon={icon} tone={tone} />}

        {/* 描述里常嵌用户起的名字,无空格长串也得在弹窗内折行 */}
        <div className="flex w-full flex-col items-center gap-1.5">
          <AlertDialogTitle className="typo-h5 font-bold wrap-anywhere">{title}</AlertDialogTitle>
          {description && <AlertDialogDescription className="text-center wrap-anywhere">{description}</AlertDialogDescription>}
        </div>

        {children && <div className="w-full">{children}</div>}

        <div className="mt-2 flex w-full flex-col items-center gap-3">
          <Button
            variant={confirmVariant}
            className="w-full"
            loading={confirmLoading}
            disabled={confirmDisabled}
            onClick={onConfirm}
          >
            {confirmLabel}
          </Button>
          {cancelLabel && (
            <button
              type="button"
              className="mx-auto cursor-pointer text-sm font-bold text-(--accent) transition-colors hover:text-(--accent-hover)"
              onClick={() => (onCancel ? onCancel() : onOpenChange(false))}
            >
              {cancelLabel}
            </button>
          )}
        </div>
      </AlertDialogContent>
    </AlertDialog>
  );
}
