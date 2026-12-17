import { describe, expect, it, vi } from 'vitest';

// AppDialogHeader 引用的 Radix 封装在 node 下需要 Dialog context,一律替身化。
// 断言对象(actions 里的按钮)是测试自己创建的真实元素,不经过这些替身。
vi.mock('@/components/ui', () => ({
  DialogClose: () => null,
  // 占位替身;需要读 props 的用例会在自己那里换成记录调用参数的 spy(见下方 `renderProps`)。
  DialogContent: () => null,
  DialogDescription: () => null,
  DialogTitle: () => null,
}));

describe('appDialogHeader actions 插槽', () => {
  it('传 actions 渲染其内容;不传则整个容器缺席', async () => {
    const React = await import('react');
    const { renderToStaticMarkup } = await import('react-dom/server');
    const { AppDialogHeader } = await import('./app-dialog');

    const withActions = renderToStaticMarkup(
      React.createElement(AppDialogHeader, {
        title: 'T',
        actions: React.createElement('button', { 'data-header-action': 'refund' }, 'Refund'),
      }),
    );
    // 断言自建元素的属性串,避免被 title 等文本误命中。
    expect(withActions).toContain('data-header-action="refund"');

    const without = renderToStaticMarkup(
      React.createElement(AppDialogHeader, { title: 'T' }),
    );
    expect(without).toContain('data-slot="app-dialog-header"'); // 正控:确实渲染了 header
    expect(without).not.toContain('data-header-action');
  });
});

// 回归:关闭时遮罩先消失、弹窗晚一拍。不钉具体数值,只钉遮罩与面板一致、出场缓动开头不平。
describe('appDialogContent 遮罩与面板的出入场动画', () => {
  /** 渲染一次并取回传给 `DialogContent` 的 props。 */
  async function renderProps() {
    const React = await import('react');
    const { renderToStaticMarkup } = await import('react-dom/server');
    const uiMock = await import('@/components/ui');
    // 显式声明参数类型:`vi.fn(() => null)` 的 calls 会被推成空元组,取 [0] 拿不到 props。
    const spy = vi.fn((_props: { overlayClassName: string; className: string }) => null);
    // @ts-expect-error 测试内把 DialogContent 换成能记录调用参数的替身。
    uiMock.DialogContent = spy;
    const { AppDialogContent } = await import('./app-dialog');

    renderToStaticMarkup(React.createElement(AppDialogContent, {}, null));
    expect(spy).toHaveBeenCalledTimes(1);

    return spy.mock.calls[0]![0];
  }

  /** 从 class 串里挑出某个 data-state 下的某条动画属性值。 */
  function animProp(classes: string, state: 'open' | 'closed', prop: 'duration' | 'timing-function') {
    const match = classes.match(new RegExp(`data-\\[state=${state}\\]:\\[animation-${prop}:([^\\]]+)\\]`));

    return match?.[1] ?? null;
  }

  it('🔴 遮罩与面板的时长、缓动逐字一致(两者脱节就是这个 bug 的原始形态)', async () => {
    const { overlayClassName, className } = await renderProps();

    for (const state of ['open', 'closed'] as const) {
      for (const prop of ['duration', 'timing-function'] as const) {
        const panel = animProp(className, state, prop);
        // 正控:面板确实声明了这一条 —— 否则下面的相等断言会变成 null === null 的空转。
        expect(panel, `面板缺少 ${state} 的 animation-${prop}`).not.toBeNull();
        expect(animProp(overlayClassName, state, prop), `遮罩的 ${state} animation-${prop} 与面板不一致`).toBe(panel);
      }
    }
  });

  it('🔴 出场缓动不能是"开头平"的那一族(easeInExpo 会让弹窗僵住小半秒才消失)', async () => {
    const { className } = await renderProps();
    const closing = animProp(className, 'closed', 'timing-function');
    expect(closing).toMatch(/^cubic-bezier\(/);

    const [, p1y, , p2y] = closing!.replace(/cubic-bezier\(|\)/g, '').split(',').map(Number);
    // 两个控制点的 y 同时为 0 ⇒ 曲线开头必然贴着 0,前半程几乎不动。
    expect(p1y === 0 && p2y === 0, `出场缓动 ${closing} 开头是平的,弹窗会晚一拍才开始消失`).toBe(false);
  });

  it('手机档只有带遮罩的 sheet:遮罩不再在手机上隐藏', async () => {
    expect((await renderProps()).overlayClassName).not.toContain('max-md:hidden');
  });
});
