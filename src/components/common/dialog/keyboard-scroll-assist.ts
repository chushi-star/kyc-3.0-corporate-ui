/**
 * 软键盘 scroll assist,移植自 Ionic Framework `input-shims`(MIT, © Drifty Co.)。
 * 浏览器聚焦 / 键盘弹出时会平移整个可视区去够输入框,事后无法纠正;只能在聚焦前把输入框挪到安全位置,
 * 让浏览器判定无需滚动。别改回「让浏览器滚完再纠正」。
 */

/** 焦点框与可视区顶边之间留的余量(Ionic 原值)。 */
const SAFE_AREA_TOP_PADDING = 15;

/** 底部余量下限(Ionic 原值):键盘上方可能异步冒出密码 / 自动填充条。实际取它与 SAFE_AREA_BOTTOM_RATIO 的较大者。 */
const SCROLL_AMOUNT_PADDING = 50;

/** 底部余量占键盘上方可视区高度的比例:iOS 26 实测 Safari 要求焦点框底边 ≤ 可视区约 55%,否则仍会平移。 */
const SAFE_AREA_BOTTOM_RATIO = 0.45;

/** 滚动起步延迟与固定时长:晚于键盘一拍再让位,观感更清楚;不按距离换算时长(短距离会显得急)。 */
const SCROLL_ASSIST_DELAY = 100;
const SCROLL_ASSIST_DURATION = 300;

/** 位移小于此值不跑动画(Ionic 原值);只省动画,不省挪走那一步。 */
const NEGLIGIBLE_SCROLL = 4;

/** 键盘高度初始估计(Ionic 同款):聚焦时还量不到,挪动又得抢在浏览器之前。 */
export const ESTIMATED_KEYBOARD_HEIGHT = 290;

/** 等键盘的超时兜底:只读或 `inputmode="none"` 的框不唤起键盘,否则会一直停在挪走状态。 */
const KEYBOARD_WAIT_TIMEOUT = 450;

interface ScrollPlan {
  /** 滚动容器要滚多少(px,正数=内容往上走)。 */
  amount: number;
  /** 真输入框要临时上移多少才落进安全区。 */
  inputSafeY: number;
}

interface Edges {
  top: number;
  bottom: number;
}

/** 按弹窗框上移 `shift` 后的目的地坐标算,不按此刻算。 */
function shiftedEdges(rect: DOMRect, shift: number): Edges {
  return { top: rect.top - shift, bottom: rect.bottom - shift };
}

// 移植自 Ionic `calcScrollData`。inputRect 须在挪动前量;platformHeight 用 innerHeight(键盘弹出时不变)。
function planScroll(inputRect: Edges, contentRect: Edges, keyboardHeight: number, platformHeight: number): ScrollPlan {
  const viewportAboveKeyboard = platformHeight - keyboardHeight;
  const visibleAreaTop = contentRect.top;
  const visibleAreaBottom = Math.min(contentRect.bottom, viewportAboveKeyboard);
  const safeAreaTop = visibleAreaTop + SAFE_AREA_TOP_PADDING;
  const safeAreaBottom = visibleAreaBottom - Math.max(SCROLL_AMOUNT_PADDING, Math.round(viewportAboveKeyboard * SAFE_AREA_BOTTOM_RATIO));

  const distanceToBottom = safeAreaBottom - inputRect.bottom;
  const distanceToTop = safeAreaTop - inputRect.top;
  const desired = Math.round(distanceToBottom < 0 ? -distanceToBottom : distanceToTop > 0 ? -distanceToTop : 0);
  // 不把输入框滚出可视区顶部。
  const amount = Math.min(desired, inputRect.top - visibleAreaTop);

  return {
    amount,
    inputSafeY: -(inputRect.top - safeAreaTop) + 4,
  };
}

/** 连续挪同一个框时先还原上一次,否则会把 `scale(0)` 当原始 transform 存下,框永久隐形。 */
const pendingRestores = new WeakMap<HTMLElement, () => void>();

/** 此刻有几个输入框正处于"挪走"状态。 */
let relocating = 0;

/** 是否有输入框正被挪走。供「点空白收键盘」判断跳过:挪走期间 click.target 落在父容器,否则会误 blur。 */
export function isRelocating(): boolean {
  return relocating > 0;
}

/** 文档流内的占位克隆件,同 class 同尺寸;必须在流内,absolute 会在面板收缩重排时留下幽灵框。 */
function insertPlaceholder(input: HTMLElement): HTMLElement {
  const clone = input.cloneNode(false) as HTMLElement;
  clone.removeAttribute('id');
  clone.removeAttribute('name');
  clone.removeAttribute('autofocus');
  clone.setAttribute('aria-hidden', 'true');
  clone.setAttribute('tabindex', '-1');
  clone.setAttribute('data-keyboard-placeholder', '');
  // 别用 disabled:iOS 会画成灰色。
  clone.style.setProperty('pointer-events', 'none');
  if ((clone instanceof HTMLInputElement || clone instanceof HTMLTextAreaElement)
    && (input instanceof HTMLInputElement || input instanceof HTMLTextAreaElement)) {
    clone.readOnly = true;
    // 受控 value 是 property,cloneNode 带不过来。
    clone.value = input.value;
  }
  input.after(clone);

  return clone;
}

/** 真输入框出流时要临时改的几个 inline 样式,还原时逐个放回。 */
const RELOCATE_PROPS = ['position', 'top', 'left', 'width', 'height', 'transform'] as const;

/**
 * 把真输入框出流挪到屏外安全区并缩成 0,原地由克隆件顶替;返回的还原函数必须调用。
 * 克隆件挂在 React 管理的父节点下,存活期不能跨渲染。
 */
