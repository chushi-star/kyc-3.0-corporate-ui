import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import en from './en';
import { LANGUAGES } from './languages';
import { createLocaleLoader, mergeNamespaces } from './locale-loader';

// 同步读持久化的语言,首屏渲染即为正确语言
const storedLang = (() => {
  try {
    const raw = localStorage.getItem('enterprise-ui');

    return (JSON.parse(raw ?? '{}')?.state?.lang as string) ?? 'en';
  }
  catch {
    return 'en';
  }
})();

const locales = createLocaleLoader({ zh: () => import('./zh').then(m => mergeNamespaces(m.default)) });

/*
  en 打包进首屏(回退语言,且有 `getFixedT('en')` 直接取用);其他语言整包动态加载,不占首屏体积。
  持久化语言不是 en 时 init 是异步的:`useTranslation` 在文案到位前挂起(react-i18next 默认 useSuspense),
  入口的 hydrateRoot 跑在 transition 里,React 会一直保留预渲染的外壳直到中文到位 —— 首屏仍是正确语言,不闪英文。
  ⚠️ 不要改成顶层 await:rolldown 遇到 TLA 会整体关掉公共 chunk 合并(实测产物从 107 个 chunk 涨到 340 个)。
  `maxRetries: 0`:失败的重试由 `locales` 自己负责(见 locale-loader),不让 i18next 带退避地重试拖住首屏。
*/
void i18n
  .use(locales.backend)
  .use(initReactI18next)
  .init({
    resources: { en: { translation: mergeNamespaces(en) } },
    partialBundledLanguages: true,
    maxRetries: 0,
    lng: storedLang,
    fallbackLng: 'en',
    interpolation: { escapeValue: false },
  })
  .then(async () => {
    // 启动语言没加载成(断网等):界面已回落英文,i18n 也切回 en,`useUiStore` 的 lang 随 languageChanged 跟上,选择器不再显示「中文」
    if (!i18n.hasResourceBundle(i18n.language, 'translation'))
      await i18n.changeLanguage('en');
    prefetchOtherLanguages();
  });

/** 首屏之后空闲时把其余语言也取来:切换语言零等待,AgentX 卡片钉在另一种语言时也不会挂起整个内容区。不在首屏关键路径上 */
function prefetchOtherLanguages() {
  if (typeof window === 'undefined')
    return;
  const run = () => LANGUAGES.forEach(({ code }) => void locales.ensureLoaded(i18n, code));
  if (typeof window.requestIdleCallback === 'function')
    window.requestIdleCallback(run, { timeout: 5_000 });
  else
    setTimeout(run, 2_000);
}

/** 加载完再切换界面语言;失败(或被更晚的切换取代)返回 `false`、停在原语言。业务代码用 `useUiStore` 的 `setLang`,别直接调 */
export function switchLanguage(lang: string): Promise<boolean> {
  return locales.switchTo(i18n, lang);
}

export default i18n;
