import type { KeyboardEvent, ReactNode } from 'react';
import { ChevronLeftIcon, ChevronRightIcon, ImageOffIcon, XIcon } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Dialog, DialogClose, DialogContent, DialogTitle } from '@/components/ui';
import { cn } from '@/lib/utils';

export interface ViewerImage {
  /** 图片地址;没有真图(占位示意、PDF 预览)时给 `node` */
  src?: string;
  /** 直接渲染的内容,优先于 `src` */
  node?: ReactNode;
  alt: string;
  /** 顶部说明;不给用 `alt` */
  caption?: string;
}

interface ImageViewerProps {
  images: ViewerImage[];
  /** 正在看第几张;null = 关着 */
  index: number | null;
  onIndexChange: (index: number | null) => void;
}

/** 浮在黑底上的圆形按钮(关闭 / 左右切换) */
const ROUND_BUTTON = 'grid size-10 cursor-pointer place-items-center rounded-full bg-(--text-white)/10 text-(--text-white) outline-none transition-[background-color,opacity] hover:bg-(--text-white)/20 focus-visible:ring-2 focus-visible:ring-(--text-white) disabled:cursor-default disabled:opacity-0';

/**
 * 看大图:全屏黑色遮罩,图按屏幕大小居中缩放;顶部说明 + 关闭,多张时左右箭头(和键盘 ← →)切换、底部「2 / 3」。
 * 到头了箭头隐去,不循环 —— 循环会让人以为还有没看过的。Esc / 点空白处关闭。图取不到时原地说一句。
 */
export function ImageViewer({ images, index, onIndexChange }: ImageViewerProps) {
  const { t } = useTranslation();
  const current = index === null ? null : images[index];
  const [failed, setFailed] = useState<ReadonlySet<string>>(() => new Set());
  const go = (step: number) => {
    if (index === null)
      return;
    const next = index + step;
    if (next >= 0 && next < images.length)
      onIndexChange(next);
  };
  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key === 'ArrowLeft')
      go(-1);
    if (e.key === 'ArrowRight')
      go(1);
  };

  return (
    <Dialog open={current !== null} onOpenChange={open => !open && onIndexChange(null)}>
      {current && index !== null && (
        <DialogContent
          showCloseButton={false}
          overlayClassName="bg-(--lightbox-backdrop)"
          onKeyDown={onKeyDown}
          aria-describedby={undefined}
          // 铺满全屏、透明底:黑色来自遮罩,内容只有图和几颗按钮
          className="inset-0 top-0 left-0 flex h-dvh w-screen max-w-none translate-x-0 translate-y-0 flex-col gap-0 rounded-none bg-transparent p-0 shadow-none sm:max-w-none"
        >
          <div className="flex shrink-0 items-center justify-between gap-4 px-4 pt-[max(env(safe-area-inset-top),1rem)] pb-2">
            <DialogTitle className="truncate typo-body font-semibold text-(--text-white)">{current.caption || current.alt}</DialogTitle>
            <DialogClose className={ROUND_BUTTON} aria-label={t('common.close')}>
              <XIcon className="size-5" />
            </DialogClose>
          </div>

          {/* 点图以外的空白处关闭 */}
          <div className="relative flex min-h-0 flex-1 items-center justify-center px-4 md:px-20" onClick={e => e.target === e.currentTarget && onIndexChange(null)}>
            {current.node
              ? <div className="flex max-h-full w-full max-w-3xl items-center justify-center">{current.node}</div>
              : current.src && !failed.has(current.src)
                ? (
                    <img
                      key={current.src}
                      src={current.src}
                      alt={current.alt}
                      className="block max-h-full max-w-full object-contain"
                      onError={() => setFailed(prev => new Set(prev).add(current.src!))}
                    />
                  )
                : (
                    <div className="flex items-center gap-1.5 text-(--text-white)/70 typo-caption">
                      <ImageOffIcon className="size-4" />
                      {t('common.loadFailed')}
                    </div>
                  )}
            {images.length > 1 && (
              <>
                <button type="button" className={cn(ROUND_BUTTON, 'absolute top-1/2 left-4 -translate-y-1/2')} aria-label={t('common.imageViewer.prev')} disabled={index === 0} onClick={() => go(-1)}>
                  <ChevronLeftIcon className="size-5" />
                </button>
                <button type="button" className={cn(ROUND_BUTTON, 'absolute top-1/2 right-4 -translate-y-1/2')} aria-label={t('common.imageViewer.next')} disabled={index === images.length - 1} onClick={() => go(1)}>
                  <ChevronRightIcon className="size-5" />
                </button>
              </>
            )}
          </div>

          <div className="flex h-12 shrink-0 items-center justify-center pb-[env(safe-area-inset-bottom)]">
            {images.length > 1 && <span className="text-(--text-white)/70 tabular-nums typo-caption">{t('common.imageViewer.counter', { current: index + 1, total: images.length })}</span>}
          </div>
        </DialogContent>
      )}
    </Dialog>
  );
}
