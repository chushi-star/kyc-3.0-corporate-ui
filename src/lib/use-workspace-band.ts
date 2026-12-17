import { useEventListener } from 'ahooks';
import { useState } from 'react';
import { useAgentxPane } from '@/store';

/**
 * **工作区查询**(workspace query):按「工作区宽度」= 视口 − 右侧停靠的 AgentX 面板分档,即 AgentX 之外整块区域
 * (左侧导航 + 顶栏 + 正文)合并起来量。外壳(导航 / 顶栏 / 正文边距)只用它:
 * · full(≥ 1024):导航按用户偏好 `navCompact` 展开或收成图标栏
 * · rail(768 ~ 1024):导航默认图标栏;圆钮可临时展开,跨档即回到默认,不记偏好
 * · drawer(< 768):导航收进抽屉、顶栏出汉堡,正文边距 16
 * AgentX 打开 / 拖宽只是让工作区变窄,左边照这三档自己适应,不另写判断。
 * 正文里的模块默认按各自容器宽度(`@container`)排版;**要求同一设备档看到同一套内容**的(如表格保留哪几列)
 * 才用工作区查询 —— 各自量容器会让大小手机、开没开 AgentX 时列数各不相同。
 */
export type WorkspaceBand = 'full' | 'rail' | 'drawer';

const WORKSPACE_RAIL_MIN = 768;
const WORKSPACE_FULL_MIN = 1024;

/** 不含滚动条,与 CSS 容器量到的宽度一致 */
function viewportWidth() {
  return document.documentElement.clientWidth;
}

/**
 * 工作区宽度本身(px)。三档之外还要分更细的档时用(如任务中心网格的列数),门槛仍以工作区为准,不看视口。
 */
export function useWorkspaceWidth(): number {
  const [viewport, setViewport] = useState(viewportWidth);
  const paneWidth = useAgentxPane(s => s.paneWidth);
  useEventListener('resize', () => setViewport(viewportWidth()));

  return viewport - paneWidth;
}

export function useWorkspaceBand(): WorkspaceBand {
  const workspace = useWorkspaceWidth();
  if (workspace < WORKSPACE_RAIL_MIN)
    return 'drawer';

  return workspace < WORKSPACE_FULL_MIN ? 'rail' : 'full';
}
