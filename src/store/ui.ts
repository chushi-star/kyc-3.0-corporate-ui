import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import i18n, { switchLanguage } from '@/i18n';

/** 实际生效的主题。 */
type ResolvedTheme = 'light' | 'dark';
/** 用户的选择;`system` = 跟随系统。 */
export type ThemePreference = ResolvedTheme | 'system';

interface UiState {
  /** 用户的选择(持久化)。判当前深浅读 `resolvedTheme`,别读这个。 */
  theme: ThemePreference;
  /** `theme` 解析后真正生效的那一档(不持久化)。 */
  resolvedTheme: ResolvedTheme;
  lang: string;
  /** 桌面端左侧导航收成一条图标(持久化,本机记住)。移动端抽屉不受影响 */
  navCompact: boolean;
  /** 工作区 768 ~ 1024 时导航默认图标栏,用户点开的临时展开(不持久化,跨档即复位,见 `useWorkspaceBand`) */
  navRailExpanded: boolean;
  /** 全站渲染 instant 所用的 IANA 时区;null = 浏览器时区。持久化只为首屏缓存。 */
  timezone: string | null;
  /** 设主题偏好;给了点击坐标且生效主题真变了时,从点击处画圆过渡。 */
  setTheme: (theme: ThemePreference, origin?: { x: number; y: number }) => void;
  /** 按当前显示的深浅反转(单个图标按钮用),结果锁定为显式选择。 */
  toggleTheme: (origin?: { x: number; y: number }) => void;
  /** 加载完文案再切换并持久化;加载失败停在原语言,返回 `false`(调用方提示) */
  setLang: (lang: string) => Promise<boolean>;
  setNavCompact: (navCompact: boolean) => void;
  setNavRailExpanded: (navRailExpanded: boolean) => void;
  setTimezone: (timezone: string | null) => void;
}

const SYSTEM_DARK = '(prefers-color-scheme: dark)';

function resolveTheme(theme: ThemePreference): ResolvedTheme {
  if (theme !== 'system')
    return theme;

  return window.matchMedia(SYSTEM_DARK).matches ? 'dark' : 'light';
}

function applyTheme(theme: ResolvedTheme) {
  document.documentElement.setAttribute('data-theme', theme);
}

/** 揭幕边缘按固定速度推进(时长随距离变),固定时长会让小窗爬得慢、大屏甩得快。 */
const THEME_REVEAL_SPEED_PX_PER_MS = 2.4;
const THEME_REVEAL_MIN_MS = 570;
const THEME_REVEAL_MAX_MS = 930;

/** 进行中的揭幕动画,供下次切换时取消。 */
let revealAnimation: Animation | null = null;

/**
 * 浅 → 深:新快照从光标处长出圆;深 → 浅:旧快照缩回光标,保证圆内始终是深色。
 * 缩回需要旧快照在上层,由 `theme.css` 的 `data-theme-reveal="shrink"` 开启。
 */
function animateThemeReveal(origin: { x: number; y: number }, next: ResolvedTheme, swap: () => void) {
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  if (!document.startViewTransition || reducedMotion) {
    swap();

    return;
  }

  const { x, y } = origin;
  const width = window.innerWidth;
  const height = window.innerHeight;
  const endRadius = Math.hypot(Math.max(x, width - x), Math.max(y, height - y));
  const duration = Math.min(
    Math.max(endRadius / THEME_REVEAL_SPEED_PX_PER_MS, THEME_REVEAL_MIN_MS),
    THEME_REVEAL_MAX_MS,
  );

  // 用百分比不用 px:部分 Chrome 在 view-transition 伪元素上按设备像素解析 px,2x 屏上圆只有一半。
  // circle() 半径的 100% = hypot(w, h) / sqrt(2)。
  const originX = x / width * 100;
  const originY = y / height * 100;
  const endRadiusPct = endRadius / (Math.hypot(width, height) / Math.SQRT2) * 100;

  const shrinking = next === 'light';
  const edges = [`circle(0% at ${originX}% ${originY}%)`, `circle(${endRadiusPct}% at ${originX}% ${originY}%)`];

  // 上一次的 `fill: 'forwards'` 会继续裁新伪元素,先取消
  revealAnimation?.cancel();

  if (shrinking)
    document.documentElement.setAttribute('data-theme-reveal', 'shrink');

  const transition = document.startViewTransition(swap);

  void transition.finished.finally(() => document.documentElement.removeAttribute('data-theme-reveal'));

  void transition.ready.then(() => {
    // `linear` 不能改:缓动会让揭开面积变速、亮度跳变,看着卡。
    // `forwards` 停在末帧:否则缩回结束时 clip-path 弹回 `none`,会闪一下整张旧快照。
    revealAnimation = document.documentElement.animate(
      { clipPath: shrinking ? [...edges].reverse() : edges },
      {
        duration,
        easing: 'linear',
        fill: 'forwards',
        pseudoElement: shrinking ? '::view-transition-old(root)' : '::view-transition-new(root)',
      },
    );
  });
}

export const useUiStore = create<UiState>()(
  persist(
    (set, get) => ({
      theme: 'system',
      resolvedTheme: 'light',
      lang: 'en',
      navCompact: false,
      navRailExpanded: false,
      timezone: null,
      setTheme: (theme, origin) => {
        const next = resolveTheme(theme);
        const swap = () => {
          applyTheme(next);
          set({ theme, resolvedTheme: next });
        };

        // 生效主题没变(如浅 → 跟随系统且系统为浅)不放动画
        if (origin && next !== get().resolvedTheme)
          animateThemeReveal(origin, next, swap);
        else
          swap();
      },
      toggleTheme: origin => get().setTheme(get().resolvedTheme === 'light' ? 'dark' : 'light', origin),
      setLang: async (lang) => {
        const switched = await switchLanguage(lang);
        if (switched)
          set({ lang });

        return switched;
      },
      setNavCompact: navCompact => set({ navCompact }),
      setNavRailExpanded: navRailExpanded => set({ navRailExpanded }),
      setTimezone: timezone => set({ timezone: timezone || null }),
    }),
    {
      name: 'enterprise-ui',
      partialize: s => ({
        theme: s.theme,
        lang: s.lang,
        navCompact: s.navCompact,
        timezone: s.timezone,
      }),
      // 无论有没有本地缓存都要解析一次,新用户缺省 `system` 也得落一档
      onRehydrateStorage: () => (state) => {
        state?.setTheme(state.theme);
      },
    },
  ),
);

// lang 跟着 i18n 的实际语言走:启动时持久化的语言没加载成、i18n 回落 en 时,选择器不能还显示原语言
i18n.on('languageChanged', (lng) => {
  if (useUiStore.getState().lang !== lng)
    useUiStore.setState({ lang: lng });
});

// 系统深浅切换时,只有选了 `system` 的人跟着变;模块级挂一次即可
if (typeof window !== 'undefined') {
  // 每次 matchMedia 都返回新对象,单槽 `onchange` 不会被别的订阅者抢
  window.matchMedia(SYSTEM_DARK).onchange = () => {
    const { theme, setTheme } = useUiStore.getState();
    if (theme === 'system')
      setTheme('system');
  };
}
