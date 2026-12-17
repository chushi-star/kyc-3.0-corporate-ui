/**
 * 面板整体(含标题行)的底色流光:与首页开通 banner 同一层 `brand-wash-flow` + `animate-wash-flow`,
 * 透明度压到一半,比 banner 轻。放在 `relative isolate` 的容器里,压在内容下面。
 */
export function PaneWash() {
  return <div aria-hidden className="pointer-events-none absolute inset-0 -z-10 brand-wash-flow opacity-50 animate-wash-flow motion-reduce:animate-none" />;
}
