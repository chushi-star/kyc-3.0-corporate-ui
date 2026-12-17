import { create } from 'zustand';

/**
 * AgentX 面板(同 portal_v2 `useAgentxPane` 的子集)。宽屏常驻停靠、不能关;手机(< md)收成右下角的入口,
 * 点开是铺满整屏的浮层 —— `sheetOpen` 只管这个浮层。`paneWidth` 是面板占掉的正文宽度,工作区查询要减掉它。
 */
interface AgentxPaneState {
  paneWidth: number;
  sheetOpen: boolean;
  setPaneWidth: (w: number) => void;
  openSheet: () => void;
  closeSheet: () => void;
}

export const useAgentxPane = create<AgentxPaneState>()(set => ({
  paneWidth: 0,
  sheetOpen: false,
  setPaneWidth: paneWidth => set({ paneWidth }),
  openSheet: () => set({ sheetOpen: true }),
  closeSheet: () => set({ sheetOpen: false }),
}));
