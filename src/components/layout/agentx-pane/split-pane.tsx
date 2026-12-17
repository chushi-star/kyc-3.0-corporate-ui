import type { ReactNode } from 'react';
import { useEffect } from 'react';
import { useAgentxPane } from '@/store';
import { PaneScan } from './pane-scan';
import { PaneWash } from './pane-wash';

/** 停靠宽度(portal 的默认宽度);本 demo 不做拖宽 */
const PANE_WIDTH = 440;

/**
 * 宽屏的 AgentX 面板(portal_v2 `SplitPane` 的精简版:只有停靠形态、常驻不关,没有拖宽 / 展开)。
 * 贴屏幕右缘、整屏高;正文与顶栏让出 `--split-pane-w`(见 `_shell.tsx`、`Topbar`),不压在任何东西上;
 * 上沿让出 `--header-pt`,标题行与顶栏同高、底线对齐。手机形态见 `mobile-pane.tsx`。
 */
export function SplitPane({ header, children }: { header: ReactNode; children: ReactNode }) {
  const setPaneWidth = useAgentxPane(s => s.setPaneWidth);

  // 正文让出的宽度;卸载即还回去
  useEffect(() => {
    const root = document.documentElement;
    root.style.setProperty('--split-pane-w', `${PANE_WIDTH}px`);
    setPaneWidth(PANE_WIDTH);

    return () => {
      root.style.removeProperty('--split-pane-w');
      setPaneWidth(0);
    };
  }, [setPaneWidth]);

  return (
    <aside
      aria-label="AgentX"
      style={{ width: PANE_WIDTH }}
      className="fixed inset-y-0 right-0 z-20 flex min-h-0 flex-col border-l border-(--border) bg-(--surface) pt-(--header-pt)"
    >
      {/* 底色流光 + 进场点阵扫光(同 portal),压在内容下面 */}
      <div className="relative isolate flex min-h-0 min-w-0 flex-1 flex-col">
        <PaneWash />
        <PaneScan />
        {header}
        <div className="flex min-h-0 flex-1 flex-col">{children}</div>
      </div>
    </aside>
  );
}
