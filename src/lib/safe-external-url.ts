const SAFE_PROTOCOLS = new Set(['http:', 'https:']);

/** 协议链接来自上游配置,只放行能解析的 http(s) 绝对地址;`javascript:` / `data:` 等一律当没有链接 */
export function isSafeExternalUrl(url: string | null | undefined): url is string {
  if (!url)
    return false;
  try {
    return SAFE_PROTOCOLS.has(new URL(url).protocol);
  }
  catch {
    return false;
  }
}
