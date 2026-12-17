import type { RefObject } from 'react';
import { useEventListener } from 'ahooks';
import { useEffect, useRef } from 'react';
import { ESTIMATED_KEYBOARD_HEIGHT, isRelocating, runScrollAssist } from './keyboard-scroll-assist';

/** 焦点框与可视区边缘之间的余量。 */
const REVEAL_MARGIN = 16;

/** 视觉视口比布局视口矮多少才算键盘开着;iOS 26 收键盘后 visualViewport 常残留 ~24px,不设阈值会误判。 */
const KEYBOARD_MIN_HEIGHT = 120;

/** `<input>` 里这些 type 不唤起键盘,别把它们当文本框处理。 */
const NON_TEXT_INPUT_TYPES = new Set(['button', 'checkbox', 'color', 'file', 'hidden', 'image', 'radio', 'range', 'reset', 'submit']);

/** 实测键盘高度的 localStorage 键,跨会话复用。 */
const KEYBOARD_HEIGHT_KEY = 'app-dialog:keyboard-height';

function readStoredKeyboardHeight(): number {
  try {
    return Number(localStorage.getItem(KEYBOARD_HEIGHT_KEY)) || 0;
  }
  catch {
    // 无痕 / 禁用存储时读取会抛。
    return 0;
  }
}

/**
 * 上次实测的键盘高度。有意放模块级并落盘:聚焦时键盘还量不到,同一设备键盘高度稳定,
 * 有了实测值才能在键盘升起前准确让位;别改成按屏高比例猜。
 */
let lastKeyboardHeight = readStoredKeyboardHeight();

interface Band {
  top: number;
  bottom: number;
}

function isTextEntry(node: EventTarget | null): node is HTMLElement {
  if (!(node instanceof HTMLElement))
    return false;
  if (node.isContentEditable || node.tagName === 'TEXTAREA')
    return true;

  return node.tagName === 'INPUT' && !NON_TEXT_INPUT_TYPES.has((node as HTMLInputElement).type);
}

/** 键盘遮住的高度,未开为 0;只用于判断开没开,排版见 visibleBand。iOS 上 clientHeight / innerHeight 键盘弹出时不变。 */
function keyboardHeight(): number {
  const vv = window.visualViewport;
  if (!vv)
    return 0;

  const hidden = Math.round(document.documentElement.clientHeight - vv.height);

  return hidden >= KEYBOARD_MIN_HEIGHT ? hidden : 0;
}

/**
 * 可视区在 client 坐标系里的上下边,恒为 [0, vv.height]。
 * iOS 的 getBoundingClientRect 相对视觉视口,而 vv.offsetTop 是布局视口坐标,两者不能相减。
 */
function visibleBand(): Band {
  const vv = window.visualViewport;

  return { top: 0, bottom: vv ? vv.height : document.documentElement.clientHeight };
}

/** 从焦点框往上找可滚动祖先,止于 panel;不写死 data-slot,各弹窗的滚动容器不同。 */
function scrollableAncestor(field: HTMLElement, panel: HTMLElement): HTMLElement | null {
  for (let node = field.parentElement; node && node !== panel.parentElement; node = node.parentElement) {
    const overflowY = getComputedStyle(node).overflowY;
    // 不要求此刻已能滚:键盘弹出前内容装得下,行程由调用方撑出来。
    if (overflowY === 'auto' || overflowY === 'scroll')
      return node;
  }

  return null;
}

/** 用弹窗自己的滚动容器把焦点输入框滚进可视带;默认 smooth,改 instant 会有跳动感。 */
function revealFocusedField(panel: HTMLElement, band: Band, behavior: ScrollBehavior = 'smooth') {
  const field = document.activeElement;
  if (!isTextEntry(field) || !panel.contains(field))
    return;

  const scroller = scrollableAncestor(field, panel);
  if (!scroller)
    return;

  const rect = field.getBoundingClientRect();
  const below = rect.bottom + REVEAL_MARGIN - band.bottom;
  const above = band.top + REVEAL_MARGIN - rect.top;

  if (below > 0)
    scroller.scrollBy({ top: below, behavior });
  else if (above > 0)
    scroller.scrollBy({ top: -above, behavior });
}

