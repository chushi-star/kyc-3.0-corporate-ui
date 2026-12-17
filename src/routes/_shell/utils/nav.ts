import { useNavigate } from '@tanstack/react-router';

/**
 * 规则层用 demo 的路由名(`task/company`、`home`…)算下一步 / 上一步,这里换成真实路径。
 * 路径全是静态的(见 routes/_shell),所以只做字符串映射。
 */
export const toPath = (r: string) => r === 'home' ? '/' : `/${r}`;

/** 当前页在规则层里的路由名(去掉前导斜杠;首页为 'home') */
export const toRoute = (pathname: string) => pathname.replace(/^\/|\/$/g, '') || 'home';

export function useGo(): (r: string) => void {
  const navigate = useNavigate();

  // 路径来自规则层的字符串,类型化路由认不出,统一在这一处断言
  return r => void navigate({ to: toPath(r) as '/' });
}
