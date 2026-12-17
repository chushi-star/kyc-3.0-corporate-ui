import type { ReactNode } from 'react';
import { useEffect } from 'react';
import { PaneResizer } from '@/components/layout/pane-resizer';
import { useAgentxPane, usePaneWidth } from '@/store';
import { PaneScan } from './pane-scan';
import { PaneWash } from './pane-wash';

/**
 * 宽屏的 AgentX 面板(portal_v2 `SplitPane` 的精简版:只有停靠形态、常驻不关;左缘可拖动调宽,双击恢复默认,见 `PaneResizer`)。
 * 贴屏幕右缘、整屏高;正文与顶栏让出 `--split-pane-w`(见 `_shell.tsx`、`Topbar`),不压在任何东西上;
 * 上沿让出 `--header-pt`,标题行与顶栏同高、底线对齐。手机形态见 `mobile-pane.tsx`。
 */
export function SplitPane({ header, children }: { header: ReactNode; children: ReactNode }) {
  const setPaneWidth = useAgentxPane(s => s.setPaneWidth);
  // 默认 440,可拖到 300–600(宽度记在本浏览器)
  const width = usePaneWidth('ax');

  // 正文让出的宽度;卸载即还回去
  useEffect(() => {
    const root = document.documentElement;
    root.style.setProperty('--split-pane-w', `${width}px`);
    setPaneWidth(width);

    return () => {
      root.style.removeProperty('--split-pane-w');
      setPaneWidth(0);
    };
  }, [setPaneWidth, width]);

  return (
    <aside
      aria-label="AgentX"
      style={{ width }}
      className="fixed inset-y-0 right-0 z-20 flex min-h-0 flex-col border-l border-(--border) bg-(--surface) pt-(--header-pt)"
    >
      <PaneResizer pane="ax" />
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
