import { LinkIcon } from 'lucide-react';
import { isSafeExternalUrl } from '@/lib/safe-external-url';
import { cn } from '@/lib/utils';
import { CopyButton } from './copy-button';

interface DetailRowProps {
  label: string;
  value: React.ReactNode;
  copyText?: string;
  href?: string;
  badge?: React.ReactNode;
  /** 单行截断,不换行。 */
  truncated?: boolean;
  className?: string;
}

export function DetailRow({ label, value, copyText, href, badge, truncated, className }: DetailRowProps) {
  // 空值显示 em dash;是否整行不渲染由调用方决定。
  const isEmpty = value == null || value === '';
  // href 多来自上游(浏览器地址、收银台链接):非 http(s) 一律当没有链接,只显示值
  const safeHref = isSafeExternalUrl(href) ? href : undefined;

  return (
    // 左右内距由 DetailList 下发(无边框变体要去掉);items-center 让复制按钮对齐整行。
    <div className={cn('flex items-center justify-between gap-3 py-2.5', className)}>
      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="text-xs text-muted-foreground">{label}</span>
        <div className={cn('flex items-center gap-2', truncated ? 'min-w-0' : 'flex-wrap')}>
          {/*
            有 href = 整条值都是链接,图标在前:只有尾部小图标能点时,一行蓝字点上去没反应,用户以为链接坏了;
            图标打头也让它一眼读成「这是个链接」
          */}
          {safeHref && !isEmpty
            ? (
                <a
                  href={safeHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={cn('flex cursor-pointer items-center gap-1.5 text-sm text-(--accent) transition-colors hover:text-(--accent-hover) hover:underline', truncated && 'min-w-0')}
                >
                  <LinkIcon className="size-3.5 shrink-0" />
                  <span className={truncated ? 'truncate' : 'break-all'}>{value}</span>
                </a>
              )
            : <span className={cn('text-sm', truncated ? 'truncate' : 'break-all', isEmpty && 'text-(--subtle)')}>{isEmpty ? '—' : value}</span>}
          {badge}
        </div>
      </div>
      {copyText && <CopyButton text={copyText} />}
    </div>
  );
}

/**
 * 一组 DetailRow。`bordered`(默认)带外框;为 false 时只留分隔线并去掉左右内距。
 * 内距下发到子元素而非容器,否则分隔线也会被缩进。
 */
export function DetailList({ children, bordered = true }: { children: React.ReactNode; bordered?: boolean }) {
  return (
    <div className={cn('divide-y divide-(--border)', bordered && 'rounded-lg border border-(--border) [&>*]:px-3.5')}>{children}</div>
  );
}
