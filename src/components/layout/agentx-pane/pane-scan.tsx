/**
 * 对话面板(侧边栏 / 手机浮层)打开时的入场:点阵扫光从上到下扫一次(2.4s)就停(`.dot-scan` + `animate-dot-scan`)。
 * 面板每次打开都重新挂载,所以每次打开播一次;展开 / 收回不重播。压在内容下面、PaneWash 之上;减少动态效果时不画。
 */
export function PaneScan() {
  return <div aria-hidden className="pointer-events-none absolute inset-0 -z-10 dot-scan animate-dot-scan motion-reduce:hidden" />;
}
