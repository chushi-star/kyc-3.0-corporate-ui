import { createFileRoute, Outlet } from '@tanstack/react-router';
import { AgentxPane, Topbar } from '@/components/layout';
import { APP_FOOTER_ID, APP_SCROLL_ID } from '@/lib/app-scroll';
import { ChecklistRail } from './_shell/components/checklist';
import { DemoController } from './_shell/components/demo-controller';

/**
 * 外壳:顶栏 + 正文 + AgentX 面板 + 演示控制器(左下角浮动圆钮)。结构同 portal_v2 `_app.tsx`:
 * - 窗口不滚,正文 <main> 自己滚:滚动条落在正文与右侧 AgentX 面板的接缝处,不叠在屏幕最右、被面板压住;
 *   换页回顶(router `scrollToTopSelectors`)与返回时恢复位置(`data-scroll-restoration-id`)都认它;
 * - 左侧清单栏(宽屏、流程内的页面才有,从第一步「公司概况」起就在)与正文并排,自己滚;
 * - AgentX 面板挂在外壳上、贴右缘整屏高、常驻,正文与顶栏让出 --split-pane-w,换页不重挂、对话不丢。
 */
export const Route = createFileRoute('/_shell')({
  component: Shell,
});

function Shell() {
  return (
    // overflow-clip:窗口不滚,也不让 scrollIntoView(滚到报错字段)把外壳本身滚走
    <div className="flex h-dvh flex-col overflow-clip bg-(--bg)">
      <Topbar />
      {/* 手机:底部给 AgentX 胶囊让出一条(48 + 上下 12),正文 / 底栏落在它上方 */}
      <div className="flex min-h-0 flex-1 pt-(--header-h) max-md:pb-[calc(env(safe-area-inset-bottom,0px)+4.5rem)]">
        {/* 正文一列:上面是滚动的 <main>,下面是不滚的底栏挂点(页面底栏 portal 到这里,滚动回弹时不跟着晃)。
            --split-pane-w:右侧停靠的 AgentX 面板占掉的宽度,正文在它旁边重排 */}
        <div className="flex min-w-0 flex-1" style={{ marginRight: 'var(--split-pane-w, 0px)' }}>
          <ChecklistRail />
          <div className="flex min-w-0 flex-1 flex-col">
            <main
              id={APP_SCROLL_ID}
              data-scroll-restoration-id={APP_SCROLL_ID}
              className="@container flex min-h-0 flex-1 flex-col overflow-y-auto"
            >
              <Outlet />
            </main>
            <div id={APP_FOOTER_ID} className="@container shrink-0" />
          </div>
        </div>
        <AgentxPane />
      </div>
      <DemoController />
    </div>
  );
}
