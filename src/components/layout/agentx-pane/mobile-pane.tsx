import type { ReactNode, PointerEvent as ReactPointerEvent } from 'react';
import { ChevronUpIcon, PhoneIcon } from 'lucide-react';
import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AgentxStar } from '@/components/common';
import { cn } from '@/lib/utils';
import { useAgentxPane } from '@/store';
import { PaneScan } from './pane-scan';
import { PaneWash } from './pane-wash';

/** 胶囊高度 / 离屏幕边的距离(px) */
const PILL_H = 48;
const PILL_GAP = 12;
/** 展开后离屏幕三边的距离(同 demo9:浮起的一张卡,不贴边) */
const SHEET_GAP = 8;
/** 往上拉的档位:半屏 / 接近整屏(顶上留出顶栏那一截) */
const HALF = () => Math.round(window.innerHeight * 0.5);
const FULL = () => window.innerHeight - 104 - SHEET_GAP;
/** 拖到半屏的这个比例以下松手 = 关 */
const CLOSE_AT = 0.6;
/** 滑动超过这么多像素才算「拉」,否则是点 */
const SWIPE = 12;
/** 胶囊 ⇄ 对话层的变形曲线:先快后缓,收尾不回弹(同 demo9 的弹簧手感) */
const MORPH = 'duration-[420ms] ease-[cubic-bezier(0.32,0.72,0,1)]';

interface MobilePaneProps {
  header: ReactNode;
  children: ReactNode;
  /** 胶囊上的电话键:直接接通,不展开对话层 */
  onCall: () => void;
  /** 通话中:胶囊换成这条迷你通话条(计时 / 静音 / 挂断);点它别的地方才展开 */
  callBar?: ReactNode;
}

/**
 * 手机上的 AgentX(demo9 的交互):底部常驻一条胶囊,点一下或往上滑,**这条胶囊本身**撑开成半屏对话层(四周留 8px,浮起的一张卡)——
 * 位置、宽高、圆角一起过渡,不是另起一个东西从底下长出来;背后铺遮罩。拖顶部把手到接近整屏、往下拖或点遮罩收回成胶囊。
 * 收起时整个元素就是那条胶囊,屏幕外不留东西(之前藏在屏幕下方的面板会把阴影漏到屏幕底边)。
 * 正文区在手机上给胶囊让出底部一条(见 `_shell.tsx`),页面底栏落在胶囊上方。
 */
