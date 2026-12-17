import type { MouseEvent } from 'react';
import { CheckIcon, CopyIcon } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { Button } from '@/components/ui';
import { copyToClipboard } from '@/lib/clipboard';
import { cn } from '@/lib/utils';

interface CopyButtonProps {
  /** 写入剪贴板的内容。 */
  text: string;
  /** 成功 toast 文案,缺省 `common.copied`。 */
  successMessage?: string;
  className?: string;
}

/** 图标按钮:复制 `text` 到剪贴板,图标变勾 2s 并弹成功 toast。 */
export function CopyButton({ text, successMessage, className }: CopyButtonProps) {
  const { t } = useTranslation();
  const [copied, setCopied] = useState(false);

  const handleCopy = async (e: MouseEvent<HTMLButtonElement>) => {
    // 叶子动作,绝不能冒泡到可点击的行 / 卡片上。
    e.stopPropagation();
    // 成功才给反馈:非安全上下文下 navigator.clipboard 不存在,兜底在 copyToClipboard。
    if (!await copyToClipboard(text)) {
      toast.error(t('common.copyFailed'), { id: 'copy' });

      return;
    }
    setCopied(true);
    setTimeout(setCopied, 2000, false);
    toast.success(successMessage ?? t('common.copied'), { id: 'copy' });
  };

  return (
    <Button
      type="button"
      variant="ghost"
      size="icon-xs"
      className={cn('shrink-0 text-(--muted) hover:text-(--text)', className)}
      onClick={e => void handleCopy(e)}
      aria-label={t('common.copy')}
    >
      {copied
        ? <CheckIcon className="size-3.5 text-(--success)" />
        : <CopyIcon className="size-3.5" />}
    </Button>
  );
}
