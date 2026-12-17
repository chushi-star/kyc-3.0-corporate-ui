import type { RouterHistory } from '@tanstack/react-router';
import { QueryClient } from '@tanstack/react-query';
import { createRouter } from '@tanstack/react-router';
import { APP_SCROLL_ID } from '@/lib/app-scroll';
import { routeTree } from './routeTree.gen';

function createQueryClient() {
  return new QueryClient({
    defaultOptions: {
      queries: { staleTime: 1000 * 60, gcTime: 1000 * 60 * 10 },
      mutations: { retry: false },
    },
  });
}

/** `history` 只给离线单文件版(tools/offline)用 hash 路由;平时缺省走浏览器地址 */
export function getRouter(history?: RouterHistory) {
  return createRouter({
    routeTree,
    history,
    context: { queryClient: createQueryClient() },
    defaultPreload: 'intent',
    scrollRestoration: true,
    // 正文在外壳的 <main> 里滚(窗口不滚),换页回顶也要回它的顶
    scrollToTopSelectors: [`#${APP_SCROLL_ID}`],
    defaultStructuralSharing: true,
  });
}

declare module '@tanstack/react-router' {
  interface Register {
    router: ReturnType<typeof getRouter>;
  }
}
