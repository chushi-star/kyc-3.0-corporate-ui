import type { PaneKey } from '@/store';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { cn } from '@/lib/utils';
import { PANE_CENTER_MIN, PANE_DEFAULT, PANE_LIMIT, usePaneSize } from '@/store';

/**
 * 栏与正文之间的分隔线:左右拖动调整这一栏的宽度,双击恢复默认。
 * 放在被调整的那一栏里(该栏需 `relative` 或 `fixed`):`pane="rail"` 贴右缘,`pane="ax"` 贴左缘。
 * 宽度限制在 `PANE_LIMIT` 内,并保证两栏之间的填表区不窄于 `PANE_CENTER_MIN`。
 */
export function PaneResizer({ pane }: { pane: PaneKey }) {
  const { t } = useTranslation();
  const setPane = usePaneSize(s => s.setPane);
  const resetPane = usePaneSize(s => s.resetPane);
  const [dragging, setDragging] = useState(false);

  const onMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragging)
      return;
    const host = e.currentTarget.parentElement;
    if (!host)
      return;
    const vw = window.innerWidth;
    const [min, max] = PANE_LIMIT[pane];
    const raw = pane === 'rail' ? e.clientX - host.getBoundingClientRect().left : vw - e.clientX;
    // 另一栏当前占的宽度:没拖过就按默认值算
    const st = usePaneSize.getState();
    const other = pane === 'rail' ? st.ax ?? PANE_DEFAULT.ax : st.rail ?? PANE_DEFAULT.rail;
    const w = Math.min(Math.max(min, Math.min(max, Math.round(raw))), Math.max(min, vw - other - PANE_CENTER_MIN));
    setPane(pane, w);
  };
  const stop = (e: React.PointerEvent<HTMLDivElement>) => {
    setDragging(false);
    if (e.currentTarget.hasPointerCapture(e.pointerId))
      e.currentTarget.releasePointerCapture(e.pointerId);
  };

  return (
    <div
      role="separator"
      aria-orientation="vertical"
      title={t('kyc.common.resize')}
      className={cn(
        'group absolute inset-y-0 z-40 w-2.5 cursor-col-resize touch-none select-none',
        pane === 'rail' ? '-right-1.25' : '-left-1.25',
      )}
      onPointerDown={(e) => {
        e.preventDefault();
        e.currentTarget.setPointerCapture(e.pointerId);
        setDragging(true);
      }}
      onPointerMove={onMove}
      onPointerUp={stop}
      onPointerCancel={stop}
      onDoubleClick={() => resetPane(pane)}
    >
      <span className={cn('absolute inset-y-0 left-1 w-0.5 transition-colors group-hover:bg-(--accent)', dragging && 'bg-(--accent)')} />
    </div>
  );
}
