import type { KycState } from '@/lib/kyc/types';
import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { freshState } from '@/lib/kyc/types';

interface KycStore {
  s: KycState;
  /**
   * 改状态的唯一入口:在副本上改完整体替换,订阅方按引用比较即可感知变化。
   * 业务规则一律是 `(s) => …` 的纯函数(`@/lib/kyc/rules`),改状态的动作在 `@/lib/kyc/mutations`。
   */
  update: (fn: (d: KycState) => void) => void;
  /** 整份换掉(演示控制器选场景 / 重置) */
  replace: (s: KycState) => void;
}

export const useKycStore = create<KycStore>()(
  persist(
    set => ({
      s: freshState(),
      update: fn => set((st) => {
        const d = structuredClone(st.s);
        fn(d);

        return { s: d };
      }),
      replace: s => set({ s }),
    }),
    {
      name: 'kyc-demo',
      // 12-10 行业代码重排(V20 由 Other 改为控股公司、新增 V99、L2 重编):旧版本存下的状态不再沿用,直接从头开始
      version: 2,
      migrate: () => ({}),
      // 旧版本存下来的结构缺字段时,用新的初始值补齐
      merge: (persisted, current) => {
        const p = persisted as Partial<KycStore> | undefined;

        return { ...current, s: { ...freshState(), ...(p?.s ?? {}) } };
      },
    },
  ),
);

/** 读整份状态(规则函数的入参) */
export const useKyc = () => useKycStore(st => st.s);