function relocateInput(input: HTMLElement, safeY: number): () => void {
  pendingRestores.get(input)?.();

  const previous = Object.fromEntries(RELOCATE_PROPS.map(prop => [prop, input.style.getPropertyValue(prop)]));
  const rect = input.getBoundingClientRect();
  const placeholder = insertPlaceholder(input);

  input.style.setProperty('position', 'absolute');
  input.style.setProperty('top', '0');
  input.style.setProperty('left', '0');
  input.style.setProperty('width', `${rect.width}px`);
  input.style.setProperty('height', `${rect.height}px`);
  input.style.setProperty('transform', `translate3d(-9999px, ${safeY}px, 0) scale(0)`);
  relocating += 1;

  let restored = false;
  const restore = () => {
    if (restored)
      return;
    restored = true;
    relocating -= 1;
    pendingRestores.delete(input);
    placeholder.remove();
    for (const prop of RELOCATE_PROPS) {
      if (previous[prop])
        input.style.setProperty(prop, previous[prop]);
      else
        input.style.removeProperty(prop);
    }
  };
  pendingRestores.set(input, restore);

  return restore;
}

/** 自控时长的滚动动画。别换成 `scrollBy({ behavior: 'smooth' })`:拿不到结束时机,输入框还原早了照样被平移。 */
function animateScrollBy(scroller: HTMLElement, amount: number): Promise<void> {
  if (amount === 0)
    return Promise.resolve();

  return new Promise((resolve) => {
    const from = scroller.scrollTop;
    const start = performance.now() + SCROLL_ASSIST_DELAY;

    const step = (now: number) => {
      const progress = Math.min(1, Math.max(0, (now - start) / SCROLL_ASSIST_DURATION));
      const eased = progress < 0.5 ? 4 * progress ** 3 : 1 - (-2 * progress + 2) ** 3 / 2;
      scroller.scrollTop = from + amount * eased;

      if (progress < 1)
        requestAnimationFrame(step);
      else
        resolve();
    };

    requestAnimationFrame(step);
  });
}

/**
 * 等键盘弹出或超时。keyboardOpen 为假时必须等新的 resize:iOS 收键盘的 resize 在动画结束才发,
 * 当前高度可能是旧键盘的。
 */
function waitForKeyboard(measureKeyboardHeight: () => number, keyboardOpen: boolean): Promise<void> {
  if (keyboardOpen && measureKeyboardHeight() > 0)
    return Promise.resolve();

  return new Promise((resolve) => {
    const vv = window.visualViewport;
    let timer = 0;

    const done = () => {
      window.clearTimeout(timer);
      vv?.removeEventListener('resize', onResize);
      resolve();
    };

    function onResize() {
      if (measureKeyboardHeight() > 0)
        done();
    }

    timer = window.setTimeout(done, KEYBOARD_WAIT_TIMEOUT);
    vv?.addEventListener('resize', onResize);
  });
}

export interface ScrollAssistOptions {
  /** 即将获得焦点的输入框;须在它真正拿到焦点前调用(focusout 那一拍)。 */
  field: HTMLElement;
  /** 它所在的滚动容器。 */
  scroller: HTMLElement;
  /** 弹窗可交互的那一列,撑滚动行程时改它的内边距。 */
  panel: HTMLElement;
  /** 读当前键盘高度(0 = 没开)。 */
  measureKeyboardHeight: () => number;
  /** 上一次实测到的键盘高度;没有就退到 {@link ESTIMATED_KEYBOARD_HEIGHT}。 */
  lastKeyboardHeight: number;
  /** 弹窗框即将整体上移的 px;此刻量到的是旧坐标,滚动量须按目的地算。 */
  frameShift?: number;
  /** 键盘此刻是否真开着,由调用方按焦点拓扑判定;别用视口高度判,收键盘的 resize 会迟到。 */
  keyboardOpen: boolean;
}

/** 执行一次 scroll assist:先量、挪走输入框再聚焦、滚动,待动画结束且键盘弹出后才还原。 */
export function runScrollAssist({ field, scroller, panel, measureKeyboardHeight, lastKeyboardHeight, keyboardOpen, frameShift = 0 }: ScrollAssistOptions): void {
  const platformHeight = window.innerHeight;
  const keyboard = measureKeyboardHeight() || lastKeyboardHeight || ESTIMATED_KEYBOARD_HEIGHT;
  const inputRect = shiftedEdges(field.getBoundingClientRect(), frameShift);
  const plan = planScroll(inputRect, shiftedEdges(scroller.getBoundingClientRect(), frameShift), keyboard, platformHeight);

  // 无论是否要滚都先挪走:实测所有平移都发生在「判定不用滚、没挪」的情况。别加「够近就不挪」的捷径。
  const restore = relocateInput(field, plan.inputSafeY);
  field.focus({ preventScroll: true });

  // 行程不够就补内边距,以一个键盘高度封顶,再多会露出空白。
  const remaining = scroller.scrollHeight - scroller.clientHeight - scroller.scrollTop;
  if (plan.amount > remaining && scroller === panel) {
    panel.style.setProperty('--keyboard-pad', `${Math.min(Math.ceil(plan.amount - remaining), keyboard)}px`);
    // 强制回流,否则滚动按旧的可滚范围被截断。
    void scroller.scrollHeight;
  }

  // 滚动与键盘升起并行;还原要等两者都完成,Safari 在键盘弹完时还会再评估一次。
  void Promise.all([
    animateScrollBy(scroller, Math.abs(plan.amount) < NEGLIGIBLE_SCROLL ? 0 : plan.amount),
    waitForKeyboard(measureKeyboardHeight, keyboardOpen),
  ]).then(() => {
    restore();
  });
}
