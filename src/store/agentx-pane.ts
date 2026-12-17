import { create } from 'zustand';

/** 用户同意过使用 AgentX 的标记(只记在本浏览器) */
const CONSENT_KEY = 'pv-ai';
function readConsent(): boolean {
  try {
    return localStorage.getItem(CONSENT_KEY) === '1';
  }
  catch {
    return false;
  }
}

/**
 * AgentX 面板(同 portal_v2 `useAgentxPane` 的子集)。宽屏常驻停靠、不能关;手机(< md)收成右下角的入口,
 * 点开是铺满整屏的浮层 —— `sheetOpen` 只管这个浮层。`paneWidth` 是面板占掉的正文宽度,工作区查询要减掉它。
 *
 * 使用同意:第一次用 AgentX(提问、发消息、发附件、通话)之前先弹「使用 AgentX?」。所有入口都走 `gate(fn)`:
 * 同意过就直接执行;没同意过先弹窗,同意后再执行刚才那个动作,拒绝则什么都不做(表单照常可填)。
 */
interface AgentxPaneState {
  paneWidth: number;
  sheetOpen: boolean;
  /** 已同意使用 AgentX */
  aiOk: boolean;
  /** 同意弹窗开着 */
  consentOpen: boolean;
  /** 同意之后要接着做的动作 */
  pending: (() => void) | null;
  setPaneWidth: (w: number) => void;
  openSheet: () => void;
  closeSheet: () => void;
  gate: (fn: () => void) => void;
  /** 弹窗里的选择:同意并继续 / 暂不使用 */
  answerConsent: (agree: boolean) => void;
}

export const useAgentxPane = create<AgentxPaneState>()((set, get) => ({
  paneWidth: 0,
  sheetOpen: false,
  aiOk: readConsent(),
  consentOpen: false,
  pending: null,
  setPaneWidth: paneWidth => set({ paneWidth }),
  openSheet: () => set({ sheetOpen: true }),
  closeSheet: () => set({ sheetOpen: false }),
  gate: (fn) => {
    if (get().aiOk)
      fn();
    else
      set({ consentOpen: true, pending: fn });
  },
  answerConsent: (agree) => {
    const fn = get().pending;
    set({ consentOpen: false, pending: null, ...(agree ? { aiOk: true } : {}) });
    if (!agree)
      return;
    try {
      localStorage.setItem(CONSENT_KEY, '1');
    }
    catch {
      // 存不下(隐私模式等)就只在这次会话里记着
    }
    fn?.();
  },
}));