export function MobilePane({ header, children, onCall, callBar }: MobilePaneProps) {
  const { t } = useTranslation();
  const open = useAgentxPane(s => s.sheetOpen);
  const openSheet = useAgentxPane(s => s.openSheet);
  const closeSheet = useAgentxPane(s => s.closeSheet);
  const [height, setHeight] = useState<number | null>(null);
  const [dragging, setDragging] = useState(false);
  const dragRef = useRef<{ y: number; h: number } | null>(null);
  const pillRef = useRef<number | null>(null);

  const close = () => {
    closeSheet();
    setHeight(null);
  };
  const h = height ?? HALF();
  const snap = (next: number) => {
    if (next < HALF() * CLOSE_AT) {
      close();

      return;
    }
    // 就近吸到半屏或整屏
    setHeight(Math.abs(next - FULL()) < Math.abs(next - HALF()) ? FULL() : HALF());
  };

  const onDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    // 拖出把手外也继续跟手;拿不到捕获(指针已失效)时照样能拖,别让它打断
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    }
    catch {}
    dragRef.current = { y: e.clientY, h };
    setDragging(true);
  };
  const onMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (!dragRef.current)
      return;
    setHeight(Math.min(FULL(), Math.max(0, dragRef.current.h - (e.clientY - dragRef.current.y))));
  };
  const onUp = () => {
    if (!dragRef.current)
      return;
    dragRef.current = null;
    setDragging(false);
    snap(height ?? HALF());
  };

  return (
    <>
      {/* 遮罩:点了收回 */}
      <div
        aria-hidden
        onClick={close}
        className={cn('fixed inset-0 z-40 bg-(--overlay-backdrop) transition-opacity duration-300', open ? 'opacity-100' : 'pointer-events-none opacity-0')}
      />

      {/* 同一个元素两种样子:收起是胶囊,打开是对话层;切换时位置、宽高、圆角一起过渡 */}
      <aside
        aria-label="AgentX"
        style={open
          ? { left: SHEET_GAP, right: SHEET_GAP, bottom: `calc(env(safe-area-inset-bottom, 0px) + ${SHEET_GAP}px)`, height: h, borderRadius: 28 }
          : { left: PILL_GAP, right: PILL_GAP, bottom: `calc(env(safe-area-inset-bottom, 0px) + ${PILL_GAP}px)`, height: PILL_H, borderRadius: 16 }}
        className={cn(
          // overflow-clip 而不是 hidden:hidden 仍是滚动容器,能被脚本滚走(内容就飘出框外);clip 不能
          'fixed z-45 overflow-clip border border-(--border)',
          open ? 'bg-(--surface) shadow-(--shadow-sheet)' : 'bg-(--surface-glass) shadow-(--shadow-sm) backdrop-blur-md',
          !dragging && cn('transition-[left,right,bottom,height,border-radius,background-color,box-shadow] motion-reduce:transition-none', MORPH),
        )}
        onKeyDown={e => e.key === 'Escape' && close()}
      >
        {/* 胶囊那一层:打开时淡出 */}
        <div
          role="button"
          tabIndex={open ? -1 : 0}
          aria-label={t('agentx.pane.open')}
          aria-hidden={open}
          // 上滑在抬手时打开;点一下走 onClick。⛔ 别在 pointerup 里处理「点」:触摸抬手后浏览器会在同一位置补发 click,
          // 按那一刻的命中重新找目标 —— 此时遮罩已盖上来,click 落到遮罩上又把浮层关掉(一开即关)
          onPointerDown={(e) => {
            pillRef.current = e.clientY;
          }}
          onPointerUp={(e) => {
            const dy = pillRef.current == null ? 0 : e.clientY - pillRef.current;
            pillRef.current = null;
            if (dy < -SWIPE)
              openSheet();
          }}
          onClick={openSheet}
          onKeyDown={e => (e.key === 'Enter' || e.key === ' ') && openSheet()}
          className={cn(
            'absolute inset-x-0 top-0 flex h-12 cursor-pointer touch-none items-center gap-2 pr-1.5 pl-4 transition-opacity duration-150 select-none',
            open ? 'pointer-events-none opacity-0' : 'opacity-100 delay-150',
          )}
        >
          {callBar ?? (
            <>
              <AgentxStar className="size-5 shrink-0" />
              <span className="typo-body font-semibold text-(--text)">{t('agentx.pane.ask')}</span>
              <ChevronUpIcon className="size-4 text-(--muted) motion-safe:animate-bounce" aria-hidden />
              {/* 电话键:直接接通,不展开;圆形浅底让它一眼是个按钮 */}
              <button
                type="button"
                aria-label={t('agentx.call.start')}
                className="ml-auto grid size-9 cursor-pointer place-items-center rounded-full bg-(--fill) text-(--text) transition-colors hover:bg-(--fill-hover)"
                onPointerDown={e => e.stopPropagation()}
                onPointerUp={e => e.stopPropagation()}
                onClick={(e) => {
                  e.stopPropagation();
                  onCall();
                }}
              >
                <PhoneIcon className="size-4" />
              </button>
            </>
          )}
        </div>

        {/* 对话层那一层:胶囊撑开到一半时才淡入,收起时先淡出 */}
        <div
          inert={!open}
          className={cn(
            'relative isolate flex h-full min-h-0 flex-col pb-[env(safe-area-inset-bottom,0px)] transition-opacity',
            open ? 'opacity-100 delay-150 duration-300' : 'pointer-events-none opacity-0 duration-100',
          )}
        >
          <PaneWash />
          {open && <PaneScan />}
          {/* 把手:上拉到整屏、下拉收起 */}
          <div
            className="flex h-5 shrink-0 cursor-grab touch-none items-center justify-center active:cursor-grabbing"
            onPointerDown={onDown}
            onPointerMove={onMove}
            onPointerUp={onUp}
            onPointerCancel={onUp}
          >
            <span className="h-1 w-10 rounded-full bg-(--border-strong)" />
          </div>
          {header}
          <div className="flex min-h-0 flex-1 flex-col">{children}</div>
        </div>
      </aside>
    </>
  );
}
