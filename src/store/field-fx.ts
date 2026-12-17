import { create } from 'zustand';

/** 揭开下一格的间隔(ms):一格一格填进去,而不是整页一下子冒出来 */
const STEP_MS = 90;
/** 填进去之后描边闪烁多久(ms),与 `animate-field-fill` 时长一致 */
const FLASH_MS = 1600;

interface FieldFxState {
  /** 正在取数、即将被自动填的字段:显示骨架 */
  loading: string[];
  /** 刚被自动填上的字段:描边闪一下 */
  flash: string[];
  /** 开始取数:这些字段先显示骨架 */
  startLoading: (keys: string[]) => void;
  /** 数据已写进表单:按顺序一格一格揭开骨架,每揭开一格闪一下 */
  reveal: (keys: string[]) => void;
}

let timers: ReturnType<typeof setTimeout>[] = [];

/**
 * 自动填表的动效状态(不持久化,只给字段件读):注册处 / 交易所 / Corppass / 证件读取这类「系统替用户填」的时刻,
 * 先骨架占位,回来后逐格填入并闪一下,让用户看见是哪几格被填了(demo 的 v-fill)。
 * 值本身照常经 store / 表单写入,这里只管怎么出现。
 */
export const useFieldFx = create<FieldFxState>()((set, get) => ({
  loading: [],
  flash: [],
  startLoading: keys => set({ loading: [...new Set([...get().loading, ...keys])] }),
  reveal: (keys) => {
    timers.forEach(clearTimeout);
    timers = [];
    // 还没在骨架里的也先盖上,统一一格一格揭开
    set({ loading: [...new Set([...get().loading, ...keys])] });
    keys.forEach((k, i) => {
      timers.push(setTimeout(() => {
        set(st => ({ loading: st.loading.filter(x => x !== k), flash: [...st.flash, k] }));
        timers.push(setTimeout(() => set(st => ({ flash: st.flash.filter(x => x !== k) })), FLASH_MS));
      }, (i + 1) * STEP_MS));
    });
  },
}));