/** 下次在 panel 里落指前先把焦点停到弹窗框上,保证随后聚焦输入框有 focusout;一次性。 */
function parkFocusBeforeNextTap(panel: HTMLElement) {
  const frame = panel.parentElement;
  if (!frame)
    return;

  const onPointerDown = (e: PointerEvent) => {
    document.removeEventListener('pointerdown', onPointerDown, true);
    if (e.target instanceof Node && panel.contains(e.target) && document.activeElement === document.body)
      frame.focus({ preventScroll: true });
  };
  document.addEventListener('pointerdown', onPointerDown, true);
}

/**
 * 让弹窗内的 panel(页头 + 内容 + 页脚)始终夹在可视区内;ref 接 panel,其父级须是弹窗框。
 * 框由 CSS 钉死满高(键盘后露的是弹窗底色而非遮罩),只改 panel 的 margin 与滚动,不碰定位,
 * 因而不受 iOS 收键盘后 offsetTop 不归零的影响。
 */
export function useSoftKeyboardInset<T extends HTMLElement>(): RefObject<T | null> {
  const ref = useRef<T>(null);
  /** 本次聚焦待做的「滚进可视带」,等键盘弹出量准后再做。 */
  const pendingRevealRef = useRef(false);

  useEffect(() => {
    const vv = window.visualViewport;
    if (!vv)
      return;

    /*
      持续把背后页面按回打开时的 scrollY:iOS 聚焦会滚动整个文档,Radix 只锁 body overflow 拦不住。
      别改成 body position: fixed,会与 Radix 的 body 接管冲突导致页面跳动。
    */
    const pageScrollTop = window.scrollY;
    const restorePageScroll = () => {
      if (Math.abs(window.scrollY - pageScrollTop) > 1)
        window.scrollTo(0, pageScrollTop);
    };

    const sync = () => {
      const panel = ref.current;
      const frame = panel?.parentElement;
      if (!panel || !frame)
        return;

      // 参照系取框而非 panel,量 panel 会因自身 margin 变化形成反馈。
      const frameRect = frame.getBoundingClientRect();
      const band = visibleBand();

      /*
        只补底边:可视区顶边的平移是浏览器的瞬态行为,补它会造成上下抖动。
        底边按键盘高度封顶,键盘动画中途 rect 会报瞬态值。先还原页面滚动再量。
      */
      restorePageScroll();

      const keyboard = keyboardHeight();
      if (keyboard > 0 && Math.abs(keyboard - lastKeyboardHeight) > 2) {
        lastKeyboardHeight = keyboard;
        try {
          localStorage.setItem(KEYBOARD_HEIGHT_KEY, String(keyboard));
        }
        catch {
          // 存不进去只影响跨会话复用。
        }
      }

      const bottomGap = Math.max(0, Math.round(frameRect.bottom - band.bottom));

      // 键盘没开就不收:进场动画中框还带位移,此时量到的 bottomGap 会把面板收到半屏、底下全白(偶发,重开就好)。
      panel.style.setProperty('--band-bottom', `${keyboard > 0 ? Math.min(bottomGap, keyboard) : 0}px`);
      // 键盘弹出后撤掉垫底 padding,面板已收缩够滚;留着会在页脚下露出空白。
      if (keyboard > 0)
        panel.style.removeProperty('--keyboard-pad');
      else
        delete frame.dataset.keyboard;
      // 键盘弹出后才滚,且一次聚焦只滚一次;每次 resize 都滚会在平滑滚动途中叠加出过冲。
      if (keyboard === 0)
        panel.style.removeProperty('--keyboard-pad');

      if (keyboard > 0 && pendingRevealRef.current) {
        pendingRevealRef.current = false;
        revealFocusedField(panel, band);
      }
    };

    vv.addEventListener('resize', sync);
    vv.addEventListener('scroll', sync);

    return () => {
      vv.removeEventListener('resize', sync);
      vv.removeEventListener('scroll', sync);
      restorePageScroll();
    };
  }, []);

  /*
    scroll assist 挂在 focusout:此时新输入框尚未拿到焦点(relatedTarget 即将聚焦者);
    挂 focusin 太晚,焦点已落再 scale(0) 会让 iOS 收起键盘。
    必须挂 document:Radix 初始焦点在 panel 的父节点上。跳过密码框,挪动会打断 iOS 自动填充。
  */
  useEventListener('focusout', (e: FocusEvent) => {
    const panel = ref.current;
    if (!panel)
      return;

    const incoming = e.relatedTarget;
    const frame = panel.parentElement;
    // 键盘要收:立刻复原面板,iOS 的 resize 在收完后才发,等它会空白约 400ms。
    if (!isTextEntry(incoming)) {
      delete frame?.dataset.keyboard;
      panel.style.setProperty('--band-bottom', '0px');
      panel.style.removeProperty('--keyboard-pad');
      // 焦点落到 body 后下次聚焦没有 focusout,先把焦点停到弹窗框上。
      if (incoming === null)
        parkFocusBeforeNextTap(panel);

      return;
    }

    if (!panel.contains(incoming))
      return;

    /*
      聚焦前先把弹窗框升上去,否则安全区太小 Safari 仍会平移。过渡刚开始框还在原位,
      把即将上移的距离传给 scroll assist(CSS 变量不过渡,此刻 top − 新变量值即是)。
    */
    const keyboard = keyboardHeight() || lastKeyboardHeight || ESTIMATED_KEYBOARD_HEIGHT;
    let frameShift = 0;
    if (frame && frame.dataset.keyboard !== 'open') {
      const restTop = frame.getBoundingClientRect().top;
      frame.style.setProperty('--keyboard-height', `${keyboard}px`);
      frame.dataset.keyboard = 'open';
      const liftedTop = Number.parseFloat(getComputedStyle(frame).getPropertyValue('--sheet-top'));
      if (Number.isFinite(liftedTop))
        frameShift = Math.max(0, Math.round(restTop - liftedTop));
    }

    // 密码框照样升 sheet,只跳过挪动(挪它会打断 iOS 自动填充);原先整段 return,改密码弹窗停在 160px 不升。
    if (incoming instanceof HTMLInputElement && incoming.type === 'password')
      return;

    const scroller = scrollableAncestor(incoming, panel);
    if (!scroller)
      return;

    runScrollAssist({
      field: incoming,
      scroller,
      panel,
      measureKeyboardHeight: keyboardHeight,
      lastKeyboardHeight,
      // 从输入框切过来才算键盘开着。
      keyboardOpen: isTextEntry(e.target),
      frameShift,
    });
  }, { target: () => document, capture: true });

  useEventListener('focusin', () => {
    pendingRevealRef.current = true;
  }, { target: ref });

  return ref;
}

/**
 * 点到非输入区就收键盘,ref 接弹窗框。用 click 而非 pointerdown:滑动后浏览器不派发 click,天然区分点与滑。
 */
export function useDismissKeyboardOnTap<T extends HTMLElement>(): RefObject<T | null> {
  const ref = useRef<T>(null);

  useEventListener('click', (e: MouseEvent) => {
    const focused = document.activeElement;
    if (!isTextEntry(focused) || isTextEntry(e.target))
      return;
    // label 会把焦点转给控件,交给浏览器处理。
    if (e.target instanceof Element && e.target.closest('label'))
      return;
    // 输入框被挪走时 click.target 是父容器,这是点输入框的收尾,不是点空白。
    if (isRelocating())
      return;

    // 焦点停到弹窗框而非 blur 给 body,否则下次聚焦没有 focusout。
    const frame = ref.current;
    if (frame instanceof HTMLElement)
      frame.focus({ preventScroll: true });
    else
      focused.blur();
  }, { target: ref });

  return ref;
}
