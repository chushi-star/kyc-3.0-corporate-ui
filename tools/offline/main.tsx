/*
  离线单文件版的入口(给装不了 npm 的同学双击打开):不走 TanStack Start,直接把路由挂到 document 上。
  用 hash 路由 —— file:// 下没有服务器兜底,路径路由一刷新就 404。
*/
import { createHashHistory, RouterProvider } from '@tanstack/react-router';
import { createRoot } from 'react-dom/client';
import { getRouter } from '@/router';

createRoot(document).render(<RouterProvider router={getRouter(createHashHistory())} />);
