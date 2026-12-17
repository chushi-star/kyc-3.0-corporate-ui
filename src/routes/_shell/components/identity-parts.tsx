import type { LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import { FileTextIcon, IdCardIcon, ZoomInIcon } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ContentCard, IconTile, ImageViewer } from '@/components/common';
import { cn } from '@/lib/utils';
import { useKyc } from '@/store';
import { idImgs, idSrc, useIdText } from '../utils/identity';

/*
  身份核验几页共用的小件:证件缩略图 + 看大图、状态行卡片、演示控制条。
  证件「照片」只是示意:占位块 + 图标,不画证件样式。
*/

/** 一面证件的示意图:图片 → 证件图标,PDF → 文件图标 */
function IdArt({ side, large }: { side: string; large?: boolean }) {
  const s = useKyc();
  const Icon = idSrc(s, side) === 'pdf' ? FileTextIcon : IdCardIcon;

  return (
    <div className={cn('flex w-full items-center justify-center rounded-md bg-(--fill) text-(--icon)', large ? 'aspect-[1.6] max-w-2xl' : 'aspect-[1.6]')}>
      <Icon className={large ? 'size-24' : 'size-8'} strokeWidth={1.5} />
    </div>
  );
}

/** 已传证件的缩略图;点开看大图 */
export function IdThumbs({ small }: { small?: boolean }) {
  const s = useKyc();
  const { sideName } = useIdText();
  const sides = idImgs(s);
  const [view, setView] = useState<number | null>(null);

  return (
    <>
      <div className={cn('grid gap-3', small ? 'max-w-sm grid-cols-2' : 'grid-cols-2')}>
        {sides.map((sd, i) => (
          <button
            key={sd}
            type="button"
            onClick={() => setView(i)}
            className="group flex cursor-pointer flex-col gap-1.5 text-left"
            aria-label={sideName(sd)}
          >
            <div className="relative w-full">
              <IdArt side={sd} />
              <span className="absolute right-1.5 bottom-1.5 flex size-6 items-center justify-center rounded-full bg-(--surface) text-(--muted) shadow-(--shadow-sm) transition-colors group-hover:text-(--accent)">
                <ZoomInIcon className="size-3.5" />
              </span>
            </div>
            {sides.length > 1 && <span className="typo-caption text-(--muted)">{sideName(sd)}</span>}
          </button>
        ))}
      </div>
      {/* 全屏看大图;两面时可左右切换 */}
      <ImageViewer images={sides.map(sd => ({ alt: sideName(sd), node: <IdArt side={sd} large /> }))} index={view} onIndexChange={setView} />
    </>
  );
}

/** 一行状态卡:图标 + 标题 / 说明 + 右侧标签,下面可挂按钮或缩略图 */
export function StatusCard({ icon, tone = 'accent', muted, title, sub, tag, onClick, children }: {
  icon: LucideIcon;
  tone?: 'accent' | 'success';
  /** 锁住 / 失败这类:图标灰底 */
  muted?: 'grey' | 'warning';
  title: ReactNode;
  sub?: ReactNode;
  tag?: ReactNode;
  onClick?: () => void;
  children?: ReactNode;
}) {
  const Icon = icon;

  return (
    <ContentCard onClick={onClick} className="flex flex-col gap-3 px-4 py-3.5">
      <div className="flex items-center gap-3">
        {muted
          ? (
              <span className={cn('flex size-10 shrink-0 items-center justify-center rounded-xl', muted === 'grey' ? 'bg-(--fill) text-(--subtle)' : 'bg-(--warning-bg) text-(--warning)')}>
                <Icon className="size-5" aria-hidden />
              </span>
            )
          : <IconTile icon={icon} tone={tone} />}
        <div className="flex min-w-0 flex-1 flex-col">
          <span className="typo-body font-semibold text-(--text)">{title}</span>
          {sub && <span className="typo-caption text-(--muted)">{sub}</span>}
        </div>
        {tag && <span className="shrink-0">{tag}</span>}
      </div>
      {children}
    </ContentCard>
  );
}

/** 演示控制条:只为演示模拟外部结果,不是产品界面 */
export function DemoStrip({ children }: { children: ReactNode }) {
  const { t } = useTranslation();

  return (
    <div className="flex flex-col gap-2 rounded-lg border border-dashed border-(--border-strong) px-3 py-2.5">
      <span className="typo-caption font-semibold text-(--muted)">{t('kycIdentity.demo.title')}</span>
      <div className="flex flex-wrap gap-2">{children}</div>
    </div>
  );
}
