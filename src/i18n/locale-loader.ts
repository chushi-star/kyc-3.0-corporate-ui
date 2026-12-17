import type { BackendModule, i18n as I18n } from 'i18next';

export type Resource = Record<string, unknown>;

/** 一种语言下的各命名空间文件(每个文件恰好一个顶层 key)合并成单一 `translation` 资源 */
export function mergeNamespaces(files: Record<string, Resource>): Resource {
  return Object.fromEntries(Object.values(files).flatMap(file => Object.entries(file)));
}

export interface LocaleLoader {
  /**
   * 交给 i18next 的 backend:init / `changeLanguage` / `cloneInstance({ lng })` 遇到没加载的语言都经它取。
   * 打包进首屏的语言 i18next 不会来要;认不出的语言给空包而不是报错,回落 fallbackLng。
   */
  backend: BackendModule;
  /** 确保某语言的文案已在内存(`getFixedT(lang)` 前用,如 PDF 选语种);加载失败或本仓没有该语言返回 `false` */
  ensureLoaded: (i18n: I18n, lang: string) => Promise<boolean>;
  /**
   * 先把目标语言的文案加载好再切换,界面不会闪出 key 或英文;加载失败、或加载期间又切了别的语言,就不切,返回 `false`。
   * (i18next 的 `changeLanguage` 加载失败也照切,所以不直接用它。)
   */
  switchTo: (i18n: I18n, lang: string) => Promise<boolean>;
}

/**
 * 按语言整包动态加载文案(只有 `translation` 一个命名空间)。
 *
 * 失败要能在本次会话里重试:i18next 自己的加载器把失败记死(之后对该语言不再调 backend,`reloadResources` 也不行),
 * 所以补加载不经 i18next —— 这里自己调 loader(同一语言在途的请求合并、失败即丢弃缓存),成功后 `addResourceBundle` 放进去。
 * 资源已在 store 里时 i18next 不再看它的失败标记,副本 / 切换照常工作。
 */
export function createLocaleLoader(loaders: Partial<Record<string, () => Promise<Resource>>>): LocaleLoader {
  const inflight = new Map<string, Promise<Resource>>();
  /** 每个实例最后一次请求切到的语言;加载慢的旧请求回来时据此作废 */
  const latestRequest = new WeakMap<I18n, string>();

  /** 本仓没有该语言时返回 null;加载失败时 reject 并丢掉缓存,下次重新加载 */
  const load = (lang: string): Promise<Resource> | null => {
    const loader = loaders[lang];
    if (!loader)
      return null;
    let pending = inflight.get(lang);
    if (!pending) {
      pending = loader();
      inflight.set(lang, pending);
      pending.catch(() => inflight.delete(lang));
    }

    return pending;
  };

  const ensureLoaded = async (i18n: I18n, lang: string) => {
    if (i18n.hasResourceBundle(lang, 'translation'))
      return true;
    const pending = load(lang);
    if (!pending)
      return false;
    try {
      const resource = await pending;
      if (!i18n.hasResourceBundle(lang, 'translation'))
        i18n.addResourceBundle(lang, 'translation', resource, true, true);

      return true;
    }
    catch {
      return false;
    }
  };

  return {
    backend: {
      type: 'backend',
      init: () => {},
      read: (language, _namespace, callback) => {
        const pending = load(language);
        if (!pending) {
          callback(null, {});

          return;
        }
        pending.then(
          resource => callback(null, resource),
          (error: unknown) => callback(error instanceof Error ? error : new Error(String(error)), null),
        );
      },
    },
    ensureLoaded,
    switchTo: async (i18n, lang) => {
      latestRequest.set(i18n, lang);
      const loaded = await ensureLoaded(i18n, lang);
      if (!loaded || latestRequest.get(i18n) !== lang)
        return false;
      await i18n.changeLanguage(lang);

      return true;
    },
  };
}
