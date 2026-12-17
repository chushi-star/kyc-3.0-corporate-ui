import { create } from 'zustand';
import { persist } from 'zustand/middleware';

/** 可拖动的两栏:左侧清单栏(rail)、右侧 AgentX 面板(ax) */
export type PaneKey = 'rail' | 'ax';

/** 默认宽度与可拖范围(px) */
export const PANE_DEFAULT: Record<PaneKey, number> = { rail: 216, ax: 440 };
export const PANE_LIMIT: Record<PaneKey, [number, number]> = { rail: [220, 440], ax: [300, 600] };
/** 两栏之间的填表区至少留这么宽 */
export const PANE_CENTER_MIN = 480;

interface PaneSizeState {
  /** 用户拖出来的宽度;没拖过就是 undefined,用默认值 */
  rail?: number;
  ax?: number;
  setPane: (k: PaneKey, w: number) => void;
  /** 双击分隔线:恢复默认 */
  resetPane: (k: PaneKey) => void;
}

/** 两栏的宽度只记在本浏览器(localStorage `pv-pane-w`),不进流程状态 */
export const usePaneSize = create<PaneSizeState>()(
  persist(
    set => ({
      setPane: (k, w) => set({ [k]: w }),
      resetPane: k => set({ [k]: undefined }),
    }),
    { name: 'pv-pane-w' },
  ),
);

/** 某一栏当前的宽度 */
export const usePaneWidth = (k: PaneKey) => usePaneSize(s => s[k]) ?? PANE_DEFAULT[k];
