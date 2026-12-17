/**
 * 应用外壳内容区(`_app.tsx` 的 <main>)的元素 id。桌面上它是页面的滚动容器(窗口不滚),
 * 路由的换页回顶(`scrollToTopSelectors`)与滚动恢复(`data-scroll-restoration-id`)都认它。
 */
export const APP_SCROLL_ID = 'app-main';

/**
 * 外壳里页面底栏(返回 / 继续)的挂点:在滚动容器 <main> 下面、不参与滚动 ——
 * 底栏若放在 <main> 里吸底,滚到底的回弹会带着它一起晃。页面经 portal 把底栏渲染到这里(见 `StepFooter`)。
 */
export const APP_FOOTER_ID = 'app-footer';
